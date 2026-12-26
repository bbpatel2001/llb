import { Request } from 'express';
import { FeatureAccessMode, PaidFeature } from '../models/PaidFeature';
import { DEFAULT_ROLES, Role } from '../models/Role';

export async function ensureDefaultRoles() {
  await Promise.all(DEFAULT_ROLES.map((role) => Role.updateOne({ key: role.key }, { $setOnInsert: role }, { upsert: true })));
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

export async function getFeatureConfig(key: string) {
  const saved = await PaidFeature.findOne({ key }).lean();
  return saved || { key, name: key, description: '', enabled: false, accessRules: [], requiresPayment: true, allowedRoles: [], sortOrder: 999 };
}

export async function canAccessFeature(req: Request, key: string): Promise<{ allowed: boolean; reason?: 'feature_disabled' | 'payment_required' | 'preview'; feature: Awaited<ReturnType<typeof getFeatureConfig>>; access: FeatureAccessMode }> {
  const feature = await getFeatureConfig(key);
  const access = (feature.accessRules || []).find((rule) => rule.role === req.user?.role)?.access || 'denied';
  if (!feature.enabled) return { allowed: false, reason: 'feature_disabled', feature, access };
  if (access === 'free') return { allowed: true, feature, access };
  if (access === 'paid' && hasActiveSubscription(req.user)) return { allowed: true, feature, access };
  return { allowed: false, reason: access === 'preview' ? 'preview' : 'payment_required', feature, access };
}
