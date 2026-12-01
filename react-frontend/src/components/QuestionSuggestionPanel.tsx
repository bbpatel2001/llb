import { useState } from 'react';
import { contactApi } from '@/lib/api';
import { User } from '@/types';
import { TurnstileWidget } from '@/components/TurnstileWidget';

export function QuestionSuggestionPanel({ questionId, user }: { questionId: string; user: User }) {
  const [message, setMessage] = useState('');
  const [token, setToken] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    try {
      setBusy(true); setStatus('');
      await contactApi.submit({ name: user.name, email: user.email, category: 'content', message: `Question ${questionId}: ${message}`, questionId, turnstileToken: token });
      setMessage(''); setToken(''); setStatus('Suggestion submitted for admin review.');
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Unable to submit suggestion'); }
    finally { setBusy(false); }
  };
  return <details className="rounded-lg border border-gray-200 bg-white p-5"><summary className="cursor-pointer font-semibold text-gray-900">Suggest a correction</summary><div className="mt-3"><p className="text-sm text-gray-600">Suggest a correction to the question, metadata, or answer. Only administrators can apply edits.</p><textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={4} maxLength={5000} className="mt-3 w-full rounded border p-2 text-sm" placeholder="Describe the correction…" /><TurnstileWidget onToken={setToken} /><button type="button" disabled={busy || message.trim().length < 10 || !token} onClick={() => void submit()} className="rounded bg-primary-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Submitting…' : 'Submit suggestion'}</button>{status && <p className="mt-2 text-sm text-gray-700">{status}</p>}</div></details>;
}
