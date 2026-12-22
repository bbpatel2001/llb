import { Router, Request, Response } from 'express';
import {
  BAR_ENROLLMENT_DOCS,
  getBarEnrollmentDocContent,
} from '../services/barEnrollmentDocsService';
import { AIBE_SAMPLE_QUESTIONS } from '../data/aibeSampleQuestions';

const router = Router();

router.get('/docs', (_req: Request, res: Response) => {
  res.json({
    docs: BAR_ENROLLMENT_DOCS.map((doc) => ({
      slug: doc.slug,
      filename: doc.filename,
      contentType: doc.contentType,
      category: doc.category,
      downloadUrl: `/api/bar-enrollment/docs/${doc.slug}/download`,
    })),
  });
});

router.get('/docs/:slug/download', async (req: Request, res: Response) => {
  const { slug } = req.params;
  const result = await getBarEnrollmentDocContent(slug);
  if (!result) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }

  res.setHeader('Content-Type', result.meta.contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${result.meta.filename}"`);
  res.setHeader('X-Document-Source', result.source);
  res.send(result.content);
});

router.get('/practice/questions', (req: Request, res: Response) => {
  const mode = req.query.mode === 'mock' ? 'mock' : 'practice';
  const subjectKey = typeof req.query.subject === 'string' ? req.query.subject.trim() : '';
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || (mode === 'mock' ? 100 : 20)));

  let pool = AIBE_SAMPLE_QUESTIONS;
  if (mode === 'practice' && subjectKey && subjectKey !== 'all') {
    pool = pool.filter((q) => q.subjectKey === subjectKey);
  }

  const subjects = Array.from(
    new Map(AIBE_SAMPLE_QUESTIONS.map((q) => [q.subjectKey, q.subject])).entries(),
  ).map(([key, label]) => ({ key, label }));

  res.json({
    mode,
    durationMinutes: mode === 'mock' ? 210 : 0,
    totalAvailable: pool.length,
    subjects,
    questions: pool.slice(0, limit),
  });
});

export default router;
