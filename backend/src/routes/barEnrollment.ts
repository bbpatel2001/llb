import { Router, Request, Response } from 'express';
import {
  BAR_ENROLLMENT_DOCS,
  getBarEnrollmentDocContent,
} from '../services/barEnrollmentDocsService';
import { authenticate, isPrivileged } from '../middleware/auth';
import { Quiz, QuizAttempt } from '../models/index';
import { isPaidFeatureEnforcementEnabled } from '../services/featureAccessService';
import {
  getAibeQuestionsFromR2,
  importAibeQuestions,
  RawAibeQuestion,
} from '../services/aibeImportPipelineService';
import { AnswerLanguage } from '../config/languages';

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

router.get('/practice/questions', authenticate, async (req: Request, res: Response) => {
  const mode = req.query.mode === 'mock' ? 'mock' : 'practice';
  const subjectKey = typeof req.query.subject === 'string' ? req.query.subject.trim() : '';
  const lang = (typeof req.query.lang === 'string' ? req.query.lang.trim() : 'en') as AnswerLanguage;
  let isPreview = false;
  let previewLimit = 2;
  if (isPaidFeatureEnforcementEnabled() && req.user?.role !== 'admin' && req.user?.role !== 'instructor') {
    const { canAccessFeature } = await import('../services/featureAccessService');
    const policy = await canAccessFeature(req, 'aibe-practice');
    if (!policy.feature.enabled) {
      return res.status(403).json({ message: 'AIBE practice is currently disabled', code: 'FEATURE_DISABLED' });
    }
    const access = req.user?.aibeAccess;
    const hasAibeAccess = access?.status === 'active' && Boolean(access.validUntil) && new Date(access.validUntil as Date) > new Date();
    if (!hasAibeAccess) {
      if (policy.access === 'paid') {
        return res.status(402).json({ message: 'AIBE access required', code: 'AIBE_PAYMENT_REQUIRED' });
      }
      if (policy.access === 'preview') {
        isPreview = true;
        previewLimit = policy.previewLimit ?? 2;
      }
    }
  }
  const requestedLimit = Math.min(100, Math.max(1, Number(req.query.limit) || (mode === 'mock' ? 100 : 20)));
  const limit = isPreview ? previewLimit : requestedLimit;

const AIBE_SUBJECT_WEIGHTAGE: Array<{ key: string; count: number }> = [
  { key: 'constitutional', count: 10 },
  { key: 'bnssCrpc', count: 10 },
  { key: 'cpc', count: 10 },
  { key: 'bnsIpc', count: 8 },
  { key: 'bsaEvidence', count: 8 },
  { key: 'familyLaw', count: 8 },
  { key: 'contractProperty', count: 8 },
  { key: 'tortConsumer', count: 5 },
  { key: 'adr', count: 4 },
  { key: 'pil', count: 4 },
  { key: 'ethics', count: 4 },
  { key: 'labour', count: 4 },
  { key: 'taxation', count: 4 },
  { key: 'adminLaw', count: 3 },
  { key: 'companyLaw', count: 2 },
  { key: 'environmentLaw', count: 2 },
  { key: 'cyberLaw', count: 2 },
  { key: 'landAcquisition', count: 2 },
  { key: 'ipr', count: 2 },
];

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

  const allQuestions = await getAibeQuestionsFromR2();
  let selected;

  if (mode === 'mock') {
    const pickedIds = new Set<string>();
    const weighted: typeof allQuestions = [];
    for (const { key, count } of AIBE_SUBJECT_WEIGHTAGE) {
      const subjectPool = shuffleArray(allQuestions.filter((q) => (q.subjectKey || 'general') === key));
      for (const q of subjectPool.slice(0, count)) {
        weighted.push(q);
        pickedIds.add(q.id);
      }
    }
    const remainingPool = shuffleArray(allQuestions.filter((q) => !pickedIds.has(q.id)));
    selected = shuffleArray([...weighted, ...remainingPool.slice(0, Math.max(0, limit - weighted.length))]).slice(0, limit);
  } else {
    const filtered = subjectKey && subjectKey !== 'all'
      ? allQuestions.filter((q) => q.subjectKey === subjectKey)
      : allQuestions;
    selected = shuffleArray(filtered).slice(0, limit);
  }

  const questions = selected.map((q) => {
    const tr = lang !== 'en' ? q.translations?.[lang] : undefined;
    return {
      id: q.id,
      subject: q.subject,
      subjectKey: q.subjectKey || 'general',
      question: tr?.question || q.question,
      options: Array.isArray(tr?.options) && tr.options.length === q.options.length ? tr.options : q.options,
      correctIndex: q.correctIndex,
      explanation: tr?.explanation || q.explanation || '',
    };
  });

  const subjects = Array.from(
    new Map(allQuestions.map((q) => [q.subjectKey || 'general', q.subject])).entries(),
  ).map(([key, label]) => ({ key, label }));

  return res.json({
    mode,
    durationMinutes: mode === 'mock' ? 210 : 0,
    totalAvailable: allQuestions.length,
    preview: isPreview,
    previewLimit: isPreview ? 2 : null,
    subjects,
    questions,
  });
});

router.post('/admin/import', authenticate, isPrivileged, async (req: Request, res: Response) => {
  const { questions, translate } = req.body as {
    questions?: RawAibeQuestion[];
    translate?: boolean;
  };

  if (!Array.isArray(questions) || questions.length === 0) {
    res.status(400).json({ error: 'questions array is required' });
    return;
  }

  const result = await importAibeQuestions(questions, {
    translate: Boolean(translate),
  });

  res.json(result);
});

router.post('/practice/submit', authenticate, async (req: Request, res: Response) => {
  const userId = req.user?._id || req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const { mode, score, totalMarks, percentage, passed } = req.body as {
    mode?: 'mock' | 'practice';
    score?: number;
    totalMarks?: number;
    percentage?: number;
    passed?: boolean;
  };

  const isMock = mode === 'mock';
  const title = isMock ? 'AIBE Mock Test (100 MCQs)' : 'AIBE Subject-Wise Practice';
  const quiz = await Quiz.findOneAndUpdate(
    { title, subject: 'AIBE' },
    {
      $setOnInsert: {
        title,
        description: 'All India Bar Examination practice & mock test',
        subject: 'AIBE',
        semester: 6,
        difficulty: 'intermediate',
        totalMarks: Number(totalMarks) || 100,
        duration: isMock ? 210 : 30,
        questions: [],
        createdBy: 'system',
        isPaid: true,
        visibility: 'public',
        tags: ['aibe', isMock ? 'mock-test' : 'practice'],
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  const attempt = await QuizAttempt.create({
    quizId: quiz._id,
    userId,
    answers: [],
    totalScore: Number(score) || 0,
    totalMarks: Number(totalMarks) || 100,
    percentage: Number(percentage) || 0,
    status: 'graded',
    startedAt: new Date(),
    submittedAt: new Date(),
    feedback: passed ? 'QUALIFIED (PASS)' : 'NOT QUALIFIED',
  });

  return res.json({ saved: true, attemptId: String(attempt._id) });
});

export default router;
