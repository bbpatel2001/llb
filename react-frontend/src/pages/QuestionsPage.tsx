import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LoadingSpinner, ErrorMessage, QuestionList } from '@/components';
import { questionsApi } from '@/lib/api';
import { Question } from '@/types';
import { getErrorMessage } from '@/lib/utils';
import { SEMESTER1_SUBJECTS } from '@/lib/semester1Subjects';
import { useAuth } from '@/context/AuthContext';

const types = ['LONG', 'SHORT', 'MCQ', 'CASE_STUDY', 'DESCRIPTIVE'];

type RepeatedQuestion = {
  id: string;
  questionText: string;
  subject: string;
  semester: number;
  marks: number;
  repeatCount: number;
  years: number[];
  lastAskedYear?: number | null;
  questionIds: string[];
};

export function QuestionsPage() {
  const { user } = useAuth();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [selectedSemesters, setSelectedSemesters] = useState<number[]>(() => user?.llbSemester ? [user.llbSemester] : []);
  const [semesterMenuOpen, setSemesterMenuOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [type, setType] = useState('');
  const [label, setLabel] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [view, setView] = useState<'all' | 'repeated' | 'probable'>('all');
  const [repeatedQuestions, setRepeatedQuestions] = useState<RepeatedQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const limit = 25;

  useEffect(() => {
    questionsApi.getFilters().then((response) => setSubjects(response.data.subjects || [])).catch(() => undefined);
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true); setError(null);
        if (view !== 'all') {
          const response = await questionsApi.getRepeated({ semester: selectedSemesters.length ? selectedSemesters.join(',') : undefined, subject: subject || undefined, type: type || undefined, limit: 100 });
          setRepeatedQuestions(response.data.groups || []);
        } else {
          const response = await questionsApi.getAll({ semester: selectedSemesters.length ? selectedSemesters.join(',') : undefined, subject: subject || undefined, type: type || undefined, label: label || undefined, search: search || undefined, university: user?.university || undefined, skip: (page - 1) * limit, limit });
          setQuestions(response.data.questions || []); setTotal(response.data.total || 0);
        }
      } catch (err) { setError(getErrorMessage(err)); }
      finally { setLoading(false); }
    };
    load();
  }, [selectedSemesters, subject, type, label, search, page, user?.university, view]);

  const reset = () => { setSelectedSemesters([]); setSubject(''); setType(''); setLabel(''); setSearch(''); setSemesterMenuOpen(false); setPage(1); };
  const pages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-6">
      <div><h1 className="text-3xl font-bold text-gray-900">Question Bank</h1><p className="text-gray-600 mt-2">Browse all extracted questions by semester, subject, type, or keyword.</p></div>
      <div className="flex gap-2">
        <button type="button" onClick={() => { setView('all'); setPage(1); }} className={`rounded-lg px-4 py-2 text-sm font-semibold ${view === 'all' ? 'bg-primary-600 text-white' : 'border bg-white text-gray-700'}`}>All Questions</button>
        <button type="button" onClick={() => { setView('repeated'); setPage(1); }} className={`rounded-lg px-4 py-2 text-sm font-semibold ${view === 'repeated' ? 'bg-primary-600 text-white' : 'border bg-white text-gray-700'}`}>Repeated Questions</button>
        <button type="button" onClick={() => { setView('probable'); setPage(1); }} className={`rounded-lg px-4 py-2 text-sm font-semibold ${view === 'probable' ? 'bg-primary-600 text-white' : 'border bg-white text-gray-700'}`}>Probable Practice Paper</button>
      </div>
      <div className="bg-white rounded-lg shadow p-5 grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative">
          <button type="button" onClick={() => setSemesterMenuOpen((open) => !open)} aria-expanded={semesterMenuOpen} className="w-full rounded-lg border bg-white px-3 py-2 text-left">
            {selectedSemesters.length ? `${selectedSemesters.length} semester${selectedSemesters.length === 1 ? '' : 's'} selected` : 'Filter by semester'}
          </button>
          {semesterMenuOpen && <div className="absolute z-10 mt-1 w-full rounded-lg border bg-white p-3 shadow-lg">
            {[1, 2, 3, 4, 5, 6].map((value) => <label key={value} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 hover:bg-gray-50">
              <input type="checkbox" checked={selectedSemesters.includes(value)} onChange={(e) => { setSelectedSemesters((current) => e.target.checked ? [...current, value].sort((a, b) => a - b) : current.filter((item) => item !== value)); setSemesterMenuOpen(false); setPage(1); }} />
              <span>Semester {value}</span>
            </label>)}
          </div>}
        </div>
        <select value={subject} onChange={(e) => { setSubject(e.target.value); setPage(1); }} className="rounded-lg border px-3 py-2"><option value="">All subjects</option>{(selectedSemesters.length === 1 && selectedSemesters[0] === 1 ? [...SEMESTER1_SUBJECTS] : subjects).map((value) => <option key={value} value={value}>{value}</option>)}</select>
        <select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} className="rounded-lg border px-3 py-2"><option value="">All types</option>{types.map((value) => <option key={value} value={value}>{value}</option>)}</select>
        <input value={label} onChange={(e) => { setLabel(e.target.value); setPage(1); }} placeholder="Label (e.g. IMP26)" className="rounded-lg border px-3 py-2" />
        <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search questions..." className="rounded-lg border px-3 py-2 lg:col-span-2" />
        <button type="button" onClick={reset} className="text-sm text-gray-600 hover:text-primary-700 text-left">Clear filters</button>
      </div>
      {loading ? <LoadingSpinner /> : error ? <ErrorMessage message={error} /> : view !== 'all' ? <>
        {view === 'probable' && <div className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900"><p className="font-semibold">Probable Practice Paper</p><p className="mt-1">Generated from the most frequently repeated questions in the selected history. This is a revision aid, not a guaranteed prediction.</p></div>}
        <div className="flex items-center justify-between"><p className="text-gray-600">{view === 'probable' ? `Top ${Math.min(repeatedQuestions.length, 10)} probable question(s)` : `Showing ${repeatedQuestions.length} repeated question group(s)`}</p><span className="text-sm text-gray-500">{view === 'probable' ? 'Based on frequency and recency' : 'Sorted by frequency'}</span></div>
        {repeatedQuestions.length === 0 ? <p className="rounded-lg bg-white p-6 text-gray-500 shadow">No linked repeated questions found for these filters.</p> : <div className="space-y-4">
          {repeatedQuestions.slice(0, view === 'probable' ? 10 : undefined).map((question, index) => <article key={question.id} className="rounded-lg bg-white p-5 shadow">
            <div className="flex flex-wrap items-center justify-between gap-3"><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">Asked {question.repeatCount} times</span><span className="text-sm text-gray-500">{question.subject} · Semester {question.semester} · {question.marks} marks</span></div>
            <p className="mt-3 font-medium text-gray-900">{view === 'probable' && <span className="mr-2 text-primary-700">Q{index + 1}.</span>}{question.questionText}</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3"><span className="text-sm text-gray-500">Years: {question.years.join(', ')}{question.lastAskedYear ? ` · Last asked ${question.lastAskedYear}` : ''}</span><div className="flex flex-wrap gap-3">{question.questionIds.map((id, index) => <Link key={id} to={`/questions/${id}`} className="text-sm font-medium text-primary-700 hover:underline">Read {question.years[index] ? `${question.years[index]} answer` : 'answer'}</Link>)}</div></div>
          </article>)}
        </div>}
      </> : <>
        <div className="flex items-center justify-between"><p className="text-gray-600">Showing {questions.length} of {total} question(s)</p><span className="text-sm text-gray-500">Page {page} of {pages}</span></div>
        <QuestionList questions={questions} />
        {pages > 1 && <div className="flex justify-center gap-3"><button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="rounded-lg border px-4 py-2 disabled:opacity-40">Previous</button><button type="button" disabled={page === pages} onClick={() => setPage(page + 1)} className="rounded-lg border px-4 py-2 disabled:opacity-40">Next</button></div>}
      </>}
    </div>
  );
}
