import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { importAibeQuestions, RawAibeQuestion } from '../services/aibeImportPipelineService';

dotenv.config();

async function main() {
  const args = process.argv.slice(2);
  const fileIdx = args.indexOf('--file');
  const filePath = fileIdx >= 0 ? args[fileIdx + 1] : undefined;
  const translate = args.includes('--translate');

  if (!filePath) {
    console.error('Usage: npx tsx src/scripts/importAibeQuestions.ts --file <questions.json> [--translate]');
    process.exit(1);
  }

  const resolved = path.resolve(process.cwd(), filePath);
  const raw = JSON.parse(fs.readFileSync(resolved, 'utf8')) as RawAibeQuestion[];
  if (!Array.isArray(raw)) {
    throw new Error('Input JSON must be an array of AIBE questions');
  }

  const result = await importAibeQuestions(raw, { translate });
  console.log('AIBE R2 Import Summary:', JSON.stringify(result, null, 2));
  process.exit(0);
}

main().catch((err) => {
  console.error('AIBE R2 import failed:', err);
  process.exit(1);
});
