export interface AibePracticeQuestion {
  id: string;
  subject: string;
  subjectKey: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const AIBE_SAMPLE_QUESTIONS: AibePracticeQuestion[] = [
  {
    id: 'aibe-const-1',
    subject: 'Constitutional Law',
    subjectKey: 'constitutional',
    question: 'Under Article 32 of the Constitution of India, the Supreme Court has power to issue writs for the enforcement of:',
    options: ['Fundamental Rights', 'Legal Rights only', 'Directive Principles of State Policy', 'Constitutional Conventions'],
    correctIndex: 0,
    explanation: 'Article 32 guarantees the right to move the Supreme Court for the enforcement of Fundamental Rights (Part III) through writs like Habeas Corpus, Mandamus, Prohibition, Quo Warranto, and Certiorari.',
  },
  {
    id: 'aibe-const-2',
    subject: 'Constitutional Law',
    subjectKey: 'constitutional',
    question: 'Which Amendment to the Constitution of India inserted the words "Socialist", "Secular", and "Integrity" into the Preamble?',
    options: ['42nd Amendment Act, 1976', '44th Amendment Act, 1978', '24th Amendment Act, 1971', '73rd Amendment Act, 1992'],
    correctIndex: 0,
    explanation: 'The 42nd Constitutional Amendment Act, 1976 amended the Preamble to add "Socialist", "Secular", and "Integrity".',
  },
  {
    id: 'aibe-bns-1',
    subject: 'BNS / Indian Penal Code (IPC)',
    subjectKey: 'bnsIpc',
    question: 'Under the Bharatiya Nyaya Sanhita (BNS), 2023 (and IPC), the right of private defence of the body extends to causing death in which of the following cases?',
    options: [
      'Assault with intention of committing rape or kidnapping',
      'Simple hurt without weapon',
      'Verbal defamation',
      'Minor trespass during daytime',
    ],
    correctIndex: 0,
    explanation: 'Section 38 of BNS (corresponding to Section 100 IPC) enumerates the situations where the right of private defence of the body extends to causing death, including assault with intention of committing rape, kidnapping, or abducting.',
  },
  {
    id: 'aibe-bnss-1',
    subject: 'BNSS / CrPC',
    subjectKey: 'bnssCrpc',
    question: 'An First Information Report (FIR) under Section 173 of BNSS (Section 154 CrPC) relates to:',
    options: ['Cognizable offences', 'Non-cognizable offences', 'Civil disputes only', 'Contempt of Court'],
    correctIndex: 0,
    explanation: 'FIR is recorded by an officer in charge of a police station only in respect of information relating to the commission of a cognizable offence.',
  },
  {
    id: 'aibe-cpc-1',
    subject: 'Code of Civil Procedure (CPC)',
    subjectKey: 'cpc',
    question: 'The doctrine of Res Judicata is contained in which section of the Code of Civil Procedure, 1908?',
    options: ['Section 11', 'Section 9', 'Section 10', 'Section 151'],
    correctIndex: 0,
    explanation: 'Section 11 CPC embodies the doctrine of Res Judicata, barring a court from trying any suit or issue in which the matter directly and substantially in issue has been directly and substantially in issue in a former suit between the same parties.',
  },
  {
    id: 'aibe-bsa-1',
    subject: 'BSA / Indian Evidence Act',
    subjectKey: 'bsaEvidence',
    question: 'Under the Bharatiya Sakshya Adhiniyam (BSA), 2023 (and Indian Evidence Act), a confession made to a police officer is:',
    options: [
      'Inadmissible against the accused',
      'Always admissible as substantive evidence',
      'Admissible if recorded in writing',
      'Admissible only in civil cases',
    ],
    correctIndex: 0,
    explanation: 'Section 23(1) of BSA (corresponding to Section 25 of the Indian Evidence Act) states that no confession made to a police officer shall be proved as against a person accused of any offence.',
  },
  {
    id: 'aibe-contract-1',
    subject: 'Contract, Specific Relief, Property & NI Act',
    subjectKey: 'contractProperty',
    question: 'An agreement without consideration is generally:',
    options: ['Void', 'Voidable', 'Valid', 'Illegal'],
    correctIndex: 0,
    explanation: 'Under Section 25 of the Indian Contract Act, 1872, an agreement made without consideration is void unless it falls under specified exceptions (natural love and affection, past voluntary service, time-barred debt).',
  },
  {
    id: 'aibe-ethics-1',
    subject: 'Professional Ethics (BCI Rules)',
    subjectKey: 'ethics',
    question: 'Under the Advocates Act, 1961, which authority has the power to punish an advocate for professional or other misconduct?',
    options: [
      'Disciplinary Committee of the State Bar Council / BCI',
      'District Magistrate',
      'Registrar of Companies',
      'Police Commissioner',
    ],
    correctIndex: 0,
    explanation: 'Section 35 of the Advocates Act, 1961 empowers the Disciplinary Committee of the State Bar Council (and BCI under Section 36) to inquire into and punish advocates for professional or other misconduct.',
  },
  {
    id: 'aibe-adr-1',
    subject: 'ADR & Arbitration',
    subjectKey: 'adr',
    question: 'Under Section 89 of the Code of Civil Procedure, 1908, which of the following is NOT listed as an ADR mechanism?',
    options: ['Summary Trial', 'Arbitration', 'Conciliation', 'Mediation'],
    correctIndex: 0,
    explanation: 'Section 89 CPC lists Arbitration, Conciliation, Judicial Settlement (including Lok Adalat), and Mediation as ADR mechanisms.',
  },
  {
    id: 'aibe-tort-1',
    subject: 'Law of Tort, MV Act & Consumer',
    subjectKey: 'tortConsumer',
    question: 'The rule of "Absolute Liability" in India was propounded by the Supreme Court in:',
    options: [
      'M.C. Mehta v. Union of India (Oleum Gas Leak case)',
      'Donoghue v. Stevenson',
      'Rylands v. Fletcher',
      'Balfour v. Balfour',
    ],
    correctIndex: 0,
    explanation: 'In M.C. Mehta v. Union of India (1987), the Supreme Court evolved the principle of Absolute Liability without the exceptions of Rylands v. Fletcher.',
  },
];
