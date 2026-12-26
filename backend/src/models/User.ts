import bcrypt from 'bcryptjs';
import mongoose, { Document, Schema } from 'mongoose';
import { AnswerLanguage } from '../config/languages';

export type UserRole = string;

export interface IUserSubscription {
  plan: 'free' | 'monthly' | 'semester' | 'annual' | 'llb_3year';
  status: 'inactive' | 'active' | 'expired';
  validUntil?: Date;
  lastPaymentOrderId?: mongoose.Types.ObjectId;
}

export interface IUserAibeAccess {
  status: 'inactive' | 'active' | 'expired';
  validUntil?: Date;
  lastPaymentOrderId?: mongoose.Types.ObjectId;
}

export interface IUser extends Document {
  name: string;
  email: string;
  mobileNumber: string;
  passwordHash?: string;
  authProviders?: Array<{ provider: 'google'; providerUserId: string }>;
  profileComplete: boolean;
  role: UserRole;
  active: boolean;
  verified: boolean;
  university: string;
  llbSemester: number;
  examLanguage: AnswerLanguage;
  subscription?: IUserSubscription;
  aibeAccess?: IUserAibeAccess;
  purchasedQuizIds?: mongoose.Types.ObjectId[];
  lastLoginAt?: Date;
  loginFailureCount: number;
  lockedUntil?: Date;
  passwordResetTokenHash?: string;
  passwordResetExpiresAt?: Date;
  emailVerificationTokenHash?: string;
  emailVerificationExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(password: string): Promise<boolean>;
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    mobileNumber: {
      type: String,
      trim: true,
      maxlength: 20,
      default: '',
    },
    passwordHash: {
      type: String,
      select: false,
    },
    authProviders: [{
      provider: { type: String, enum: ['google'], required: true },
      providerUserId: { type: String, required: true },
    }],
    profileComplete: { type: Boolean, default: false, index: true },
    role: { type: String, required: true, trim: true, lowercase: true, match: /^[a-z0-9][a-z0-9_-]{1,79}$/, default: 'student', index: true },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
    verified: {
      type: Boolean,
      default: false,
    },
    university: { type: String, trim: true, maxlength: 160, default: '' },
    llbSemester: { type: Number, min: 1, max: 6, default: 1 },
    examLanguage: { type: String, enum: ['en', 'gu', 'mr', 'hi', 'ta', 'te', 'or', 'kn'], default: 'en' },
    subscription: {
      plan: { type: String, enum: ['free', 'monthly', 'semester', 'annual', 'llb_3year'], default: 'free' },
      status: { type: String, enum: ['inactive', 'active', 'expired'], default: 'inactive' },
      validUntil: Date,
      lastPaymentOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'PaymentOrder' },
    },
    aibeAccess: {
      status: { type: String, enum: ['inactive', 'active', 'expired'], default: 'inactive' },
      validUntil: Date,
      lastPaymentOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'PaymentOrder' },
    },
    purchasedQuizIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Quiz' }],
    lastLoginAt: Date,
    loginFailureCount: {
      type: Number,
      default: 0,
      select: false,
    },
    lockedUntil: {
      type: Date,
      select: false,
    },
    passwordResetTokenHash: {
      type: String,
      select: false,
    },
    passwordResetExpiresAt: {
      type: Date,
      select: false,
    },
    emailVerificationTokenHash: {
      type: String,
      select: false,
    },
    emailVerificationExpiresAt: {
      type: Date,
      select: false,
    },
  },
  { timestamps: true }
);

UserSchema.pre('save', async function savePassword(next) {
  if (!this.isModified('passwordHash')) {
    next();
    return;
  }

  try {
    this.passwordHash = await bcrypt.hash(this.passwordHash || '', 12);
    next();
  } catch (error) {
    next(error as Error);
  }
});

UserSchema.methods.comparePassword = function comparePassword(password: string) {
  return bcrypt.compare(password, this.passwordHash);
};

UserSchema.set('toJSON', {
  transform: (_document, returned) => {
    const sanitized = returned as unknown as Record<string, unknown>;
    delete sanitized.passwordHash;
    delete sanitized.__v;
    return sanitized;
  },
});

export const User = mongoose.model<IUser>('User', UserSchema);
