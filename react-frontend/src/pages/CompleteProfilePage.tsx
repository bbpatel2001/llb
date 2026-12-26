import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { getErrorMessage } from '@/lib/utils';

export function CompleteProfilePage() {
  const { user, updatePreferences } = useAuth();
  const navigate = useNavigate();
  const [university, setUniversity] = useState(user?.university || '');
  const [llbSemester, setLlbSemester] = useState(String(user?.llbSemester || 1));
  const [mobileNumber, setMobileNumber] = useState(user?.mobileNumber || '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await updatePreferences({ university, llbSemester: Number(llbSemester), mobileNumber });
      navigate('/dashboard', { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  return <div className="mx-auto max-w-md rounded-lg bg-white p-8 shadow">
    <h1 className="text-2xl font-bold text-gray-900">Complete your student profile</h1>
    <p className="mt-2 text-sm text-gray-600">Choose your semester so we can show the correct question papers, answers, quizzes, and flashcards.</p>
    <form onSubmit={submit} className="mt-6 space-y-4">
      <label className="block text-sm font-medium text-gray-700">Mobile number<input type="tel" required minLength={10} maxLength={20} value={mobileNumber} onChange={(event) => setMobileNumber(event.target.value)} className="mt-1 w-full rounded border px-3 py-2" /></label>
      <label className="block text-sm font-medium text-gray-700">University name<input required minLength={2} maxLength={160} value={university} onChange={(event) => setUniversity(event.target.value)} className="mt-1 w-full rounded border px-3 py-2" /></label>
      <label className="block text-sm font-medium text-gray-700">LLB semester<select value={llbSemester} onChange={(event) => setLlbSemester(event.target.value)} className="mt-1 w-full rounded border px-3 py-2">{[1, 2, 3, 4, 5, 6].map((semester) => <option key={semester} value={semester}>Semester {semester}</option>)}</select></label>
      {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={saving} className="w-full rounded bg-primary-600 px-4 py-2 font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save and continue'}</button>
    </form>
  </div>;
}
