import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/database';
import { Question } from '../models/Question';

const IMP26_QUESTION_IDS = [
  '6af1b720a6ec6a965d4bc99c',
  '6af1b720a6ec6a965d4bc9a5',
  '6af1b720a6ec6a965d4bc9ae',
  '6af1b721a6ec6a965d4bc9b7',
];

async function main(): Promise<void> {
  await connectDB();
  try {
    const ids = IMP26_QUESTION_IDS.map((id) => new mongoose.Types.ObjectId(id));
    const result = await Question.updateMany(
      { _id: { $in: ids } },
      { $addToSet: { tags: 'IMP26' } },
    );
    console.log(JSON.stringify({ label: 'IMP26', matched: result.matchedCount, modified: result.modifiedCount }));
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
