import { Request } from 'express';
import { PaidFeature } from '../models/PaidFeature';
import { DEFAULT_ROLES, Role } from '../models/Role';
import { isDemoUser, isPrivileged } from '../middleware/auth';

export const DEFAULT_PAID_FEATURES = [
  { key: 'question-papers', name: 'Question papers', description: 'Semester question papers and their questions.', enabled: true, requiresPayment: true, allowedRoles: ['admin', 'instructor', 'student'], sortOrder: 10 },
  { key: 'question-bank', name: 'Question bank', description: 'The searchable semester question bank.', enabled: true, requiresPayment: true, allowedRoles: ['admin', 'instructor', 'student'], sortOrder: 20 },
  { key: 'answers', name: 'Question answers', description: 'Prepared and generated answers for questions.', enabled: true, requiresPayment: true, allowedRoles: ['admin', 'instructor', 'student'], sortOrder: 30 },
  { key: 'mock-tests', name: 'Mock and practice tests', description: 'Mock exams, quizzes, and practice tests.', enabled: true, requiresPayment: true, allowedRoles: ['admin', 'instructor', 'student'], sortOrder: 40 },
  { key: 'flashcards', name: 'Flashcards', description: 'Semester-based flashcard decks.', enabled: true, requiresPayment: true, allowedRoles: ['admin', 'instructor', 'student'], sortOrder: 50 },
  { key: 'text-to-speech', name: 'Text to speech', description: 'Read questions and answers aloud in the selected language.', enabled: true, requiresPayment: true, allowedRoles: ['admin', 'instructor', 'student'], sortOrder: 60 },
] as const;

export async function ensureDefaultRoles() {
  await Promise.all(DEFAULT_ROLES.map((role) => Role.updateOne({ key: role.key }, { $setOnInsert: role }, { upsert: true })));
}

export async function roleHasPermission(roleKey: string, permission: string): Promise<boolean> {
  await ensureDefaultRoles();
  const role = await Role.findOne({ key: roleKey, active: true }).select('permissions').lean();
  return Boolean(role?.permissions.includes(permission as any));
}

export function isPaidFeatureEnforcementEnabled(): boolean {
  return process.env.PAID_FEATURES_ENFORCED === 'true'
    || (process.env.RAZORPAY_KEY_ID?.startsWith('rzp_live_') === true && Boolean(process.env.RAZORPAY_KEY_SECRET));
}

export function hasActiveSubscription(user: { role?: string; subscription?: { status?: string; validUntil?: Date | string } } | undefined): boolean {
  if (!user) return false;
  if (isPrivileged(user as any)) return true;
  return user.subscription?.status === 'active'
    && Boolean(user.subscription.validUntil)
    && new Date(user.subscription.validUntil as Date | string) > new Date();
}

export async function getFeatureConfig(key: string) {
  const saved = await PaidFeature.findOne({ key }).lean();
  return saved || DEFAULT_PAID_FEATURES.find((feature) => feature.key === key) || {
    key,
    name: key,
    description: '',
    enabled: true,
    requiresPayment: true,
    allowedRoles: ['admin', 'instructor', 'student'],
    sortOrder: 999,
  };
}

export async function canAccessFeature(req: Request, key: string): Promise<{ allowed: boolean; reason?: 'feature_disabled' | 'payment_required'; feature: Awaited<ReturnType<typeof getFeatureConfig>> }> {
  const feature = await getFeatureConfig(key);
  if (isDemoUser(req.user) && !['question-bank', 'answers'].includes(key)) {
    return { allowed: false, reason: 'payment_required', feature };
  }
  if (!isPaidFeatureEnforcementEnabled()) return { allowed: true, feature };
  if (isPrivileged(req.user)) return { allowed: true, feature };
  if (!(feature.allowedRoles as readonly string[]).includes(req.user?.role || '')) return { allowed: false, reason: 'payment_required', feature };
  if (!feature.enabled) return { allowed: false, reason: 'feature_disabled', feature };
  if (!feature.requiresPayment || hasActiveSubscription(req.user)) return { allowed: true, feature };
  return { allowed: false, reason: 'payment_required', feature };
}
