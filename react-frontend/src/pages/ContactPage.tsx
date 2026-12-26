import { FormEvent, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { contactApi } from '@/lib/api';
import { TurnstileWidget } from '@/components/TurnstileWidget';
import { getErrorMessage } from '@/lib/utils';
import { useLocale } from '@/context/LocaleContext';

export function ContactPage() {
  const { user } = useAuth();
  const { t } = useLocale();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [category, setCategory] = useState('general');
  const [message, setMessage] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setStatus(null);
    setError(null);
    try {
      const response = await contactApi.submit({ name, email, category, message, turnstileToken });
      setStatus(response.data.message);
      setMessage('');
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return <div className="mx-auto max-w-2xl rounded-xl bg-white p-8 shadow-sm ring-1 ring-gray-100"><h1 className="text-3xl font-bold text-gray-900">{t('contactFeedback')}</h1><p className="mt-2 text-gray-600">{t('contactIntro')}</p><div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"><div className="font-semibold">{t('whatsappSupport')}</div><p className="mt-1 text-emerald-800">{t('whatsappHelp')} <a href="https://wa.me/916359730251" target="_blank" rel="noreferrer" className="font-semibold underline hover:text-emerald-950">+91 6359730251</a> {t('orUseForm')}</p></div><form onSubmit={submit} className="mt-6 space-y-4"><div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium text-gray-700">{t('name')}<input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={120} className="mt-1 w-full rounded border px-3 py-2" /></label><label className="block text-sm font-medium text-gray-700">{t('email')}<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required className="mt-1 w-full rounded border px-3 py-2" /></label></div><label className="block text-sm font-medium text-gray-700">{t('topic')}<select value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1 w-full rounded border px-3 py-2"><option value="general">{t('generalQuestion')}</option><option value="bug">{t('reportProblem')}</option><option value="content">{t('contentIssue')}</option><option value="suggestion">{t('suggestion')}</option><option value="account">{t('accountHelp')}</option></select></label><label className="block text-sm font-medium text-gray-700">{t('message')}<textarea value={message} onChange={(event) => setMessage(event.target.value)} required minLength={10} maxLength={5000} rows={7} className="mt-1 w-full rounded border px-3 py-2" /></label><TurnstileWidget onToken={setTurnstileToken} />{error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}{status && <p className="rounded bg-green-50 p-3 text-sm text-green-700">{status}</p>}<button type="submit" disabled={submitting} className="rounded bg-primary-600 px-5 py-2.5 font-semibold text-white hover:bg-primary-700 disabled:opacity-50">{submitting ? t('submitting') : t('sendFeedback')}</button></form></div>;
}
