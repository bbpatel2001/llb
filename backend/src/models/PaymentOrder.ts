import mongoose, { Document, Schema } from 'mongoose';

export type PaymentPurpose = 'subscription' | 'aibe' | 'quiz';
export type SubscriptionPlanId = 'semester' | 'annual' | 'llb_3year';
export type PaymentOrderStatus = 'created' | 'paid' | 'failed' | 'refunded';

export interface IPaymentOrder extends Document {
  userId: mongoose.Types.ObjectId;
  provider: 'razorpay';
  purpose: PaymentPurpose;
  planId?: SubscriptionPlanId;
  aibeIncluded?: boolean;
  quizId?: mongoose.Types.ObjectId;
  amount: number; // Amount in paise (100 paise = 1 INR)
  currency: 'INR';
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  status: PaymentOrderStatus;
  paidAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentOrderSchema = new Schema<IPaymentOrder>(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    provider: {
      type: String,
      enum: ['razorpay'],
      default: 'razorpay',
    },
    purpose: {
      type: String,
      enum: ['subscription', 'aibe', 'quiz'],
      required: true,
      index: true,
    },
    planId: {
      type: String,
      enum: ['monthly', 'semester', 'annual', 'llb_3year'],
    },
    aibeIncluded: { type: Boolean, default: false },
    quizId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 100,
    },
    currency: {
      type: String,
      enum: ['INR'],
      default: 'INR',
    },
    razorpayOrderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    razorpayPaymentId: {
      type: String,
      index: true,
    },
    razorpaySignature: String,
    status: {
      type: String,
      enum: ['created', 'paid', 'failed', 'refunded'],
      default: 'created',
      index: true,
    },
    paidAt: Date,
    metadata: {
      type: Schema.Types.Mixed,
    },
  },
  { timestamps: true }
);

PaymentOrderSchema.index({ userId: 1, createdAt: -1 });

export const PaymentOrder = mongoose.model<IPaymentOrder>('PaymentOrder', PaymentOrderSchema);
