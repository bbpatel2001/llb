import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LoadingSpinner, ErrorMessage, QuestionList } from '@/components';
import { questionsApi } from '@/lib/api';
import { Question } from '@/types';
import { getErrorMessage } from '@/lib/utils';
import { SEMESTER1_SUBJECTS } from '@/lib/semester1Subjects';
import { useAuth } from '@/context/AuthContext';
import { useLocale } from '@/context/LocaleContext';

const types = ['LONG', 'SHORT', 'MCQ', 'CASE_STUDY', 'DESCRIPTIVE'];

const collectionLabelsGu: Record<string, string> = {
  'IMP-Dec-26': 'મહત્વપૂર્ણ પ્રશ્નો · ડિસેમ્બર 2026',
  'IMP-Dec-26:BNS-I': 'ફોજદારી કાયદો I · ડિસેમ્બર 2026',
  'IMP-Dec-26:BNS-II': 'ફોજદારી કાયદો II · ડિસેમ્બર 2026',
  'IMP-Dec-26:TORTS': 'અપકૃત્ય કાયદો · ડિસેમ્બર 2026',
  'IMP-Dec-26:CONTRACT': 'કરાર કાયદો · ડિસેમ્બર 2026',
  'IMP-Dec-26:LAW-JOURNAL': 'કાયદા જર્નલ · ડિસેમ્બર 2026',
  'IMP-Dec-26:CONSTITUTIONAL-HISTORY': 'ભારતનો બંધારણીય ઇતિહાસ · ડિસેમ્બર 2026',
};

const subjectLabelsGu: Record<string, string> = {
  '101 Law of Torts Including Motor Vehicle Accident and Consumer Protection Laws': '101 અપકૃત્ય કાયદો, મોટર વાહન અકસ્માત અને ગ્રાહક સુરક્ષા કાયદો',
  '102 Criminal Law I': '102 ફોજદારી કાયદો I',
  '103 Criminal Law II': '103 ફોજદારી કાયદો II',
  '104 Law of Contract and Specific Relief Act I': '104 કરાર કાયદો અને વિશિષ્ટ રાહત અધિનિયમ I',
  '105 Special Contract': '105 વિશિષ્ટ કરાર',
  '106F Constitutional History of India': '106F ભારતનો બંધારણીય ઇતિહાસ',
  '107K Use of Law Journal and Legal Software': '107K કાયદા જર્નલ અને કાનૂની સોફ્ટવેરનો ઉપયોગ',
};

type RepeatedQuestion = {
  id: string;
  questionText: string;
  questionTextGu?: string;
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
  const { locale } = useLocale();
  const isGujarati = locale === 'gu';
  const semesterLocked = user?.role === 'student';
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSemesters = (searchParams.get('semester') || '').split(',').map(Number).filter((value) => Number.isInteger(value) && value >= 1 && value <= 6);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [labels, setLabels] = useState<Array<{ value: string; label?: string; count: number }>>([]);
  const [selectedSemesters, setSelectedSemesters] = useState<number[]>(() => semesterLocked ? (user?.llbSemester ? [user.llbSemester] : []) : urlSemesters);
  const [semesterMenuOpen, setSemesterMenuOpen] = useState(false);
  const [subject, setSubject] = useState(() => searchParams.get('subject') || '');
  const [type, setType] = useState(() => searchParams.get('type') || '');
  const [label, setLabel] = useState(() => searchParams.get('label') || '');
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [page, setPage] = useState(() => Math.max(1, Number(searchParams.get('page') || 1)));
  const [total, setTotal] = useState(0);
  const [view, setView] = useState<'all' | 'repeated' | 'probable'>(() => {
    const value = searchParams.get('view');
    return value === 'repeated' || value === 'probable' ? value : 'all';
  });
  const [repeatedQuestions, setRepeatedQuestions] = useState<RepeatedQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const limit = 25;

  useEffect(() => {
    questionsApi.getFilters().then((response) => { setSubjects(response.data.subjects || []); setLabels(response.data.labels || []); }).catch(() => undefined);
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

  const isStudentWithoutSub = user?.role === 'student' && !(
    user.subscription?.status === 'active'
    && Boolean(user.subscription.validUntil)
    && new Date(user.subscription.validUntil as string) > new Date()
  );
  const visibleQuestions = isStudentWithoutSub ? questions.slice(0, 1) : questions;
  const visibleRepeatedQuestions = isStudentWithoutSub ? repeatedQuestions.slice(0, 1) : repeatedQuestions;
  const [showSubscriptionAlert, setShowSubscriptionAlert] = useState(false);

  const reset = () => { setSelectedSemesters(semesterLocked && user?.llbSemester ? [user.llbSemester] : []); setSubject(''); setType(''); setLabel(''); setSearch(''); setSemesterMenuOpen(false); setPage(1); };
  const pages = Math.max(1, Math.ceil(total / limit));

  useEffect(() => {
    const next = new URLSearchParams();
    if (selectedSemesters.length) next.set('semester', selectedSemesters.join(','));
    if (subject) next.set('subject', subject);
    if (type) next.set('type', type);
    if (label) next.set('label', label);
    if (search) next.set('search', search);
    if (page > 1) next.set('page', String(page));
    if (view !== 'all') next.set('view', view);
    setSearchParams(next, { replace: true });
  }, [selectedSemesters, subject, type, label, search, page, view, setSearchParams]);

  return (
    <div className="space-y-6">
      <div><h1 className="text-3xl font-bold text-gray-900">{isGujarati ? 'પ્રશ્ન બેંક' : 'Question Bank'}</h1><p className="text-gray-600 mt-2">{isGujarati ? 'સેમેસ્ટર, વિષય, પ્રકાર અથવા શબ્દ પ્રમાણે તમામ પ્રશ્નો જુઓ.' : 'Browse all extracted questions by semester, subject, type, or keyword.'}</p></div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => { setView('all'); setPage(1); }} className={`rounded-lg px-4 py-2 text-sm font-semibold ${view === 'all' ? 'bg-primary-600 text-white' : 'border bg-white text-gray-700'}`}>{isGujarati ? 'તમામ પ્રશ્નો' : 'All Questions'}</button>
        <button type="button" onClick={() => { setView('repeated'); setPage(1); }} className={`rounded-lg px-4 py-2 text-sm font-semibold ${view === 'repeated' ? 'bg-primary-600 text-white' : 'border bg-white text-gray-700'}`}>{isGujarati ? 'વારંવાર પૂછાતા પ્રશ્નો' : 'Repeated Questions'}</button>
        <button type="button" onClick={() => { setView('probable'); setPage(1); }} className={`rounded-lg px-4 py-2 text-sm font-semibold ${view === 'probable' ? 'bg-primary-600 text-white' : 'border bg-white text-gray-700'}`}>{isGujarati ? 'સંભવિત પ્રેક્ટિસ પેપર' : 'Probable Practice Paper'}</button>
      </div>
      <div className="bg-white rounded-lg shadow p-5 grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative">
          <button type="button" onClick={() => setSemesterMenuOpen((open) => !open)} aria-expanded={semesterMenuOpen} className="w-full rounded-lg border bg-white px-3 py-2 text-left">
            {selectedSemesters.length
              ? (isGujarati ? `${selectedSemesters.length} સેમેસ્ટર પસંદ કરેલ` : `${selectedSemesters.length} semester${selectedSemesters.length === 1 ? '' : 's'} selected`)
              : (isGujarati ? 'સેમેસ્ટર પ્રમાણે ફિલ્ટર કરો' : 'Filter by semester')}
          </button>
          {semesterMenuOpen && <div className="absolute z-10 mt-1 w-full rounded-lg border bg-white p-3 shadow-lg">
            {[1, 2, 3, 4, 5, 6].map((value) => <label key={value} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 hover:bg-gray-50">
              <input type="checkbox" checked={selectedSemesters.includes(value)} disabled={semesterLocked && value !== user?.llbSemester} onChange={(e) => { setSelectedSemesters((current) => e.target.checked ? [...current, value].sort((a, b) => a - b) : current.filter((item) => item !== value)); setSemesterMenuOpen(false); setPage(1); }} />
              <span>{isGujarati ? 'સેમેસ્ટર' : 'Semester'} {value}</span>
            </label>)}
          </div>}
        </div>
        <select value={subject} onChange={(e) => { setSubject(e.target.value); setPage(1); }} className="rounded-lg border px-3 py-2"><option value="">{isGujarati ? 'તમામ વિષયો' : 'All subjects'}</option>{(selectedSemesters.length === 1 && selectedSemesters[0] === 1 ? [...SEMESTER1_SUBJECTS] : subjects).map((value) => <option key={value} value={value}>{isGujarati ? subjectLabelsGu[value] || value : value}</option>)}</select>
        <select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} className="rounded-lg border px-3 py-2"><option value="">{isGujarati ? 'તમામ પ્રકારો' : 'All types'}</option>{types.map((value) => <option key={value} value={value}>{value}</option>)}</select>
        <select value={label} onChange={(e) => { setLabel(e.target.value); setPage(1); }} className="rounded-lg border px-3 py-2" aria-label={isGujarati ? 'પ્રશ્ન સંગ્રહ' : 'Question collection'}>
          <option value="">{isGujarati ? 'તમામ સંગ્રહ' : 'All collections'}</option>
          {labels.map((item) => <option key={item.value} value={item.value}>{isGujarati ? (collectionLabelsGu[item.value] || item.label || item.value) : (item.label || item.value)} ({item.count})</option>)}
        </select>
        <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={isGujarati ? 'પ્રશ્નો શોધો...' : 'Search questions...'} className="rounded-lg border px-3 py-2 lg:col-span-2" />
        {semesterLocked && <p className="text-xs text-primary-700 sm:col-span-2 lg:col-span-6">Showing content for your selected Semester {user?.llbSemester}. Law cases and general resources are available across semesters.</p>}
        <button type="button" onClick={reset} className="text-sm text-gray-600 hover:text-primary-700 text-left">{isGujarati ? 'ફિલ્ટર્સ સાફ કરો' : 'Clear filters'}</button>
      </div>
      {loading ? <LoadingSpinner /> : error ? <ErrorMessage message={error} /> : view !== 'all' ? <>
        {view === 'probable' && <div className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900"><p className="font-semibold">{isGujarati ? 'સંભવિત પ્રેક્ટિસ પેપર' : 'Probable Practice Paper'}</p><p className="mt-1">{isGujarati ? 'પસંદ કરેલા ઇતિહાસમાં સૌથી વધુ વાર પૂછાયેલા પ્રશ્નો પરથી તૈયાર કરેલ. આ પુનરાવર્તન માટેનું સહાયક છે, ખાતરીપૂર્વકનું પેપર નથી.' : 'Generated from the most frequently repeated questions in the selected history. This is a revision aid, not a guaranteed prediction.'}</p></div>}
        <div className="flex items-center justify-between"><p className="text-gray-600">{view === 'probable' ? (isGujarati ? `ટોચના ${Math.min(repeatedQuestions.length, 10)} સંભવિત પ્રશ્ન(ો)` : `Top ${Math.min(repeatedQuestions.length, 10)} probable question(s)`) : (isGujarati ? `${repeatedQuestions.length} વારંવાર પૂછાતા પ્રશ્ન જૂથ(ો)` : `Showing ${repeatedQuestions.length} repeated question group(s)`)}</p><span className="text-sm text-gray-500">{view === 'probable' ? (isGujarati ? 'આવૃત્તિ અને તાજેતરના આધારે' : 'Based on frequency and recency') : (isGujarati ? 'આવૃત્તિ પ્રમાણે ક્રમમાં' : 'Sorted by frequency')}</span></div>
        {repeatedQuestions.length === 0 ? <p className="rounded-lg bg-white p-6 text-gray-500 shadow">{isGujarati ? 'આ ફિલ્ટર્સ માટે કોઈ સંબંધિત વારંવાર પૂછાયેલા પ્રશ્નો મળ્યા નથી.' : 'No linked repeated questions found for these filters.'}</p> : <div className="space-y-4">
          {visibleRepeatedQuestions.slice(0, view === 'probable' ? 10 : undefined).map((question, index) => <article key={question.id} className="rounded-lg bg-white p-5 shadow">
            <div className="flex flex-wrap items-center justify-between gap-3"><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">{isGujarati ? `${question.repeatCount} વખત પૂછાયેલ` : `Asked ${question.repeatCount} times`}</span><span className="text-sm text-gray-500">{question.subject} · {isGujarati ? 'સેમેસ્ટર' : 'Semester'} {question.semester} · {question.marks} {isGujarati ? 'ગુણ' : 'marks'}</span></div>
            <p className="mt-3 font-medium text-gray-900">{view === 'probable' && <span className="mr-2 text-primary-700">{isGujarati ? `પ્રશ્ન ${index + 1}.` : `Q${index + 1}.`}</span>}{isGujarati && question.questionTextGu ? question.questionTextGu : question.questionText}</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3"><span className="text-sm text-gray-500">{isGujarati ? 'વર્ષો:' : 'Years:'} {question.years.join(', ')}{question.lastAskedYear ? (isGujarati ? ` · છેલ્લે ${question.lastAskedYear} માં પૂછાયેલ` : ` · Last asked ${question.lastAskedYear}`) : ''}</span><div className="flex flex-wrap gap-3">{question.questionIds.map((id, index) => <Link key={id} to={`/questions/${id}`} className="text-sm font-medium text-primary-700 hover:underline">{isGujarati ? (question.years[index] ? `${question.years[index]} નો જવાબ વાંચો` : 'જવાબ વાંચો') : `Read ${question.years[index] ? `${question.years[index]} answer` : 'answer'}`}</Link>)}</div></div>
          </article>)}
        </div>}
      </> : <>
        <div className="flex items-center justify-between"><p className="text-gray-600">{isGujarati ? `${total} માંથી ${visibleQuestions.length} ${visibleQuestions.length === 1 ? 'પ્રશ્ન' : 'પ્રશ્નો'} દર્શાવેલ છે` : `Showing ${visibleQuestions.length} of ${total} question(s)`}</p><span className="text-sm text-gray-500">{isGujarati ? `પૃષ્ઠ ${page} / ${pages}` : `Page ${page} of ${pages}`}</span></div>
        <QuestionList questions={visibleQuestions} />
        {isStudentWithoutSub && total > 1 && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-center shadow-sm">
            <h2 className="text-lg font-bold text-amber-950">Subscription required for the next question</h2>
            <p className="mt-2 text-sm text-amber-900">Your free preview shows 1 question and its answer. Subscribe to unlock the full question bank.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={() => setShowSubscriptionAlert(true)} className="rounded-lg border border-amber-400 bg-white px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100">Next Question</button>
              <Link to="/pricing" className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700">View Plans &amp; Subscribe</Link>
            </div>
            {showSubscriptionAlert && <p className="mt-3 text-sm font-medium text-amber-950">Please subscribe to view the next question.</p>}
          </div>
        )}
        {!isStudentWithoutSub && pages > 1 && <div className="flex justify-center gap-3"><button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="rounded-lg border px-4 py-2 disabled:opacity-40">{isGujarati ? 'પાછલું' : 'Previous'}</button><button type="button" disabled={page === pages} onClick={() => setPage(page + 1)} className="rounded-lg border px-4 py-2 disabled:opacity-40">{isGujarati ? 'આગળ' : 'Next'}</button></div>}
      </>}
    </div>
  );
}
