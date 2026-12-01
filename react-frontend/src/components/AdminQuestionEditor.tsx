import { useEffect, useState } from 'react';
import { adminApi, answersApi } from '@/lib/api';
import { Answer, Question } from '@/types';

export function AdminQuestionEditor({ question, answers, onQuestionChanged, onAnswersChanged }: { question: Question; answers: Answer[]; onQuestionChanged: (question: Question) => void; onAnswersChanged: (answers: Answer[]) => void }) {
  const [questionText, setQuestionText] = useState(question.questionText);
  const [questionTextGu, setQuestionTextGu] = useState(question.questionTextGu || '');
  const [questionNumber, setQuestionNumber] = useState(question.questionNumber);
  const [marks, setMarks] = useState(String(question.marks || 5));
  const [subject, setSubject] = useState(question.subject);
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    setQuestionText(question.questionText); setQuestionTextGu(question.questionTextGu || ''); setQuestionNumber(question.questionNumber); setMarks(String(question.marks || 5)); setSubject(question.subject);
  }, [question]);

  const saveQuestion = async () => {
    try {
      setBusy(true); setMessage('');
      const response = await adminApi.updateQuestion(question._id, { questionText, questionTextGu, questionNumber, marks: Number(marks), subject });
      onQuestionChanged({ ...question, ...response.data.question }); setMessage('Question and metadata saved.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to save question'); }
    finally { setBusy(false); }
  };

  const saveAnswer = async (answer: Answer) => {
    const text = answerDrafts[answer._id] ?? answer.text ?? '';
    try {
      setBusy(true); setMessage('');
      await answersApi.update(answer._id, { text });
      onAnswersChanged(answers.map((item) => item._id === answer._id ? { ...item, text, wordCount: text.split(/\s+/).filter(Boolean).length } : item));
      setMessage('Answer saved to its configured storage.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to save answer'); }
    finally { setBusy(false); }
  };

  return <details className="rounded-lg border border-emerald-200 bg-emerald-50 p-5"><summary className="cursor-pointer text-lg font-semibold text-emerald-950">Admin: edit question, metadata and answers</summary><div className="mt-4 space-y-4"><div className="grid gap-3 md:grid-cols-2"><label className="text-sm font-medium text-gray-700">Question number<input value={questionNumber} onChange={(event) => setQuestionNumber(event.target.value)} className="mt-1 w-full rounded border p-2" /></label><label className="text-sm font-medium text-gray-700">Marks<input type="number" min="1" max="50" value={marks} onChange={(event) => setMarks(event.target.value)} className="mt-1 w-full rounded border p-2" /></label><label className="text-sm font-medium text-gray-700 md:col-span-2">Subject<input value={subject} onChange={(event) => setSubject(event.target.value)} className="mt-1 w-full rounded border p-2" /></label><label className="text-sm font-medium text-gray-700 md:col-span-2">English question text<textarea value={questionText} onChange={(event) => setQuestionText(event.target.value)} rows={3} className="mt-1 w-full rounded border p-2" /></label><label className="text-sm font-medium text-gray-700 md:col-span-2">Gujarati question text<textarea value={questionTextGu} onChange={(event) => setQuestionTextGu(event.target.value)} rows={3} className="mt-1 w-full rounded border p-2" /></label></div><button type="button" disabled={busy} onClick={() => void saveQuestion()} className="rounded bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Save question and metadata</button>{answers.length > 0 && <div className="space-y-3 border-t border-emerald-200 pt-4"><h3 className="font-semibold text-emerald-950">Answer text</h3>{answers.filter((answer) => ['short', 'long', 'standard'].includes(answer.type)).map((answer) => <div key={answer._id} className="rounded border border-emerald-100 bg-white p-3"><p className="text-xs font-semibold uppercase text-gray-500">{answer.language || 'en'} · {answer.targetMarks || 'unmarked'} marks · {answer.wordCount || 0} words</p><textarea value={answerDrafts[answer._id] ?? answer.text ?? ''} onChange={(event) => setAnswerDrafts((current) => ({ ...current, [answer._id]: event.target.value }))} rows={8} className="mt-2 w-full rounded border p-2 text-sm" /><button type="button" disabled={busy} onClick={() => void saveAnswer(answer)} className="mt-2 rounded bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Save this answer</button></div>)}</div>}{message && <p className="text-sm font-medium text-emerald-900">{message}</p>}</div></details>;
}
