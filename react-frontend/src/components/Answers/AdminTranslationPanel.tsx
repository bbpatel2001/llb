import { useCallback, useEffect, useState } from 'react';
import { adminApi, answersApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

const languages = [
  ['mr', 'मराठी'], ['hi', 'हिन्दी'], ['ta', 'தமிழ்'], ['te', 'తెలుగు'], ['or', 'ଓଡ଼ିଆ'], ['kn', 'ಕನ್ನಡ'],
] as const;

type Translation = { _id: string; language?: string; wordCount?: number; reviewStatus?: string; translationStatus?: string; qualityScore?: number; reviewNotes?: string };

export function AdminTranslationPanel({ questionId }: { questionId: string }) {
  const { user } = useAuth();
  const [selected, setSelected] = useState<string[]>(languages.map(([code]) => code));
  const [translations, setTranslations] = useState<Translation[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const isAdmin = user?.role === 'admin';

  const load = useCallback(() => { void adminApi.getQuestionTranslations(questionId).then((response) => setTranslations(response.data.answers || [])).catch(() => undefined); }, [questionId]);
  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);
  if (!isAdmin) return null;

  const toggle = (code: string) => setSelected((current) => current.includes(code) ? current.filter((item) => item !== code) : [...current, code]);
  const generate = async () => {
    if (!selected.length) return;
    setBusy(true); setMessage('');
    try { const response = await adminApi.translateQuestion(questionId, selected); setMessage(`Created ${response.data.results?.length || 0} translation draft(s). They are hidden from students until approved.`); load(); }
    catch (error: unknown) { const response = (error as { response?: { data?: { error?: string } } }).response; setMessage(response?.data?.error || 'Translation failed.'); }
    finally { setBusy(false); }
  };
  const approve = async (translation: Translation) => {
    setBusy(true); setMessage('');
    try { await answersApi.verify(translation._id, { verified: true, reviewStatus: 'approved', reviewNotes: 'Approved by admin after translation review.' }); setMessage(`${translation.language} answer approved and is now visible to students.`); load(); }
    catch { setMessage('Unable to approve this translation.'); }
    finally { setBusy(false); }
  };

  return <section className="rounded-xl border border-indigo-200 bg-indigo-50 p-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold text-indigo-950">Admin: Translate this answer</h2><p className="mt-1 text-sm text-indigo-800">AI drafts are checked and saved for review. Students see them only after approval.</p></div><button type="button" disabled={busy || !selected.length} onClick={() => void generate()} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Working…' : 'Translate & Save'}</button></div>
    <div className="mt-4 flex flex-wrap gap-2">{languages.map(([code, label]) => <label key={code} className="flex items-center gap-2 rounded border border-indigo-200 bg-white px-3 py-2 text-sm"><input type="checkbox" checked={selected.includes(code)} onChange={() => toggle(code)} />{label}</label>)}</div>
    {translations.length > 0 && <div className="mt-4 overflow-x-auto rounded-lg border border-indigo-200 bg-white"><table className="min-w-full text-sm"><thead><tr className="border-b text-left"><th className="p-3">Language</th><th className="p-3">Words</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead><tbody>{translations.map((translation) => <tr key={translation._id} className="border-b last:border-0"><td className="p-3 font-medium">{languages.find(([code]) => code === translation.language)?.[1] || translation.language}</td><td className="p-3">{translation.wordCount || 0}</td><td className="p-3">{translation.translationStatus || translation.reviewStatus || '—'}</td><td className="p-3">{translation.reviewStatus !== 'approved' && <button type="button" disabled={busy} onClick={() => void approve(translation)} className="rounded bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Approve</button>}</td></tr>)}</tbody></table></div>}
    {message && <p className="mt-3 text-sm font-medium text-indigo-900">{message}</p>}
  </section>;
}
