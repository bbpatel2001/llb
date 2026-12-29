/**
 * LLB Knowledge Platform - Backend API
 * Entry point for the Express server
 */

import express, { Express, Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import { connectDB, getDBStatus } from "./config/database";
import { Paper, Question } from "./models/index";
import contentRoutes from "./routes/content";
import answerRoutes from "./routes/answers";
import quizRoutes from "./routes/quizzes";
import authRoutes from "./routes/auth";
import adminRoutes from "./routes/admin";
import studyRoutes from "./routes/study";
import syllabusRoutes from "./routes/syllabi";
import lawMappingRoutes from "./routes/lawMapping";
import articleRoutes from "./routes/articles";
import blogRoutes from "./routes/blogs";
import contactRoutes from "./routes/contact";
import featureRoutes from "./routes/features";
import paymentRoutes from "./routes/payments";
import barEnrollmentRoutes from "./routes/barEnrollment";
import legalFeedsRoutes from "./routes/legalFeeds";
import { requestContext, rateLimit, sendServerError, validatePaginationQuery } from "./middleware/security";
import { authenticate, demoQuestionScope, isDemoUser, isPrivileged, requirePaidFeature, scopedSemester } from "./middleware/auth";
import { SEMESTER1_SUBJECTS } from "./utils/semester1Subjects";
import { ensureDemoUser } from "./services/demoUserService";

// Load environment variables
dotenv.config();

// Initialize Express app
const app: Express = express();
const PORT = process.env.PORT || 6000;  // Backend on 6000
const UNREADABLE_QUESTION_PATTERN = new RegExp(`[${String.fromCodePoint(0xe000)}-${String.fromCodePoint(0xf8ff)}${String.fromCodePoint(0xfffd)}]`);
const READABLE_QUESTION_FILTER = {
  $and: [
    { reviewStatus: { $ne: 'rejected' } },
    { questionText: { $not: UNREADABLE_QUESTION_PATTERN } },
    { questionText: { $regex: '\\p{L}' } },
  ],
};

function escapeRegex(value: string): string {
  return value.replace(/[^\w\s-]/g, "\\$&");
}

// ============================================================================
// MIDDLEWARE
// ============================================================================

// Request identity, bounded query parameters, and a conservative process-local API limiter.
app.use(requestContext);
app.use(rateLimit({ windowMs: 60_000, max: 300, name: 'api' }));
app.use('/api', validatePaginationQuery);

// Security middleware
app.use(helmet());

// CORS configuration
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "http://localhost:6001",
    credentials: true,
  })
);

// Body parser (retain rawBody for Razorpay webhook signature verification)
app.use(express.json({
  limit: "2mb",
  verify: (req, _res, buf) => {
    (req as Request & { rawBody?: Buffer }).rawBody = buf;
  },
}));
app.use(express.urlencoded({ limit: "256kb", extended: false, parameterLimit: 100 }));

// ============================================================================
// ROUTES - Authentication
// ============================================================================
app.use("/api/auth", rateLimit({ windowMs: 15 * 60_000, max: 30, name: 'auth', key: (req) => `${req.ip}:${String(req.body?.email || '').toLowerCase().slice(0, 120)}` }), authRoutes);
app.use("/api/admin/legal-feeds", legalFeedsRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/study", studyRoutes);
app.use("/api/syllabi", syllabusRoutes);
app.use("/api/law-mappings", lawMappingRoutes);
app.use("/api/articles", articleRoutes);
app.use("/api/blogs", blogRoutes);
app.use("/api/contact", rateLimit({ windowMs: 15 * 60_000, max: 5, name: 'contact', key: (req) => req.ip || 'unknown' }), contactRoutes);
app.use("/api/features", featureRoutes);
app.use("/api/payments", paymentRoutes);

// ============================================================================
// ROUTES - Content Generation
// ============================================================================
app.use("/api/content", contentRoutes);

// ============================================================================
// ROUTES - Answers
// ============================================================================
app.use("/api/answers", answerRoutes);

// ============================================================================
// ROUTES - Quizzes
// ============================================================================
app.use("/api/quizzes", quizRoutes);
app.use("/api/bar-enrollment", barEnrollmentRoutes);

// Health check
app.get("/api/health", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: getDBStatus(),
  });
});

// API documentation
app.get("/api", (_req: Request, res: Response) => {
  res.json({
    message: "LLB Knowledge Platform API",
    version: "1.0.0",
    endpoints: {
      health: "GET /api/health",
      papers: "GET /api/papers",
      "/api/papers/:id/questions": "GET",
      questions: "GET /api/questions",
      stats: "GET /api/stats",
      plugins: "GET /api/plugins",
    },
  });
});

// Get all papers
app.get("/api/papers", authenticate, async (req: Request, res: Response) => {
  try {
    const { semester, subject, university, skip = 0, limit = 20 } = req.query;
    
    const query: any = {};
    const scoped = scopedSemester(req, semester);
    if (scoped !== undefined) query.semester = scoped;
    if (subject) query.subject = subject as string;
    if (university) {
      const value = String(university).trim();
      query.university = { $regex: `^${escapeRegex(value === 'Gujarat University' ? 'GU' : value)}$`, $options: 'i' };
    }

    const total = await Paper.countDocuments(query);
    const { canAccessFeature } = await import('./services/featureAccessService');
    let featureAccess = await canAccessFeature(req, 'question-papers');
    if (!('_id' in featureAccess.feature) || !featureAccess.feature._id) {
      featureAccess = await canAccessFeature(req, 'question-bank');
    }
    const isPreview = featureAccess.isPreview;
    const previewLimit = isPreview ? (featureAccess.previewLimit ?? 2) : undefined;

    const effectiveSkip = isPreview ? 0 : parseInt(skip as string, 10) || 0;
    const effectiveLimit = isPreview ? (previewLimit as number) : parseInt(limit as string, 10) || 20;

    const papers = await Paper.find(query)
      .sort({ year: -1, createdAt: -1 })
      .skip(effectiveSkip)
      .limit(effectiveLimit);

    res.json({
      papers,
      total,
      page: isPreview ? 1 : Math.floor(effectiveSkip / effectiveLimit) + 1,
      preview: isPreview,
      previewLimit,
      hasMore: isPreview && total > (previewLimit as number),
    });
  } catch (error) {
    sendServerError(res, error);
  }
});

// Get one paper's questions
app.get("/api/papers/:paperId/questions", authenticate, requirePaidFeature('question-papers'), async (req: Request, res: Response) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.paperId)) {
      return res.status(400).json({ error: "Invalid paper ID" });
    }
    const { skip = 0, limit = 100 } = req.query;
    const paper = await Paper.findById(req.params.paperId).lean();
    if (!paper) return res.status(404).json({ error: "Paper not found" });
    if (isDemoUser(req.user) && !(await Question.exists({ paperId: paper._id, ...demoQuestionScope(req.user) }))) return res.status(402).json({ error: 'A subscription is required to access this paper', code: 'PAYMENT_REQUIRED' });
    if (!isPrivileged(req.user) && paper.semester !== req.user!.llbSemester) return res.status(404).json({ error: "Paper not found" });
    let query: any = { paperId: req.params.paperId, semester: scopedSemester(req), ...READABLE_QUESTION_FILTER, ...demoQuestionScope(req.user) };
    let questions = await Question.find(query)
      .skip(parseInt(skip as string))
      .limit(parseInt(limit as string))
      .sort({ questionNumber: 1 });
    let total = await Question.countDocuments(query);

    // Imported PDF questions may not have a direct paperId. Fall back to the
    // paper's semester/subject so every paper still opens its relevant bank.
    if (total === 0) {
      if (paper) {
        query = { semester: paper.semester, subject: paper.subject, ...READABLE_QUESTION_FILTER, ...demoQuestionScope(req.user) };
        questions = await Question.find(query)
          .skip(parseInt(skip as string))
          .limit(parseInt(limit as string))
          .sort({ questionNumber: 1 });
        total = await Question.countDocuments(query);
      }
    }
    return res.json({ questions, total });
  } catch (error) {
    return sendServerError(res, error);
  }
});

// Get one paper
app.get("/api/papers/:paperId", authenticate, async (req: Request, res: Response) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.paperId)) {
      return res.status(400).json({ error: "Invalid paper ID" });
    }
    const paper = await Paper.findById(req.params.paperId);
    if (!paper) {
      return res.status(404).json({ error: "Paper not found" });
    }
    if (!isPrivileged(req.user) && paper.semester !== req.user!.llbSemester) return res.status(404).json({ error: "Paper not found" });
    return res.json(paper);
  } catch (error) {
    return sendServerError(res, error);
  }
});

// Get all questions with semester, subject, type, and text filters
app.get("/api/questions", authenticate, async (req: Request, res: Response) => {
  try {
    const { semester, subject, type, label, search, university, skip = 0, limit = 50 } = req.query;
    const query: any = { ...READABLE_QUESTION_FILTER };
    const userSemester = scopedSemester(req, semester);
    if (userSemester) {
      const semesterValues = (Array.isArray(semester) ? semester : [semester])
        .flatMap((value) => String(value).split(','))
        .map((value) => Number(value))
        .filter((value) => Number.isInteger(value) && value >= 1 && value <= 6);
      query.semester = isPrivileged(req.user) && semesterValues.length > 1 ? { $in: [...new Set(semesterValues)] } : (isPrivileged(req.user) && semesterValues.length === 1 ? semesterValues[0] : userSemester);
    } else if (userSemester) {
      query.semester = userSemester;
    }
    if (subject) query.subject = { $regex: `^${escapeRegex(subject as string)}$`, $options: "i" };
    // Demo access is intentionally scoped to the complete IMP-Dec-26
    // collection. Do not narrow it again using the demo account profile's
    // university, because those questions can span source universities.
    if (university && !isDemoUser(req.user)) {
      const universityValue = String(university).trim();
      query.$or = [
        { 'source.university': { $regex: `^${escapeRegex(universityValue)}$`, $options: 'i' } },
        { 'source.university': { $regex: `^${escapeRegex(universityValue === 'Gujarat University' ? 'GU' : 'Gujarat University')}$`, $options: 'i' } },
      ];
    }
    if (type) query.type = (type as string).toUpperCase();
    if (label) {
      const labelValue = String(label).trim();
      if (labelValue.startsWith('IMP-Dec-26:')) {
        query.tags = { $all: ['IMP-Dec-26', labelValue.slice('IMP-Dec-26:'.length)] };
      } else {
        query.tags = { $regex: `^${escapeRegex(labelValue)}$`, $options: "i" };
      }
    }
    if (search) {
      query.$and = [
        ...READABLE_QUESTION_FILTER.$and,
        {
          $or: [
            { questionText: { $regex: escapeRegex(search as string).slice(0, 200), $options: "i" } },
            { tags: { $regex: escapeRegex(search as string).slice(0, 200), $options: "i" } },
          ],
        },
      ];
    }
    Object.assign(query, demoQuestionScope(req.user));
    const { canAccessFeature } = await import('./services/featureAccessService');
    const access = await canAccessFeature(req, 'question-bank');
    if (!access.allowed) {
      return res.status(access.reason === 'feature_disabled' ? 403 : 402).json({
        error: access.reason === 'feature_disabled' ? 'This feature is currently unavailable' : 'An active subscription is required to access this feature',
        code: access.reason === 'feature_disabled' ? 'FEATURE_DISABLED' : 'PAYMENT_REQUIRED',
        feature: 'question-bank',
      });
    }
    const isPreview = access.isPreview;
    const offset = isPreview ? 0 : parseInt(skip as string);
    const pageSize = isPreview ? (access.previewLimit ?? 1) : Math.min(parseInt(limit as string), 100);
    const [questions, total] = await Promise.all([
      Question.find(query).skip(offset).limit(pageSize).sort({ semester: 1, subject: 1, questionNumber: 1 }),
      Question.countDocuments(query),
    ]);
    return res.json({ questions, total, page: Math.floor(offset / pageSize) + 1, preview: isPreview, previewLimit: access.previewLimit });
  } catch (error) {
    return sendServerError(res, error);
  }
});

app.get("/api/questions/filters", authenticate, async (req: Request, res: Response) => {
  try {
    const blueprintPapers = await Paper.find({ fileName: { $regex: /^semester1-syllabus-working-blueprint/i } }).select('_id').lean();
    const semester = scopedSemester(req);
    const rawSubjects = await Question.distinct("subject", { ...READABLE_QUESTION_FILTER, ...demoQuestionScope(req.user), ...(semester ? { semester } : {}), paperId: { $nin: blueprintPapers.map((paper) => paper._id) }, subject: { $nin: [null, ""] } });
    const semester1Subjects = Object.values(SEMESTER1_SUBJECTS).filter((subject) => rawSubjects.includes(subject));
    const subjects = rawSubjects.filter((subject) => !Object.values(SEMESTER1_SUBJECTS).includes(subject as any));
    const decSubjectStats = await Question.aggregate([
      { $match: { ...READABLE_QUESTION_FILTER, ...demoQuestionScope(req.user), tags: 'IMP-Dec-26' } },
      { $unwind: '$tags' },
      { $match: { tags: { $in: ['BNS-I', 'BNS-II', 'TORTS', 'CONTRACT', 'LAW-JOURNAL', 'CONSTITUTIONAL-HISTORY'] } } },
      { $group: { _id: '$tags', count: { $sum: 1 } } },
    ]);
    const collectionLabels: Record<string, string> = {
      'IMP-Dec-26': 'Important questions · Dec 2026',
      'IMP-Dec-26:BNS-I': 'Criminal Law I · Dec 2026',
      'IMP-Dec-26:BNS-II': 'Criminal Law II · Dec 2026',
      'IMP-Dec-26:TORTS': 'Torts · Dec 2026',
      'IMP-Dec-26:CONTRACT': 'Contract · Dec 2026',
      'IMP-Dec-26:LAW-JOURNAL': 'Law Journal · Dec 2026',
      'IMP-Dec-26:CONSTITUTIONAL-HISTORY': 'Constitutional History · Dec 2026',
    };
    const collections = [
      { value: 'IMP-Dec-26', count: await Question.countDocuments({ ...READABLE_QUESTION_FILTER, ...demoQuestionScope(req.user), tags: 'IMP-Dec-26' }) },
      ...decSubjectStats.map((item) => ({ value: `IMP-Dec-26:${item._id}`, count: item.count })),
    ];
    res.json({ semesters: semester ? [semester] : [1, 2, 3, 4, 5, 6], subjects: [...new Set([...semester1Subjects, ...subjects])].sort(), labels: collections.map((item) => ({ ...item, label: collectionLabels[item.value] || item.value })) });
  } catch (error) {
    sendServerError(res, error);
  }
});

// Get previous/next questions in the current question-bank result set.
app.get("/api/questions/:questionId/navigation", authenticate, async (req: Request, res: Response) => {
  try {
    const { semester, subject, type, label, search, university } = req.query;
    const query: any = { ...READABLE_QUESTION_FILTER };
    const userSemester = scopedSemester(req, semester);
    if (semester || userSemester) {
      const semesterValues = (Array.isArray(semester) ? semester : [semester])
        .flatMap((value) => String(value).split(','))
        .map((value) => Number(value))
        .filter((value) => Number.isInteger(value) && value >= 1 && value <= 6);
      query.semester = isPrivileged(req.user) && semesterValues.length > 1 ? { $in: [...new Set(semesterValues)] } : (isPrivileged(req.user) && semesterValues.length === 1 ? semesterValues[0] : userSemester);
    }
    if (subject) query.subject = { $regex: `^${escapeRegex(subject as string)}$`, $options: "i" };
    if (type) query.type = (type as string).toUpperCase();
    if (label) {
      const labelValue = String(label).trim();
      query.tags = labelValue.startsWith('IMP-Dec-26:')
        ? { $all: ['IMP-Dec-26', labelValue.slice('IMP-Dec-26:'.length)] }
        : { $regex: `^${escapeRegex(labelValue)}$`, $options: "i" };
    }
    if (university) {
      const universityValue = String(university).trim();
      query.$or = [
        { 'source.university': { $regex: `^${escapeRegex(universityValue)}$`, $options: 'i' } },
        { 'source.university': { $regex: `^${escapeRegex(universityValue === 'Gujarat University' ? 'GU' : 'Gujarat University')}$`, $options: 'i' } },
      ];
    }
    if (search) {
      query.$and = [
        ...READABLE_QUESTION_FILTER.$and,
        { $or: [
          { questionText: { $regex: escapeRegex(search as string).slice(0, 200), $options: "i" } },
          { tags: { $regex: escapeRegex(search as string).slice(0, 200), $options: "i" } },
        ] },
      ];
    }
    Object.assign(query, demoQuestionScope(req.user));
    const orderedQuestions = await Question.find(query).select('_id questionNumber').sort({ semester: 1, subject: 1, questionNumber: 1 }).lean();
    const currentIndex = orderedQuestions.findIndex((item) => String(item._id) === String(req.params.questionId));
    return res.json({
      previous: currentIndex > 0 ? orderedQuestions[currentIndex - 1] : null,
      next: currentIndex >= 0 && currentIndex < orderedQuestions.length - 1 ? orderedQuestions[currentIndex + 1] : null,
      total: orderedQuestions.length,
      position: currentIndex >= 0 ? currentIndex + 1 : null,
    });
  } catch (error) {
    return sendServerError(res, error);
  }
});

// Get repeated question groups without requiring the user to open each question.
app.get("/api/questions/repeated", authenticate, requirePaidFeature('question-bank'), async (req: Request, res: Response) => {
  try {
    const { semester, subject, type, limit = 50 } = req.query;
    const query: any = {
      ...READABLE_QUESTION_FILTER,
      relatedQuestionIds: { $exists: true, $ne: [] },
    };
    const userSemester = scopedSemester(req, semester);
    if (semester || userSemester) {
      const semesters = String(semester).split(',').map(Number).filter((value) => Number.isInteger(value) && value >= 1 && value <= 6);
      query.semester = isPrivileged(req.user) && semesters.length > 1 ? { $in: [...new Set(semesters)] } : (isPrivileged(req.user) && semesters.length === 1 ? semesters[0] : userSemester);
    }
    if (subject) query.subject = { $regex: `^${escapeRegex(String(subject))}$`, $options: "i" };
    if (type) query.type = String(type).toUpperCase();
    Object.assign(query, demoQuestionScope(req.user));

    const questions = await Question.find(query)
      .select('_id questionText questionTextGu questionNumber subject semester marks relatedQuestionIds source paperId')
      .lean();
    const byId = new Map(questions.map((question: any) => [String(question._id), question]));
    const visited = new Set<string>();
    const groups: any[] = [];

    for (const question of questions as any[]) {
      const start = String(question._id);
      if (visited.has(start)) continue;
      const component: string[] = [];
      const queue = [start];
      visited.add(start);
      while (queue.length) {
        const current = queue.shift()!;
        component.push(current);
        const currentQuestion = byId.get(current) as any;
        for (const relatedId of currentQuestion?.relatedQuestionIds || []) {
          const related = String(relatedId);
          if (byId.has(related) && !visited.has(related)) {
            visited.add(related);
            queue.push(related);
          }
        }
      }
      if (component.length < 2) continue;
      const members = component.map((id) => byId.get(id)).filter(Boolean) as any[];
      members.sort((a, b) => Number(b.source?.year || 0) - Number(a.source?.year || 0));
      const representative = members[0];
      groups.push({
        id: component.sort()[0],
        questionText: representative.questionText,
        questionTextGu: representative.questionTextGu,
        subject: representative.subject,
        semester: representative.semester,
        marks: representative.marks,
        repeatCount: members.length,
        years: [...new Set(members.map((item) => item.source?.year).filter(Boolean))].sort((a, b) => b - a),
        lastAskedYear: members[0].source?.year || null,
        questionIds: members.map((item) => String(item._id)),
        appearances: members.map((item) => ({
          id: String(item._id),
          questionNumber: item.questionNumber,
          year: item.source?.year || null,
          marks: item.marks,
        })),
      });
    }

    groups.sort((a, b) => b.repeatCount - a.repeatCount || (b.lastAskedYear || 0) - (a.lastAskedYear || 0));
    const pageSize = Math.min(Math.max(Number(limit) || 50, 1), 100);
    return res.json({ groups: groups.slice(0, pageSize), total: groups.length });
  } catch (error) {
    return sendServerError(res, error);
  }
});

// Get one question
app.get("/api/questions/:questionId", authenticate, async (req: Request, res: Response) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.questionId)) {
      return res.status(400).json({ error: "Invalid question ID" });
    }
    const question = await Question.findOne({ _id: req.params.questionId, ...(scopedSemester(req) ? { semester: scopedSemester(req) } : {}), ...READABLE_QUESTION_FILTER, ...demoQuestionScope(req.user) }).lean();
    if (!question) return res.status(404).json({ error: "Question not found" });
    const paper = await Paper.findById(question.paperId).select('title year examMonth university subject semester fileName').lean();
    const relatedQuestions = question.relatedQuestionIds?.length
      ? await Question.find({ _id: { $in: question.relatedQuestionIds }, ...READABLE_QUESTION_FILTER, ...demoQuestionScope(req.user) })
        .select('questionNumber questionText questionTextGu marks subject paperId')
        .lean()
      : [];
    const relatedPaperIds = [...new Set(relatedQuestions.map((item: any) => String(item.paperId)))];
    const relatedPapers = relatedPaperIds.length
      ? await Paper.find({ _id: { $in: relatedPaperIds } }).select('title year examMonth university').lean()
      : [];
    const relatedPaperMap = new Map(relatedPapers.map((item: any) => [String(item._id), item]));
    const related = relatedQuestions.map((item: any) => ({ ...item, paper: relatedPaperMap.get(String(item.paperId)) || null }));
    return res.json({ question: { ...question, paper, relatedQuestions: related } });
  } catch (error) {
    return sendServerError(res, error);
  }
});

// Get questions by semester
app.get("/api/questions/semester/:semester", authenticate, requirePaidFeature('question-bank'), async (req: Request, res: Response): Promise<any> => {
  try {
    const { semester } = req.params;
    const { subject, type, skip = 0, limit = 50 } = req.query;

    const effectiveSemester = scopedSemester(req, semester);
    if (!effectiveSemester) return res.status(400).json({ error: "Invalid semester" });
    const query: any = { semester: effectiveSemester, ...READABLE_QUESTION_FILTER, ...demoQuestionScope(req.user) };
    if (subject) query.subject = (subject as string).toUpperCase();
    if (type) query.type = (type as string).toUpperCase();

    const questions = await Question.find(query)
      .skip(parseInt(skip as string))
      .limit(parseInt(limit as string))
      .sort({ questionNumber: 1 });

    const total = await Question.countDocuments(query);

    res.json({
      questions,
      total,
      semester: effectiveSemester,
    });
  } catch (error) {
    sendServerError(res, error);
  }
});

// Get statistics
app.get("/api/stats", async (_req: Request, res: Response) => {
  try {
    const totalPapers = await Paper.countDocuments();
    const totalQuestions = await Question.countDocuments(READABLE_QUESTION_FILTER);
    
    const byType = await Question.aggregate([
      { $match: READABLE_QUESTION_FILTER },
      { $group: { _id: "$type", count: { $sum: 1 } } },
    ]);

    const bySemester = await Question.aggregate([
      { $match: READABLE_QUESTION_FILTER },
      { $group: { _id: "$semester", count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);

    const bySubject = await Question.aggregate([
      { $match: READABLE_QUESTION_FILTER },
      { $group: { _id: "$subject", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    res.json({
      totalPapers,
      totalQuestions,
      byType: Object.fromEntries(byType.map((x: any) => [x._id, x.count])),
      bySemester: Object.fromEntries(bySemester.map((x: any) => [x._id, x.count])),
      bySubject: Object.fromEntries(bySubject.map((x: any) => [x._id, x.count])),
    });
  } catch (error) {
    sendServerError(res, error);
  }
});

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    error: "Not Found",
    path: req.path,
    method: req.method,
  });
});

// Error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("Error:", err);
  res.status(500).json({
    error: "Internal Server Error",
    message: process.env.NODE_ENV === "development" ? err.message : undefined,
  });
});

// ============================================================================
// PLUGIN SYSTEM INITIALIZATION - DISABLED
// ============================================================================
// Plugins are kept in backend but not initialized during server startup
// They can be added later without blocking the main server

// ============================================================================
// SERVER START
// ============================================================================

async function startServer() {
  try {
    // Connect to database
    await connectDB();
    await ensureDemoUser();

    // Start listening
    app.listen(PORT, () => {
      console.log(`\n${"=".repeat(60)}`);
      console.log(`LLB Knowledge Platform - Backend Server`);
      console.log(`${"=".repeat(60)}`);
      console.log(`✓ Server running on http://localhost:${PORT}`);
      console.log(`✓ Environment: ${process.env.NODE_ENV || "development"}`);
      console.log(`✓ API: http://localhost:${PORT}/api`);
      console.log(`✓ Database: ${getDBStatus()}`);
      console.log(`${"=".repeat(60)}\n`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

// Start the server only when running as a normal Node process. Netlify imports
// this app into one serverless function and owns the request lifecycle there.
if (process.env.NETLIFY !== "true") {
  startServer();
}

export default app;
