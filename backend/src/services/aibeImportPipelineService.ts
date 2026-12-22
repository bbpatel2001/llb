import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { AnswerLanguage } from '../config/languages';
import { Answer, Question, Quiz } from '../models/index';
import { generateTranslation } from './answerTranslationService';

export interface RawAibeQuestion {
  examEdition?: string; // e.g., "AIBE-XIX", "AIBE-XVIII"
  subject: string;
  subjectKey?: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface AibeImportOptions {
  translate?: boolean;
  createMockQuiz?: boolean;
  quizTitle?: string;
  createdBy?: string;
}

export interface AibeImportResult {
  totalReceived: number;
  insertedCount: number;
  duplicatesSkipped: number;
  quizId?: string;
  translationsGenerated: number;
  translationErrors: number;
}

const TARGET_LANGUAGES: AnswerLanguage[] = ['gu', 'hi', 'mr', 'ta', 'te', 'or', 'kn'];

export function normalizeAibeQuestionText(text: string): string {
  return text
    .replace(/^\s*(?:Q\.?\s*\d+|\d+[.)])\s*/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function questionFingerprint(text: string): string {
  return crypto.createHash('sha256').update(normalizeAibeQuestionText(text)).digest('hex');
}

export function deduplicateAibeQuestions(items: RawAibeQuestion[]): {
  unique: RawAibeQuestion[];
  inBatchDuplicates: number;
} {
  const seen = new Set<string>();
  const unique: RawAibeQuestion[] = [];
  let inBatchDuplicates = 0;

  for (const item of items) {
    if (!item.question || !Array.isArray(item.options) || item.options.length < 2) {
      continue;
    }
    const fp = questionFingerprint(item.question);
    if (seen.has(fp)) {
      inBatchDuplicates += 1;
      continue;
    }
    seen.add(fp);
    unique.push({
      ...item,
      question: item.question.replace(/^\s*(?:Q\.?\s*\d+|\d+[.)])\s*/i, '').trim(),
      options: item.options.map((o) => o.trim()),
    });
  }

  return { unique, inBatchDuplicates };
}

export async function importAibeQuestions(
  items: RawAibeQuestion[],
  options: AibeImportOptions = {},
): Promise<AibeImportResult> {
  const { unique, inBatchDuplicates } = deduplicateAibeQuestions(items);
  let duplicatesSkipped = inBatchDuplicates;
  let insertedCount = 0;
  let translationsGenerated = 0;
  let translationErrors = 0;

  const insertedQuestions: Array<{ _id: mongoose.Types.ObjectId; explanation?: string }> = [];

  for (const item of unique) {
    const existing = await Question.findOne({
      questionText: { $regex: new RegExp(`^${item.question.slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i') },
    })
      .select('_id questionText')
      .lean();

    if (existing && questionFingerprint(String(existing.questionText || '')) === questionFingerprint(item.question)) {
      duplicatesSkipped += 1;
      continue;
    }

    const correctOption = item.options[item.correctIndex] ?? item.options[0];
    const doc = await Question.create({
      subject: item.subject,
      questionText: item.question,
      questionType: 'mcq',
      options: item.options,
      correctAnswer: correctOption,
      explanation: item.explanation || '',
      marks: 1,
      tags: ['aibe', item.subjectKey || 'general', item.examEdition || 'aibe-past-paper'].filter(Boolean),
    });

    insertedCount += 1;
    insertedQuestions.push({ _id: doc._id as mongoose.Types.ObjectId, explanation: item.explanation });

    if (options.translate && item.explanation && item.explanation.trim().length > 0) {
      for (const lang of TARGET_LANGUAGES) {
        try {
          const translated = await generateTranslation(item.explanation, lang, 1);
          await Answer.findOneAndUpdate(
            { questionId: doc._id, type: 'short', targetMarks: 1, language: lang },
            {
              $set: {
                text: translated,
                wordCount: translated.split(/\s+/).filter(Boolean).length,
                targetMarks: 1,
                sourceLanguage: 'en',
                translationStatus: 'ai_draft',
                generatedBy: 'ai',
                verified: false,
                reviewStatus: 'review_required',
              },
            },
            { upsert: true, new: true, setDefaultsOnInsert: true },
          );
          translationsGenerated += 1;
        } catch {
          translationErrors += 1;
        }
      }
    }
  }

  let quizId: string | undefined;
  if (options.createMockQuiz && insertedQuestions.length > 0) {
    const quiz = await Quiz.create({
      title: options.quizTitle || `AIBE Mock Test (${new Date().toISOString().slice(0, 10)})`,
      description: 'Imported AIBE past-paper / practice MCQ set',
      subject: 'AIBE',
      semester: 0,
      difficulty: 'intermediate',
      totalMarks: insertedQuestions.length,
      duration: 210,
      questions: insertedQuestions.map((q, idx) => ({
        questionId: q._id,
        marks: 1,
        order: idx + 1,
      })),
      createdBy: options.createdBy || 'system',
      isPaid: false,
      visibility: 'public',
      tags: ['aibe', 'mock-test'],
    });
    quizId = String(quiz._id);
  }

  return {
    totalReceived: items.length,
    insertedCount,
    duplicatesSkipped,
    quizId,
    translationsGenerated,
    translationErrors,
  };
}
