import { connectDB, disconnectDB } from '../config/database';

const scope = { semester: 1, tags: 'IMP-Dec-26' };

function normalize(text: unknown): string {
  return String(text ?? '')
    .replace(/^\d+[.)]\s*/, '')
    .replace(/\s+\d+\s*$/g, '')
    .replace(/\s+OR\s+.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function answerSignature(answer: Record<string, unknown>): string {
  const stripIds = (value: any): any => {
    if (Array.isArray(value)) return value.map(stripIds);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).filter(([key]) => key !== '_id').map(([key, item]) => [key, stripIds(item)]));
    }
    return value;
  };
  return JSON.stringify({
    type: answer.type,
    language: answer.language,
    text: answer.text,
    formattedContent: stripIds(answer.formattedContent),
    keyPoints: stripIds(answer.keyPoints),
    actsReferred: stripIds(answer.actsReferred),
    casesReferred: stripIds(answer.casesReferred),
    studyTips: stripIds(answer.studyTips),
    targetMarks: answer.targetMarks,
    wordCount: answer.wordCount,
    qualityScore: answer.qualityScore,
    reviewStatus: answer.reviewStatus,
    verified: answer.verified,
  });
}

function answerRank(answer: Record<string, any>): number {
  return (answer.verified ? 1_000_000 : 0) + Number(answer.wordCount ?? 0);
}

async function main() {
  await connectDB();
  const mongoose = (await import('mongoose')).default;
  const db = mongoose.connection.db!;
  const questions = await db.collection('questions').find(scope).sort({ createdAt: 1, _id: 1 }).toArray();
  const groups = new Map<string, any[]>();

  for (const question of questions) {
    const key = [
      normalize(question.questionText),
      String(question.subject ?? '').trim().toLowerCase(),
      String(question.type ?? '').trim().toLowerCase(),
      String(question.marks ?? ''),
    ].join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(question);
  }

  const duplicates = [...groups.values()].filter((group) => group.length > 1);
  if (questions.length !== 286 || duplicates.length !== 143 || duplicates.some((group) => group.length !== 2)) {
    throw new Error(`Safety check failed: found ${questions.length} questions and ${duplicates.length} duplicate groups`);
  }

  const duplicateIds = duplicates.map((group) => group[1]._id);
  const answers = await db.collection('answers').find({ questionId: { $in: duplicateIds } }).toArray();
  const canonicalIds = duplicates.map((group) => group[0]._id);
  const canonicalAnswers = await db.collection('answers').find({ questionId: { $in: canonicalIds } }).toArray();
  const byQuestion = new Map<string, any>();
  for (const answer of [...answers, ...canonicalAnswers]) byQuestion.set(String(answer.questionId), answer);

  for (const group of duplicates) {
    const canonical = group[0];
    const duplicate = group[1];
    const canonicalAnswer = byQuestion.get(String(canonical._id));
    const duplicateAnswer = byQuestion.get(String(duplicate._id));
    if (!canonicalAnswer || !duplicateAnswer || (
      answerSignature(canonicalAnswer) !== answerSignature(duplicateAnswer) &&
      answerRank(duplicateAnswer) <= answerRank(canonicalAnswer)
    )) {
      throw new Error(`Answer safety check failed for question ${canonical._id}`);
    }
  }

  let removedAnswers = 0;
  let removedQuestions = 0;
  for (const group of duplicates) {
    const canonical = group[0];
    const duplicate = group[1];
    const tags = [...new Set([...(canonical.tags ?? []), ...(duplicate.tags ?? [])])];
    await db.collection('questions').updateOne({ _id: canonical._id }, { $set: { tags, updatedAt: new Date() } });
    const canonicalAnswer = byQuestion.get(String(canonical._id));
    const duplicateAnswer = byQuestion.get(String(duplicate._id));
    let answerResult;
    if (answerSignature(canonicalAnswer) === answerSignature(duplicateAnswer)) {
      answerResult = await db.collection('answers').deleteMany({ questionId: duplicate._id });
    } else if (answerRank(duplicateAnswer) > answerRank(canonicalAnswer)) {
      await db.collection('answers').deleteMany({ questionId: canonical._id });
      answerResult = { deletedCount: 1 };
      await db.collection('answers').updateOne(
        { _id: duplicateAnswer._id },
        { $set: { questionId: canonical._id, updatedAt: new Date() } },
      );
    } else {
      answerResult = await db.collection('answers').deleteMany({ questionId: duplicate._id });
    }
    const questionResult = await db.collection('questions').deleteOne({ _id: duplicate._id });
    removedAnswers += answerResult.deletedCount;
    removedQuestions += questionResult.deletedCount;
  }

  const remaining = await db.collection('questions').countDocuments(scope);
  console.log(JSON.stringify({ groups: duplicates.length, removedQuestions, removedAnswers, remaining }));
  await disconnectDB();
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await disconnectDB();
  process.exitCode = 1;
});
