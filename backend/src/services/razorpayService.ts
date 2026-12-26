import axios from 'axios';
import crypto from 'node:crypto';
import { IPaymentOrder, PaymentOrder, SubscriptionPlanId } from '../models/PaymentOrder';
import { User } from '../models/User';

export const AIBE_ACCESS = {
  id: 'aibe' as const,
  name: 'AIBE Practice Access',
  description: 'AIBE mock tests, subject-wise practice, explanations, and question bank access.',
  priceInr: 400,
  amountPaise: 40000,
  durationDays: 365,
};

export interface SubscriptionPlanConfig {
  id: SubscriptionPlanId;
  name: string;
  description: string;
  priceInr: number;
  amountPaise: number;
  durationDays: number;
  features: string[];
}

export const SUBSCRIPTION_PLANS: Record<SubscriptionPlanId, SubscriptionPlanConfig> = {
  semester: {
    id: 'semester',
    name: 'Semester Pass',
    description: 'Complete exam preparation for one full 6-month LLB semester.',
    priceInr: 250,
    amountPaise: 25000,
    durationDays: 180,
    features: [
      'Unlimited paid practice tests & mock exams',
      'Full semester question bank & bilingual answers',
      'Priority access to new IMP & model answers',
    ],
  },
  annual: {
    id: 'annual',
    name: 'Annual Scholar',
    description: 'Year-round access across two semesters with maximum savings.',
    priceInr: 400,
    amountPaise: 40000,
    durationDays: 365,
    features: [
      'Everything in Semester Pass for 365 days',
      'Covers two full LLB semesters',
      'Flashcards, syllabi, and progress analytics',
    ],
  },
  llb_3year: {
    id: 'llb_3year',
    name: '3-Year LLB Complete',
    description: 'Full access for your entire 3-year LLB degree (all 6 semesters).',
    priceInr: 1100,
    amountPaise: 110000,
    durationDays: 1095,
    features: [
      'Complete 3-year LLB access (1,095 days)',
      'Covers all 6 semesters & all subjects',
      'Best value — pay once for your entire degree',
    ],
  },
};

export function getRazorpayCredentials(): { keyId: string; keySecret: string } {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  return { keyId, keySecret };
}

export function isRazorpayConfigured(): boolean {
  const { keyId, keySecret } = getRazorpayCredentials();
  return Boolean(keyId && keySecret);
}

export async function createRazorpayGatewayOrder(params: {
  amountPaise: number;
  currency?: 'INR';
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{ id: string; amount: number; currency: string; status: string }> {
  const { keyId, keySecret } = getRazorpayCredentials();
  if (!keyId || !keySecret) {
    throw new Error('Razorpay credentials are not configured on the server');
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const response = await axios.post(
    'https://api.razorpay.com/v1/orders',
    {
      amount: params.amountPaise,
      currency: params.currency || 'INR',
      receipt: params.receipt.slice(0, 40),
      notes: params.notes || {},
    },
    {
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      timeout: 10000,
    },
  );

  return response.data;
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

export function verifyRazorpayPaymentSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string,
): boolean {
  const { keySecret } = getRazorpayCredentials();
  if (!keySecret) return false;
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
  return timingSafeHexEqual(expected, razorpaySignature);
}

export function verifyRazorpayWebhookSignature(
  rawBody: Buffer | string,
  signature: string,
  webhookSecret: string,
): boolean {
  if (!webhookSecret || !signature) return false;
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');
  return timingSafeHexEqual(expected, signature);
}

export async function fulfillPaymentOrder(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature?: string,
): Promise<IPaymentOrder | null> {
  // Atomic transition from non-paid to paid prevents double-fulfillment if
  // both client verification and webhook arrive concurrently.
  const order = await PaymentOrder.findOneAndUpdate(
    { razorpayOrderId, status: { $ne: 'paid' } },
    {
      $set: {
        status: 'paid',
        razorpayPaymentId,
        ...(razorpaySignature ? { razorpaySignature } : {}),
        paidAt: new Date(),
      },
    },
    { new: true },
  );

  if (!order) {
    return PaymentOrder.findOne({ razorpayOrderId });
  }

  if (order.purpose === 'subscription' && order.planId) {
    const plan = SUBSCRIPTION_PLANS[order.planId];
    const user = await User.findById(order.userId).select('subscription aibeAccess');
    const now = new Date();
    const currentExpiry = user?.subscription?.status === 'active' && user.subscription.validUntil && user.subscription.validUntil > now
      ? user.subscription.validUntil
      : now;
    const validUntil = new Date(currentExpiry.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);

    await User.updateOne(
      { _id: order.userId },
      {
        $set: {
          subscription: {
            plan: order.planId,
            status: 'active',
            validUntil,
            lastPaymentOrderId: order._id,
          },
        },
      },
    );
    if (order.aibeIncluded) {
      const existing = user?.aibeAccess?.status === 'active' && user.aibeAccess.validUntil && user.aibeAccess.validUntil > now
        ? user.aibeAccess.validUntil
        : now;
      const aibeValidUntil = new Date(existing.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);
      await User.updateOne(
        { _id: order.userId },
        { $set: { aibeAccess: { status: 'active', validUntil: aibeValidUntil, lastPaymentOrderId: order._id } } },
      );
    }
  } else if (order.purpose === 'aibe') {
    const user = await User.findById(order.userId).select('aibeAccess');
    const now = new Date();
    const currentExpiry = user?.aibeAccess?.status === 'active' && user.aibeAccess.validUntil && user.aibeAccess.validUntil > now
      ? user.aibeAccess.validUntil
      : now;
    const validUntil = new Date(currentExpiry.getTime() + AIBE_ACCESS.durationDays * 24 * 60 * 60 * 1000);
    await User.updateOne(
      { _id: order.userId },
      { $set: { aibeAccess: { status: 'active', validUntil, lastPaymentOrderId: order._id } } },
    );
  } else if (order.purpose === 'quiz' && order.quizId) {
    await User.updateOne(
      { _id: order.userId },
      { $addToSet: { purchasedQuizIds: order.quizId } },
    );
  }

  return order;
}

export async function hasUserUnlockedQuiz(userId: string, quizId: string): Promise<boolean> {
  const user = await User.findById(userId).select('role subscription purchasedQuizIds').lean();
  if (!user) return false;
  if (user.role === 'admin' || user.role === 'instructor') return true;
  if (
    user.subscription?.status === 'active'
    && user.subscription.validUntil
    && new Date(user.subscription.validUntil) > new Date()
  ) {
    return true;
  }
  return Boolean(user.purchasedQuizIds?.some((id) => String(id) === String(quizId)));
}
