import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/database';
import { Answer } from '../models/Answer';
import { answerContentKey, isR2AnswerStorageEnabled, putAnswerContent } from '../services/answerContentStorage';

dotenv.config();

async function main(): Promise<void> {
  if (!isR2AnswerStorageEnabled()) throw new Error('Configure ANSWER_STORAGE_PROVIDER=r2 and the R2 variables before migrating answers');
  const dryRun = process.argv.includes('--dry-run');
  const limitArg = process.argv.find((arg) => arg.startsWith('--limit='));
  const limit = limitArg ? Math.max(Number(limitArg.slice('--limit='.length)) || 0, 0) : 0;

  await connectDB();
  try {
    // Never move the old generic AI placeholder records into R2. They are
    // guidance stubs, not completed answers, and were the source of tiny
    // 150–500 byte objects in the bucket.
    const query = {
      text: { $type: 'string', $ne: '' },
      contentStorage: { $exists: false },
      'sources.title': { $not: /^Generated Answer/i },
    };
    const cursor = Answer.find(query).sort({ _id: 1 }).cursor();
    let scanned = 0;
    let migrated = 0;
    const batchSize = 20;
    let batch: any[] = [];
    const migrateOne = async (answer: any): Promise<void> => {
      const targetMarks = Number(answer.targetMarks || answer.writingGuide?.marks || (answer.type === 'short' ? 5 : 25));
      // Legacy data can contain multiple answer records for the same
      // question/language/marks combination. Include the answer id so those
      // records remain independent in R2 instead of overwriting one another.
      const baseKey = answerContentKey(String(answer.questionId), answer.language || 'en', answer.type, targetMarks);
      const key = `${baseKey.replace(/\.json$/i, '')}/${String(answer._id)}.json`;
      if (dryRun) {
        console.log(`WOULD MIGRATE ${answer._id} -> ${key}`);
        return;
      }
      const ref = await putAnswerContent(key, { text: answer.text, formattedContent: answer.formattedContent });
      await Answer.updateOne({ _id: answer._id }, { $set: { contentStorage: ref }, $unset: { text: 1, formattedContent: 1 } });
      console.log(`MIGRATED ${answer._id} -> ${key}`);
    };
    for await (const answer of cursor) {
      if (limit && scanned >= limit) break;
      batch.push(answer);
      scanned += 1;
      if (batch.length >= batchSize) {
        await Promise.all(batch.map(migrateOne));
        migrated += batch.length;
        batch = [];
      }
    }
    if (batch.length > 0) {
      await Promise.all(batch.map(migrateOne));
      migrated += batch.length;
    }
    console.log(JSON.stringify({ scanned, migrated, dryRun }, null, 2));
  } finally {
    await mongoose.disconnect();
  }
}

void main().catch((error: unknown) => {
  console.error('Answer R2 migration failed:', error);
  process.exitCode = 1;
});
