import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { PaidFeature } from '../models/PaidFeature';
import { connectDB, disconnectDB } from '../config/database';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProduction = process.env.IMPORT_TARGET === 'production';
if (isProduction) {
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
  dotenv.config({ path: path.resolve(__dirname, '../../../eduction-atlas-credentials.env'), override: true });
  process.env.MONGODB_URI = '';
  process.env.MONGODB_DB_NAME = 'llb_platform';
} else {
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
}

const DEFAULT_FEATURES = [
  {
    key: 'question-papers',
    name: 'Question Papers',
    description: 'Access to semester question papers (free students see latest 2).',
    enabled: true,
    sortOrder: 10,
    accessRules: [
      { role: 'admin', access: 'free' as const },
      { role: 'instructor', access: 'free' as const },
      { role: 'student', access: 'preview' as const, previewLimit: 2 },
    ],
  },
  {
    key: 'question-bank',
    name: 'Question Bank',
    description: 'Access to semester question bank.',
    enabled: true,
    sortOrder: 20,
    accessRules: [
      { role: 'admin', access: 'free' as const },
      { role: 'instructor', access: 'free' as const },
      { role: 'student', access: 'preview' as const, previewLimit: 2 },
    ],
  },
  {
    key: 'answers',
    name: 'Model Answers',
    description: 'Access to detailed model answers for questions (free students see 1st question).',
    enabled: true,
    sortOrder: 30,
    accessRules: [
      { role: 'admin', access: 'free' as const },
      { role: 'instructor', access: 'free' as const },
      { role: 'student', access: 'preview' as const, previewLimit: 1 },
    ],
  },
  {
    key: 'aibe-practice',
    name: 'AIBE Practice',
    description: 'AIBE mock tests and subject-wise practice (free students see 2 questions).',
    enabled: true,
    sortOrder: 40,
    accessRules: [
      { role: 'admin', access: 'free' as const },
      { role: 'instructor', access: 'free' as const },
      { role: 'student', access: 'preview' as const, previewLimit: 2 },
    ],
  },
  {
    key: 'mock-tests',
    name: 'Mock & Practice Tests',
    description: 'Quizzes and mock tests (free students limited to 2).',
    enabled: true,
    sortOrder: 50,
    accessRules: [
      { role: 'admin', access: 'free' as const },
      { role: 'instructor', access: 'free' as const },
      { role: 'student', access: 'preview' as const, previewLimit: 2 },
    ],
  },
  {
    key: 'flashcards',
    name: 'Flashcards',
    description: 'Flashcard decks and history (free students limited to 2).',
    enabled: true,
    sortOrder: 60,
    accessRules: [
      { role: 'admin', access: 'free' as const },
      { role: 'instructor', access: 'free' as const },
      { role: 'student', access: 'preview' as const, previewLimit: 2 },
    ],
  },
];

async function run() {
  if (isProduction) {
    await connectDB();
    console.log(`Connected to production DB: ${mongoose.connection.name}`);
  } else {
    const uri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/llb';
    await mongoose.connect(uri);
    console.log(`Connected to local DB: ${mongoose.connection.name}`);
  }

  for (const feature of DEFAULT_FEATURES) {
    await PaidFeature.updateOne(
      { key: feature.key },
      {
        $setOnInsert: {
          ...feature,
          requiresPayment: false,
          allowedRoles: feature.accessRules.filter((r) => r.access !== 'denied').map((r) => r.role),
        },
      },
      { upsert: true },
    );
    console.log(`Ensured feature policy: ${feature.key}`);
  }

  if (isProduction) {
    await disconnectDB();
  } else {
    await mongoose.disconnect();
  }
  console.log('Done.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
