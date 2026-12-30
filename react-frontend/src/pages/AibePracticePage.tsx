import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flag,
  RotateCcw,
  Search,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import api from '@/lib/api';
import { useLocale } from '@/context/LocaleContext';
import { BARE_ACTS_DATA } from '@/data/bareActsData';

interface PracticeQuestion {
  id: string;
  subject: string;
  subjectKey: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface SubjectOption {
  key: string;
  label: string;
}

type TestMode = 'mock' | 'practice';
type Category = 'general' | 'scst';

function formatTimer(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function AibePracticePage() {
  const { t, locale } = useLocale();
  const [mode, setMode] = useState<TestMode>('mock');
  const [category, setCategory] = useState<Category>('general');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [requiresSubscription, setRequiresSubscription] = useState(false);
  const [isPreview, setIsPreview] = useState(false);
  const [showSubscriptionAlert, setShowSubscriptionAlert] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [markedForReview, setMarkedForReview] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [started, setStarted] = useState(false);
  const [bareActOpen, setBareActOpen] = useState(false);
  const [bareActQuery, setBareActQuery] = useState('');

  const filteredBareActs = useMemo(() => {
    const q = bareActQuery.trim().toLowerCase();
    return BARE_ACTS_DATA.map((act) => {
      if (!q) return act;
      const matchesAct =
        act.name.toLowerCase().includes(q) ||
        act.shortName.toLowerCase().includes(q) ||
        act.subject.toLowerCase().includes(q);
      const matchingSections = act.sections.filter(
        (s) =>
          s.section.toLowerCase().includes(q) ||
          s.title.toLowerCase().includes(q) ||
          (s.category ?? '').toLowerCase().includes(q)
      );
      if (!matchesAct && matchingSections.length === 0) return null;
      return {
        ...act,
        sections: matchingSections.length > 0 ? matchingSections : act.sections,
      };
    }).filter((item): item is NonNullable<typeof item> => item !== null);
  }, [bareActQuery]);
  const [secondsLeft, setSecondsLeft] = useState(210 * 60);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSubmitted(false);
    setStarted(false);
    setCurrentIndex(0);
    setAnswers({});
    setMarkedForReview({});
    setSecondsLeft(mode === 'mock' ? 210 * 60 : 0);

    api
      .get('/api/bar-enrollment/practice/questions', {
        params: {
          mode,
          subject: mode === 'practice' ? selectedSubject : 'all',
          lang: locale,
          limit: mode === 'mock' ? 100 : 50,
        },
      })
      .then((res) => {
        if (!active) return;
        setRequiresSubscription(false);
        setIsPreview(Boolean(res.data?.preview));
        setShowSubscriptionAlert(false);
        setQuestions(Array.isArray(res.data?.questions) ? res.data.questions : []);
        if (Array.isArray(res.data?.subjects)) {
          setSubjects(res.data.subjects);
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err?.response?.status === 402 || err?.response?.data?.code === 'AIBE_PAYMENT_REQUIRED') {
          setRequiresSubscription(true);
        }
        setQuestions([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mode, selectedSubject, locale]);

  useEffect(() => {
    if (mode !== 'mock' || !started || submitted || loading || questions.length === 0) return undefined;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setSubmitted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode, started, submitted, loading, questions.length]);

  const currentQuestion = questions[currentIndex];

  const scoreSummary = useMemo(() => {
    let correct = 0;
    let attempted = 0;
    for (const q of questions) {
      if (answers[q.id] !== undefined) {
        attempted += 1;
        if (answers[q.id] === q.correctIndex) correct += 1;
      }
    }
    const total = questions.length || 1;
    const percentage = Math.round((correct / total) * 100);
    const passThreshold = category === 'general' ? 45 : 40;
    const eligibleForStatus = attempted >= passThreshold;
    const passed = eligibleForStatus && percentage >= passThreshold;
    return { correct, attempted, total: questions.length, percentage, passThreshold, eligibleForStatus, passed };
  }, [questions, answers, category]);

  const handleSelectOption = (questionId: string, optionIndex: number) => {
    if (!started || submitted) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  const toggleMarkForReview = (questionId: string) => {
    if (!started || submitted) return;
    setMarkedForReview((prev) => ({ ...prev, [questionId]: !prev[questionId] }));
  };

  const handleSubmitExam = () => {
    setSubmitted(true);
    try {
      const storageKey = 'llb_aibe_study_stats';
      const raw = localStorage.getItem(storageKey);
      const prev = raw ? JSON.parse(raw) : { attempts: 0, questionsAttempted: 0, bestPercentage: 0 };
      const next = {
        attempts: (Number(prev.attempts) || 0) + 1,
        questionsAttempted: (Number(prev.questionsAttempted) || 0) + scoreSummary.attempted,
        bestPercentage: Math.max(Number(prev.bestPercentage) || 0, scoreSummary.percentage),
      };
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    api.post('/api/bar-enrollment/practice/submit', {
      mode,
      score: scoreSummary.correct,
      totalMarks: scoreSummary.total,
      percentage: scoreSummary.percentage,
      passed: scoreSummary.passed,
    }).catch(() => {});
  };

  const resetSession = () => {
    setAnswers({});
    setMarkedForReview({});
    setSubmitted(false);
    setStarted(false);
    setCurrentIndex(0);
    setSecondsLeft(mode === 'mock' ? 210 * 60 : 0);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <Link
            to="/bar-enrollment"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary-700 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t('barEnrollment.practice.backToGuide')}</span>
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {t('barEnrollment.practice.title')}
          </h1>
          <p className="text-sm text-slate-600">{t('barEnrollment.practice.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('mock')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              mode === 'mock'
                ? 'bg-primary-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {t('barEnrollment.practice.mockModeBtn')}
          </button>
          <button
            type="button"
            onClick={() => setMode('practice')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              mode === 'practice'
                ? 'bg-primary-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {t('barEnrollment.practice.subjectModeBtn')}
          </button>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
        {mode === 'mock' ? (
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Clock className="h-4 w-4 text-primary-600" />
              <span>{t('barEnrollment.practice.timeRemaining')}:</span>
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-primary-700">
                {formatTimer(secondsLeft)}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-medium text-slate-600">{t('barEnrollment.practice.categoryLabel')}:</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
              >
                <option value="general">General / OBC (45%)</option>
                <option value="scst">SC / ST (40%)</option>
              </select>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium text-slate-700">{t('barEnrollment.practice.filterSubject')}:</span>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800"
            >
              <option value="all">{t('barEnrollment.practice.allSubjects')}</option>
              {subjects.map((sub) => (
                <option key={sub.key} value={sub.key}>
                  {sub.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setBareActOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              bareActOpen
                ? 'border-primary-600 bg-primary-50 text-primary-700'
                : 'border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Bare Act Index</span>
          </button>
          {!started && !submitted && questions.length > 0 && (
            <button
              type="button"
              onClick={() => setStarted(true)}
              className="rounded-lg bg-primary-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-primary-700"
            >
              {mode === 'mock' ? 'Start Mock Test' : 'Start Practice'}
            </button>
          )}
          <button
            type="button"
            onClick={resetSession}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t('barEnrollment.practice.resetBtn')}</span>
          </button>
          {mode === 'mock' && started && !submitted && questions.length > 0 && (
            <button
              type="button"
              onClick={handleSubmitExam}
              className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              {t('barEnrollment.practice.submitExamBtn')}
            </button>
          )}
        </div>
      </div>

      {/* Score Banner */}
      {submitted && (
        <div
          className={`rounded-2xl border p-5 shadow-sm ${
            !scoreSummary.eligibleForStatus
              ? 'border-amber-200 bg-amber-50 text-amber-950'
              : scoreSummary.passed
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Trophy className="h-8 w-8 shrink-0" />
              <div>
                <div className="text-lg font-bold">
                  {!scoreSummary.eligibleForStatus
                    ? `Practice Completed — Attempt at least ${scoreSummary.passThreshold} questions for Pass/Fail status`
                    : scoreSummary.passed
                      ? t('barEnrollment.practice.passedBanner')
                      : t('barEnrollment.practice.failedBanner')}
                </div>
                <div className="text-sm">
                  {t('barEnrollment.practice.scoreLabel')}: {scoreSummary.correct} / {scoreSummary.total} (
                  {scoreSummary.percentage}%) — {t('barEnrollment.practice.requiredLabel')}:{' '}
                  {scoreSummary.passThreshold}% (Attempted: {scoreSummary.attempted})
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Preview Banner */}
      {!loading && !requiresSubscription && isPreview && questions.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-3 text-amber-900">
          <div className="text-sm">
            <span className="font-semibold">Preview mode:</span> You are viewing{' '}
            <strong>{questions.length}</strong> free AIBE practice{' '}
            {questions.length === 1 ? 'question' : 'questions'}. Subscribe to unlock full 100-question mock tests and subject-wise practice.
          </div>
          <Link
            to="/pricing"
            className="rounded-lg bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
          >
            Subscribe now
          </Link>
        </div>
      )}

      {/* Main Content */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {t('barEnrollment.practice.loading')}
        </div>
      ) : requiresSubscription ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center shadow-sm">
          <h2 className="text-xl font-bold text-amber-950">AIBE Practice Subscription Required</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-amber-900">
            Unlock unlimited 100-question AIBE Mock Tests and Subject-Wise Practice in all 8 languages with the ₹400 AIBE add-on.
          </p>
          <Link
            to="/pricing"
            className="mt-5 inline-flex items-center rounded-lg bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-700"
          >
            View Plans &amp; Subscribe
          </Link>
        </div>
      ) : !currentQuestion ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {t('barEnrollment.practice.noQuestions')}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Question Card */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700">
                {currentQuestion.subject}
              </span>
              <span className="text-xs font-medium text-slate-500">
                {t('barEnrollment.practice.questionOf')} {currentIndex + 1} / {questions.length}
              </span>
            </div>

            <h2 className="text-base font-semibold leading-relaxed text-slate-900 sm:text-lg">
              {currentQuestion.question}
            </h2>

            <div className="space-y-2.5">
              {currentQuestion.options.map((option, idx) => {
                const selected = answers[currentQuestion.id] === idx;
                const isCorrect = idx === currentQuestion.correctIndex;
                const showFeedback = (mode === 'practice' && answers[currentQuestion.id] !== undefined) || submitted;

                let optionClass = 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800';
                if (showFeedback) {
                  if (isCorrect) {
                    optionClass = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                  } else if (selected && !isCorrect) {
                    optionClass = 'border-rose-500 bg-rose-50 text-rose-900';
                  }
                } else if (selected) {
                  optionClass = 'border-primary-600 bg-primary-50 text-primary-900';
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!started || submitted}
                    onClick={() => handleSelectOption(currentQuestion.id, idx)}
                    className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${optionClass}`}
                  >
                    <span>
                      <strong className="mr-2">{String.fromCharCode(65 + idx)}.</strong>
                      {option}
                    </span>
                    {showFeedback && isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
                    {showFeedback && selected && !isCorrect && (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Immediate Explanation in Practice Mode or After Submit */}
            {((mode === 'practice' && answers[currentQuestion.id] !== undefined) || submitted) && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                <div className="font-semibold text-slate-900">{t('barEnrollment.practice.explanationLabel')}:</div>
                <p className="mt-1">{currentQuestion.explanation}</p>
              </div>
            )}

            {/* Navigation Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={!started || submitted}
                onClick={() => toggleMarkForReview(currentQuestion.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  markedForReview[currentQuestion.id]
                    ? 'border-amber-400 bg-amber-50 text-amber-800'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                <span>{t('barEnrollment.practice.markReviewBtn')}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!started || currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  {t('barEnrollment.practice.prevBtn')}
                </button>
                <button
                  type="button"
                  disabled={!started || (!isPreview && currentIndex >= questions.length - 1)}
                  onClick={() => {
                    if (isPreview && currentIndex >= questions.length - 1) {
                      setShowSubscriptionAlert(true);
                      return;
                    }
                    setCurrentIndex((i) => Math.min(questions.length - 1, i + 1));
                  }}
                  className="rounded-lg bg-primary-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-primary-700 disabled:opacity-40"
                >
                  {t('barEnrollment.practice.nextBtn')}
                </button>
              </div>
            </div>
            {isPreview && showSubscriptionAlert && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-center">
                <p className="font-semibold text-amber-950">Subscription required for the next question</p>
                <p className="mt-1 text-sm text-amber-900">
                Free preview includes 2 AIBE practice questions. Subscribe to unlock the full practice bank and mock tests.
                </p>
                <Link
                  to="/pricing"
                  className="mt-3 inline-flex items-center rounded-lg bg-primary-600 px-4 py-2 text-xs font-semibold text-white hover:bg-primary-700"
                >
                  View Plans &amp; Subscribe
                </Link>
              </div>
            )}
          </div>

          {/* Question Palette */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900">{t('barEnrollment.practice.paletteTitle')}</h3>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const isAnswered = answers[q.id] !== undefined;
                const isMarked = Boolean(markedForReview[q.id]);

                let btnClass = 'bg-slate-100 text-slate-700 hover:bg-slate-200';
                if (isMarked) btnClass = 'bg-amber-100 text-amber-900 border border-amber-400';
                else if (isAnswered) btnClass = 'bg-emerald-100 text-emerald-900 border border-emerald-400';

                if (isCurrent) btnClass += ' ring-2 ring-primary-600';

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`rounded-lg py-2 text-xs font-semibold transition ${btnClass}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Slide-over Bare Act Index Drawer */}
      {bareActOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30">
          <aside className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-primary-600" />
                <h2 className="text-sm font-bold text-slate-900">Quick Bare Act Index</h2>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to="/bar-enrollment/bare-acts"
                  className="text-xs font-medium text-primary-700 hover:underline"
                >
                  Full Library
                </Link>
                <button
                  type="button"
                  onClick={() => setBareActOpen(false)}
                  aria-label="Close Bare Act Index"
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="border-b border-slate-100 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={bareActQuery}
                  onChange={(e) => setBareActQuery(e.target.value)}
                  placeholder="Search Act, section (e.g. 103, 226), punishment..."
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-3">
              {filteredBareActs.map((act) => (
                <div
                  key={act.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded bg-primary-100 px-1.5 py-0.5 text-[10px] font-semibold text-primary-800">
                        {act.shortName} ({act.year})
                      </span>
                      <h3 className="mt-1 text-xs font-semibold text-slate-900">{act.name}</h3>
                    </div>
                    <a
                      href={act.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold text-primary-700 hover:underline"
                    >
                      <span>India Code</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <div className="mt-2 space-y-1">
                    {act.sections.map((sec) => (
                      <div
                        key={`${act.id}-${sec.section}`}
                        className="rounded border border-slate-200 bg-white px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="font-mono font-semibold text-slate-900">{sec.section}</span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span className="text-slate-700">{sec.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              {filteredBareActs.length === 0 && (
                <p className="py-6 text-center text-xs text-slate-500">
                  No matching Bare Acts or sections.
                </p>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
