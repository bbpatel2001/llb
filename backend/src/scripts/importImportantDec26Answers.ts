import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import dotenv from 'dotenv';
import { connectDB, disconnectDB } from '../config/database';
import { Answer } from '../models/Answer';
import { Paper } from '../models/Paper';
import { Question } from '../models/Question';
import { answerContentKey, isR2AnswerStorageEnabled, putAnswerContent } from '../services/answerContentStorage';

dotenv.config();
if (process.env.IMPORT_TARGET === 'production') {
  const credentialPath = fs.existsSync(path.resolve(process.cwd(), 'eduction-atlas-credentials.env'))
    ? path.resolve(process.cwd(), 'eduction-atlas-credentials.env')
    : path.resolve(process.cwd(), '../eduction-atlas-credentials.env');
  dotenv.config({ path: credentialPath, override: true });
  process.env.MONGODB_URI = '';
  process.env.MONGODB_DB_NAME = 'llb_platform';
}

const LABEL = process.env.IMPORTANT_QUESTION_LABEL || 'IMP-Dec-26';
const DEFAULT_ROOT = path.join(process.env.USERPROFILE || process.env.HOME || '.', 'Downloads');
type FolderConfig = { name: string; subject: RegExp; key: string };
const FOLDERS: FolderConfig[] = [
  { name: 'BNS_1', subject: /102 Criminal Law|Criminal Law Paper I(?!I)/i, key: 'BNS-I' },
  { name: 'BNS_2', subject: /103 Criminal Law|Criminal Law Paper II/i, key: 'BNS-II' },
  { name: 'Torts', subject: /Tort|Consumer Protection/i, key: 'TORTS' },
  { name: 'Law_of_Contract', subject: /Contract/i, key: 'CONTRACT' },
  { name: 'Law_Journal', subject: /Law Journal|Legal Software/i, key: 'LAW-JOURNAL' },
  { name: 'Constitutionall_History', subject: /Constitutional History/i, key: 'CONSTITUTIONAL-HISTORY' },
];
type DocxRecord = { fileName: string; paragraphs: string[] };
type ParsedAnswer = { questionGu: string; title: string; text: string; blocks: Array<{ type: 'heading' | 'paragraph'; text: string }> };

function argValue(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function extractDocxFiles(folder: string): DocxRecord[] {
  const python = String.raw`
import glob, json, os, re, sys, zipfile, xml.etree.ElementTree as ET
sys.stdout.reconfigure(encoding='utf-8')
ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
out = []
for f in sorted(glob.glob(os.path.join(sys.argv[1], '*.docx'))):
    root = ET.fromstring(zipfile.ZipFile(f).read('word/document.xml'))
    paragraphs = []
    for p in root.findall('.//w:p', ns):
        s = ''.join(t.text or '' for t in p.iter('{%s}t' % ns['w']))
        s = re.sub(r'\s+', ' ', s).strip()
        if s: paragraphs.append(s)
    out.append({'fileName': os.path.basename(f), 'paragraphs': paragraphs})
print(json.dumps(out, ensure_ascii=False))
`;
  return JSON.parse(execFileSync('python', ['-c', python, folder], { encoding: 'utf8', maxBuffer: 100 * 1024 * 1024 }));
}

function cleanText(paragraphs: string[]): string {
  return paragraphs.map((paragraph) => paragraph.trim()).filter(Boolean).join('\n\n').trim();
}
function isGujarati(value: string): boolean { return /[\u0A80-\u0AFF]/.test(value); }

function questionLine(paragraphs: string[], fileName: string): string {
  const candidates = paragraphs.filter((paragraph) => isGujarati(paragraph) && paragraph.length > 20);
  const explicit = candidates.find((paragraph) => /પ્રશ્ન/.test(paragraph) && paragraph.length > 30 && !/યુનિવર્સિટી|સેમેસ્ટર|વિષય|paper|કાયદો|law of/i.test(paragraph));
  if (explicit) return explicit;
  const semantic = candidates.find((paragraph) => /સમજાવો|ચર્ચા|વ્યાખ્યા|શું|લખો|જણાવો|વિશે|મહત્ત્વ|તત્ત્વો|યોજના|જોગવાઈ|વર્ણન/.test(paragraph));
  const content = candidates.find((paragraph) => !/યુનિવર્સિટી|સેમેસ્ટર|વિષય|paper|કાયદો|law of|CC-\d+/i.test(paragraph));
  return semantic || content || candidates[0] || fileName.replace(/\.docx$/i, '').replace(/[_-]+/g, ' ');
}

function parseDocument(record: DocxRecord): ParsedAnswer {
  const questionGu = questionLine(record.paragraphs.slice(0, 8), record.fileName);
  const questionIndex = record.paragraphs.indexOf(questionGu);
  const answerParagraphs = questionIndex >= 0 ? record.paragraphs.slice(questionIndex + 1) : record.paragraphs.filter((paragraph) => paragraph !== questionGu);
  const text = cleanText(answerParagraphs.length > 0 ? answerParagraphs : record.paragraphs);
  const blocks = text.split(/\n\s*\n/).filter(Boolean).map((block, index) => ({
    type: index === 0 || /^(?:\d+[.)]|[૧-૯]+[.)]|પ્રસ્તાવના|ઉપસંહાર|નિષ્કર્ષ|introduction|conclusion|references)/i.test(block.trim()) ? 'heading' as const : 'paragraph' as const,
    text: block.trim(),
  }));
  return { questionGu, title: record.fileName.replace(/\.docx$/i, '').replace(/[_-]+/g, ' '), text, blocks };
}

async function findPaper(subject: RegExp) {
  return Paper.findOne({ semester: 1, university: 'GU', subject: { $regex: subject } }).sort({ year: -1, createdAt: -1 });
}

async function main(): Promise<void> {
  const root = argValue('--root') || process.env.IMPORTANT_ANSWERS_ROOT || DEFAULT_ROOT;
  const dryRun = process.argv.includes('--dry-run');
  const mongoOnly = process.argv.includes('--mongo-only');
  const missing = FOLDERS.filter((folder) => !fs.existsSync(path.join(root, folder.name)));
  if (missing.length) throw new Error(`Missing folders under ${root}: ${missing.map((folder) => folder.name).join(', ')}`);

  const documents = FOLDERS.flatMap((folder) => extractDocxFiles(path.join(root, folder.name)).map((record) => ({ folder, record, parsed: parseDocument(record) })));
  console.log(JSON.stringify({ mode: dryRun ? 'dry-run' : 'run', root, label: LABEL, documents: documents.length }, null, 2));
  if (dryRun) return;

  await connectDB();
  let createdQuestions = 0;
  let reusedQuestions = 0;
  let upsertedAnswers = 0;
  try {
    for (const item of documents) {
      const { folder, record, parsed } = item;
      const fingerprint = `important-dec-26:${folder.key}:${record.fileName}`;
      const paper = await findPaper(folder.subject);
      if (!paper) throw new Error(`No semester-1 GU paper found for ${folder.name}`);
      let question = await Question.findOne({ sourceFingerprint: fingerprint });
      if (!question) question = await Question.findOne({ semester: 1, subject: paper.subject, questionTextGu: parsed.questionGu });
      const marks = /short|shortnote|short_note/i.test(record.fileName) ? 15 : 25;

      if (!question) {
        question = await Question.create({
          paperId: paper._id, semester: 1, subject: paper.subject,
          questionNumber: `IMP-DEC26-${folder.key}-${String(createdQuestions + reusedQuestions + 1).padStart(3, '0')}`,
          type: 'LONG', marks, questionText: parsed.questionGu, questionTextGu: parsed.questionGu,
          difficulty: 'HARD', tags: [LABEL, 'GU', 'SEM1', folder.key],
          source: { fileName: record.fileName, year: 2026, university: 'GU' },
          extractionQuality: 95, sourceFingerprint: fingerprint,
          rawText: `${parsed.questionGu}\n\n${parsed.text}`,
          validationIssues: ['imported-from-important-question-answer-folder'],
          topicRefs: [], reviewStatus: 'published', publishedAt: new Date(),
        });
        createdQuestions += 1;
      } else {
        reusedQuestions += 1;
      }

      await Question.updateOne({ _id: question._id }, { $addToSet: { tags: LABEL }, $set: {
        questionText: parsed.questionGu,
        questionTextGu: parsed.questionGu,
        rawText: `${parsed.questionGu}\n\n${parsed.text}`,
        sourceFingerprint: question.sourceFingerprint || fingerprint,
      } });

      const storage = !mongoOnly && isR2AnswerStorageEnabled()
        ? await putAnswerContent(answerContentKey(String(question._id), 'gu', 'long', marks), { text: parsed.text, formattedContent: parsed.blocks })
        : undefined;
      const payload: Record<string, unknown> = {
        questionId: question._id, paperId: paper._id, type: 'long', targetMarks: marks, language: 'gu',
        ...(storage ? { contentStorage: storage } : { text: parsed.text, formattedContent: parsed.blocks }),
        wordCount: parsed.text.split(/\s+/).filter(Boolean).length, keyPoints: [parsed.questionGu],
        studyTips: ['Use the headings as an examination answer outline.', 'State the governing legal provision and conclude directly.'],
        difficulty: 'hard', generatedBy: 'manual', qualityScore: 9, verified: false,
        reviewStatus: 'approved', legalStatus: 'review_required',
        sources: [{ type: 'article', title: record.fileName, year: 2026 }],
      };
      const update: Record<string, unknown> = { $set: payload };
      if (storage) update.$unset = { text: 1, formattedContent: 1 };
      else update.$unset = { contentStorage: 1 };
      await Answer.updateOne({ questionId: question._id, type: 'long', language: 'gu' }, update, { upsert: true });
      upsertedAnswers += 1;
    }
  } finally {
    await disconnectDB();
  }
  console.log(JSON.stringify({ label: LABEL, documents: documents.length, createdQuestions, reusedQuestions, upsertedAnswers }));
}

main().catch((error: unknown) => { console.error('Important Dec-26 answer import failed:', error); process.exitCode = 1; });

