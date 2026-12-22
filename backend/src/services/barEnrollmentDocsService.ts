import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

export interface BarEnrollmentDocMeta {
  slug: string;
  filename: string;
  contentType: string;
  category: 'checklist' | 'guide' | 'reference';
  r2Key: string;
}

export const BAR_ENROLLMENT_DOCS: BarEnrollmentDocMeta[] = [
  {
    slug: 'state-bar-enrollment-checklist',
    filename: 'state-bar-enrollment-checklist.md',
    contentType: 'text/markdown; charset=utf-8',
    category: 'checklist',
    r2Key: 'bar-enrollment/state-bar-enrollment-checklist.md',
  },
  {
    slug: 'aibe-application-checklist',
    filename: 'aibe-application-checklist.md',
    contentType: 'text/markdown; charset=utf-8',
    category: 'checklist',
    r2Key: 'bar-enrollment/aibe-application-checklist.md',
  },
  {
    slug: 'aibe-bare-act-guide',
    filename: 'aibe-bare-act-guide.md',
    contentType: 'text/markdown; charset=utf-8',
    category: 'guide',
    r2Key: 'bar-enrollment/aibe-bare-act-guide.md',
  },
  {
    slug: 'aibe-subject-weightage-sheet',
    filename: 'aibe-subject-weightage-sheet.md',
    contentType: 'text/markdown; charset=utf-8',
    category: 'reference',
    r2Key: 'bar-enrollment/aibe-subject-weightage-sheet.md',
  },
];

const FALLBACK_CONTENT: Record<string, string> = {
  'state-bar-enrollment-checklist': `# State Bar Council Enrollment Checklist (India)

## 1. Eligibility
- LL.B. degree (3-year or 5-year integrated) from a BCI-recognized university.
- Provisional Degree Certificate or Original Degree Certificate.
- Character & Conduct Certificate from the law college.

## 2. Documents Required
1. **Enrollment Application Form** (downloaded from your State Bar Council portal, e.g., Bar Council of Gujarat / Maharashtra & Goa / Delhi).
2. **LL.B. Marksheets** (all semesters/years, self-attested + originals for verification).
3. **LL.B. Provisional / Original Degree Certificate**.
4. **10th & 12th Marksheets and Passing Certificates** (for age & educational verification).
5. **Graduation Marksheets & Degree** (for 3-year LL.B. graduates).
6. **Passport-size Photographs** (typically 4–6 copies in formal attire with white background).
7. **Identity & Address Proof** (Aadhaar Card / PAN Card / Passport / Voter ID).
8. **Affidavit / Undertaking** (non-employment / no-pending-criminal-case declaration as prescribed by the State Bar Council).
9. **Fee Receipt** (State Bar Council enrollment fee + BCI welfare/advocate welfare stamp fee).

## 3. Outcome
- Grants **Provisional Enrollment** (valid for 2 years) with a State Bar Council Enrollment Number.
- You must pass the **AIBE** within 2 years of provisional enrollment to receive your **Certificate of Practice (CoP)**.
`,
  'aibe-application-checklist': `# All India Bar Examination (AIBE) Application Checklist

## 1. Prerequisites
- Active **Provisional Enrollment** with a State Bar Council.
- State Bar Council **Enrollment Certificate** (scanned copy).

## 2. Documents & Details Needed for BCI AIBE Portal
1. **State Bar Council Enrollment Certificate** (PDF/JPG as per portal size limits).
2. **Enrollment Number & Year of Enrollment**.
3. **LL.B. Graduation Details & Marksheets / Degree**.
4. **Recent Passport-size Photograph** & **Scanned Signature**.
5. **Category Certificate** (SC/ST/OBC-NCL, if applicable, for qualifying marks & fee/relaxation rules).
6. **PwD / Disability Certificate** (if applicable, for scribe/extra-time facility).
7. **Preferred Exam City / Center** (select 3 choices) and **Preferred Exam Language**.

## 3. Exam Day Essentials
- Printed **AIBE Admit Card**.
- Valid **Government Photo ID** (Aadhaar / PAN / Passport / Driving License).
- **Bare Acts WITHOUT notes** (only short comments/amendment dates if permitted by the latest BCI notification; no guidebooks, no handwritten notes).
`,
  'aibe-bare-act-guide': `# AIBE Open-Book Bare Act Navigation Guide

## 1. What Bare Acts Are Allowed?
- **Allowed**: Unannotated Bare Acts (without short notes/comments, or as specified in the latest BCI AIBE notification).
- **Not Allowed**: Digests, textbooks, guides, question banks, handwritten notes, or Bare Acts with detailed commentary.

## 2. Fast Navigation Strategy (100 Questions in 210 Minutes)
- You have **~2.1 minutes per question**. Do not look up every question!
- **Pass 1 (60 mins)**: Answer all direct/memory questions (Constitutional articles, IPC/BNS basics, CPC/CrPC/BNSS timelines, Ethics).
- **Pass 2 (90 mins)**: Use Bare Acts for section-number, punishment, limitation, and procedural questions.
- **Pass 3 (45 mins)**: Review marked-for-review questions and attempt remaining ones (**no negative marking** — never leave a question blank!).

## 3. Must-Carry Bare Acts
1. Constitution of India
2. Bharatiya Nyaya Sanhita (BNS) / Indian Penal Code (IPC)
3. Bharatiya Nagarik Suraksha Sanhita (BNSS) / CrPC
4. Bharatiya Sakshya Adhiniyam (BSA) / Indian Evidence Act
5. Code of Civil Procedure (CPC)
6. Indian Contract Act & Specific Relief Act
7. Transfer of Property Act & Hindu/Muslim Law
8. Advocates Act, 1961 & BCI Rules
`,
  'aibe-subject-weightage-sheet': `# AIBE Subject-Wise Weightage & Syllabus Reference

| Subject | Approx. Questions |
|---|---|
| Constitutional Law | 10 |
| BNS / Indian Penal Code (IPC) | 8 |
| BNSS / Criminal Procedure Code (CrPC) | 10 |
| Code of Civil Procedure (CPC) | 10 |
| BSA / Indian Evidence Act | 8 |
| Alternative Dispute Resolution (ADR) & Arbitration | 4 |
| Family Law | 8 |
| Public Interest Litigation (PIL) | 4 |
| Administrative Law | 3 |
| Professional Ethics & Cases of Professional Misconduct (BCI Rules) | 4 |
| Company Law | 2 |
| Environmental Law | 2 |
| Cyber Law | 2 |
| Labour & Industrial Law | 4 |
| Law of Tort (including Motor Vehicles Act & Consumer Protection) | 5 |
| Law related to Taxation | 4 |
| Law of Contract, Specific Relief, Property Laws, Negotiable Instruments | 8 |
| Land Acquisition Act | 2 |
| Intellectual Property Laws | 2 |
| **Total** | **100** |

## Qualifying Marks
- **General / OBC**: 45% (45 out of 100, subject to any dropped questions).
- **SC / ST / PwD**: 40% (40 out of 100, subject to any dropped questions).
- **Negative Marking**: None.
`,
};

function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ENDPOINT
      && process.env.R2_BUCKET
      && process.env.R2_ACCESS_KEY_ID
      && process.env.R2_SECRET_ACCESS_KEY,
  );
}

function getR2Client(): S3Client {
  return new S3Client({
    region: 'auto',
    endpoint: process.env.R2_ENDPOINT!.trim(),
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!.trim(),
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!.trim(),
    },
  });
}

export function getBarEnrollmentDocMeta(slug: string): BarEnrollmentDocMeta | undefined {
  return BAR_ENROLLMENT_DOCS.find((doc) => doc.slug === slug);
}

export async function getBarEnrollmentDocContent(slug: string): Promise<{
  meta: BarEnrollmentDocMeta;
  content: string;
  source: 'r2' | 'fallback';
} | null> {
  const meta = getBarEnrollmentDocMeta(slug);
  if (!meta) return null;

  if (isR2Configured()) {
    try {
      const result = await getR2Client().send(new GetObjectCommand({
        Bucket: process.env.R2_BUCKET!.trim(),
        Key: meta.r2Key,
      }));
      if (result.Body) {
        const content = await result.Body.transformToString();
        if (content) {
          return { meta, content, source: 'r2' };
        }
      }
    } catch {
      // Fall back to built-in content if object is not yet uploaded to R2
    }
  }

  const fallback = FALLBACK_CONTENT[slug];
  if (!fallback) return null;
  return { meta, content: fallback, source: 'fallback' };
}

export async function uploadBarEnrollmentDocsToR2(): Promise<{ uploaded: string[] }> {
  if (!isR2Configured()) {
    throw new Error('R2 environment variables are not configured');
  }
  const client = getR2Client();
  const bucket = process.env.R2_BUCKET!.trim();
  const uploaded: string[] = [];

  for (const doc of BAR_ENROLLMENT_DOCS) {
    const body = FALLBACK_CONTENT[doc.slug];
    if (!body) continue;
    await client.send(new PutObjectCommand({
      Bucket: bucket,
      Key: doc.r2Key,
      Body: Buffer.from(body, 'utf8'),
      ContentType: doc.contentType,
    }));
    uploaded.push(doc.r2Key);
  }

  return { uploaded };
}
