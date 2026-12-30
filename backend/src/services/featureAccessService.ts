import { Request } from 'express';
import { FeatureAccessMode, PaidFeature } from '../models/PaidFeature';
import { DEFAULT_ROLES, Role } from '../models/Role';

const DEFAULT_PAID_FEATURES = [
  {
    key: 'aibe-practice',
    name: 'AIBE Practice',
    description: 'AIBE mock tests and subject-wise practice (controlled via Paid Features).',
    enabled: true,
    sortOrder: 40,
    accessRules: [
      { role: 'admin', access: 'free' as const },
      { role: 'instructor', access: 'free' as const },
      { role: 'student', access: 'free' as const },
    ],
  },
];

export async function ensureDefaultRoles() {
  await Promise.all(DEFAULT_ROLES.map((role) => Role.updateOne({ key: role.key }, { $setOnInsert: role }, { upsert: true })));
}

export async function ensureDefaultPaidFeatures() {
  await Promise.all(
    DEFAULT_PAID_FEATURES.map((feature) =>
      PaidFeature.updateOne({ key: feature.key }, { $setOnInsert: feature }, { upsert: true }),
    ),
  );
}

export async function roleHasPermission(roleKey: string, permission: string): Promise<boolean> {
  await ensureDefaultRoles();
  const role = await Role.findOne({ key: roleKey, active: true }).select('permissions').lean();
  return Boolean(role?.permissions.includes(permission as any));
}

export function isPaidFeatureEnforcementEnabled(): boolean {
  return true;
}

export function hasActiveSubscription(user: { role?: string; subscription?: { status?: string; validUntil?: Date | string } } | undefined): boolean {
  if (!user) return false;
  return user.subscription?.status === 'active'
    && Boolean(user.subscription.validUntil)
    && new Date(user.subscription.validUntil as Date | string) > new Date();
}

export function isPrivilegedRole(role?: string): boolean {
  return role === 'admin' || role === 'instructor';
}

export async function getFeatureConfig(key: string) {
  let saved = await PaidFeature.findOne({ key }).lean();
  if (!saved) {
    const defaultFeature = DEFAULT_PAID_FEATURES.find((f) => f.key === key);
    if (defaultFeature) {
      await PaidFeature.updateOne({ key }, { $setOnInsert: defaultFeature }, { upsert: true });
      saved = await PaidFeature.findOne({ key }).lean();
    }
  }
  return saved || {
    key,
    name: key,
    description: '',
    enabled: false,
    accessRules: [],
    requiresPayment: true,
    allowedRoles: [],
    sortOrder: 999,
  };
}

export interface FeatureAccessResult {
  allowed: boolean;
  reason?: 'feature_disabled' | 'payment_required' | 'preview';
  isPreview: boolean;
  previewLimit?: number;
  feature: Awaited<ReturnType<typeof getFeatureConfig>>;
  access: FeatureAccessMode;
}

export async function canAccessFeature(req: Request, key: string): Promise<FeatureAccessResult> {
  const feature = await getFeatureConfig(key);

  // Admins and instructors have unrestricted access to all features.
  if (isPrivilegedRole(req.user?.role)) {
    return { allowed: true, isPreview: false, feature, access: 'free' };
  }

  const rule = (feature.accessRules || []).find((r) => r.role === req.user?.role);
  const access: FeatureAccessMode = rule?.access || 'denied';

  if (!feature.enabled) {
    return { allowed: false, reason: 'feature_disabled', isPreview: false, feature, access };
  }

  if (access === 'free') {
    return { allowed: true, isPreview: false, feature, access };
  }

  // Paid students (active subscription) get full access for their current semester.
  if (hasActiveSubscription(req.user) && (access === 'paid' || access === 'preview')) {
    return { allowed: true, isPreview: false, feature, access };
  }

  if (access === 'preview') {
    const previewLimit = typeof rule?.previewLimit === 'number' && rule.previewLimit >= 1 ? Math.floor(rule.previewLimit) : 1;
    return { allowed: true, reason: 'preview', isPreview: true, previewLimit, feature, access };
  }

  return { allowed: false, reason: 'payment_required', isPreview: false, feature, access };
}
