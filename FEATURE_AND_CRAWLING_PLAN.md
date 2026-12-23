# Feature & Automatic Legal Content Ingestion Plan

This document outlines how to continuously fetch laws, case laws, and legal updates automatically, what else the platform can ingest, and high-impact features to add to the LLB platform.

---

## 1. Continuous Automatic Fetching (Ingestion Pipeline)

Instead of brittle full-site scraping, use a **staged ingestion pipeline** that mirrors the existing `StagedQuestion` + `AdminReviewPage` workflow:

```text
Scheduled Job (cron)
  → Fetcher Adapters (APIs / RSS / Official Portals)
  → Deduplicate & Normalize
  → Store Raw Source in R2 + Staged Record in MongoDB
  → AI Summary, Law Mapping & Syllabus Tagging
  → Admin Review Queue (or Auto-Publish for Official Metadata)
  → Publish to MongoDB + On-Demand Multi-Language Translation
```

### Recommended Sources (Priority Order)
1. **Indian Kanoon API** — Programmatic search and retrieval of Supreme Court and High Court judgments and statutes (check API pricing and rate limits).
2. **India Code (`indiacode.nic.in`)** — Central and state Bare Acts, sections, and amendments.
3. **e-Gazette (`egazette.gov.in`)** — Newly notified Acts, ordinances, and statutory rules.
4. **Supreme Court / eCourts Public Feeds** — Daily orders and updates where permitted (respect rate limits; never bypass CAPTCHAs).
5. **LiveLaw / Bar & Bench RSS Feeds** — Headlines and metadata links to recent judgments and legal news (do not republish copyrighted full articles; summarize and link back to source).
6. **PRS Legislative Research** — Bills, legislative briefs, and amendment summaries.

### Ingestion Worker Design
- **Tracking collection (`source_feeds` / `crawl_jobs`)**: Stores source name, URL/query, `lastFetchedAt`, cursor/hash, status, and error count.
- **Staging collection (`StagedCaseLaw` / `StagedUpdate`)**: Holds fetched items awaiting verification before publishing.
- **Scheduler**: Run a daily or weekly cron job (GitHub Actions cron, host cron, or worker process) that:
  1. Fetches new items since `lastFetchedAt`.
  2. Deduplicates by neutral citation, case number, or URL hash (reusing patterns from `questionDeduplicationService`).
  3. Saves raw PDF/HTML to Cloudflare R2 (`raw-sources/`).
  4. Uses the existing AI pipeline to generate:
     - Structured summary (**Facts, Issues, Held, Ratio Decidendi, Exam Relevance**)
     - Links to **BNS/BNSS/BSA ↔ IPC/CrPC/IEA** sections (`lawMappings`)
     - Subject/semester tags (`Syllabus`)
  5. Sends items to `AdminReviewPage` for approval (with optional auto-publish for official Gazette metadata).
  6. Triggers `answerTranslationService` on-demand or only for top-viewed items across supported languages (`en`, `gu`, `hi`, `kn`, `mr`, `or`, `ta`, `te`).

### Freshness, Compliance & Quality
- Respect `robots.txt`, Terms of Service, and rate limits.
- Always store and display **source URL, court, decision date, and neutral citation**.
- Rely on public-domain judgments/statutes and original AI summaries rather than copyrighted editorial commentary.

---

## 2. What Else Can Be Crawled / Auto-Ingested

| Category | Sources | Target Area in Platform |
| :--- | :--- | :--- |
| **Bare Acts & Amendments** | India Code, e-Gazette | `LawMappingPage`, `ArticlesPage`, BNS/BNSS/BSA section browser |
| **Landmark & Recent Case Laws** | Indian Kanoon API, SC/HC portals | `CaseLawsPage` + auto-linked inside `QuestionDetailPage` |
| **University Notifications & Exam Schedules** | Gujarat University (and other unis) circulars/PDFs | `ExamSchedulePage`, email/in-app alerts |
| **Syllabus Updates** | University PDF portals | `SyllabusPage` (change alerts when subjects update) |
| **Bar Council / AIBE Updates** | Bar Council of India, AIBE, State Bar Councils | `AibePracticePage`, `BarEnrollmentPage` |
| **Legal News & Bills** | PRS Legislative Research, LiveLaw / Bar & Bench RSS | New Legal Updates / Current Affairs feed |
| **Previous Year Question Papers** | Public university / archive portals | `PapersPage` + existing `aiQuestionExtractionService` |
| **Internships / Jobs / Moot Alerts** | Official court, PSU, and law-firm notifications | Optional student retention hub |

---

## 3. Proposed New Features

### Student-Facing Features
1. **Smart Case-to-Question Linking** — Automatically surface relevant `CaseLaw` cards and `LawMapping` (IPC↔BNS, CrPC↔BNSS, IEA↔BSA) comparisons on `QuestionDetailPage`.
2. **Daily Legal Current Affairs Feed** — Concise 3-bullet summaries of recent SC/HC rulings and bills with 1-click *Save as Flashcard* and *Generate 5 MCQs* actions.
3. **Bare Act Reader (Old ↔ New Toggle)** — Side-by-side BNS/BNSS/BSA vs IPC/CrPC/IEA reader with notes, bookmarks, and audio playback via `TextToSpeechButton`.
4. **Exam Alert & Notification Subscriptions** — Email or in-app alerts for new Gujarat University exam circulars, AIBE notices, and landmark judgments filtered by semester.
5. **AI Mock Answer Practice & Grading** — Students submit practice answers and receive AI feedback compared against model `Answer` entries (structure, sections cited, case laws mentioned).
6. **Spaced-Repetition Daily Study Plan** — Combine `FlashcardProgress`, `QuizHistory`, and `ExamSchedule` into a daily plan widget on `DashboardPage`.
7. **Semantic Search ("Ask the Law")** — Vector search across Answers, Case Laws, Bare Acts, and Law Mappings in the user's selected language.

### Admin & Platform Features
8. **Auto-Ingestion Admin Dashboard** — Monitor feed health, last run status, failed fetches, duplicate hits, and review staged cases/notices with 1-click Approve/Reject.
9. **Citation & Section Health Checker** — Periodically flag older answers that cite IPC/CrPC/IEA without referencing the corresponding BNS/BNSS/BSA sections.

---

## 4. Recommended Phasing

- **Phase 1 — Foundation (Quick Win)**
  - Add `source_feeds` / `crawl_jobs` and `StagedCaseLaw` models.
  - Build one scheduled fetcher (e.g., RSS feed for SC updates and/or Indian Kanoon API).
  - Wire approval into `AdminReviewPage`.
- **Phase 2 — Content Depth**
  - Auto-link `CaseLaw` ↔ `LawMapping` ↔ `Question`.
  - Add Gujarat University & AIBE circular/notification fetchers for `ExamSchedulePage` and `BarEnrollmentPage`.
- **Phase 3 — Retention & AI**
  - Launch Legal Current Affairs feed.
  - Add Bare Act Old ↔ New reader and AI mock-answer grading.
