import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  BARE_ACTS_DATA,
  BARE_ACT_SUBJECTS,
  type BareActSection,
} from '@/data/bareActsData';

const CATEGORY_LABELS: Record<NonNullable<BareActSection['category']>, { label: string; cls: string }> = {
  punishment: { label: 'Punishment', cls: 'bg-rose-100 text-rose-800' },
  'time-limit': { label: 'Time Limit', cls: 'bg-amber-100 text-amber-800' },
  remedy: { label: 'Remedy', cls: 'bg-emerald-100 text-emerald-800' },
  right: { label: 'Right', cls: 'bg-blue-100 text-blue-800' },
  procedure: { label: 'Procedure', cls: 'bg-slate-100 text-slate-700' },
  definition: { label: 'Definition', cls: 'bg-purple-100 text-purple-800' },
};

export function BareActsPage() {
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('all');
  const [category, setCategory] = useState('all');
  const [expandedId, setExpandedId] = useState<string>('constitution');

  const filteredActs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BARE_ACTS_DATA.map((act) => {
      if (subject !== 'all' && act.subject !== subject) return null;

      const matchingSections = act.sections.filter((sec) => {
        if (category !== 'all' && sec.category !== category) return false;
        if (!q) return true;
        return (
          sec.section.toLowerCase().includes(q) ||
          sec.title.toLowerCase().includes(q) ||
          act.name.toLowerCase().includes(q) ||
          act.shortName.toLowerCase().includes(q) ||
          act.subject.toLowerCase().includes(q)
        );
      });

      const actMatchesQuery =
        !q ||
        act.name.toLowerCase().includes(q) ||
        act.shortName.toLowerCase().includes(q) ||
        act.subject.toLowerCase().includes(q) ||
        act.summary.toLowerCase().includes(q);

      if (matchingSections.length === 0 && (!actMatchesQuery || category !== 'all')) {
        return null;
      }

      return {
        ...act,
        sections: matchingSections.length > 0 ? matchingSections : act.sections,
      };
    }).filter((item): item is NonNullable<typeof item> => item !== null);
  }, [query, subject, category]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-12">
      {/* Header */}
      <section className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 via-slate-800 to-primary-900 p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/bar-enrollment"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary-200 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to AIBE &amp; Bar Enrollment</span>
          </Link>
          <Link
            to="/bar-enrollment/practice"
            className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25"
          >
            Open Practice Simulator
          </Link>
        </div>

        <div className="mt-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary-200">
          <BookOpen className="h-4 w-4" />
          <span>Open-Book Reference &amp; Index Hub</span>
        </div>
        <h1 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
          AIBE Bare Acts Library &amp; Quick Section Index
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-200">
          Practice finding sections, punishments, and time limits fast using the index — the core
          skill for Round 2 of the open-book AIBE exam. Includes direct links to official India Code
          Bare Acts.
        </p>
      </section>

      {/* Open-Book Rule Banner */}
      <section className="grid gap-3 md:grid-cols-2">
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <p className="font-semibold">Allowed in AIBE Exam Hall</p>
            <p className="mt-0.5 text-xs leading-relaxed text-emerald-800">
              Only clean, unannotated printed <strong>Bare Acts without notes/commentary</strong>{' '}
              (subject to the latest Bar Council of India notification).
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Study-Only Index (Not for Exam Hall)</p>
            <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
              The tags below (Punishment, Time Limit, Remedy) are study aids to train your memory
              and index speed. Do <strong>not</strong> carry printed notes into the exam hall.
            </p>
          </div>
        </div>
      </section>

      {/* Search & Filters */}
      <section className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Act, section (e.g. Sec. 103, Art. 226), punishment, or time limit..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
          />
        </div>

        <select
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-primary-500 focus:outline-none"
        >
          <option value="all">All Subjects</option>
          {BARE_ACT_SUBJECTS.map((sub) => (
            <option key={sub} value={sub}>
              {sub}
            </option>
          ))}
        </select>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-primary-500 focus:outline-none"
        >
          <option value="all">All Categories</option>
          <option value="punishment">Punishments</option>
          <option value="time-limit">Time Limits</option>
          <option value="remedy">Remedies</option>
          <option value="right">Rights</option>
          <option value="procedure">Procedure</option>
          <option value="definition">Definitions</option>
        </select>
      </section>

      {/* Results */}
      <section className="space-y-3">
        {filteredActs.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No Bare Acts or sections match your search. Try clearing the filters.
          </div>
        ) : (
          filteredActs.map((act) => {
            const isOpen = expandedId === act.id || Boolean(query.trim()) || category !== 'all';
            return (
              <div
                key={act.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(expandedId === act.id ? '' : act.id)}
                  className="flex w-full items-start justify-between gap-4 p-5 text-left transition hover:bg-slate-50"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-primary-100 px-2 py-0.5 text-xs font-semibold text-primary-800">
                        {act.shortName} ({act.year})
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {act.subject}
                      </span>
                      <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                        {act.aibeWeightage}
                      </span>
                    </div>
                    <h2 className="text-lg font-semibold text-slate-900">{act.name}</h2>
                    <p className="text-xs text-slate-600">{act.summary}</p>
                    {act.replaces && (
                      <p className="text-xs font-medium text-amber-700">
                        Replaces: {act.replaces}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 pt-1 text-slate-400">
                    {isOpen ? (
                      <ChevronUp className="h-5 w-5" />
                    ) : (
                      <ChevronDown className="h-5 w-5" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Quick Section Index ({act.sections.length})
                      </h3>
                      <a
                        href={act.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-700 hover:text-primary-800"
                      >
                        <span>Official India Code Bare Act</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      {act.sections.map((sec) => {
                        const cat = sec.category ? CATEGORY_LABELS[sec.category] : null;
                        return (
                          <div
                            key={`${act.id}-${sec.section}`}
                            className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-mono font-semibold text-slate-900">
                                {sec.section}
                              </span>
                              <p className="mt-0.5 leading-snug text-slate-600">{sec.title}</p>
                            </div>
                            {cat && (
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${cat.cls}`}
                              >
                                {cat.label}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
