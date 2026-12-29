import { Router, Request, Response } from 'express';
import { ContentGenerationService } from '../services/contentGenerationService';
import { Answer } from '../models/Answer';
import { Question } from '../models/Question';
import { FlashcardDeck } from '../models/Flashcard';
import { Timeline } from '../models/Timeline';
import { CaseLaw } from '../models/CaseLaw';
import { authenticate, demoQuestionScope, requirePaidFeature, requireRole, isPrivileged, scopedSemester } from '../middleware/auth';
import { parsePagination, sendServerError } from '../middleware/security';
import { hydrateAnswerContent, PUBLIC_ANSWER_VISIBILITY } from '../services/answerContentStorage';

const router = Router();

// ============================================================================
// ANSWERS ENDPOINTS
// ============================================================================

/**
 * Generate short answer for a question
 * POST /api/content/answers/generate/short
 */
router.post('/answers/generate/short', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response): Promise<any> => {
  try {
    const { questionId } = req.body;
    if (!questionId) {
      return res.status(400).json({ error: 'questionId is required' });
    }

    const answer = await ContentGenerationService.generateShortAnswer(questionId);
    return res.json({ success: true, answer });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Generate long answer for a question
 * POST /api/content/answers/generate/long
 */
router.post('/answers/generate/long', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response): Promise<any> => {
  try {
    const { questionId } = req.body;
    if (!questionId) {
      return res.status(400).json({ error: 'questionId is required' });
    }

    const answer = await ContentGenerationService.generateLongAnswer(questionId);
    return res.json({ success: true, answer });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Get all answers for a question
 * GET /api/content/answers/:questionId
 */
router.get('/answers/:questionId', authenticate, requirePaidFeature('answers'), async (req: Request, res: Response): Promise<any> => {
  try {
    const { questionId } = req.params;
    const question = await Question.findOne({ _id: questionId, ...demoQuestionScope(req.user) }).select('semester').lean();
    if (!question || (!isPrivileged(req.user) && question.semester !== req.user!.llbSemester)) return res.status(404).json({ error: 'Question not found' });
    const answers = await Answer.find({ questionId, ...PUBLIC_ANSWER_VISIBILITY }).sort({ type: 1 });
    const hydratedAnswers = await Promise.all(answers.map((answer) => hydrateAnswerContent(answer.toObject())));

    return res.json({
      answers: hydratedAnswers,
      count: hydratedAnswers.length,
    });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Get answers by semester
 * GET /api/content/answers/semester/:semester
 */
router.get('/answers-by-semester/:semester', authenticate, requirePaidFeature('answers'), async (req: Request, res: Response): Promise<any> => {
  try {
    const semester = scopedSemester(req, req.params.semester);
    if (!semester) {
      return res.status(400).json({ error: 'Invalid semester' });
    }
    const { limit = 50 } = req.query;
    const { subject } = req.query;

    const questionFilter: Record<string, unknown> = { semester, ...demoQuestionScope(req.user) };
    if (subject) questionFilter.subject = subject;
    const questionIds = await Question.find(questionFilter).distinct('_id');

    const query: any = { questionId: { $in: questionIds }, ...PUBLIC_ANSWER_VISIBILITY };

    const { pageSize } = parsePagination(0, limit, 50, 100);
    const answers = await Answer.find(query)
      .populate('questionId')
      .limit(pageSize)
      .sort({ createdAt: -1 });
    const hydratedAnswers = await Promise.all(answers.map((answer) => hydrateAnswerContent(answer.toObject())));

    return res.json({
      answers: hydratedAnswers,
      count: hydratedAnswers.length,
    });
  } catch (error) {
    return sendServerError(res, error);
  }
});

// ============================================================================
// FLASHCARDS ENDPOINTS
// ============================================================================

/**
 * Generate flashcards for a subject/semester
 * POST /api/content/flashcards/generate
 */
router.post('/flashcards/generate', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response): Promise<any> => {
  try {
    const { subject, semester, limit = 1000 } = req.body;

    if (!subject || !semester) {
      return res.status(400).json({ error: 'subject and semester are required' });
    }

    const result = await ContentGenerationService.generateFlashcards(
      subject,
      semester,
      limit
    );

    return res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Get all flashcard decks
 * GET /api/content/flashcards/decks
 */
router.get('/flashcards/decks', authenticate, requirePaidFeature('flashcards'), async (req: Request, res: Response) => {
  try {
    const { subject, semester, limit = 20, skip = 0 } = req.query;

    const query: any = {};
    if (subject) query.subject = subject;
    const effectiveSemester = scopedSemester(req, semester);
    if (effectiveSemester) query.semester = effectiveSemester;

    const { offset, pageSize } = parsePagination(skip, limit, 20, 100);
    const decks = await FlashcardDeck.find(query)
      .skip(offset)
      .limit(pageSize)
      .sort({ createdAt: -1 });

    const total = await FlashcardDeck.countDocuments(query);

    res.json({
      decks,
      total,
      page: Math.floor(offset / pageSize) + 1,
    });
  } catch (error) {
    sendServerError(res, error);
  }
});

/**
 * Get flashcards by deck
 * GET /api/content/flashcards/deck/:deckId
 */
router.get('/flashcards/deck/:deckId', authenticate, requirePaidFeature('flashcards'), async (req: Request, res: Response): Promise<any> => {
  try {
    const { deckId } = req.params;
    const { limit = 500 } = req.query;

    const { pageSize } = parsePagination(0, limit, 500, 500);
    const result = await ContentGenerationService.getFlashcardsByDeck(
      deckId,
      pageSize
    );
    if (!isPrivileged(req.user) && result.deck.semester !== req.user!.llbSemester) return res.status(404).json({ error: 'Deck not found' });

    const { canAccessFeature } = await import('../services/featureAccessService');
    const access = await canAccessFeature(req, 'flashcards');
    const isPreview = access.isPreview;
    const previewLimit = isPreview ? (access.previewLimit ?? 2) : undefined;
    const flashcards = isPreview ? result.flashcards.slice(0, previewLimit) : result.flashcards;

    return res.json({
      deck: result.deck,
      flashcards,
      count: flashcards.length,
      availableCount: result.availableCount,
      preview: isPreview,
      previewLimit,
    });
  } catch (error) {
    return sendServerError(res, error);
  }
});

// ============================================================================
// TIMELINE ENDPOINTS
// ============================================================================

/**
 * Generate timeline for a topic
 * POST /api/content/timelines/generate
 */
router.post('/timelines/generate', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response): Promise<any> => {
  try {
    const { subject, topic } = req.body;

    if (!subject || !topic) {
      return res.status(400).json({ error: 'subject and topic are required' });
    }

    const timeline = await ContentGenerationService.generateTimeline(subject, topic);

    return res.json({
      success: true,
      timeline,
    });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Get all timelines
 * GET /api/content/timelines
 */
router.get('/timelines', async (req: Request, res: Response) => {
  try {
    const { subject, limit = 20, skip = 0 } = req.query;

    const query: any = {};
    if (subject) query.subject = subject;

    const { offset, pageSize } = parsePagination(skip, limit, 20, 100);
    const timelines = await Timeline.find(query)
      .skip(offset)
      .limit(pageSize)
      .sort({ createdAt: -1 });

    const total = await Timeline.countDocuments(query);

    res.json({
      timelines,
      total,
      page: Math.floor(offset / pageSize) + 1,
    });
  } catch (error) {
    sendServerError(res, error);
  }
});

/**
 * Get timeline by ID
 * GET /api/content/timelines/:timelineId
 */
router.get('/timelines/:timelineId', async (req: Request, res: Response): Promise<any> => {
  try {
    const { timelineId } = req.params;
    const timeline = await Timeline.findById(timelineId);

    if (!timeline) {
      return res.status(404).json({ error: 'Timeline not found' });
    }

    return res.json(timeline);
  } catch (error) {
    return sendServerError(res, error);
  }
});

// ============================================================================
// CASE LAW ENDPOINTS
// ============================================================================

/**
 * Create or add case law
 * POST /api/content/cases
 */
router.post('/cases', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response) => {
  try {
    const { name, citation, court, year, facts, issue, held, ratio, significance } = req.body;

    const caseLaw = new CaseLaw({
      name,
      citation,
      court,
      year,
      facts,
      issue,
      held,
      ratio,
      significance,
    });

    await caseLaw.save();

    res.status(201).json({
      success: true,
      caseLaw,
    });
  } catch (error) {
    sendServerError(res, error);
  }
});

/**
 * Get all cases
 * GET /api/content/cases
 */
router.get('/cases', async (req: Request, res: Response) => {
  try {
    const { court, limit = 20, skip = 0, search } = req.query;

    const query: any = {};
    if (court) query.court = court;
    if (search) {
      query.$text = { $search: search as string };
    }

    const { offset, pageSize } = parsePagination(skip, limit, 20, 100);
    const cases = await CaseLaw.find(query)
      .skip(offset)
      .limit(pageSize)
      .sort({ year: -1 });

    const total = await CaseLaw.countDocuments(query);

    res.json({
      cases,
      total,
      page: Math.floor(offset / pageSize) + 1,
    });
  } catch (error) {
    sendServerError(res, error);
  }
});

/**
 * Get case by ID
 * GET /api/content/cases/:caseId
 */
router.get('/cases/:caseId', async (req: Request, res: Response): Promise<any> => {
  try {
    const { caseId } = req.params;
    const caseLaw = await CaseLaw.findById(caseId);

    if (!caseLaw) {
      return res.status(404).json({ error: 'Case not found' });
    }

    return res.json(caseLaw);
  } catch (error) {
    return sendServerError(res, error);
  }
});

// ============================================================================
// CONTENT STATISTICS
// ============================================================================

/**
 * Get content statistics
 * GET /api/content/stats
 */
router.get('/stats', async (_req: Request, res: Response): Promise<any> => {
  try {
    const [answerCount, deckCount, timelineCount, caseCount] = await Promise.all([
      Answer.countDocuments(),
      FlashcardDeck.countDocuments(),
      Timeline.countDocuments(),
      CaseLaw.countDocuments(),
    ]);

    return res.json({
      answers: answerCount,
      flashcardDecks: deckCount,
      timelines: timelineCount,
      cases: caseCount,
    });
  } catch (error) {
    return sendServerError(res, error);
  }
});

export default router;
