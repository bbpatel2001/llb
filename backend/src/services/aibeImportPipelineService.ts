import crypto from 'node:crypto';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { AnswerLanguage } from '../config/languages';
import { generateTranslation } from './answerTranslationService';

export interface RawAibeQuestion {
  examEdition?: string;
  subject: string;
  subjectKey?: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface StoredAibeQuestion extends RawAibeQuestion {
  id: string;
  translations?: Partial<Record<AnswerLanguage, {
    question: string;
    options: string[];
    explanation: string;
  }>>;
}

export interface AibeImportOptions {
  translate?: boolean;
}

export interface AibeImportResult {
  totalReceived: number;
  insertedCount: number;
  duplicatesSkipped: number;
  r2Key: string;
  translationsGenerated: number;
  translationErrors: number;
}

const AIBE_QUESTIONS_R2_KEY = 'aibe/questions.json';
const TARGET_LANGUAGES: AnswerLanguage[] = ['gu', 'hi', 'mr', 'ta', 'te', 'or', 'kn'];

function getR2Client(): S3Client {
  return new S3Client({
    region: 'auto',
    endpoint: process.env.R2_ENDPOINT!.trim(),
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!.trim(),
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!.trim(),
    },
  });
}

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

export async function getAibeQuestionsFromR2(): Promise<StoredAibeQuestion[]> {
  const bucket = process.env.R2_BUCKET?.trim();
  if (!bucket || !process.env.R2_ENDPOINT) {
    throw new Error('R2 environment variables are not configured');
  }
  const result = await getR2Client().send(new GetObjectCommand({
    Bucket: bucket,
    Key: AIBE_QUESTIONS_R2_KEY,
  }));
  if (!result.Body) return [];
  const raw = await result.Body.transformToString();
  const parsed = JSON.parse(raw) as StoredAibeQuestion[];
  return Array.isArray(parsed) ? parsed : [];
}

export async function importAibeQuestions(
  items: RawAibeQuestion[],
  options: AibeImportOptions = {},
): Promise<AibeImportResult> {
  let existing: StoredAibeQuestion[] = [];
  try {
    existing = await getAibeQuestionsFromR2();
  } catch {
    existing = [];
  }

  const seen = new Set(existing.map((q) => questionFingerprint(q.question)));
  let duplicatesSkipped = 0;
  let insertedCount = 0;
  let translationsGenerated = 0;
  let translationErrors = 0;

  for (const item of items) {
    if (!item.question || !Array.isArray(item.options) || item.options.length < 2) continue;
    const fp = questionFingerprint(item.question);
    if (seen.has(fp)) {
      duplicatesSkipped += 1;
      continue;
    }
    seen.add(fp);

    const translations: Partial<Record<AnswerLanguage, { question: string; options: string[]; explanation: string }>> = {};
    if (options.translate && item.explanation && item.explanation.trim().length > 0) {
      for (const lang of TARGET_LANGUAGES) {
        try {
          const translated = await generateTranslation(item.explanation, lang, 1);
          translations[lang] = {
            question: item.question,
            options: item.options,
            explanation: translated,
          };
          translationsGenerated += 1;
        } catch {
          translationErrors += 1;
        }
      }
    }

    existing.push({
      id: fp.slice(0, 16),
      examEdition: item.examEdition || 'AIBE',
      subject: item.subject,
      subjectKey: item.subjectKey || 'general',
      question: item.question.replace(/^\s*(?:Q\.?\s*\d+|\d+[.)])\s*/i, '').trim(),
      options: item.options.map((o) => o.trim()),
      correctIndex: item.correctIndex,
      explanation: item.explanation || '',
      translations,
    });
    insertedCount += 1;
  }

  const bucket = process.env.R2_BUCKET!.trim();
  await getR2Client().send(new PutObjectCommand({
    Bucket: bucket,
    Key: AIBE_QUESTIONS_R2_KEY,
    Body: Buffer.from(JSON.stringify(existing, null, 2), 'utf8'),
    ContentType: 'application/json; charset=utf-8',
  }));

  return {
    totalReceived: items.length,
    insertedCount,
    duplicatesSkipped,
    r2Key: AIBE_QUESTIONS_R2_KEY,
    translationsGenerated,
    translationErrors,
  };
}
