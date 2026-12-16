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

function normalizeQuestion(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

async function main(): Promise<void> {
  await connectDB();
  try {
    const questions = await Question.find({ semester: 1 }).select('_id questionText').lean();
    const byText = new Map(questions.map((question) => [normalizeQuestion(question.questionText), question]));
    const matched = IMP26_QUESTION_TEXTS.map((text) => byText.get(normalizeQuestion(text))).filter(Boolean);
    const matchedIds = matched.map((question) => question!._id);
    const unmatched = IMP26_QUESTION_TEXTS.filter((text) => !byText.has(normalizeQuestion(text)));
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
