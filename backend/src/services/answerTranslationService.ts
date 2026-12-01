import { AnswerLanguage } from '../config/languages';
import { Answer } from '../models/Answer';
import { verifyTranslation } from './answerTranslationVerificationService';
import { answerContentKey, hydrateAnswerContent, isR2AnswerStorageEnabled, putAnswerContent } from './answerContentStorage';

const names: Record<AnswerLanguage, string> = { en: 'English', gu: 'Gujarati', mr: 'Marathi', hi: 'Hindi', ta: 'Tamil', te: 'Telugu', or: 'Odia', kn: 'Kannada' };

export async function generateTranslation(sourceText: string, language: AnswerLanguage, marks: number): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY is required for AI translation');
  const response = await fetch(process.env.OPENAI_API_URL || 'https://api.openai.com/v1/chat/completions', {
    method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: process.env.AI_TRANSLATION_MODEL || 'gpt-4o-mini', temperature: 0.15, max_tokens: 7000, messages: [
      { role: 'system', content: 'You are a senior Indian law professor and native legal-language editor. Translate; do not summarize. Preserve every heading, paragraph, explanation, example, case, limitation, legal distinction, maxim, number, date, section, and conclusion. Keep case names, citations, Latin maxims, statute names, sections, and dates exactly as written. Return only the translated answer and mark headings with ##. For 20/25-mark answers, produce 1,600-2,200 words.' },
      { role: 'user', content: `Translate this complete ${marks}-mark law answer into ${names[language]}. Maintain equivalent coverage and length.\n\nSOURCE ANSWER:\n${sourceText}` },
    ] }),
  });
  if (!response.ok) throw new Error(`Translation API failed: ${response.status} ${await response.text()}`);
  const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('Translation API returned empty text');
  return text;
}

export async function translateAndSaveAnswer(source: any, language: AnswerLanguage) {
  const hydratedSource = await hydrateAnswerContent(source.toObject ? source.toObject() : source);
  const targetMarks = source.targetMarks || 25;
  const text = await generateTranslation(hydratedSource.text, language, targetMarks);
  const check = verifyTranslation(hydratedSource.text, text, targetMarks, language);
  const contentStorage = isR2AnswerStorageEnabled()
    ? await putAnswerContent(answerContentKey(String(source.questionId), language, source.type, targetMarks), { text })
    : undefined;
  const answer = await Answer.findOneAndUpdate(
    { questionId: source.questionId, type: source.type, targetMarks: source.targetMarks, language },
    {
      $set: {
        paperId: source.paperId,
        ...(contentStorage ? { contentStorage } : { text }),
        wordCount: check.wordCount,
        targetMarks,
        sourceAnswerId: source._id,
        sourceLanguage: source.language || 'en',
        sourceVersion: source.sourceVersion || 1,
        translationStatus: 'ai_draft',
        generatedBy: 'ai',
        verified: false,
        reviewStatus: 'review_required',
        reviewNotes: JSON.stringify(check),
        qualityScore: check.passed ? 7 : 0,
        difficulty: source.difficulty,
        keyPoints: source.keyPoints,
        studyTips: source.studyTips,
        sources: source.sources,
      },
      ...(contentStorage ? { $unset: { text: 1, formattedContent: 1 } } : {}),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  return { answer, check };
}
