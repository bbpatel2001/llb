import { connectDB, disconnectDB } from '../config/database';
import { Question } from '../models/Question';

const IMP26_QUESTION_TEXTS = [
  'Explain the objects and reasons of the Bharatiya Nyaya Sanhita, 2023. Discuss its newly inserted and amended provisions.',
  'Explain the concept of crime, its various stages and Mens Rea.',
  'Explain the commencement and application of the Bharatiya Nyaya Sanhita, 2023. Discuss its territorial and extra-territorial jurisdiction.',
  'Explain the different theories and kinds of punishments under BNS, 2023.',
  'Explain the death penalty and life imprisonment. Discuss the arguments for and against the death penalty.',
  'Explain the general exceptions relating to mistake of fact, mistake of law, accident and acts done without criminal intention.',
  'Explain the criminal liability of a person of unsound mind and a minor under BNS, 2023.',
  'Explain the Right of Private Defence of Person and Property. When does this right extend to causing death?',
  'Define Abetment. Explain its kinds and the punishment for abetment of offences committed in India from outside India.',
  'Define Criminal Conspiracy and explain its essential ingredients and punishment.',
  'Explain the law relating to attempt to commit an offence and its punishment.',
  'Define Rape and explain its essential ingredients and punishment under BNS, 2023.',
  'Explain the provisions relating to gang rape and its punishment under BNS, 2023.',
  'Explain sexual harassment and assault or criminal force against a woman with intent to disrobe.',
  'Explain the offences of voyeurism and stalking, including cyber-related stalking.',
  'Explain dowry death and cruelty by husband or relatives of husband.',
  'Explain the various offences against children under BNS, 2023.',
  'Define culpable homicide and murder. Explain the distinction between culpable homicide and murder with illustrations and case laws.',
  'Explain death caused by rash or negligent acts and death caused by rash or negligent driving.',
  'Explain attempt to murder and attempt to commit culpable homicide. Distinguish between them.',
  'Explain organised crime, petty organised crime and terrorist acts under Sections 111, 112 and 113 of BNS, 2023.',
  'Define hurt and grievous hurt. Explain acid attack and its punishment.',
  'Explain wrongful restraint and wrongful confinement. Distinguish between them.',
  'Explain criminal force and assault. Distinguish between criminal force and assault.',
  'Explain kidnapping, abduction, human trafficking and unlawful compulsory labour under BNS, 2023.',
];

const IMP26_ANCHORS = [
  ['objects', 'reasons', 'inserted', 'amended'], ['crime', 'stages'], ['territorial', 'jurisdiction'],
  ['theories', 'punishments'], ['death', 'penalty', 'imprisonment'], ['mistake', 'fact', 'accident'],
  ['unsound', 'mind', 'minor'], ['private', 'defence'], ['abetment', 'kinds'], ['conspiracy'],
  ['attempt', 'offence'], ['rape'], ['gang', 'rape'], ['sexual', 'harassment'], ['voyeurism', 'stalking'],
  ['dowry', 'death'], ['children'], ['culpable', 'homicide', 'murder'], ['rash', 'negligent', 'death'],
  ['attempt', 'murder', 'culpable', 'homicide'], ['organised', 'terrorist'], ['hurt', 'grievous', 'acid'],
  ['wrongful', 'restraint', 'confinement'], ['criminal', 'force', 'assault'], ['kidnapping', 'abduction'],
];

function normalizeQuestion(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const IGNORED_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'between', 'by', 'can', 'does', 'explain', 'for',
  'from', 'how', 'in', 'into', 'is', 'it', 'its', 'of', 'on', 'or', 'relating', 'state', 'the',
  'their', 'this', 'to', 'under', 'what', 'when', 'which', 'with', 'write', 'discuss', 'define',
  'provisions', 'provision', 'essential', 'elements', 'various', 'different', 'bns', '2023',
  'bharatiya', 'nyaya', 'sanhita',
]);

function legalTerms(text: string): Set<string> {
  return new Set(normalizeQuestion(text).split(' ').filter((word) => word.length > 2 && !IGNORED_WORDS.has(word)));
}

function matchQuestion(sourceText: string, anchors: string[], questions: Array<{ _id: unknown; questionText: string }>) {
  const sourceTerms = legalTerms(sourceText);
  const ranked = questions.map((question) => {
    const candidateTerms = legalTerms(question.questionText);
    const overlap = [...sourceTerms].filter((term) => candidateTerms.has(term)).length;
    const anchorOverlap = anchors.filter((term) => candidateTerms.has(term)).length;
    const score = overlap / Math.max(1, Math.min(sourceTerms.size, candidateTerms.size));
    return { question, overlap, anchorOverlap, score };
  }).filter((item) => item.anchorOverlap === anchors.length)
    .sort((left, right) => right.score - left.score || right.overlap - left.overlap);
  const best = ranked[0];
  if (!best || best.overlap < 2 || best.score < 0.35) return null;
  return best;
}

async function main(): Promise<void> {
  await connectDB();
  try {
    const questions = await Question.find({
      semester: 1,
      questionNumber: { $not: /^SYL-/i },
      subject: { $regex: /Criminal Law/i },
    }).select('_id questionText questionNumber subject').lean();
    const mappings = IMP26_QUESTION_TEXTS.map((text, index) => ({ sourceText: text, match: matchQuestion(text, IMP26_ANCHORS[index], questions) }));
    mappings.forEach(({ sourceText, match }) => console.log(JSON.stringify({ sourceText, matched: match ? { id: match.question._id, questionText: match.question.questionText, overlap: match.overlap, score: Number(match.score.toFixed(2)) } : null })));
    const matched = mappings.map(({ match }) => match?.question).filter(Boolean);
    const matchedIds = [...new Map(matched.map((question) => [String(question!._id), question!._id])).values()];
    const unmatched = mappings.filter(({ match }) => !match).map(({ sourceText }) => sourceText);
    if (unmatched.length > 0) {
      console.warn(JSON.stringify({ label: 'IMP26', unmatched }, null, 2));
    }
    if (matchedIds.length === 0) {
      throw new Error('No IMP26 questions matched. No labels were changed.');
    }
    const result = await Question.updateMany(
      { _id: { $in: matchedIds } },
      { $addToSet: { tags: 'IMP26' } },
    );
    console.log(JSON.stringify({ label: 'IMP26', sourceQuestions: IMP26_QUESTION_TEXTS.length, matched: result.matchedCount, modified: result.modifiedCount, unmatched: unmatched.length }));
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
