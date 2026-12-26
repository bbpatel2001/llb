import { Router, Request, Response } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import { IUser, User } from '../models/User';
import { authenticate, createAccessToken } from '../middleware/auth';
import { sendServerError } from '../middleware/security';
import { sendPasswordResetEmail, sendVerificationEmail } from '../services/emailService';
import { verifyTurnstile } from '../middleware/turnstile';
import { isAnswerLanguage } from '../config/languages';

const router = Router();

function publicUser(user: Pick<IUser, '_id' | 'name' | 'email' | 'mobileNumber' | 'role' | 'verified' | 'university' | 'llbSemester' | 'examLanguage' | 'subscription' | 'aibeAccess' | 'purchasedQuizIds' | 'profileComplete'>) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    mobileNumber: user.mobileNumber || '',
    role: user.role,
    verified: user.verified,
    university: user.university,
    llbSemester: user.llbSemester,
    examLanguage: user.examLanguage || 'en',
    subscription: user.subscription || { plan: 'free', status: 'inactive' },
    aibeAccess: user.aibeAccess || { status: 'inactive' },
    purchasedQuizIds: (user.purchasedQuizIds || []).map((id) => id.toString()),
    profileComplete: Boolean(user.profileComplete || (user.mobileNumber && user.university && user.llbSemester)),
  };
}

function validEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validMobileNumber(mobileNumber: string): boolean {
  const digits = mobileNumber.replace(/[\s\-()+]/g, '');
  return /^\d{10,15}$/.test(digits);
}

function validPassword(password: string): boolean {
  return typeof password === 'string' && password.length >= 8 && password.length <= 128;
}

function hashResetToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function getAppUrl(): string {
  return (process.env.APP_URL || process.env.CORS_ORIGIN || 'http://localhost:6001').replace(/\/$/, '');
}

router.post('/register', async (req: Request, res: Response): Promise<any> => {
  try {
    if (!(await verifyTurnstile(req, req.body.turnstileToken))) return res.status(400).json({ error: 'CAPTCHA verification failed' });
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const mobileNumber = typeof req.body.mobileNumber === 'string' ? req.body.mobileNumber.trim() : '';
    const password = req.body.password;
    const university = typeof req.body.university === 'string' ? req.body.university.trim() : '';
    const llbSemester = Number(req.body.llbSemester);
    const examLanguage = req.body.examLanguage || 'en';

    if (name.length < 2 || name.length > 120) {
      return res.status(400).json({ error: 'Name must be between 2 and 120 characters' });
    }
    if (!validEmail(email)) {
      return res.status(400).json({ error: 'A valid email is required' });
    }
    if (!validMobileNumber(mobileNumber)) {
      return res.status(400).json({ error: 'A valid mobile number (10 to 15 digits) is required' });
    }
    if (!validPassword(password)) {
      return res.status(400).json({ error: 'Password must be between 8 and 128 characters' });
    }
    if (university.length < 2 || university.length > 160) return res.status(400).json({ error: 'University name must be between 2 and 160 characters' });
    if (!Number.isInteger(llbSemester) || llbSemester < 1 || llbSemester > 6) return res.status(400).json({ error: 'LLB semester must be between 1 and 6' });
    if (!isAnswerLanguage(examLanguage)) return res.status(400).json({ error: 'Please select a valid exam language' });

    const existing = await User.findOne({ email }).select('_id').lean();
    if (existing) return res.status(409).json({ error: 'An account with this email already exists' });

    const verificationToken = randomBytes(32).toString('hex');
    const verificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    // Public registration creates an inactive, unverified student until email verification completes.
    await User.create({
      name,
      email,
      mobileNumber,
      passwordHash: password,
      role: 'student',
      active: false,
      verified: false,
      university,
      llbSemester,
      examLanguage,
      profileComplete: true,
      emailVerificationTokenHash: hashResetToken(verificationToken),
      emailVerificationExpiresAt: verificationExpiresAt,
    });

    try {
      await sendVerificationEmail({
        to: email,
        name,
        verifyUrl: `${getAppUrl()}/verify-email?token=${verificationToken}`,
      });
    } catch (emailError) {
      console.error('Failed to send verification email:', emailError);
    }

    return res.status(201).json({
      requiresVerification: true,
      message: 'Account created. Please check your email to verify and activate your account.',
    });
  } catch (error) {
    return sendServerError(res, error);
  }
});

router.post('/verify-email', async (req: Request, res: Response): Promise<any> => {
  const token = typeof req.body.token === 'string' ? req.body.token.trim() : '';
  if (!token) return res.status(400).json({ error: 'A verification token is required' });

  try {
    const user = await User.findOne({ emailVerificationTokenHash: hashResetToken(token) })
      .select('+emailVerificationTokenHash +emailVerificationExpiresAt');
    if (!user || !user.emailVerificationExpiresAt || user.emailVerificationExpiresAt <= new Date()) {
      return res.status(400).json({ error: 'This verification link is invalid or expired' });
    }

    user.verified = true;
    user.active = true;
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationExpiresAt = undefined;
    await user.save();

    return res.json({ message: 'Email verified successfully. Your account is now active.' });
  } catch (error) {
    return sendServerError(res, error);
  }
});

router.post('/resend-verification', async (req: Request, res: Response): Promise<any> => {
  if (!(await verifyTurnstile(req, req.body.turnstileToken))) return res.status(400).json({ error: 'CAPTCHA verification failed' });
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const genericResponse = { message: 'If an unverified account exists for that email, a new verification link has been sent.' };
  if (!validEmail(email)) return res.json(genericResponse);

  try {
    const user = await User.findOne({ email }).select('+emailVerificationTokenHash +emailVerificationExpiresAt');
    if (!user || user.verified) return res.json(genericResponse);

    const verificationToken = randomBytes(32).toString('hex');
    user.emailVerificationTokenHash = hashResetToken(verificationToken);
    user.emailVerificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      verifyUrl: `${getAppUrl()}/verify-email?token=${verificationToken}`,
    });
    return res.json(genericResponse);
  } catch (error) {
    return res.json(genericResponse);
  }
});

router.post('/login', async (req: Request, res: Response): Promise<any> => {
  try {
    if (!(await verifyTurnstile(req, req.body.turnstileToken))) return res.status(400).json({ error: 'CAPTCHA verification failed' });
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body.password;

    if (!validEmail(email) || typeof password !== 'string') {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = await User.findOne({ email }).select('+passwordHash +loginFailureCount +lockedUntil');
    if (user?.lockedUntil && user.lockedUntil > new Date()) {
      return res.status(429).json({ error: 'Too many failed attempts. Try again later.' });
    }

    if (!user || !(await user.comparePassword(password))) {
      if (user && user.active) {
        user.loginFailureCount = (user.loginFailureCount || 0) + 1;
        if (user.loginFailureCount >= 5) {
          user.lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
          user.loginFailureCount = 0;
        }
        await user.save();
      }
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (!user.verified && !user.active) {
      return res.status(403).json({
        error: 'Please verify your email address to activate your account before signing in.',
        code: 'EMAIL_NOT_VERIFIED',
      });
    }

    if (!user.active) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    user.loginFailureCount = 0;
    user.lockedUntil = undefined;
    user.lastLoginAt = new Date();
    await user.save();

    const responseUser = publicUser(user);
    return res.json({ user: responseUser, token: createAccessToken(responseUser) });
  } catch (error) {
    return sendServerError(res, error);
  }
});

router.post('/social/google', async (req: Request, res: Response): Promise<any> => {
  try {
    const idToken = typeof req.body.idToken === 'string' ? req.body.idToken : '';
    if (process.env.ENABLE_GOOGLE_LOGIN !== 'true') return res.status(404).json({ error: 'Google sign-in is disabled' });
    if (!idToken || !process.env.GOOGLE_CLIENT_ID) return res.status(503).json({ error: 'Google sign-in is not configured' });
    const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
    if (!response.ok) return res.status(401).json({ error: 'Invalid Google sign-in token' });
    const payload = await response.json() as { aud?: string; sub?: string; email?: string; email_verified?: string; name?: string };
    if (payload.aud !== process.env.GOOGLE_CLIENT_ID || !payload.sub || !payload.email || payload.email_verified !== 'true') {
      return res.status(401).json({ error: 'Google account could not be verified' });
    }
    return completeSocialLogin(res, 'google', payload.sub, payload.email, payload.name || payload.email.split('@')[0]);
  } catch (error) {
    return sendServerError(res, error);
  }
});

async function completeSocialLogin(res: Response, provider: 'google', providerUserId: string, email: string, name: string): Promise<any> {
  const normalizedEmail = email.trim().toLowerCase();
  let user: IUser | null = await User.findOne({ authProviders: { $elemMatch: { provider, providerUserId } } }).select('+passwordHash') as unknown as IUser | null;
  if (!user) {
    user = await User.findOne({ email: normalizedEmail }).select('+passwordHash') as unknown as IUser | null;
    if (user) return res.status(409).json({ error: 'An account already exists with this email. Sign in with your password first, then link this social account.' });
    user = await User.create({
      name: name.trim().slice(0, 120) || 'Student',
      email: normalizedEmail,
      mobileNumber: '',
      role: 'student',
      active: true,
      verified: true,
      university: '',
      llbSemester: undefined,
      profileComplete: false,
      authProviders: [{ provider, providerUserId }],
    });
  }
  user.lastLoginAt = new Date();
  await user.save();
  const responseUser = publicUser(user);
  return res.json({ user: responseUser, token: createAccessToken(responseUser) });
}

router.post('/forgot-password', async (req: Request, res: Response): Promise<any> => {
  if (!(await verifyTurnstile(req, req.body.turnstileToken))) return res.status(400).json({ error: 'CAPTCHA verification failed' });
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const genericResponse = { message: 'If an account exists for that email, a password reset link has been sent.' };
  if (!validEmail(email)) return res.json(genericResponse);

  try {
    const user = await User.findOne({ email }).select('+passwordResetTokenHash +passwordResetExpiresAt');
    if (!user || !user.active) return res.json(genericResponse);

    const token = randomBytes(32).toString('hex');
    user.passwordResetTokenHash = hashResetToken(token);
    user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    const appUrl = (process.env.APP_URL || process.env.CORS_ORIGIN || 'http://localhost:6001').replace(/\/$/, '');
    await sendPasswordResetEmail({ to: user.email, name: user.name, resetUrl: `${appUrl}/reset-password?token=${token}` });
    return res.json(genericResponse);
  } catch (error) {
    return res.json(genericResponse);
  }
});

router.post('/reset-password', async (req: Request, res: Response): Promise<any> => {
  const token = typeof req.body.token === 'string' ? req.body.token.trim() : '';
  const password = req.body.password;
  if (!token || !validPassword(password)) return res.status(400).json({ error: 'A valid reset token and password are required' });

  try {
    const user = await User.findOne({ passwordResetTokenHash: hashResetToken(token) }).select('+passwordResetTokenHash +passwordResetExpiresAt +loginFailureCount');
    if (!user || !user.active || !user.passwordResetExpiresAt || user.passwordResetExpiresAt <= new Date()) {
      return res.status(400).json({ error: 'This password reset link is invalid or expired' });
    }

    user.passwordHash = password;
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    user.loginFailureCount = 0;
    user.lockedUntil = undefined;
    await user.save();
    return res.json({ message: 'Password reset successfully' });
  } catch (error) {
    return res.status(500).json({ error: 'Unable to reset password' });
  }
});

router.get('/me', authenticate, async (req: Request, res: Response): Promise<any> => {
  return res.json({ user: req.user });
});

router.patch('/preferences', authenticate, async (req: Request, res: Response): Promise<any> => {
  const university = req.body.university === undefined ? undefined : String(req.body.university).trim();
  const mobileNumber = req.body.mobileNumber === undefined ? undefined : String(req.body.mobileNumber).trim();
  const llbSemester = req.body.llbSemester === undefined ? undefined : Number(req.body.llbSemester);
  const examLanguage = req.body.examLanguage;
  if (university !== undefined && (university.length < 2 || university.length > 160)) return res.status(400).json({ error: 'University name must be between 2 and 160 characters' });
  if (mobileNumber !== undefined && !validMobileNumber(mobileNumber)) return res.status(400).json({ error: 'A valid mobile number (10 to 15 digits) is required' });
  if (llbSemester !== undefined && (!Number.isInteger(llbSemester) || llbSemester < 1 || llbSemester > 6)) return res.status(400).json({ error: 'LLB semester must be between 1 and 6' });
  if (examLanguage !== undefined && !isAnswerLanguage(examLanguage)) return res.status(400).json({ error: 'Please select a valid exam language' });
  const updates = { ...(university === undefined ? {} : { university }), ...(mobileNumber === undefined ? {} : { mobileNumber }), ...(llbSemester === undefined ? {} : { llbSemester }), ...(examLanguage === undefined ? {} : { examLanguage }), ...(university && mobileNumber && llbSemester ? { profileComplete: true } : {}) };
  const user = await User.findByIdAndUpdate(req.user!.id, { $set: updates }, { new: true });
  if (!user) return res.status(404).json({ error: 'User not found' });
  return res.json({ user: publicUser(user) });
});

router.post('/logout', authenticate, (_req: Request, res: Response) => {
  // Access tokens are stateless in this MVP; the client removes its token.
  return res.json({ success: true });
});

export default router;
