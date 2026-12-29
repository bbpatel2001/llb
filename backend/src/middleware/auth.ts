import jwt from 'jsonwebtoken';
import { NextFunction, Request, RequestHandler, Response } from 'express';
import { User, UserRole } from '../models/User';
import { AnswerLanguage } from '../config/languages';

export interface AuthenticatedUser {
  id: string;
  _id?: string;
  name: string;
  email: string;
  role: UserRole;
  university: string;
  llbSemester: number;
  examLanguage: AnswerLanguage;
  subscription?: { plan: string; status: string; validUntil?: Date };
  aibeAccess?: { status: string; validUntil?: Date };
  purchasedQuizIds?: string[];
  profileComplete: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret === 'change_this_to_secure_random_string') {
    throw new Error('JWT_SECRET is not configured securely');
  }
  return secret;
}

export function createAccessToken(user: AuthenticatedUser): string {
  const expiresIn = (process.env.JWT_EXPIRE || '7d') as jwt.SignOptions['expiresIn'];
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    jwtSecret(),
    { expiresIn }
  );
}

export const authenticate: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authorization = req.header('authorization');
    const token = authorization?.startsWith('Bearer ')
      ? authorization.slice('Bearer '.length).trim()
      : undefined;

    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const decoded = jwt.verify(token, jwtSecret());
    if (typeof decoded !== 'object' || !decoded.sub || typeof decoded.sub !== 'string') {
      res.status(401).json({ error: 'Invalid authentication token' });
      return;
    }

    const user = await User.findById(decoded.sub).select('_id name email role active university llbSemester examLanguage subscription aibeAccess purchasedQuizIds profileComplete mobileNumber').lean();
    if (!user || !user.active) {
      res.status(401).json({ error: 'User account is unavailable' });
      return;
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      university: user.university || '',
      llbSemester: user.llbSemester || 1,
      examLanguage: user.examLanguage || 'en',
      subscription: user.subscription ? { plan: user.subscription.plan, status: user.subscription.status, validUntil: user.subscription.validUntil } : undefined,
      aibeAccess: user.aibeAccess ? { status: user.aibeAccess.status, validUntil: user.aibeAccess.validUntil } : undefined,
      purchasedQuizIds: (user.purchasedQuizIds || []).map((id) => String(id)),
      profileComplete: Boolean(user.profileComplete || (user.mobileNumber && user.university && user.llbSemester)),
    };
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({ error: 'Authentication token expired' });
      return;
    }
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({ error: 'Invalid authentication token' });
      return;
    }
    next(error);
  }
};

export function requireRole(...roles: UserRole[]): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }
    next();
  };
}

export function isPrivileged(user: AuthenticatedUser | undefined): boolean {
  return user?.role === 'admin' || user?.role === 'instructor';
}

export function isDemoUser(user: AuthenticatedUser | undefined): boolean {
  return user?.role === 'demo';
}

export function demoQuestionScope(user: AuthenticatedUser | undefined): Record<string, unknown> {
  return isDemoUser(user) ? { tags: 'IMP-Dec-26' } : {};
}

export const requireDemoQuestionScope: RequestHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!isDemoUser(req.user)) return next();
    const questionId = typeof req.body?.questionId === 'string' ? req.body.questionId : '';
    const { Question } = await import('../models/Question');
    if (!questionId || !(await Question.exists({ _id: questionId, ...demoQuestionScope(req.user) }))) {
      return res.status(402).json({ error: 'A subscription is required for this question', code: 'PAYMENT_REQUIRED' });
    }
    return next();
  } catch (error) {
    return next(error);
  }
};

export function requirePaidFeature(featureKey: string): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Always allow admins and instructors
      if (isPrivileged(req.user)) return next();
      
      if (isDemoUser(req.user) && !['question-bank', 'answers'].includes(featureKey)) {
        return res.status(402).json({
          error: 'A subscription is required to access this feature',
          code: 'PAYMENT_REQUIRED',
          feature: featureKey,
        });
      }
      const { canAccessFeature } = await import('../services/featureAccessService');
      let access = await canAccessFeature(req, featureKey);
      if (featureKey === 'question-papers' && (!('_id' in access.feature) || !access.feature._id)) {
        access = await canAccessFeature(req, 'question-bank');
      }
      if (access.allowed) return next();
      return res.status(access.reason === 'payment_required' ? 402 : 403).json({
        error: access.reason === 'payment_required' ? 'An active subscription is required to access this feature' : 'This feature is currently unavailable',
        code: access.reason === 'payment_required' ? 'PAYMENT_REQUIRED' : 'FEATURE_DISABLED',
        feature: access.feature.key,
        featureName: access.feature.name,
      });
    } catch (error) {
      return next(error);
    }
  };
}

/** Student content is always scoped to the semester selected at registration/preferences. */
export function scopedSemester(req: Request, requested?: unknown): number | undefined {
  if (isDemoUser(req.user)) return undefined;
  if (isPrivileged(req.user)) {
    const value = Number(requested);
    return Number.isInteger(value) && value >= 1 && value <= 6 ? value : undefined;
  }
  return req.user?.llbSemester || 1;
}
