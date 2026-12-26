import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../middleware/auth';
import { parsePagination, sendServerError } from '../middleware/security';
import { PaymentOrder, SubscriptionPlanId } from '../models/PaymentOrder';
import { Quiz } from '../models/Quiz';
import { User } from '../models/User';
import { AuditLog } from '../models/AuditLog';
import {
  createRazorpayGatewayOrder,
  fulfillPaymentOrder,
  getRazorpayCredentials,
  isRazorpayConfigured,
  SUBSCRIPTION_PLANS,
  AIBE_ACCESS,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../services/razorpayService';

const router = Router();

/**
 * Rate limiter for payment verification (brute-force protection)
 * Max 30 attempts per user per 15 minutes
 */
const verifyRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30,
  keyGenerator: (req) => req.user?.id || req.ip || 'unknown',
  message: { error: 'Too many payment verification attempts. Please try again in 15 minutes.' },
  standardHeaders: false,
  skip: (req) => !req.user, // Skip if not authenticated
});

/**
 * List available INR subscription plans and gateway readiness
 * GET /api/payments/plans
 */
router.get('/plans', (_req: Request, res: Response) => {
  res.json({
    success: true,
    provider: 'razorpay',
    currency: 'INR',
    enabled: isRazorpayConfigured(),
    plans: Object.values(SUBSCRIPTION_PLANS),
    aibeAddon: AIBE_ACCESS,
  });
});

/**
 * Create a Razorpay order for a subscription plan or a paid quiz
 * POST /api/payments/orders
 */
router.post('/orders', authenticate, async (req: Request, res: Response): Promise<any> => {
  try {
    if (!isRazorpayConfigured()) {
      return res.status(503).json({ error: 'Payment gateway is not configured yet' });
    }

    const { purpose, planId, quizId, includeAibe } = req.body as {
      purpose?: 'subscription' | 'aibe' | 'quiz';
      planId?: SubscriptionPlanId;
      quizId?: string;
      includeAibe?: boolean;
    };

    if (purpose !== 'subscription' && purpose !== 'aibe' && purpose !== 'quiz') {
      return res.status(400).json({ error: 'purpose must be "subscription", "aibe", or "quiz"' });
    }

    // Check for existing active subscription and warn user
    if (purpose === 'subscription') {
      const user = await User.findById(req.user!.id).select('subscription').lean();
      const existingSubscription = user?.subscription;
      if (
        existingSubscription
        && existingSubscription.validUntil
        && new Date(existingSubscription.validUntil as Date) > new Date()
      ) {
        // Active subscription exists - return warning but allow user to proceed
        const remainingDays = Math.ceil(
          (new Date(existingSubscription.validUntil as Date).getTime() - new Date().getTime())
          / (1000 * 60 * 60 * 24)
        );
        return res.status(200).json({
          success: false,
          warning: true,
          message: `You already have an active subscription. It will expire in ${remainingDays} days.`,
          activeSubscription: {
            plan: existingSubscription.plan,
            validUntil: existingSubscription.validUntil,
            remainingDays,
          },
          actionNeeded: 'User can proceed to pay. New subscription will start after current one expires.',
        });
      }
    }

    let amountPaise = 0;
    let description = '';
    let resolvedQuizId: mongoose.Types.ObjectId | undefined;
    let resolvedPlanId: SubscriptionPlanId | undefined;
    let resolvedAibeIncluded = false;

    if (purpose === 'subscription') {
      if (!planId || !(planId in SUBSCRIPTION_PLANS)) {
        return res.status(400).json({ error: 'Valid planId (semester, annual, llb_3year) is required' });
      }
      const plan = SUBSCRIPTION_PLANS[planId];
      amountPaise = plan.amountPaise;
      description = `${plan.name} (${plan.durationDays} days)`;
      resolvedPlanId = plan.id;
      resolvedAibeIncluded = Boolean(includeAibe);
      if (resolvedAibeIncluded) {
        amountPaise += AIBE_ACCESS.amountPaise;
        description += ' + AIBE Practice Access';
      }
    } else if (purpose === 'aibe') {
      amountPaise = AIBE_ACCESS.amountPaise;
      description = `${AIBE_ACCESS.name} (${AIBE_ACCESS.durationDays} days)`;
    } else {
      if (!quizId || !mongoose.isValidObjectId(quizId)) {
        return res.status(400).json({ error: 'Valid quizId is required' });
      }
      const quiz = await Quiz.findById(quizId).select('_id title isPaid priceInr').lean();
      if (!quiz) {
        return res.status(404).json({ error: 'Quiz not found' });
      }
      if (!quiz.isPaid) {
        return res.status(400).json({ error: 'This quiz is already free' });
      }
      const priceInr = typeof quiz.priceInr === 'number' && quiz.priceInr >= 1 ? quiz.priceInr : 99;
      amountPaise = Math.round(priceInr * 100);
      description = `Quiz Unlock: ${quiz.title}`;
      resolvedQuizId = quiz._id;
    }

    const receipt = `llb_${req.user!.id.slice(-8)}_${Date.now()}`;
    const gatewayOrder = await createRazorpayGatewayOrder({
      amountPaise,
      currency: 'INR',
      receipt,
      notes: {
        userId: req.user!.id,
        purpose,
        ...(resolvedPlanId ? { planId: resolvedPlanId } : {}),
        ...(resolvedQuizId ? { quizId: String(resolvedQuizId) } : {}),
        ...(resolvedAibeIncluded ? { aibeIncluded: 'true' } : {}),
      },
    });

    const order = await PaymentOrder.create({
      userId: req.user!.id,
      provider: 'razorpay',
      purpose,
      planId: resolvedPlanId,
      aibeIncluded: resolvedAibeIncluded,
      quizId: resolvedQuizId,
      amount: amountPaise,
      currency: 'INR',
      razorpayOrderId: gatewayOrder.id,
      status: 'created',
      metadata: { description, receipt },
    });

    const { keyId } = getRazorpayCredentials();
    return res.status(201).json({
      success: true,
      orderId: String(order._id),
      razorpayOrderId: gatewayOrder.id,
      amount: amountPaise,
      currency: 'INR',
      keyId,
      description,
      prefill: {
        name: req.user!.name,
        email: req.user!.email,
      },
    });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Verify Razorpay checkout signature and fulfill order
 * POST /api/payments/verify
 * Rate limited to 30 attempts per 15 minutes per user
 */
router.post('/verify', authenticate, verifyRateLimiter, async (req: Request, res: Response): Promise<any> => {
  try {
    const {
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      razorpay_signature: razorpaySignature,
    } = req.body || {};

    if (
      typeof razorpayOrderId !== 'string'
      || typeof razorpayPaymentId !== 'string'
      || typeof razorpaySignature !== 'string'
      || !razorpayOrderId
      || !razorpayPaymentId
      || !razorpaySignature
    ) {
      return res.status(400).json({ error: 'Missing Razorpay payment verification fields' });
    }

    const existing = await PaymentOrder.findOne({ razorpayOrderId, userId: req.user!.id }).lean();
    if (!existing) {
      return res.status(404).json({ error: 'Payment order not found' });
    }

    if (!verifyRazorpayPaymentSignature(razorpayOrderId, razorpayPaymentId, razorpaySignature)) {
      await PaymentOrder.updateOne({ _id: existing._id, status: 'created' }, { $set: { status: 'failed' } });
      
      // Audit log failed verification attempt
      await AuditLog.create({
        action: 'payment_verification_failed',
        userId: req.user!.id,
        resourceType: 'payment_order',
        resourceId: String(existing._id),
        details: { reason: 'invalid_signature', orderId: razorpayOrderId },
        timestamp: new Date(),
      }).catch(() => {}); // Don't fail request if audit logging fails
      
      return res.status(400).json({ error: 'Invalid payment signature' });
    }

    const order = await fulfillPaymentOrder(razorpayOrderId, razorpayPaymentId, razorpaySignature);
    const updatedUser = await User.findById(req.user!.id).select('subscription purchasedQuizIds').lean();

    // Audit log successful payment
    await AuditLog.create({
      action: 'payment_fulfilled',
      userId: req.user!.id,
      resourceType: 'payment_order',
      resourceId: String(existing._id),
      details: {
        orderId: razorpayOrderId,
        paymentId: razorpayPaymentId,
        amount: existing.amount,
        currency: existing.currency,
        purpose: existing.purpose,
        ...(existing.planId && { planId: existing.planId }),
      },
      timestamp: new Date(),
    }).catch(() => {}); // Don't fail request if audit logging fails

    return res.json({
      success: true,
      order,
      subscription: updatedUser?.subscription || { plan: 'free', status: 'inactive' },
      purchasedQuizIds: (updatedUser?.purchasedQuizIds || []).map((id) => String(id)),
    });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Get current user's payment history
 * GET /api/payments/history
 */
router.get('/history', authenticate, async (req: Request, res: Response): Promise<any> => {
  try {
    const { offset, pageSize } = parsePagination(req.query.skip, req.query.limit, 20, 100);
    const query = { userId: req.user!.id };
    const [orders, total] = await Promise.all([
      PaymentOrder.find(query).sort({ createdAt: -1 }).skip(offset).limit(pageSize).lean(),
      PaymentOrder.countDocuments(query),
    ]);
    return res.json({ success: true, orders, total });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Razorpay Webhook (server-to-server confirmation)
 * POST /api/payments/webhook
 * ACKs immediately to prevent timeout, then processes async
 */
router.post('/webhook', async (req: Request, res: Response): Promise<any> => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';
    const signature = req.header('x-razorpay-signature') || '';
    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;

    if (!webhookSecret || !rawBody || !verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret)) {
      return res.status(400).json({ error: 'Invalid webhook signature' });
    }

    const event = req.body?.event;
    const paymentEntity = req.body?.payload?.payment?.entity;
    const razorpayOrderId = paymentEntity?.order_id;
    const razorpayPaymentId = paymentEntity?.id;

    // ACK immediately to prevent Razorpay timeout
    res.json({ received: true });

    // Process fulfillment asynchronously with retry logic
    if (event === 'payment.captured' && typeof razorpayOrderId === 'string' && typeof razorpayPaymentId === 'string') {
      (async () => {
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            await fulfillPaymentOrder(razorpayOrderId, razorpayPaymentId);
            
            // Log successful webhook fulfillment
            const order = await PaymentOrder.findOne({ razorpayOrderId }).lean();
            if (order) {
              await AuditLog.create({
                action: 'payment_webhook_fulfilled',
                userId: order.userId,
                resourceType: 'payment_order',
                resourceId: String(order._id),
                details: { orderId: razorpayOrderId, paymentId: razorpayPaymentId, event },
                timestamp: new Date(),
              }).catch(() => {});
            }
            break; // Success, exit retry loop
          } catch (retryError) {
            if (attempt === 3) {
              // Final attempt failed, log error
              console.error(`[Webhook] Final fulfillment attempt failed for order ${razorpayOrderId}:`, retryError);
              await AuditLog.create({
                action: 'payment_webhook_fulfillment_failed',
                userId: 'system',
                resourceType: 'payment_order',
                details: { orderId: razorpayOrderId, error: String(retryError), attempts: 3 },
                timestamp: new Date(),
              }).catch(() => {});
            } else {
              // Retry after exponential backoff
              await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
            }
          }
        }
      })();
    } else if (event === 'payment.failed' && typeof razorpayOrderId === 'string') {
      (async () => {
        try {
          await PaymentOrder.updateOne({ razorpayOrderId, status: 'created' }, { $set: { status: 'failed' } });
          const order = await PaymentOrder.findOne({ razorpayOrderId }).lean();
          if (order) {
            await AuditLog.create({
              action: 'payment_failed_webhook',
              userId: order.userId,
              resourceType: 'payment_order',
              resourceId: String(order._id),
              details: { orderId: razorpayOrderId, event },
              timestamp: new Date(),
            }).catch(() => {});
          }
        } catch (error) {
          console.error(`[Webhook] Failed to process payment.failed event:`, error);
        }
      })();
    }
  } catch (error) {
    console.error('[Webhook] Error:', error);
    res.json({ received: true }); // Still ACK to prevent retry storm
  }
});

export default router;
