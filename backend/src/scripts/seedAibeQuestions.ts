import dotenv from 'dotenv';
import { AIBE_SAMPLE_QUESTIONS } from '../data/aibeSampleQuestions';
import { importAibeQuestions } from '../services/aibeImportPipelineService';

dotenv.config();

async function main() {
  const result = await importAibeQuestions(AIBE_SAMPLE_QUESTIONS, {
    translate: false,
  });
  console.log('Seeded AIBE questions to R2:', result);
  process.exit(0);
}

main().catch((err) => {
  console.error('Failed to seed AIBE questions to R2:', err);
  process.exit(1);
});
