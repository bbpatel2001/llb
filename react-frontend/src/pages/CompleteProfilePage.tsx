import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { syllabiApi } from '@/lib/api';
import { getErrorMessage } from '@/lib/utils';

const DEFAULT_UNIVERSITIES = ['Gujarat University'];
const ADD_CUSTOM = '__add_custom__';

export function CompleteProfilePage() {
  const { user, updatePreferences } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';
  const [universities, setUniversities] = useState<string[]>(DEFAULT_UNIVERSITIES);
  const [university, setUniversity] = useState(user?.university || DEFAULT_UNIVERSITIES[0]);
  const [addingCustom, setAddingCustom] = useState(false);
  const [customUniversity, setCustomUniversity] = useState('');
  const [llbSemester, setLlbSemester] = useState(String(user?.llbSemester || 1));
  const [mobileNumber, setMobileNumber] = useState(user?.mobileNumber || '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    syllabiApi
      .getUniversities()
      .then((res) => {
        const list: string[] = (res.data?.universities || [])
          .map((item: { university?: string }) => item.university)
          .filter((name: unknown): name is string => typeof name === 'string' && name.trim().length > 0);
        const merged = Array.from(new Set([...DEFAULT_UNIVERSITIES, ...list])).sort();
        setUniversities(merged);
        if (user?.university && merged.includes(user.university)) {
          setUniversity(user.university);
        } else if (!merged.includes(university)) {
          setUniversity(merged[0]);
        }
      })
      .catch(() => undefined);
  }, [user?.university]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const finalUniversity = (addingCustom ? customUniversity : university).trim();
    if (finalUniversity.length < 2) {
      setError('Please select or enter a valid university name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updatePreferences({ university: finalUniversity, llbSemester: Number(llbSemester), mobileNumber });
      if (addingCustom && !universities.includes(finalUniversity)) {
        setUniversities((prev) => [...prev, finalUniversity].sort());
        setUniversity(finalUniversity);
        setAddingCustom(false);
        setCustomUniversity('');
      }
      navigate('/dashboard', { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-lg bg-white p-8 shadow">
      <h1 className="text-2xl font-bold text-gray-900">Complete your student profile</h1>
      <p className="mt-2 text-sm text-gray-600">
        Choose your university and semester so we can show the correct question papers, answers, quizzes, and flashcards.
      </p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block text-sm font-medium text-gray-700">
          Mobile number
          <input
            type="tel"
            required
            minLength={10}
            maxLength={20}
            value={mobileNumber}
            onChange={(event) => setMobileNumber(event.target.value)}
            className="mt-1 w-full rounded border px-3 py-2"
          />
        </label>

        <label className="block text-sm font-medium text-gray-700">
          University name
          <select
            required={!addingCustom}
            value={addingCustom ? ADD_CUSTOM : university}
            onChange={(event) => {
              if (event.target.value === ADD_CUSTOM) {
                setAddingCustom(true);
              } else {
                setAddingCustom(false);
                setUniversity(event.target.value);
              }
            }}
            className="mt-1 w-full rounded border bg-white px-3 py-2"
          >
            {universities.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
            {isAdmin && <option value={ADD_CUSTOM}>+ Add new university…</option>}
          </select>
        </label>

        {isAdmin && addingCustom && (
          <label className="block text-sm font-medium text-gray-700">
            New university name
            <input
              required
              minLength={2}
              maxLength={160}
              value={customUniversity}
              onChange={(event) => setCustomUniversity(event.target.value)}
              placeholder="e.g. Saurashtra University"
              className="mt-1 w-full rounded border px-3 py-2"
            />
          </label>
        )}

        <label className="block text-sm font-medium text-gray-700">
          LLB semester
          <select
            value={llbSemester}
            onChange={(event) => setLlbSemester(event.target.value)}
            className="mt-1 w-full rounded border bg-white px-3 py-2"
          >
            {[1, 2, 3, 4, 5, 6].map((semester) => (
              <option key={semester} value={semester}>
                Semester {semester}
              </option>
            ))}
          </select>
        </label>

        {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="w-full rounded bg-primary-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save and continue'}
        </button>
      </form>
    </div>
  );
}
