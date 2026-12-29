import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpenText, Building2, CalendarDays, ChevronLeft, ChevronRight, FileText, Grid2X2, GraduationCap, Hash, List, Plus, Quote, Sparkles } from 'lucide-react';
import { ErrorMessage, LoadingSpinner, PaperFilters, PaperList } from '@/components';
import { papersApi, questionsApi } from '@/lib/api';
import { Paper } from '@/types';
import { getErrorMessage } from '@/lib/utils';
import { SEMESTER1_SUBJECTS } from '@/lib/semester1Subjects';
import { useAuth } from '@/context/AuthContext';
import { useLocale } from '@/context/LocaleContext';

export function PapersPage() {
  const { user } = useAuth();
  const { t } = useLocale();
  const semesterLocked = user?.role === 'student';
  const [searchParams] = useSearchParams();
  const [papers, setPapers] = useState<Paper[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [universities, setUniversities] = useState<string[]>([]);
  const [years, setYears] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [semester, setSemester] = useState<number | undefined>(() => searchParams.get('semester') ? Number(searchParams.get('semester')) : user?.llbSemester);
  const [subject, setSubject] = useState(() => searchParams.get('subject') || '');
  const [university, setUniversity] = useState(() => searchParams.get('university') || '');
  const [year, setYear] = useState(() => searchParams.get('year') || '');
  const [sortOrder, setSortOrder] = useState('relevant');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [isPreview, setIsPreview] = useState(false);
  const [previewLimit, setPreviewLimit] = useState<number | undefined>(undefined);
  const [totalPapersCount, setTotalPapersCount] = useState<number>(0);
  const paperPageSize = 12;

  const fetchPapers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await papersApi.getAll(0, 500);
      const data = response.data.papers || [];
      setPapers(data);
      setIsPreview(Boolean(response.data.preview));
      setPreviewLimit(response.data.previewLimit);
      setTotalPapersCount(Number(response.data.total ?? data.length));
      setUniversities(Array.from(new Set(data.map((paper: Paper) => paper.university))).filter((value): value is string => Boolean(value)).sort());
      const paperYears: string[] = data.map((paper: Paper) => String(paper.year));
      setYears(Array.from(new Set<string>(paperYears)).sort((first, second) => Number(second) - Number(first)));
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [semesterLocked, user?.llbSemester, user?.university]);

  useEffect(() => {
    void fetchPapers();
    void questionsApi.getFilters().then((response) => setSubjects(response.data.subjects || [])).catch(() => undefined);
  }, [fetchPapers]);

  const filteredPapers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = papers.filter((paper) => {
      const searchableText = [paper.title, paper.subject || '', paper.university, String(paper.year), `semester ${paper.semester}`].join(' ').toLowerCase();
      return (!query || searchableText.includes(query))
        && (semester === undefined || paper.semester === semester)
        && (!subject || paper.subject === subject)
        && (!university || paper.university === university)
        && (!year || String(paper.year) === year);
    });

    return [...filtered].sort((first, second) => {
      if (sortOrder === 'newest') return second.year - first.year;
      if (sortOrder === 'oldest') return first.year - second.year;
      if (sortOrder === 'name') return first.title.localeCompare(second.title);
      if (first.semester !== second.semester) return first.semester - second.semester;
      return second.year - first.year;
    });
  }, [papers, searchQuery, semester, sortOrder, subject, university, year]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, semester, sortOrder, subject, university, year]);

  const paperPages = Math.max(1, Math.ceil(filteredPapers.length / paperPageSize));
  const visiblePapers = filteredPapers.slice((page - 1) * paperPageSize, page * paperPageSize);

  const popularSubjects = useMemo(() => {
    const counts = new Map<string, number>();
    papers.forEach((paper) => { if (paper.subject) counts.set(paper.subject, (counts.get(paper.subject) || 0) + 1); });
    return Array.from(counts.entries()).sort((first, second) => second[1] - first[1]).slice(0, 8);
  }, [papers]);
  const semestersCovered = new Set(papers.map((paper) => paper.semester)).size;
  const subjectsCovered = new Set(papers.map((paper) => paper.subject).filter(Boolean)).size;

  const clearFilters = () => {
    setSearchQuery('');
    setSemester(semesterLocked ? user?.llbSemester : undefined);
    setSubject('');
    setUniversity('');
    setYear('');
    setSortOrder('relevant');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-400">
        <Link to="/" className="hover:text-primary-700">Home</Link>
        <ChevronRight className="h-3 w-3" aria-hidden="true" />
        <span className="text-slate-500">{t('questionPapers')}</span>
      </div>

      <section className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="mt-1 flex h-10 w-10 items-center justify-center rounded-xl bg-light-blue text-primary-700"><FileText className="h-6 w-6" aria-hidden="true" /></span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{t('questionPapers')}</h1>
            <p className="mt-1 text-sm text-slate-500">{t('papersSubtitle')}</p>
          </div>
        </div>
        <div className="hidden items-center gap-2 rounded-lg border border-primary-100 bg-white px-3 py-2 text-xs text-slate-500 shadow-sm sm:flex"><Sparkles className="h-4 w-4 text-warning" aria-hidden="true" />{t('updatedForExam')}</div>
      </section>

      <section className="flex items-center gap-4 overflow-hidden rounded-xl border border-primary-100 bg-light-blue px-5 py-3 text-primary-800 shadow-sm">
        <Quote className="h-5 w-5 shrink-0 text-primary-600" aria-hidden="true" />
        <div className="min-w-0"><p className="text-xs font-semibold italic">“{t('papersQuote')}”</p><p className="mt-1 text-[10px] text-secondary">— Nelson Mandela</p></div>
        <GraduationCap className="ml-auto hidden h-14 w-14 shrink-0 text-primary-600/10 sm:block" aria-hidden="true" />
      </section>

      {isPreview && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-3 text-amber-900">
          <div className="text-sm">
            <span className="font-semibold">Preview mode:</span> Showing the latest{' '}
            <strong>{previewLimit ?? papers.length}</strong>{' '}
            {(previewLimit ?? papers.length) === 1 ? 'paper' : 'papers'}
            {totalPapersCount > (previewLimit ?? papers.length)
              ? ` out of ${totalPapersCount}`
              : ''}
            . Subscribe to unlock all papers for your semester.
          </div>
          <Link
            to="/pricing"
            className="rounded-lg bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
          >
            Subscribe now
          </Link>
        </section>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_250px]">
        <div className="min-w-0 space-y-4">
          <PaperFilters semester={semester} subject={subject} university={university} year={year} sort={sortOrder} subjects={semester === 1 ? [...SEMESTER1_SUBJECTS] : subjects} universities={universities} years={years} onSemesterChange={(value) => { if (!semesterLocked || value === user?.llbSemester) setSemester(value); setSubject(''); }} onSubjectChange={setSubject} onUniversityChange={setUniversity} onYearChange={setYear} onSortChange={setSortOrder} onSearch={setSearchQuery} onClear={clearFilters} />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-secondary">{t('showingPapers', { shown: visiblePapers.length, total: filteredPapers.length })}</p>
            <div className="flex items-center gap-2 text-[10px] text-secondary"><span className="hidden sm:inline">{t('view')}:</span><button type="button" className="rounded border border-primary-200 bg-light-blue p-1.5 text-primary-700" aria-label={t('gridView')}><Grid2X2 className="h-3.5 w-3.5" /></button><button type="button" className="rounded p-1.5 hover:bg-slate-100" aria-label={t('listView')}><List className="h-3.5 w-3.5" /></button></div>
          </div>

          {loading ? <LoadingSpinner /> : error ? <ErrorMessage message={error} onRetry={fetchPapers} /> : <><PaperList papers={visiblePapers} />{paperPages > 1 && <Pagination page={page} pages={paperPages} onPageChange={setPage} />}</>}
        </div>

        <aside className="space-y-4">
          <section className="rounded-xl border border-primary-100 bg-white p-4 shadow-sm"><div className="flex items-center gap-2 border-b border-slate-100 pb-3"><BookOpenText className="h-4 w-4 text-primary-600" /><h2 className="text-sm font-bold text-primary-700">{t('quickStats')}</h2></div><div className="mt-3 space-y-3"><StatRow icon={<BookOpenText className="h-4 w-4 text-primary-500" />} value={papers.length} label={t('totalPapers')} /><StatRow icon={<GraduationCap className="h-4 w-4 text-success" />} value={semestersCovered} label={t('semesters')} /><StatRow icon={<Building2 className="h-4 w-4 text-success" />} value={universities.length} label={t('universities')} /><StatRow icon={<Hash className="h-4 w-4 text-primary-500" />} value={subjectsCovered} label={t('subjectsCovered')} /><StatRow icon={<CalendarDays className="h-4 w-4 text-warning" />} value={years.length} label={t('examYears')} /></div></section>
          <section className="rounded-xl border border-primary-100 bg-white p-4 shadow-sm"><div className="flex items-center justify-between border-b border-slate-100 pb-3"><div className="flex items-center gap-2"><Hash className="h-4 w-4 text-primary-600" /><h2 className="text-sm font-bold text-primary-700">{t('popularSubjects')}</h2></div><span className="text-[10px] font-semibold text-primary-600">{t('viewAll')}</span></div><div className="mt-3 space-y-2.5">{popularSubjects.map(([name, count]) => <div key={name} className="flex items-center justify-between gap-2 text-[11px] text-slate-600"><span className="truncate">{name}</span><span className="min-w-7 rounded-full bg-light-blue px-1.5 py-0.5 text-center text-[10px] font-semibold text-primary-700">{count}</span></div>)}</div></section>
          <section className="rounded-xl border border-primary-200 bg-gradient-to-br from-white to-light-blue p-4 shadow-sm"><div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-light-blue text-primary-600"><Plus className="h-5 w-5" /></span><div><h2 className="text-xs font-bold text-primary-700">{t('addNewPaper')}</h2><p className="mt-1 text-[10px] leading-4 text-slate-500">{t('suggestPaperHelp')}</p></div></div><a href="mailto:support@example.com?subject=New%20question%20paper%20suggestion" className="mt-3 flex h-8 items-center justify-center gap-2 rounded-md bg-primary-600 text-[11px] font-semibold text-white transition hover:bg-primary-700"><Plus className="h-3.5 w-3.5" />{t('suggestPaper')}</a></section>
        </aside>
      </div>
    </div>
  );
}

function StatRow({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return <div className="flex items-center gap-3"><span className="flex h-6 w-6 items-center justify-center">{icon}</span><span className="text-sm font-bold text-slate-700">{value}</span><span className="ml-auto text-[10px] text-slate-400">{label}</span></div>;
}

function Pagination({ page, pages, onPageChange }: { page: number; pages: number; onPageChange: (page: number) => void }) {
  const { t } = useLocale();
  return <div className="flex items-center justify-center gap-3 pt-2"><button type="button" disabled={page === 1} onClick={() => onPageChange(page - 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40"><ChevronLeft className="h-3.5 w-3.5" />{t('previous')}</button><span className="text-xs text-slate-500">{t('pageOf', { page, pages })}</span><button type="button" disabled={page === pages} onClick={() => onPageChange(page + 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40">{t('next')}<ChevronRight className="h-3.5 w-3.5" /></button></div>;
}
