import mongoose, { Document, Schema } from 'mongoose';

export const FEATURE_ACCESS_MODES = ['denied', 'free', 'paid', 'preview'] as const;
export type FeatureAccessMode = typeof FEATURE_ACCESS_MODES[number];

export interface IPaidFeatureAccessRule {
  role: string;
  access: FeatureAccessMode;
  /** Maximum number of items accessible when access === 'preview' (e.g., 1 answer, 2 papers, 2 AIBE questions). */
  previewLimit?: number;
}

export interface IPaidFeature extends Document {
  key: string;
  name: string;
  description: string;
  enabled: boolean;
  accessRules: IPaidFeatureAccessRule[];
  /** @deprecated retained only for migration compatibility */
  requiresPayment: boolean;
  /** @deprecated retained only for migration compatibility */
  allowedRoles: string[];
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const PaidFeatureSchema = new Schema<IPaidFeature>(
  {
    key: { type: String, required: true, unique: true, trim: true, lowercase: true, match: /^[a-z0-9][a-z0-9_-]{1,79}$/ },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 500 },
    enabled: { type: Boolean, default: true },
    accessRules: [{
      role: { type: String, required: true, trim: true, lowercase: true },
      access: { type: String, enum: FEATURE_ACCESS_MODES, required: true },
      previewLimit: { type: Number, min: 1, max: 100 },
    }],
    requiresPayment: { type: Boolean, default: true },
    allowedRoles: { type: [String], default: ['admin', 'instructor', 'student'] },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const PaidFeature = mongoose.model<IPaidFeature>('PaidFeature', PaidFeatureSchema);
