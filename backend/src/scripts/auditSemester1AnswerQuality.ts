import 'dotenv/config';
import { connectDB, disconnectDB } from '../config/database';
import { Answer } from '../models/Answer';
import { Paper } from '../models/Paper';
import { Question } from '../models/Question';

type Language = 'en' | 'gu';
type Band = 5 | 15 | 25;

const TARGETS: Record<Band, { min: number; max: number }> = {
  5: { min: 350, max: 500 },
  15: { min: 900, max: 1200 },
  25: { min: 1600, max: 2200 },
};

const answerTypes = new Set(['short', 'long', 'standard']);

function bandForMarks(marks: number): Band {
  if (marks <= 5) return 5;
  if (marks <= 15) return 15;
  return 25;
}

function languageLabel(language: Language): string {
  return language === 'en' ? 'ENGLISH' : 'GUJARATI';
}

function answerFlags(language: Language, band: Band, answer: any | undefined): string[] {
  const prefix = languageLabel(language);
  if (!answer) return [`MISSING_${prefix}_${band}`];

  const words = Number(answer.wordCount || 0);
  const target = TARGETS[band];
  if (words < target.min) return [`TOO_SHORT_${prefix}_${band}`];
  if (words > target.max) return [`TOO_LONG_${prefix}_${band}`];
  return [];
}

function chooseAnswer(records: any[], language: Language, band: Band): any | undefined {
  return records
    .filter((answer) => answer.language === language && answerTypes.has(answer.type) && Number(answer.targetMarks) === band)
    .sort((a, b) => Number(Boolean(b.verified)) - Number(Boolean(a.verified)) || Number(b.wordCount || 0) - Number(a.wordCount || 0))[0];
}

async function main() {
  const apply = process.argv.includes('--apply');
  await connectDB();
  try {
    const papers = await Paper.find({ semester: 1, fileName: { $not: /^semester1-syllabus-working-blueprint/ } }).select('_id').lean();
    const paperIds = papers.map((paper) => paper._id);
    const questions = await Question.find({ semester: 1, paperId: { $in: paperIds } }).select('+answerQualityFlags _id paperId subject questionNumber questionText marks').lean();
    const answers = await Answer.find({ questionId: { $in: questions.map((question) => question._id) } })
      .select('questionId language type targetMarks wordCount verified')
      .lean();
    const byQuestion = new Map<string, any[]>();
    for (const answer of answers) {
      const key = String(answer.questionId);
      const list = byQuestion.get(key) || [];
      list.push(answer);
      byQuestion.set(key, list);
    }

    const summary = { papers: papers.length, questions: questions.length, clean: 0, flagged: 0, missing: 0, tooShort: 0, tooLong: 0, updated: 0 };
    const bySubject = new Map<string, { total: number; clean: number; flagged: number }>();

    for (const question of questions) {
      const band = bandForMarks(Number(question.marks || 0));
      const records = byQuestion.get(String(question._id)) || [];
      const flags = (['en', 'gu'] as Language[]).flatMap((language) => answerFlags(language, band, chooseAnswer(records, language, band)));
      const existing = Array.isArray(question.answerQualityFlags) ? question.answerQualityFlags : [];
      const subject = question.subject || 'Unknown';
      const subjectSummary = bySubject.get(subject) || { total: 0, clean: 0, flagged: 0 };
      subjectSummary.total += 1;

      if (flags.length === 0) {
        summary.clean += 1;
        subjectSummary.clean += 1;
      } else {
        summary.flagged += 1;
        subjectSummary.flagged += 1;
        summary.missing += flags.filter((flag) => flag.startsWith('MISSING_')).length;
        summary.tooShort += flags.filter((flag) => flag.startsWith('TOO_SHORT_')).length;
        summary.tooLong += flags.filter((flag) => flag.startsWith('TOO_LONG_')).length;
      }
      bySubject.set(subject, subjectSummary);

      if (apply && JSON.stringify(existing.sort()) !== JSON.stringify(flags.sort())) {
        await Question.updateOne({ _id: question._id }, { $set: { answerQualityFlags: flags } });
        summary.updated += 1;
      }

      if (flags.length > 0) {
        console.log(JSON.stringify({ subject, questionNumber: question.questionNumber, marks: question.marks, question: question.questionText, flags }));
      }
    }

    console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', summary, bySubject: Object.fromEntries(bySubject) }, null, 2));
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
