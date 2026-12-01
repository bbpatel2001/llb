import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/database';
import { Answer } from '../models/Answer';
import { deleteAnswerContent, getAnswerContent, AnswerContentStorageRef } from '../services/answerContentStorage';

dotenv.config();

const placeholderPattern = /This question requires a (?:comprehensive|concise) answer|Question-specific answer guidance|Generated Answer/i;

async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');
  await connectDB();
  let scanned = 0;
  let purged = 0;
  let kept = 0;
  let errors = 0;
  try {
    const cursor = Answer.find({ 'contentStorage.provider': 'r2' }).select({ contentStorage: 1 }).cursor();
    const inspect = async (answer: any): Promise<void> => {
      const ref = answer.contentStorage as AnswerContentStorageRef;
      try {
        const content = await getAnswerContent(ref);
        if (!placeholderPattern.test(content.text || '')) {
          kept += 1;
          return;
        }
        if (!dryRun) {
          await deleteAnswerContent(ref);
          await Answer.updateOne({ _id: answer._id }, { $unset: { contentStorage: 1 } });
        }
        purged += 1;
      } catch (error) {
        errors += 1;
      }
    };
    let batch: any[] = [];
    for await (const answer of cursor) {
      scanned += 1;
      batch.push(answer);
      if (batch.length >= 25) {
        await Promise.all(batch.map(inspect));
        batch = [];
      }
    }
    if (batch.length) await Promise.all(batch.map(inspect));
    console.log(JSON.stringify({ scanned, purged, kept, errors, dryRun }, null, 2));
  } finally {
    await mongoose.disconnect();
  }
}

void main().catch((error: unknown) => {
  console.error('Placeholder purge failed:', error);
  process.exitCode = 1;
});
