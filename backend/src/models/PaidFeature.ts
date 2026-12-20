import mongoose, { Document, Schema } from 'mongoose';

export interface IPaidFeature extends Document {
  key: string;
  name: string;
  description: string;
  enabled: boolean;
  requiresPayment: boolean;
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
    requiresPayment: { type: Boolean, default: true },
    allowedRoles: { type: [String], default: ['admin', 'instructor', 'student'] },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const PaidFeature = mongoose.model<IPaidFeature>('PaidFeature', PaidFeatureSchema);
