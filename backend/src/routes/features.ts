import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { PaidFeature } from '../models/PaidFeature';
import { DEFAULT_PAID_FEATURES, hasActiveSubscription, isPaidFeatureEnforcementEnabled } from '../services/featureAccessService';
import { WatermarkSetting } from '../models/WatermarkSetting';

const router = Router();

router.get('/', authenticate, async (req: Request, res: Response): Promise<any> => {
  const saved = await PaidFeature.find({}).sort({ sortOrder: 1, name: 1 }).lean();
  const byKey = new Map(saved.map((feature) => [feature.key, feature]));
  const features = DEFAULT_PAID_FEATURES.map((feature) => byKey.get(feature.key) || feature);
  saved.filter((feature) => !DEFAULT_PAID_FEATURES.some((defaultFeature) => defaultFeature.key === feature.key)).forEach((feature) => features.push(feature));
  return res.json({ features, enforcementEnabled: isPaidFeatureEnforcementEnabled(), isPrivileged: req.user?.role === 'admin' || req.user?.role === 'instructor', hasActiveSubscription: hasActiveSubscription(req.user) });
});

router.get('/watermark', authenticate, async (_req: Request, res: Response): Promise<any> => {
  const watermark = await WatermarkSetting.findOne({ key: 'content' }).lean();
  return res.json({ watermark: watermark || { key: 'content', enabled: true, template: 'LLB KNOWLEDGE PLATFORM · Xeevi Computer System · info@xeevi.com · {email} · DO NOT REDISTRIBUTE · {date}', opacity: 0.12, angle: -35, color: '#0f172a' } });
});

export default router;
