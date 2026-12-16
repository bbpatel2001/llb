import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { connectDB, disconnectDB } from '../config/database';
import { Answer } from '../models/Answer';
import { Paper } from '../models/Paper';
import { Question } from '../models/Question';
import { answerContentKey, putAnswerContent } from '../services/answerContentStorage';

type Marks = 5 | 15 | 25;
type Topic = { section: number; title: string; questions: string[] };

const topics: Topic[] = [
  { section: 1, title: 'General exceptions: mistake, accident and absence of criminal intent', questions: ['Explain the general exceptions relating to mistake of fact, mistake of law, accident and acts done without criminal intention.'] },
  { section: 2, title: 'Criminal liability of a minor and a person of unsound mind', questions: ['Explain the criminal liability of a person of unsound mind and a minor under BNS, 2023.'] },
  { section: 3, title: 'Cruelty by husband or relative and dowry death', questions: ['Explain dowry death and cruelty by husband or relatives of husband.'] },
  { section: 4, title: 'Sexual harassment and assault with intent to disrobe', questions: ['Explain sexual harassment and assault or criminal force against a woman with intent to disrobe.'] },
  { section: 5, title: 'Voyeurism and stalking, including cyber-stalking', questions: ['Explain the offences of voyeurism and stalking, including cyber-related stalking.'] },
  { section: 6, title: 'Death caused by rash or negligent acts and driving', questions: ['Explain death caused by rash or negligent acts and death caused by rash or negligent driving.'] },
  { section: 7, title: 'Attempt to murder and attempt to commit culpable homicide', questions: ['Explain attempt to murder and attempt to commit culpable homicide. Distinguish between them.'] },
  { section: 8, title: 'Organised crime, petty organised crime and terrorist acts', questions: ['Explain organised crime, petty organised crime and terrorist acts under Sections 111, 112 and 113 of BNS, 2023.'] },
  { section: 9, title: 'Hurt, grievous hurt and acid attack', questions: ['Define hurt and grievous hurt. Explain acid attack and its punishment.'] },
  { section: 10, title: 'Wrongful restraint and wrongful confinement; criminal force and assault', questions: [
    'Explain wrongful restraint and wrongful confinement. Distinguish between them.',
    'Explain criminal force and assault. Distinguish between criminal force and assault.',
  ] },
  { section: 11, title: 'Kidnapping, abduction, trafficking and unlawful compulsory labour', questions: ['Explain kidnapping, abduction, human trafficking and unlawful compulsory labour under BNS, 2023.'] },
];

const args = new Set(process.argv.slice(2));
const target = process.env.IMPORT_TARGET || (args.has('--production') ? 'production' : 'local');
const workspaceRoot = fs.existsSync(path.resolve(process.cwd(), 'answers')) ? process.cwd() : path.resolve(process.cwd(), '..');
dotenv.config({ path: path.resolve(workspaceRoot, 'backend/.env') });
if (target === 'production') {
  if (!args.has('--confirm-production')) throw new Error('Production import requires --confirm-production');
  dotenv.config({ path: path.resolve(workspaceRoot, 'eduction-atlas-credentials.env'), override: true });
  delete process.env.MONGODB_URI;
  process.env.MONGODB_DB_NAME = 'llb_platform';
} else {
  process.env.MONGODB_URI = 'mongodb://localhost:27017/llb';
  delete process.env.CONNECTION_STRING;
  delete process.env.MONGODB_USERNAME;
  delete process.env.MONGODB_PASSWORD;
  process.env.MONGODB_DB_NAME = 'llb';
}

const sourcePath = path.resolve(workspaceRoot, 'answers/CS102/bns-imp-completion-pack-english.md');
const sourceFile = 'BNS 1 imp Q.docx';
const paperFile = 'GU_CS102_2026_BNS-IMP26.docx';
const subject = '102 Criminal Law I';

function extractSections(markdown: string): Map<number, Map<Marks, string>> {
  const result = new Map<number, Map<Marks, string>>();
  const headings = [...markdown.matchAll(/^## (\d+)\. .+$/gm)];
  for (let index = 0; index < headings.length; index += 1) {
    const section = Number(headings[index][1]);
    const sectionText = markdown.slice(headings[index].index! + headings[index][0].length, headings[index + 1]?.index ?? markdown.length);
    const answers = new Map<Marks, string>();
    for (const marks of [5, 15, 25] as Marks[]) {
      const heading = new RegExp(`^### ${marks}-mark answer\\s*$`, 'm');
      const match = heading.exec(sectionText);
      if (!match || match.index === undefined) throw new Error(`Missing section ${section}, ${marks}-mark answer`);
      const bodyStart = match.index + match[0].length;
      const next = sectionText.slice(bodyStart).search(/^### \d+-mark answer\s*$/m);
      answers.set(marks, sectionText.slice(bodyStart, next < 0 ? sectionText.length : bodyStart + next).trim());
    }
    result.set(section, answers);
  }
  return result;
}

function words(text: string): number { return text.trim().split(/\s+/).filter(Boolean).length; }

async function main(): Promise<void> {
  const markdown = fs.readFileSync(sourcePath, 'utf8');
  const sections = extractSections(markdown);
  await connectDB();
  try {
    const paper = await Paper.findOneAndUpdate(
      { fileName: paperFile },
      { $set: { semester: 1, subject, title: 'BNS 2023 Important Questions — IMP26', fileName: paperFile, year: 2026, university: 'GU', status: 'COMPLETED', questionsExtracted: true, extractionNotes: 'Canonical IMP26 questions from BNS 1 imp Q.docx', sourcePath: 'answers/CS102/bns-imp-completion-pack-english.md', reviewStatus: 'published', publishedAt: new Date() } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    const imported: Array<Record<string, unknown>> = [];
    for (const topic of topics) {
      const answerSections = sections.get(topic.section);
      if (!answerSections) throw new Error(`Missing completion-pack section ${topic.section}`);
      const questionIds = [];
      for (let index = 0; index < topic.questions.length; index += 1) {
        const questionText = topic.questions[index];
        const question = await Question.findOneAndUpdate(
          { 'source.fileName': sourceFile, questionText },
          { $set: { paperId: paper._id, semester: 1, subject, questionNumber: `IMP26-${topic.section}${topic.questions.length > 1 ? String.fromCharCode(65 + index) : ''}`, type: 'LONG', marks: 25, questionText, difficulty: 'HARD', tags: ['GU', 'CS102', 'BNS', 'IMP26'], source: { fileName: sourceFile, year: 2026, university: 'GU' }, extractionQuality: 100, rawText: questionText, validationIssues: [], reviewStatus: 'published', publishedAt: new Date() } },
          { upsert: true, new: true, setDefaultsOnInsert: true },
        );
        questionIds.push(question!._id);
      }
      if (questionIds.length > 1) {
        for (const questionId of questionIds) await Question.updateOne({ _id: questionId }, { $set: { relatedQuestionIds: questionIds.filter((id) => String(id) !== String(questionId)) } });
      }
      const canonicalId = questionIds[0];
      for (const [marks, type] of [[5, 'short'], [15, 'long'], [25, 'long']] as const) {
        const text = answerSections.get(marks)!;
        const storage = await putAnswerContent(answerContentKey(String(canonicalId), 'en', type, marks), { text });
        await Answer.findOneAndUpdate(
          { questionId: canonicalId, type, language: 'en', targetMarks: marks },
          { $set: { questionId: canonicalId, paperId: paper._id, type, targetMarks: marks, language: 'en', translationStatus: 'source', contentStorage: storage, wordCount: words(text), keyPoints: [topic.title, 'Statutory ingredients', 'Distinctions and exceptions', 'Application to facts', 'Conclusion'], casesReferred: [], actsReferred: [], studyTips: ['State the exact statutory test.', 'Use the question scope.', 'Distinguish related doctrines.', 'End with a direct conclusion.'], difficulty: marks === 5 ? 'medium' : 'hard', generatedBy: 'manual', qualityScore: 0, verified: false, reviewStatus: 'review_required', legalStatus: 'review_required', reviewNotes: 'Prepared IMP26 answer; legal review required before approval.', legalReviewNote: 'Verify current statute mapping and authorities before approval.', sources: [{ type: 'statute', title: 'Bharatiya Nyaya Sanhita, 2023' }] }, $unset: { text: 1, formattedContent: 1 } },
          { upsert: true, new: true, setDefaultsOnInsert: true },
        );
        imported.push({ section: topic.section, questionId: String(canonicalId), marks, words: words(text), r2Key: storage.key });
      }
    }
    console.log(JSON.stringify({ target, topics: topics.length, importedAnswers: imported.length, imported }, null, 2));
  } finally { await disconnectDB(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
