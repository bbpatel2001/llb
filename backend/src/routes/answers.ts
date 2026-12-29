import { Router, Request, Response } from 'express';
import { Answer } from '../models/Answer';
import { AnswerRating } from '../models/AnswerRating';
import mongoose from 'mongoose';
import { Question } from '../models/Question';
import { Paper } from '../models/Paper';
import AnswerGenerationService from '../services/answerGenerationService';
import AnswerGuidanceService from '../services/answerGuidanceService';
import { deleteAnswerContent, hydrateAnswerContent, PUBLIC_ANSWER_VISIBILITY, putAnswerContent } from '../services/answerContentStorage';
import { getAnswerLanguage } from '../config/languages';
import { authenticate, demoQuestionScope, isDemoUser, requireDemoQuestionScope, requirePaidFeature, requireRole, isPrivileged, scopedSemester } from '../middleware/auth';
import { parsePagination, sendServerError } from '../middleware/security';

const router = Router();

// ============================================================================
// ANSWER GENERATION ENDPOINTS
// ============================================================================

/**
 * Generate short answer for a question
 * POST /api/answers/generate/short
 */
router.post('/generate/short', authenticate, requirePaidFeature('answers'), requireDemoQuestionScope, async (req: Request, res: Response): Promise<any> => {
  try {
    const { questionId, language: requestedLanguage } = req.body;
    const language = getAnswerLanguage(requestedLanguage);
    if (!questionId) {
      return res.status(400).json({ error: 'questionId is required' });
    }

    const answer = await AnswerGenerationService.generateShortAnswer(questionId, language);
    return res.json({ success: true, answer });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Generate long answer for a question
 * POST /api/answers/generate/long
 */
router.post('/generate/long', authenticate, requirePaidFeature('answers'), requireDemoQuestionScope, async (req: Request, res: Response): Promise<any> => {
  try {
    const { questionId, language: requestedLanguage } = req.body;
    const language = getAnswerLanguage(requestedLanguage);
    if (!questionId) {
      return res.status(400).json({ error: 'questionId is required' });
    }

    const answer = await AnswerGenerationService.generateLongAnswer(questionId, language);
    return res.json({ success: true, answer });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Generate MCQ answer
 * POST /api/answers/generate/mcq
 */
router.post('/generate/mcq', authenticate, requireDemoQuestionScope, async (req: Request, res: Response): Promise<any> => {
  try {
    const { questionId } = req.body;
    if (!questionId) {
      return res.status(400).json({ error: 'questionId is required' });
    }

    const answer = await AnswerGenerationService.generateMCQAnswer(questionId);
    return res.json({ success: true, answer });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Generate case study answer
 * POST /api/answers/generate/case-study
 */
router.post('/generate/case-study', authenticate, requireDemoQuestionScope, async (req: Request, res: Response): Promise<any> => {
  try {
    const { questionId } = req.body;
    if (!questionId) {
      return res.status(400).json({ error: 'questionId is required' });
    }

    const answer = await AnswerGenerationService.generateCaseStudyAnswer(questionId);
    return res.json({ success: true, answer });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Generate all answer types for a question
 * POST /api/answers/generate/all
 */
router.post('/generate/all', authenticate, requireDemoQuestionScope, async (req: Request, res: Response): Promise<any> => {
  try {
    const { questionId, language: requestedLanguage } = req.body;
    const language = getAnswerLanguage(requestedLanguage);
    if (!questionId) {
      return res.status(400).json({ error: 'questionId is required' });
    }

    const answers = await AnswerGenerationService.generateAllAnswers(questionId, language);
    return res.json({ success: true, answers, count: answers.length });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Generate answers for all questions in subject/semester
 * POST /api/answers/generate/bulk
 */
router.post('/generate/bulk', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response): Promise<any> => {
  try {
    const { semester, subject, limit, language: requestedLanguage } = req.body;
    const language = getAnswerLanguage(requestedLanguage);
    if (!semester || !subject) {
      return res.status(400).json({ error: 'semester and subject are required' });
    }

    const result = await AnswerGenerationService.generateAnswersForSubject(
      semester,
      subject,
      limit,
      language
    );
    return res.json({
      success: true,
      message: `Generated ${result.generated} answers, ${result.failed} failed`,
      ...result,
    });
  } catch (error) {
    return sendServerError(res, error);
  }
});

// ============================================================================
// ANSWER RETRIEVAL ENDPOINTS
// ============================================================================

/**
 * Get answers for all questions in a paper
 * GET /api/answers/paper/:paperId
 */
router.get('/paper/:paperId', authenticate, requirePaidFeature('answers'), async (req: Request, res: Response): Promise<any> => {
  try {
    const { paperId } = req.params;
    const { type, skip = 0, limit = 50 } = req.query;
    const paper = await Paper.findById(paperId).select('semester').lean();
    if (!paper || (!isPrivileged(req.user) && paper.semester !== req.user!.llbSemester)) return res.status(404).json({ error: 'Paper not found' });
    const query: any = { paperId, ...PUBLIC_ANSWER_VISIBILITY };
    if (isDemoUser(req.user)) query.questionId = { $in: await Question.find({ paperId, ...demoQuestionScope(req.user) }).distinct('_id') };

    if (type) query.type = type;

    const { offset, pageSize } = parsePagination(skip, limit, 50, 100);
    const [answers, total] = await Promise.all([
      Answer.find(query)
        .skip(offset)
        .limit(pageSize)
        .sort({ createdAt: -1 }),
      Answer.countDocuments(query),
    ]);

    const hydratedAnswers = await Promise.all(answers.map((answer) => hydrateAnswerContent(answer.toObject())));
    return res.json({
      success: true,
      answers: hydratedAnswers,
      total,
      page: Math.floor(offset / pageSize) + 1,
    });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Get all answers for a question
 * GET /api/answers/:questionId
 */
router.get('/:questionId([0-9a-fA-F]{24})', authenticate, async (req: Request, res: Response): Promise<any> => {
  try {
    const { questionId } = req.params;
    const language = getAnswerLanguage(req.query.language);
    const languageQuery = language === 'en'
      ? { $or: [{ language: 'en' }, { language: { $exists: false } }] }
      : { language };
    const question = await Question.findOne({ _id: questionId, ...demoQuestionScope(req.user) });
    if (!question || (!isPrivileged(req.user) && question.semester !== req.user!.llbSemester)) return res.status(404).json({ error: 'Question not found' });
    const relatedQuestionIds = (question?.relatedQuestionIds || []).map((id) => String(id));
    const visibilityQuery = { $or: [{ translationStatus: { $in: ['source', 'approved', 'published'] } }, { translationStatus: { $exists: false } }] };
    const fetchAnswers = (ids: string[], languageFilter: Record<string, unknown>) => Answer.find({
      questionId: { $in: ids },
      ...languageFilter,
      $and: [visibilityQuery],
    }).sort({ type: 1 });

    // Related-question groups are intentionally broad for exam-history
    // navigation. They must not make an unrelated question inherit the
    // strongest answer from the whole group. Prefer this question's own
    // answer, and use a related answer only for a missing answer band.
    let localAnswers = await fetchAnswers([questionId], languageQuery);
    let languageFallback = false;
    let effectiveLanguageQuery = languageQuery;
    if (language === 'gu' && localAnswers.length === 0) {
      effectiveLanguageQuery = { $or: [{ language: 'en' }, { language: { $exists: false } }] };
      localAnswers = await fetchAnswers([questionId], effectiveLanguageQuery);
      languageFallback = localAnswers.length > 0;
    }
    const allowedRelatedQuestionIds = isDemoUser(req.user)
      ? (await Question.find({ _id: { $in: relatedQuestionIds }, ...demoQuestionScope(req.user) }).distinct('_id')).map(String)
      : relatedQuestionIds;
    let relatedAnswers = allowedRelatedQuestionIds.length > 0
      ? await fetchAnswers(allowedRelatedQuestionIds, effectiveLanguageQuery)
      : [];
    if (language === 'gu' && !languageFallback && localAnswers.length === 0 && relatedAnswers.length === 0) {
      effectiveLanguageQuery = { $or: [{ language: 'en' }, { language: { $exists: false } }] };
      relatedAnswers = await fetchAnswers(relatedQuestionIds, effectiveLanguageQuery);
      languageFallback = relatedAnswers.length > 0;
    }
    const answerKey = (answer: any) => `${answer.type}:${answer.targetMarks == null ? 'unmarked' : String(answer.targetMarks)}`;
    const localKeys = new Set(localAnswers.map(answerKey));
    let answers = [...localAnswers, ...relatedAnswers.filter((answer) => !localKeys.has(answerKey(answer)))];
    // Answer bodies may live in R2 while metadata remains in MongoDB. Hydrate
    // before ranking so formatted answers remain preferred in the UI.
    answers = await Promise.all(answers.map(async (answer: any) => {
      const hydrated = await hydrateAnswerContent(answer.toObject());
      if (hydrated.text !== answer.text) {
        answer.text = hydrated.text;
        answer.formattedContent = hydrated.formattedContent;
      }
      return answer;
    }));

    // An imported paper can label a written explanatory prompt as MCQ. Once a
    // real written answer exists, hide the placeholder MCQ review record.
    const hasWrittenAnswer = answers.some((answer: any) =>
      ['short', 'long', 'standard'].includes(answer.type)
    );
    if (hasWrittenAnswer) {
      answers = answers.filter((answer: any) => !(
        answer.type === 'mcq' && /Original question paper required for MCQ answer key|મૂળ પ્રશ્નપત્રથી MCQ જવાબની ચકાસણી જરૂરી/i.test(String(answer.sources?.[0]?.title || ''))
      ));
    }

    // Old imports can contain several copies of the same answer type. Returning
    // every copy made the UI appear to show repeated, interchangeable answers.
    // Keep the strongest record for each type and language instead.
    const answerRank = (answer: any): number => {
      const sourceTitle = String(answer.sources?.[0]?.title || '');
      return (answer.generatedBy === 'manual' ? 1000000 : 0)
        + (answer.formattedContent?.length ? 100000 : 0)
        + (answer.verified ? 10000 : 0)
        + (answer.qualityScore || 0) * 100
        + Math.min(Number(answer.wordCount) || 0, 5000)
        - (/Question-specific answer guidance|Generated Answer/i.test(sourceTitle) ? 50000 : 0);
    };
    const bestByTypeAndMarks = new Map<string, any>();
    for (const answer of answers) {
      const marksKey = answer.targetMarks == null ? 'unmarked' : String(answer.targetMarks);
      const key = `${answer.type}:${marksKey}`;
      const current = bestByTypeAndMarks.get(key);
      if (!current || answerRank(answer) > answerRank(current)) bestByTypeAndMarks.set(key, answer);
    }
    answers = Array.from(bestByTypeAndMarks.values()).sort((a, b) => {
      const typeOrder = String(a.type).localeCompare(String(b.type));
      return typeOrder || Number(a.targetMarks || 0) - Number(b.targetMarks || 0);
    });

    const enrichedAnswers = answers.map((answer) => {
      if (!question || (answer.type !== 'short' && answer.type !== 'long')) {
        return answer;
      }

      const answerObject = answer.toObject();
      return {
        ...answerObject,
        // Existing answers are enriched at read time, so older generic records
        // immediately receive question-specific writing guidance as well.
        writingGuide: answerObject.writingGuide?.sections?.length
          ? answerObject.writingGuide
          : AnswerGuidanceService.buildWritingGuide(question, answer.type, language),
      };
    });

    return res.json({
      success: true,
      answers: enrichedAnswers,
      count: enrichedAnswers.length,
      languageFallback,
    });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Get specific answer type for a question
 * GET /api/answers/:questionId/:type
 */
router.get('/:answerId/ratings', async (req: Request, res: Response): Promise<any> => {
  try {
    const { answerId } = req.params;
    if (!mongoose.isValidObjectId(answerId)) return res.status(400).json({ error: 'Invalid answer id' });
    const summary = await AnswerRating.aggregate([{ $match: { answerId: new mongoose.Types.ObjectId(answerId) } }, { $group: { _id: '$answerId', average: { $avg: '$rating' }, count: { $sum: 1 } } }]);
    return res.json({ success: true, ratingAverage: Number((summary[0]?.average || 0).toFixed?.(2) || 0), ratingCount: Number(summary[0]?.count || 0) });
  } catch (error) { return sendServerError(res, error); }
});

/** Private reviewer feedback. Never expose comments through the public ratings endpoint. */
router.get('/:answerId/ratings/reviews', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response): Promise<any> => {
  try {
    const { answerId } = req.params;
    if (!mongoose.isValidObjectId(answerId)) return res.status(400).json({ error: 'Invalid answer id' });
    const comments = await AnswerRating.find({ answerId }).populate('userId', 'name email').sort({ createdAt: -1 }).limit(100).lean();
    return res.json({ success: true, comments });
  } catch (error) { return sendServerError(res, error); }
});

router.get('/:questionId/:type', authenticate, requirePaidFeature('answers'), async (req: Request, res: Response): Promise<any> => {
  try {
    const { questionId, type } = req.params;
    const language = getAnswerLanguage(req.query.language);
    const question = await Question.findOne({ _id: questionId, ...demoQuestionScope(req.user) }).select('semester paperId questionNumber').lean();
    if (!question || (!isPrivileged(req.user) && question.semester !== req.user!.llbSemester)) return res.status(404).json({ error: 'Answer not found' });

    const { canAccessFeature } = await import('../services/featureAccessService');
    const access = await canAccessFeature(req, 'answers');
    if (access.isPreview) {
      const previewLimit = access.previewLimit ?? 1;
      const scopeFilter: Record<string, unknown> = question.paperId
        ? { paperId: question.paperId }
        : { semester: question.semester };
      const allowedQuestions = await Question.find(scopeFilter)
        .sort({ questionNumber: 1, _id: 1 })
        .limit(previewLimit)
        .select('_id')
        .lean();
      const allowedIds = new Set(allowedQuestions.map((q) => String(q._id)));
      if (!allowedIds.has(String(questionId))) {
        return res.status(402).json({
          error: `Subscribe to unlock answers beyond the first ${previewLimit} question${previewLimit === 1 ? '' : 's'}.`,
          code: 'PAYMENT_REQUIRED',
          previewLimit,
          feature: 'answers',
        });
      }
    }

    const answer = await Answer.findOne({
      questionId,
      type,
      language: language === 'en' ? { $in: ['en', null] } : language,
      ...PUBLIC_ANSWER_VISIBILITY,
    });

    if (!answer) {
      return res.status(404).json({ error: 'Answer not found' });
    }

    return res.json({ success: true, answer: await hydrateAnswerContent(answer.toObject()), preview: access.isPreview, previewLimit: access.previewLimit });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Get answers by semester
 * GET /api/answers/semester/:semester
 */
router.get('/by-semester/:semester', authenticate, requirePaidFeature('answers'), async (req: Request, res: Response): Promise<any> => {
  try {
    const semester = scopedSemester(req, req.params.semester);
    if (!semester) {
      return res.status(400).json({ error: 'Invalid semester' });
    }
    const { subject, type, skip = 0, limit = 50 } = req.query;

    const questionFilter: Record<string, unknown> = { semester, ...demoQuestionScope(req.user) };
    if (subject) questionFilter.subject = subject;
    const questionIds = await Question.find(questionFilter).distinct('_id');

    const query: any = { questionId: { $in: questionIds }, ...PUBLIC_ANSWER_VISIBILITY };
    if (type) query.type = type;

    const { offset, pageSize } = parsePagination(skip, limit, 50, 100);
    const [answers, total] = await Promise.all([
      Answer.find(query)
        .skip(offset)
        .limit(pageSize)
        .sort({ createdAt: -1 }),
      Answer.countDocuments(query),
    ]);

    const hydratedAnswers = await Promise.all(answers.map((answer) => hydrateAnswerContent(answer.toObject())));

    return res.json({
      success: true,
      answers: hydratedAnswers,
      total,
      page: Math.floor(offset / pageSize) + 1,
    });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Get verified answers
 * GET /api/answers/verified/list
 */
router.get('/verified/list', authenticate, async (req: Request, res: Response): Promise<any> => {
  try {
    const { skip = 0, limit = 50 } = req.query;
    const { offset, pageSize } = parsePagination(skip, limit, 50, 100);
    const query = { verified: true, ...PUBLIC_ANSWER_VISIBILITY };

    const [answers, total] = await Promise.all([
      Answer.find(query)
        .skip(offset)
        .limit(pageSize)
        .sort({ qualityScore: -1 }),
      Answer.countDocuments(query),
    ]);

    const hydratedAnswers = await Promise.all(answers.map((answer) => hydrateAnswerContent(answer.toObject())));

    return res.json({
      success: true,
      answers: hydratedAnswers,
      total,
    });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Search answers
 * GET /api/answers/search
 */
router.get('/search', authenticate, async (req: Request, res: Response): Promise<any> => {
  try {
    const { query, subject, difficulty, skip = 0, limit = 20 } = req.query;

    if (!query) {
      return res.status(400).json({ error: 'search query is required' });
    }

    const searchQuery: any = {
      $text: { $search: query as string },
      ...PUBLIC_ANSWER_VISIBILITY,
    };

    if (subject) searchQuery.subject = subject;
    if (difficulty) searchQuery.difficulty = difficulty;

    const { offset, pageSize } = parsePagination(skip, limit, 20, 100);
    const [answers, total] = await Promise.all([
      Answer.find(searchQuery)
        .skip(offset)
        .limit(pageSize)
        .sort({ score: { $meta: 'textScore' } }),
      Answer.countDocuments(searchQuery),
    ]);

    const hydratedAnswers = await Promise.all(answers.map((answer) => hydrateAnswerContent(answer.toObject())));

    return res.json({
      success: true,
      answers: hydratedAnswers,
      total,
    });
  } catch (error) {
    return sendServerError(res, error);
  }
});

// ============================================================================
// ANSWER MANAGEMENT ENDPOINTS (for admins/instructors)
// ============================================================================

/**
 * Verify an answer
 * PATCH /api/answers/:answerId/verify
 */
router.patch('/:answerId/verify', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response): Promise<any> => {
  try {
    const { answerId } = req.params;
    if (!mongoose.isValidObjectId(answerId)) return res.status(400).json({ error: 'Invalid answer id' });
    const { verified, qualityScore, reviewStatus, reviewNotes, legalStatus, legalReviewNote, lastVerifiedAt } = req.body;

    const existing = await Answer.findById(answerId);
    if (!existing) return res.status(404).json({ error: 'Answer not found' });
    const nextReviewStatus = ['approved', 'review_required'].includes(reviewStatus)
      ? reviewStatus
      : (verified === false ? 'review_required' : 'approved');
    const parsedQualityScore = typeof qualityScore === 'number' && Number.isFinite(qualityScore) ? qualityScore : undefined;
    const answer = await Answer.findByIdAndUpdate(
      answerId,
      {
        verified: verified !== undefined ? verified : true,
        qualityScore: parsedQualityScore,
        reviewStatus: nextReviewStatus,
        ...(existing.translationStatus ? { translationStatus: nextReviewStatus === 'approved' ? 'approved' : nextReviewStatus === 'review_required' ? 'review_required' : 'rejected' } : {}),
        reviewNotes: typeof reviewNotes === 'string' ? reviewNotes : undefined,
        legalStatus: ['current', 'review_required', 'outdated'].includes(legalStatus) ? legalStatus : undefined,
        legalReviewNote: typeof legalReviewNote === 'string' ? legalReviewNote : undefined,
        lastVerifiedAt: lastVerifiedAt ? new Date(lastVerifiedAt) : (legalStatus === 'current' ? new Date() : undefined),
        reviewedAt: new Date(),
        reviewedBy: req.user!.id,
      },
      { new: true }
    );

    if (!answer) {
      return res.status(404).json({ error: 'Answer not found' });
    }

    return res.json({ success: true, answer });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Rate an answer and optionally leave a constructive review comment.
 * One rating per signed-in user; later submissions update that rating.
 * Automatic approval requires at least 3 ratings and an average of 4 or more.
 */
router.post('/:answerId/ratings', authenticate, async (req: Request, res: Response): Promise<any> => {
  try {
    const { answerId } = req.params;
    if (!mongoose.isValidObjectId(answerId)) return res.status(400).json({ error: 'Invalid answer id' });
    const rating = Number(req.body.rating);
    const comment = typeof req.body.comment === 'string' ? req.body.comment.trim().slice(0, 2000) : undefined;
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating must be an integer from 1 to 5' });
    const answer = await Answer.findById(answerId);
    if (!answer) return res.status(404).json({ error: 'Answer not found' });
    await AnswerRating.findOneAndUpdate(
      { answerId, userId: req.user!.id },
      { $set: { rating, comment } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    const summary = await AnswerRating.aggregate([
      { $match: { answerId: answer._id } },
      { $group: { _id: '$answerId', average: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    const average = Number(summary[0]?.average || 0);
    const count = Number(summary[0]?.count || 0);
    const autoApproved = count >= 3 && average >= 4;
    answer.ratingAverage = Number(average.toFixed(2));
    answer.ratingCount = count;
    if (autoApproved && answer.reviewStatus !== 'approved') {
      answer.reviewStatus = 'approved';
      answer.verified = true;
      answer.reviewNotes = 'Automatically approved after at least 3 ratings with an average of 4 or higher.';
      answer.reviewedAt = new Date();
    }
    await answer.save();
    return res.json({ success: true, ratingAverage: answer.ratingAverage, ratingCount: count, autoApproved });
  } catch (error) { return sendServerError(res, error); }
});

/**
 * Update answer
 * PATCH /api/answers/:answerId
 */
router.patch('/:answerId', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response): Promise<any> => {
  try {
    const { answerId } = req.params;
    if (!mongoose.isValidObjectId(answerId)) return res.status(400).json({ error: 'Invalid answer id' });
    const existing = await Answer.findById(answerId);
    if (!existing) return res.status(404).json({ error: 'Answer not found' });
    const allowed = ['text', 'formattedContent', 'keyPoints', 'studyTips', 'targetMarks', 'language', 'reviewStatus', 'reviewNotes', 'legalStatus', 'legalReviewNote', 'verified', 'qualityScore'];
    const updates: Record<string, unknown> = Object.fromEntries(Object.entries(req.body || {}).filter(([key]) => allowed.includes(key)));
    if (typeof updates.text === 'string') updates.wordCount = updates.text.trim().split(/\s+/).filter(Boolean).length;
    if (existing.contentStorage?.provider === 'r2' && (typeof updates.text === 'string' || updates.formattedContent !== undefined)) {
      const hydrated = await hydrateAnswerContent(existing.toObject());
      updates.contentStorage = await putAnswerContent(existing.contentStorage.key, {
        text: typeof updates.text === 'string' ? updates.text : hydrated.text || '',
        formattedContent: updates.formattedContent ?? existing.formattedContent,
      });
      updates.text = '';
    }

    const answer = await Answer.findByIdAndUpdate(answerId, updates, {
      new: true,
    });

    if (!answer) {
      return res.status(404).json({ error: 'Answer not found' });
    }

    return res.json({ success: true, answer });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Delete answer
 * DELETE /api/answers/:answerId
 */
router.delete('/:answerId', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response): Promise<any> => {
  try {
    const { answerId } = req.params;
    if (!mongoose.isValidObjectId(answerId)) return res.status(400).json({ error: 'Invalid answer id' });

    const answer = await Answer.findByIdAndDelete(answerId);

    if (!answer) {
      return res.status(404).json({ error: 'Answer not found' });
    }

    if (answer.contentStorage?.provider === 'r2') {
      await deleteAnswerContent(answer.contentStorage).catch((err) => {
        console.error('Failed to delete R2 answer content:', err);
      });
    }

    return res.json({ success: true, message: 'Answer deleted successfully' });
  } catch (error) {
    return sendServerError(res, error);
  }
});

/**
 * Get answer statistics
 * GET /api/answers/stats
 */
router.get('/stats', async (_req: Request, res: Response): Promise<any> => {
  try {
    const stats = await Answer.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          verified: { $sum: { $cond: ['$verified', 1, 0] } },
          avgQualityScore: { $avg: '$qualityScore' },
          byType: { $push: '$type' },
          byDifficulty: { $push: '$difficulty' },
        },
      },
    ]);

    const typeCount = await Answer.aggregate([
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]);

    const difficultyCount = await Answer.aggregate([
      { $group: { _id: '$difficulty', count: { $sum: 1 } } },
    ]);

    return res.json({
      success: true,
      summary: stats[0] || { total: 0, verified: 0 },
      byType: Object.fromEntries(typeCount.map((t) => [t._id, t.count])),
      byDifficulty: Object.fromEntries(
        difficultyCount.map((d) => [d._id, d.count])
      ),
    });
  } catch (error) {
    return sendServerError(res, error);
  }
});

export default router;
