import { useEffect, useMemo, useState } from 'react';
import { adminApi, questionsApi } from '@/lib/api';
import { Question } from '@/types';
import { useLocale } from '@/context/LocaleContext';

type RelatedQuestion = NonNullable<Question['relatedQuestions']>[number];

function questionTextForLocale(question: Pick<Question, 'questionText' | 'questionTextGu'>, locale: string): string {
  const preferred = locale === 'gu' ? question.questionTextGu : question.questionText;
  const text = (preferred || '').trim().replace(/^\s*(?:(?:question|q|પ્રશ્ન)\s*)?\d+(?:\s*\([A-Za-z0-9]+\))?\s*[.):\-]?\s*/i, '').trim();
  if (text) return text;
  return question.questionText.trim();
}

export function AdminRelatedQuestionsPanel({ question, onChanged }: { question: Question; onChanged: (relatedQuestions: RelatedQuestion[]) => void }) {
  const { locale } = useLocale();
  const [search, setSearch] = useState('');
  const [candidates, setCandidates] = useState<Question[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const related = question.relatedQuestions || [];
  const relatedIds = useMemo(() => new Set(related.map((item) => item._id)), [related]);

  useEffect(() => {
    const value = search.trim();
    if (value.length < 2) { setCandidates([]); return; }
    const timer = window.setTimeout(() => {
      void questionsApi.getAll({ semester: String(question.semester), search: value, limit: 20 })
        .then((response) => setCandidates(response.data.questions || []))
        .catch(() => setCandidates([]));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [question.semester, search]);

  const save = async (relatedQuestionIds: string[]) => {
    try {
      setBusy(true); setMessage('');
      const response = await adminApi.updateRelatedQuestions(question._id, relatedQuestionIds);
      onChanged(response.data.relatedQuestions || []);
      setMessage('Question group updated. Links are reciprocal.');
      setSearch(''); setCandidates([]);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to update question group');
    } finally { setBusy(false); }
  };

  return <section className="rounded-lg border border-indigo-200 bg-indigo-50 p-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold text-indigo-950">Admin: related-question group</h2><p className="mt-1 text-sm text-indigo-800">Add or remove equivalent exam questions. Shared answers will be reusable across this group.</p></div><span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-indigo-800">{related.length} linked</span></div>
    <label className="mt-4 block text-sm font-semibold text-indigo-950">Find a question to add<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search question text…" className="mt-1 w-full rounded border border-indigo-200 bg-white p-2 font-normal text-gray-800" /></label>
    {candidates.filter((candidate) => candidate._id !== question._id && !relatedIds.has(candidate._id)).length > 0 && <div className="mt-2 space-y-2">{candidates.filter((candidate) => candidate._id !== question._id && !relatedIds.has(candidate._id)).map((candidate) => <button key={candidate._id} type="button" disabled={busy} onClick={() => void save([...related.map((item) => item._id), candidate._id])} className="block w-full rounded border border-indigo-100 bg-white p-3 text-left hover:border-indigo-400 disabled:opacity-50"><p className="text-sm font-semibold text-indigo-900">Q{candidate.questionNumber} · {candidate.marks} marks</p><p className="mt-1 text-sm text-gray-700">{questionTextForLocale(candidate, locale)}</p></button>)}</div>}
    {message && <p className="mt-3 text-sm font-medium text-indigo-900">{message}</p>}
  </section>;
}
