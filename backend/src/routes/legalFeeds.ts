import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { auditPrivilegedMutation, sendServerError } from '../middleware/security';
import { SourceFeed } from '../models/SourceFeed';
import { StagedCaseLaw } from '../models/StagedCaseLaw';
import { CaseLaw } from '../models/CaseLaw';
import { syncAllEnabledFeeds, syncSingleFeed } from '../services/legalRssService';

const router = Router();

router.use(authenticate, async (req: Request, res: Response, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  return auditPrivilegedMutation(req, res, next);
});

// List configured feeds
router.get('/feeds', async (_req: Request, res: Response) => {
  try {
    const feeds = await SourceFeed.find().sort({ createdAt: -1 });
    return res.json({ feeds });
  } catch (err) {
    return sendServerError(res, err);
  }
});

// Add a new feed
router.post('/feeds', async (req: Request, res: Response) => {
  try {
    const { name, url, category = 'case_law', enabled = true } = req.body || {};
    if (!name || !url) {
      return res.status(400).json({ error: 'name and url are required' });
    }
    const feed = await SourceFeed.create({ name, url, category, enabled });
    return res.status(201).json({ feed });
  } catch (err: any) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'A feed with this URL already exists' });
    }
    return sendServerError(res, err);
  }
});

// Toggle or update a feed
router.patch('/feeds/:id', async (req: Request, res: Response) => {
  try {
    const { name, url, category, enabled } = req.body || {};
    const updates: Record<string, unknown> = {};
    if (typeof name === 'string') updates.name = name;
    if (typeof url === 'string') updates.url = url;
    if (typeof category === 'string') updates.category = category;
    if (typeof enabled === 'boolean') updates.enabled = enabled;

    const feed = await SourceFeed.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!feed) {
      return res.status(404).json({ error: 'Feed not found' });
    }
    return res.json({ feed });
  } catch (err) {
    return sendServerError(res, err);
  }
});

// Trigger sync for all enabled feeds (or a single feed by query ?feedId=...)
router.post('/feeds/sync', async (req: Request, res: Response) => {
  try {
    const feedId = typeof req.query.feedId === 'string' ? req.query.feedId : undefined;
    if (feedId) {
      const feed = await SourceFeed.findById(feedId);
      if (!feed) {
        return res.status(404).json({ error: 'Feed not found' });
      }
      const result = await syncSingleFeed(feed);
      return res.json({ totalInserted: result.inserted, results: [result] });
    }

    const summary = await syncAllEnabledFeeds();
    return res.json(summary);
  } catch (err) {
    return sendServerError(res, err);
  }
});

// List staged items
router.get('/staged', async (req: Request, res: Response) => {
  try {
    const filter: Record<string, unknown> = {};
    if (typeof req.query.status === 'string') filter.status = req.query.status;
    if (typeof req.query.category === 'string') filter.category = req.query.category;

    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const items = await StagedCaseLaw.find(filter)
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(limit);

    return res.json({ items });
  } catch (err) {
    return sendServerError(res, err);
  }
});

// Approve a staged item (and optionally promote to CaseLaw)
router.post('/staged/:id/approve', async (req: Request, res: Response) => {
  try {
    const item = await StagedCaseLaw.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Staged item not found' });
    }

    const { promoteToCaseLaw = false, citation, court, year, reviewNote } = req.body || {};

    if (promoteToCaseLaw && !item.promotedCaseLawId) {
      const safeCitation = citation || `RSS-${String(item._id).slice(-8).toUpperCase()}`;
      const promoted = await CaseLaw.create({
        name: item.title,
        citation: safeCitation,
        court: court || item.sourceName,
        year: Number(year) || (item.publishedAt ? item.publishedAt.getFullYear() : new Date().getFullYear()),
        facts: item.summary || item.title,
        issue: 'Pending detailed editorial review',
        held: 'Pending detailed editorial review',
        ratio: 'Pending detailed editorial review',
        significance: '',
        applicableActs: [],
        relatedTopics: [item.category],
        sourceUrl: item.sourceUrl,
      });
      item.promotedCaseLawId = promoted._id as any;
    }

    item.status = 'approved';
    if (typeof reviewNote === 'string') item.reviewNote = reviewNote;
    await item.save();

    return res.json({ item });
  } catch (err) {
    return sendServerError(res, err);
  }
});

// Reject a staged item
router.post('/staged/:id/reject', async (req: Request, res: Response) => {
  try {
    const item = await StagedCaseLaw.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Staged item not found' });
    }

    item.status = 'rejected';
    if (typeof req.body?.reviewNote === 'string') item.reviewNote = req.body.reviewNote;
    await item.save();

    return res.json({ item });
  } catch (err) {
    return sendServerError(res, err);
  }
});

export default router;
