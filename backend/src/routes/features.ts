import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { PaidFeature } from '../models/PaidFeature';
import { hasActiveSubscription, isPaidFeatureEnforcementEnabled } from '../services/featureAccessService';
import { WatermarkSetting } from '../models/WatermarkSetting';

const router = Router();

router.get('/', authenticate, async (req: Request, res: Response): Promise<any> => {
  const { ensureDefaultPaidFeatures } = await import('../services/featureAccessService');
  await ensureDefaultPaidFeatures();
  const saved = await PaidFeature.find({}).sort({ sortOrder: 1, name: 1 }).lean();
  return res.json({ features: saved, enforcementEnabled: isPaidFeatureEnforcementEnabled(), hasActiveSubscription: hasActiveSubscription(req.user) });
});

router.get('/watermark', authenticate, async (_req: Request, res: Response): Promise<any> => {
  const watermark = await WatermarkSetting.findOne({ key: 'content' }).lean();
  return res.json({ watermark: watermark || { key: 'content', enabled: true, template: 'LLB KNOWLEDGE PLATFORM · Xeevi Computer System · info@xeevi.com · {email} · DO NOT REDISTRIBUTE · {date}', opacity: 0.12, angle: -35, color: '#0f172a' } });
});

export default router;
