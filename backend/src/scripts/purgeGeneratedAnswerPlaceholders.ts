import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/database';
import { Answer } from '../models/Answer';
import { deleteAnswerContent, AnswerContentStorageRef } from '../services/answerContentStorage';

dotenv.config();

async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');
  await connectDB();
  let scanned = 0;
  let purged = 0;
  try {
    const cursor = Answer.find({
      'contentStorage.provider': 'r2',
      'contentStorage.bytes': { $lt: 1000 },
      'sources.title': /^Generated Answer/i,
    }).select({ contentStorage: 1 }).cursor();
    const purge = async (answer: any) => {
      scanned += 1;
      if (!dryRun) {
        await deleteAnswerContent(answer.contentStorage as AnswerContentStorageRef);
        await Answer.updateOne({ _id: answer._id }, { $unset: { contentStorage: 1 } });
      }
      purged += 1;
    };
    let batch: any[] = [];
    for await (const answer of cursor) {
      batch.push(answer);
      if (batch.length >= 25) {
        await Promise.all(batch.map(purge));
        batch = [];
      }
    }
    if (batch.length) await Promise.all(batch.map(purge));
    console.log(JSON.stringify({ scanned, purged, dryRun }, null, 2));
  } finally {
    await mongoose.disconnect();
  }
}

void main().catch((error: unknown) => {
  console.error('Generated placeholder purge failed:', error);
  process.exitCode = 1;
});
