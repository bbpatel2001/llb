import { FormEvent, useState } from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import { useLocale } from '@/context/LocaleContext';

interface PaperFiltersProps {
  semester?: number;
  subject: string;
  university: string;
  year: string;
  sort: string;
  subjects: string[];
  universities: string[];
  years: string[];
  onSemesterChange: (semester: number | undefined) => void;
  onSubjectChange: (subject: string) => void;
  onUniversityChange: (university: string) => void;
  onYearChange: (year: string) => void;
  onSortChange: (sort: string) => void;
  onSearch: (query: string) => void;
  onClear: () => void;
}

export function PaperFilters({ semester, subject, university, year, sort, subjects, universities, years, onSemesterChange, onSubjectChange, onUniversityChange, onYearChange, onSortChange, onSearch, onClear }: PaperFiltersProps) {
  const { t } = useLocale();
  const [query, setQuery] = useState('');
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); onSearch(query.trim()); };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('searchPaperPlaceholder')} className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs outline-none transition focus:border-primary-400 focus:bg-white focus:ring-2 focus:ring-primary-100" aria-label={t('searchQuestionPapers')} />
        </div>
        <button type="submit" className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary-600 px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary-700"><Search className="h-3.5 w-3.5" aria-hidden="true" />{t('search')}</button>
        <button type="button" className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-primary-200 px-4 text-xs font-semibold text-primary-700 transition hover:bg-light-blue"><Filter className="h-3.5 w-3.5" aria-hidden="true" />{t('advancedSearch')}</button>
      </form>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <FilterSelect label={t('semesterLabel')} value={semester === undefined ? '' : String(semester)} onChange={(value) => onSemesterChange(value ? Number(value) : undefined)} options={['1', '2', '3', '4', '5', '6']} allLabel={t('allSemesters')} optionLabels={{ 1: `${t('semesterLabel')} 1`, 2: `${t('semesterLabel')} 2`, 3: `${t('semesterLabel')} 3`, 4: `${t('semesterLabel')} 4`, 5: `${t('semesterLabel')} 5`, 6: `${t('semesterLabel')} 6` }} />
        <FilterSelect label={t('subjectLabel')} value={subject} onChange={onSubjectChange} options={subjects} allLabel={t('allSubjects')} />
        <FilterSelect label={t('universityLabel')} value={university} onChange={onUniversityChange} options={universities} allLabel={t('allUniversities')} />
        <FilterSelect label={t('yearLabel')} value={year} onChange={onYearChange} options={years} allLabel={t('allYears')} />
        <FilterSelect label={t('sortBy')} value={sort} onChange={onSortChange} options={['relevant', 'newest', 'oldest', 'name']} optionLabels={{ relevant: t('semesterYear'), newest: t('newestFirst'), oldest: t('oldestFirst'), name: 'A–Z' }} />
      </div>
      <button type="button" onClick={() => { setQuery(''); onClear(); }} className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-primary-700 hover:text-primary-900"><RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />{t('clearFilters')}</button>
    </section>
  );
}

function FilterSelect({ label, value, onChange, options, allLabel, optionLabels }: { label: string; value: string; onChange: (value: string) => void; options: string[]; allLabel?: string; optionLabels?: Record<string, string> }) {
  return (
    <label className="block text-[10px] font-semibold text-slate-500">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-[11px] font-normal text-slate-600 outline-none focus:border-primary-400 focus:ring-1 focus:ring-primary-100">
        {allLabel && <option value="">{allLabel}</option>}
        {options.map((option) => <option key={option} value={option}>{optionLabels?.[option] || option}</option>)}
      </select>
    </label>
  );
}
