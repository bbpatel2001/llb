import dotenv from 'dotenv';
import { connectDB, disconnectDB } from '../config/database';
import { Answer } from '../models/Answer';
import { Question } from '../models/Question';
import { AnswerLanguage, isAnswerLanguage } from '../config/languages';
import { verifyTranslation } from '../services/answerTranslationVerificationService';

dotenv.config();

const targetLanguages = process.argv.slice(3).filter(isAnswerLanguage).filter((language) => language !== 'en' && language !== 'gu') as AnswerLanguage[];
const questionId = process.argv[2];

const languageNames: Record<AnswerLanguage, string> = { en: 'English', gu: 'Gujarati', mr: 'Marathi', hi: 'Hindi', ta: 'Tamil', te: 'Telugu', or: 'Odia', kn: 'Kannada' };

async function translate(source: string, language: AnswerLanguage, marks: number): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY is required for AI translation');
  const response = await fetch(process.env.OPENAI_API_URL || 'https://api.openai.com/v1/chat/completions', {
    method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: process.env.AI_TRANSLATION_MODEL || 'gpt-4o-mini', temperature: 0.15, max_tokens: 7000, messages: [
      { role: 'system', content: 'You are a senior Indian law professor and native legal-language editor. Translate; do not summarize. Preserve every heading, paragraph, explanation, example, case, limitation, legal distinction, maxim, number, date, and conclusion. Keep case names, citations, Latin maxims, statute names, sections, and dates exactly as written. Return only the translated answer. Use clear headings marked with ##. For a 20/25-mark answer, produce 1,600-2,200 words.' },
      { role: 'user', content: `Translate this complete ${marks}-mark law answer into ${languageNames[language]}. Maintain equivalent coverage and length.\n\nSOURCE ANSWER:\n${source}` },
    ] }),
  });
  if (!response.ok) throw new Error(`Translation API failed: ${response.status} ${await response.text()}`);
  const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('Translation API returned empty text');
  return text;
}

async function main() {
  if (!questionId || targetLanguages.length === 0) throw new Error('Usage: npx tsx src/scripts/translateAnswer.ts <questionId> <mr> <hi> ...');
  await connectDB();
  try {
    const question = await Question.findById(questionId).select('marks');
    if (!question) throw new Error('Question not found');
    const targetMarks = Number(question.marks) >= 20 ? 25 : Number(question.marks) || 15;
    const source = await Answer.findOne({ questionId, language: 'en', type: 'long', targetMarks }).sort({ verified: -1, wordCount: -1 });
    if (!source) throw new Error('No English/Gujarati long answer found for this question');
    const sourceVersion = source.sourceVersion || 1;
    const results = [];
    for (const language of targetLanguages) {
      const text = await translate(source.text, language, source.targetMarks || 25);
      const check = verifyTranslation(source.text, text, source.targetMarks || 25, language);
      const saved = await Answer.findOneAndUpdate(
        { questionId: source.questionId, type: source.type, targetMarks: source.targetMarks, language },
        { $set: { paperId: source.paperId, text, wordCount: check.wordCount, sourceAnswerId: source._id, sourceLanguage: source.language || 'en', sourceVersion, translationStatus: 'ai_draft', generatedBy: 'ai', verified: false, reviewStatus: 'review_required', reviewNotes: JSON.stringify(check), qualityScore: check.passed ? 7 : 0, difficulty: source.difficulty, keyPoints: source.keyPoints, studyTips: source.studyTips, sources: source.sources } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
      results.push({ language, answerId: String(saved._id), ...check });
    }
    console.log(JSON.stringify({ sourceAnswerId: String(source._id), results }, null, 2));
  } finally { await disconnectDB(); }
}

void main().catch((error) => { console.error(error); process.exitCode = 1; });
