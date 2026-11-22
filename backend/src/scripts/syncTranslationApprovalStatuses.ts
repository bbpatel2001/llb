import { connectDB, disconnectDB } from '../config/database';
import { Answer } from '../models/Answer';

async function main() {
  await connectDB();
  try {
    const approved = await Answer.updateMany(
      { translationStatus: 'ai_draft', reviewStatus: 'approved' },
      { $set: { translationStatus: 'approved' } },
    );
    console.log(JSON.stringify({ matched: approved.matchedCount, updated: approved.modifiedCount }));
  } finally { await disconnectDB(); }
}

void main().catch((error) => { console.error(error); process.exitCode = 1; });
