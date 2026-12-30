import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { useLocale } from '@/context/LocaleContext';
import api from '@/lib/api';

interface BarEnrollmentDoc {
  slug: string;
  filename: string;
  contentType: string;
  category: 'checklist' | 'guide' | 'reference';
  downloadUrl: string;
}

const SUBJECT_WEIGHTAGE = [
  { key: 'constitutional', count: 10 },
  { key: 'bnssCrpc', count: 10 },
  { key: 'cpc', count: 10 },
  { key: 'bnsIpc', count: 8 },
  { key: 'bsaEvidence', count: 8 },
  { key: 'familyLaw', count: 8 },
  { key: 'contractProperty', count: 8 },
  { key: 'tortConsumer', count: 5 },
  { key: 'adr', count: 4 },
  { key: 'pil', count: 4 },
  { key: 'ethics', count: 4 },
  { key: 'labour', count: 4 },
  { key: 'taxation', count: 4 },
  { key: 'adminLaw', count: 3 },
  { key: 'companyLaw', count: 2 },
  { key: 'environmentLaw', count: 2 },
  { key: 'cyberLaw', count: 2 },
  { key: 'landAcquisition', count: 2 },
  { key: 'ipr', count: 2 },
] as const;

export function BarEnrollmentPage() {
  const { t } = useLocale();
  const [docs, setDocs] = useState<BarEnrollmentDoc[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api.get('/api/bar-enrollment/docs')
      .then((res) => {
        if (active && Array.isArray(res.data?.docs)) {
          setDocs(res.data.docs);
        }
      })
      .catch(() => {
        if (active) setDocs([]);
      })
      .finally(() => {
        if (active) setDocsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-12">
      {/* Hero Header */}
      <section className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 via-slate-800 to-primary-900 p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary-200">
          <Scale className="h-4 w-4" />
          <span>{t('barEnrollment.badge')}</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          {t('barEnrollment.title')}
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-200 sm:text-base">
          {t('barEnrollment.subtitle')}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link
            to="/bar-enrollment/practice"
            className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-sm transition hover:bg-slate-100"
          >
            <span>{t('barEnrollment.practice.ctaButton')}</span>
          </Link>
          <Link
            to="/bar-enrollment/bare-acts"
            className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
          >
            <BookOpen className="h-4 w-4" />
            <span>Bare Acts Library &amp; Index</span>
          </Link>
        </div>
      </section>

      {/* 1. AIBE vs. State Bar Enrollment */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary-600" />
          <h2 className="text-xl font-bold text-slate-900">{t('barEnrollment.comparisonTitle')}</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">{t('barEnrollment.stateBarTitle')}</h3>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                {t('barEnrollment.step1Badge')}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-600">{t('barEnrollment.stateBarDesc')}</p>
            <ul className="mt-4 space-y-2 text-sm text-slate-700">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{t('barEnrollment.stateBarPoint1')}</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{t('barEnrollment.stateBarPoint2')}</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{t('barEnrollment.stateBarPoint3')}</span>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">{t('barEnrollment.aibeTitle')}</h3>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                {t('barEnrollment.step2Badge')}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-600">{t('barEnrollment.aibeDesc')}</p>
            <ul className="mt-4 space-y-2 text-sm text-slate-700">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{t('barEnrollment.aibePoint1')}</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{t('barEnrollment.aibePoint2')}</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{t('barEnrollment.aibePoint3')}</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* 2. Exam Format, Marks & Rules */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-primary-600" />
          <h2 className="text-xl font-bold text-slate-900">{t('barEnrollment.examFormatTitle')}</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-medium uppercase text-slate-500">{t('barEnrollment.questionsLabel')}</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">100 MCQs</div>
            <div className="mt-1 text-xs text-slate-600">{t('barEnrollment.questionsSub')}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-medium uppercase text-slate-500">{t('barEnrollment.durationLabel')}</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">3h 30m</div>
            <div className="mt-1 text-xs text-slate-600">{t('barEnrollment.durationSub')}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-medium uppercase text-slate-500">{t('barEnrollment.negativeMarkingLabel')}</div>
            <div className="mt-1 text-2xl font-bold text-emerald-700">{t('barEnrollment.noNegativeValue')}</div>
            <div className="mt-1 text-xs text-slate-600">{t('barEnrollment.negativeMarkingSub')}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-medium uppercase text-slate-500">{t('barEnrollment.qualifyingLabel')}</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">45% / 40%</div>
            <div className="mt-1 text-xs text-slate-600">{t('barEnrollment.qualifyingSub')}</div>
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>{t('barEnrollment.bareActRuleTitle')}:</strong> {t('barEnrollment.bareActRuleDesc')}
        </div>
      </section>

      {/* 3. Step-by-Step Registration & Process */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <FileCheck2 className="h-5 w-5 text-primary-600" />
          <h2 className="text-xl font-bold text-slate-900">{t('barEnrollment.processTitle')}</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-bold uppercase text-primary-600">{t('barEnrollment.phase1Label')}</div>
            <h3 className="mt-1 font-semibold text-slate-900">{t('barEnrollment.phase1Title')}</h3>
            <p className="mt-2 text-sm text-slate-600">{t('barEnrollment.phase1Desc')}</p>
            <a
              href="https://www.barcouncilofgujarat.org/"
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary-700 hover:underline"
            >
              <span>{t('barEnrollment.bcgPortalLink')}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-bold uppercase text-primary-600">{t('barEnrollment.phase2Label')}</div>
            <h3 className="mt-1 font-semibold text-slate-900">{t('barEnrollment.phase2Title')}</h3>
            <p className="mt-2 text-sm text-slate-600">{t('barEnrollment.phase2Desc')}</p>
            <a
              href="https://www.allindiabarexamination.com/"
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary-700 hover:underline"
            >
              <span>{t('barEnrollment.aibePortalLink')}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-bold uppercase text-primary-600">{t('barEnrollment.phase3Label')}</div>
            <h3 className="mt-1 font-semibold text-slate-900">{t('barEnrollment.phase3Title')}</h3>
            <p className="mt-2 text-sm text-slate-600">{t('barEnrollment.phase3Desc')}</p>
          </div>
        </div>
      </section>

      {/* 4. How to Prepare & Subject-Wise Weightage */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-primary-600" />
          <h2 className="text-xl font-bold text-slate-900">{t('barEnrollment.prepTitle')}</h2>
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="font-semibold text-slate-900">{t('barEnrollment.strategyTitle')}</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-700">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
                <span>{t('barEnrollment.strategyPoint1')}</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
                <span>{t('barEnrollment.strategyPoint2')}</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
                <span>{t('barEnrollment.strategyPoint3')}</span>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="font-semibold text-slate-900">{t('barEnrollment.weightageTitle')}</h3>
            <div className="mt-3 grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {SUBJECT_WEIGHTAGE.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-slate-700">
                    {t(`barEnrollment.subjects.${item.key}` as never)}
                  </span>
                  <span className="rounded bg-primary-100 px-2 py-0.5 font-semibold text-primary-800">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. R2 Downloadable Checklists & Guides */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary-600" />
          <h2 className="text-xl font-bold text-slate-900">{t('barEnrollment.docsTitle')}</h2>
        </div>
        <p className="text-sm text-slate-600">{t('barEnrollment.docsSubtitle')}</p>

        {docsLoading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            {t('barEnrollment.docsLoading')}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {docs.map((doc) => (
              <div
                key={doc.slug}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="min-w-0 pr-3">
                  <div className="text-sm font-semibold text-slate-900">
                    {t(`barEnrollment.docNames.${doc.slug}` as never)}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-slate-500">{doc.filename}</div>
                </div>
                <a
                  href={doc.downloadUrl}
                  download={doc.filename}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-primary-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t('barEnrollment.downloadBtn')}</span>
                </a>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
