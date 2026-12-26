import mongoose, { Document, Schema } from 'mongoose';

export const ROLE_PERMISSIONS = [
  'manage_users',
  'manage_roles',
  'manage_paid_features',
  'manage_content',
  'review_content',
  'access_paid_features',
] as const;

export type RolePermission = typeof ROLE_PERMISSIONS[number];

export interface IRole extends Document {
  key: string;
  name: string;
  description: string;
  permissions: RolePermission[];
  system: boolean;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const DEFAULT_ROLES: Array<Omit<IRole, keyof Document | 'createdAt' | 'updatedAt'>> = [
  { key: 'admin', name: 'Administrator', description: 'Full platform access.', permissions: [...ROLE_PERMISSIONS], system: true, active: true },
  { key: 'instructor', name: 'Instructor', description: 'Academic content and full study access.', permissions: ['manage_content', 'review_content', 'access_paid_features'], system: true, active: true },
  { key: 'student', name: 'Student', description: 'Paid study access based on subscription.', permissions: ['access_paid_features'], system: true, active: true },
  { key: 'demo', name: 'Demo User', description: 'Can view only IMP-Dec-26 questions and answers.', permissions: [], system: true, active: true },
  { key: 'content_manager', name: 'Content Manager', description: 'Create and maintain academic content.', permissions: ['manage_content'], system: false, active: true },
  { key: 'feature_manager', name: 'Paid Feature Manager', description: 'Manage paid feature definitions and role access.', permissions: ['manage_paid_features'], system: false, active: true },
];

const RoleSchema = new Schema<IRole>({
  key: { type: String, required: true, unique: true, trim: true, lowercase: true, match: /^[a-z0-9][a-z0-9_-]{1,79}$/ },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, default: '', trim: true, maxlength: 500 },
  permissions: [{ type: String, enum: ROLE_PERMISSIONS }],
  system: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
}, { timestamps: true });

export const Role = mongoose.model<IRole>('Role', RoleSchema);
