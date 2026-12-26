import dotenv from 'dotenv';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { AnswerLanguage } from '../config/languages';
import { getAibeQuestionsFromR2 } from '../services/aibeImportPipelineService';

dotenv.config();

const TARGET_LANGUAGES: Array<{ code: AnswerLanguage; name: string }> = [
  { code: 'gu', name: 'Gujarati' },
  { code: 'hi', name: 'Hindi' },
  { code: 'mr', name: 'Marathi' },
  { code: 'ta', name: 'Tamil' },
  { code: 'te', name: 'Telugu' },
  { code: 'or', name: 'Odia' },
  { code: 'kn', name: 'Kannada' },
];

async function translateMcq(
  question: string,
  options: string[],
  explanation: string,
  langName: string,
): Promise<{ question: string; options: string[]; explanation: string }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY is required');

  const response = await fetch(process.env.OPENAI_API_URL || 'https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.AI_TRANSLATION_MODEL || 'gpt-4o-mini',
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `You are a senior Indian law professor. Translate the given AIBE MCQ JSON into ${langName}. Keep legal terms, section numbers, and case names accurate. Return ONLY valid JSON with keys: "question" (string), "options" (array of ${options.length} strings), "explanation" (string).`,
        },
        {
          role: 'user',
          content: JSON.stringify({ question, options, explanation }),
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API error ${response.status}: ${await response.text()}`);
  }
  const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error('Empty translation response');
  return JSON.parse(content) as { question: string; options: string[]; explanation: string };
}

async function main() {
  const questions = await getAibeQuestionsFromR2();
  let translatedCount = 0;

  for (const q of questions) {
    q.translations = q.translations || {};
    for (const lang of TARGET_LANGUAGES) {
      if (q.translations[lang.code]?.question && q.translations[lang.code]?.options?.length === q.options.length) {
        continue;
      }
      const tr = await translateMcq(q.question, q.options, q.explanation || '', lang.name);
      q.translations[lang.code] = tr;
      translatedCount += 1;
      console.log(`Translated ${q.id} -> ${lang.code}`);
    }
  }

  const client = new S3Client({
    region: 'auto',
    endpoint: process.env.R2_ENDPOINT!.trim(),
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!.trim(),
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!.trim(),
    },
  });

  await client.send(new PutObjectCommand({
    Bucket: process.env.R2_BUCKET!.trim(),
    Key: 'aibe/questions.json',
    Body: Buffer.from(JSON.stringify(questions, null, 2), 'utf8'),
    ContentType: 'application/json; charset=utf-8',
  }));

  console.log(`Done! Added ${translatedCount} translations across all 8 languages in R2.`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Translation failed:', err);
  process.exit(1);
});
