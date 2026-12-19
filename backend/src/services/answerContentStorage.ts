import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import crypto from 'node:crypto';

export const PUBLIC_ANSWER_VISIBILITY = {
  $or: [
    { translationStatus: { $in: ['source', 'approved', 'published'] } },
    { translationStatus: { $exists: false } },
  ],
};

export interface StoredAnswerContent {
  text: string;
  formattedContent?: unknown;
}

export interface AnswerContentStorageRef {
  provider: 'r2';
  key: string;
  contentType: 'application/json';
  bytes: number;
  sha256: string;
}

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required when R2 answer storage is enabled`);
  return value;
}

export function isR2AnswerStorageEnabled(): boolean {
  return process.env.ANSWER_STORAGE_PROVIDER === 'r2' || Boolean(
    process.env.R2_ENDPOINT && process.env.R2_BUCKET && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY,
  );
}

function client(): S3Client {
  return new S3Client({
    region: 'auto',
    endpoint: required('R2_ENDPOINT'),
    // Cloudflare R2's S3 endpoint is account-scoped. Keep the bucket in the
    // request path instead of turning it into a bucket subdomain, which can
    // cause DNS or signature failures with custom R2 endpoints.
    forcePathStyle: true,
    credentials: {
      accessKeyId: required('R2_ACCESS_KEY_ID'),
      secretAccessKey: required('R2_SECRET_ACCESS_KEY'),
    },
  });
}

function sha256(value: Buffer | string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function answerContentKey(questionId: string, language: string, type = 'long', targetMarks = 25): string {
  return `answers/${questionId}/${type}/${language}/${targetMarks}.json`;
}

export async function putAnswerContent(key: string, content: StoredAnswerContent): Promise<AnswerContentStorageRef> {
  const body = Buffer.from(JSON.stringify(content), 'utf8');
  await client().send(new PutObjectCommand({
    Bucket: required('R2_BUCKET'),
    Key: key,
    Body: body,
    ContentType: 'application/json',
  }));
  return { provider: 'r2', key, contentType: 'application/json', bytes: body.byteLength, sha256: sha256(body) };
}

export async function getAnswerContent(ref: AnswerContentStorageRef): Promise<StoredAnswerContent> {
  const result = await client().send(new GetObjectCommand({ Bucket: required('R2_BUCKET'), Key: ref.key }));
  if (!result.Body) throw new Error(`R2 answer object ${ref.key} returned an empty body`);
  const content = JSON.parse(await result.Body.transformToString()) as StoredAnswerContent;
  if (!content || typeof content.text !== 'string') throw new Error(`R2 answer object ${ref.key} has invalid content`);
  return content;
}

export async function deleteAnswerContent(ref: AnswerContentStorageRef): Promise<void> {
  await client().send(new DeleteObjectCommand({ Bucket: required('R2_BUCKET'), Key: ref.key }));
}

export async function hydrateAnswerContent<T extends Record<string, any>>(answer: T): Promise<T> {
  const ref = answer.contentStorage as AnswerContentStorageRef | undefined;
  if (!ref || ref.provider !== 'r2' || typeof answer.text === 'string' && answer.text.length > 0) return answer;
  const content = await getAnswerContent(ref);
  return { ...answer, text: content.text, formattedContent: content.formattedContent };
}
