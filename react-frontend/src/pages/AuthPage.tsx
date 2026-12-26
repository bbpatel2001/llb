import { FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { authApi } from '@/lib/api';
import { getErrorMessage } from '@/lib/utils';
import { TurnstileWidget } from '@/components/TurnstileWidget';
import { Locale } from '@/i18n';
import { useLocale } from '@/context/LocaleContext';

interface AuthPageProps {
  mode: 'login' | 'register';
}

export function AuthPage({ mode }: AuthPageProps) {
  const isRegister = mode === 'register';
  const { login, register, googleLogin } = useAuth();
  const { t } = useLocale();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [university, setUniversity] = useState('');
  const [llbSemester, setLlbSemester] = useState('1');
  const [examLanguage, setExamLanguage] = useState<Locale>('en');
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState('');

  const handleGoogleLogin = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const credential = await new Promise<string>((resolve, reject) => {
        const win = window as Window & { google?: any };
        const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
        if (!clientId || !win.google?.accounts?.id) return reject(new Error('Google sign-in is not configured'));
        win.google.accounts.id.initialize({ client_id: clientId, callback: (response: { credential?: string }) => response.credential ? resolve(response.credential) : reject(new Error('Google sign-in was cancelled')) });
        win.google.accounts.id.prompt((notification: { isNotDisplayed?: () => boolean; isSkippedMoment?: () => boolean }) => {
          if (notification.isNotDisplayed?.() || notification.isSkippedMoment?.()) reject(new Error('Google sign-in was cancelled'));
        });
      });
      const sessionUser = await googleLogin(credential);
      navigate(sessionUser.profileComplete ? ((location.state as { from?: string } | null)?.from || '/dashboard') : '/complete-profile', { replace: true });
    } catch (socialError) {
      setError(getErrorMessage(socialError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSemesterChange = (value: string) => {
    const semester = Number(value);
    const confirmed = window.confirm(`You selected Semester ${semester}. You will be able to see only Semester ${semester} question papers, question answers, mock/practice tests, and flashcards. Law cases and other general resources remain available to everyone. Continue?`);
    if (confirmed) setLlbSemester(value);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccessMessage(null);

    try {
      if (isRegister) {
        const result = await register({
          name,
          email,
          mobileNumber,
          password,
          university,
          llbSemester: Number(llbSemester),
          examLanguage,
          turnstileToken,
        });
        setSuccessMessage(result.message || 'Account created. Please check your email to verify and activate your account.');
        return;
      }
      await login(email, password, turnstileToken);
      const destination = (location.state as { from?: string } | null)?.from || '/dashboard';
      navigate(destination, { replace: true });
    } catch (submitError) {
      const message = getErrorMessage(submitError);
      setError(message);
      if (message.toLowerCase().includes('verify your email')) {
        setNeedsVerification(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    setSubmitting(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const response = await authApi.resendVerification(email, turnstileToken);
      setSuccessMessage(response.data.message);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setSubmitting(true);
    setForgotMessage(null);
    setError(null);
    try {
      const response = await authApi.forgotPassword(email, turnstileToken);
      setForgotMessage(response.data.message);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-lg bg-white p-8 shadow">
      <h1 className="text-2xl font-bold text-gray-900">{isRegister ? t('createAccount') : t('signIn')}</h1>
      <p className="mt-2 text-sm text-gray-600">
        {isRegister ? 'Create a student account to take quizzes and generate study content.' : 'Sign in to access quizzes and authenticated study actions.'}
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {isRegister && (
          <label className="block text-sm font-medium text-gray-700">
            {t('name')}
            <input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={120} className="mt-1 w-full rounded border px-3 py-2" />
          </label>
        )}
        <label className="block text-sm font-medium text-gray-700">
          {t('email')}
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required className="mt-1 w-full rounded border px-3 py-2" />
        </label>
        {isRegister && (
          <label className="block text-sm font-medium text-gray-700">
            Mobile number
            <input
              type="tel"
              value={mobileNumber}
              onChange={(event) => setMobileNumber(event.target.value)}
              required
              minLength={10}
              maxLength={20}
              placeholder="e.g. +91 9876543210"
              className="mt-1 w-full rounded border px-3 py-2"
            />
          </label>
        )}
        <label className="block text-sm font-medium text-gray-700">
          {t('password')}
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} className="mt-1 w-full rounded border px-3 py-2" />
        </label>

        {isRegister && (
          <>
            <label className="block text-sm font-medium text-gray-700">
              University name
              <input value={university} onChange={(event) => setUniversity(event.target.value)} required minLength={2} maxLength={160} placeholder="e.g. Gujarat University" className="mt-1 w-full rounded border px-3 py-2" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-gray-700">
                LLB semester
                <select value={llbSemester} onChange={(event) => handleSemesterChange(event.target.value)} required className="mt-1 w-full rounded border px-3 py-2">
                  {[1, 2, 3, 4, 5, 6].map((semester) => <option key={semester} value={semester}>Semester {semester}</option>)}
                </select>
              </label>
              <label className="block text-sm font-medium text-gray-700">
                LLB exam language
                <select value={examLanguage} onChange={(event) => setExamLanguage(event.target.value as Locale)} required className="mt-1 w-full rounded border px-3 py-2">
                  <option value="en">English</option>
                  <option value="gu">ગુજરાતી</option>
                  <option value="mr">मराठी</option>
                  <option value="hi">हिन्दी</option>
                  <option value="ta">தமிழ்</option>
                  <option value="te">తెలుగు</option>
                  <option value="or">ଓଡ଼ିଆ</option>
                  <option value="kn">ಕನ್ನಡ</option>
                </select>
              </label>
            </div>
            <p className="rounded border border-primary-100 bg-primary-50 p-3 text-xs text-primary-800">Your semester controls your study content: you will see only that semester’s question papers, answers, mock/practice tests, and flashcards. Law cases and other general resources remain available to everyone. You can change this later from your preferences.</p>
            <p className="text-xs text-gray-500">English is selected by default. Choose your examination language for questions and answers; you can change it later.</p>
          </>
        )}

        {!isRegister && <button type="button" onClick={() => setForgotMode((value) => !value)} className="text-sm font-semibold text-primary-700 hover:underline">{forgotMode ? t('backToSignIn') : t('forgotPassword')}</button>}

        {forgotMode && !isRegister && (
          <div className="rounded bg-blue-50 p-3 text-sm text-blue-800">
            {t('resetLinkHelp')}
            <button type="button" onClick={handleForgotPassword} disabled={submitting || !email} className="mt-3 block rounded bg-primary-600 px-3 py-2 font-semibold text-white disabled:opacity-50">{submitting ? t('sending') : t('sendResetLink')}</button>
          </div>
        )}

        <TurnstileWidget onToken={setTurnstileToken} />

        {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {needsVerification && !isRegister && (
          <button
            type="button"
            onClick={handleResendVerification}
            disabled={submitting || !email}
            className="w-full rounded border border-primary-600 px-4 py-2 text-sm font-semibold text-primary-700 hover:bg-primary-50 disabled:opacity-50"
          >
            {submitting ? t('sending') : t('resendVerification')}
          </button>
        )}
        {successMessage && <p className="rounded bg-green-50 p-3 text-sm text-green-700">{successMessage}</p>}
        {forgotMessage && <p className="rounded bg-green-50 p-3 text-sm text-green-700">{forgotMessage}</p>}
        {!forgotMode && <button type="submit" disabled={submitting} className="w-full rounded bg-primary-600 px-4 py-2 font-semibold text-white hover:bg-primary-700 disabled:opacity-50">
          {submitting ? t('pleaseWait') : isRegister ? t('createAccount') : t('signIn')}
        </button>}
        {!isRegister && !forgotMode && import.meta.env.VITE_ENABLE_GOOGLE_LOGIN === 'true' && (
          <>
            <div className="flex items-center gap-3 text-xs text-gray-400"><span className="h-px flex-1 bg-gray-200" />or<span className="h-px flex-1 bg-gray-200" /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" disabled={submitting} onClick={() => void handleGoogleLogin()} className="rounded border border-gray-300 px-4 py-2 font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50">Continue with Google</button>
            </div>
          </>
        )}
      </form>

      <p className="mt-6 text-center text-sm text-gray-600">
        {isRegister ? t('alreadyAccount') : t('needAccount')}{' '}
        <Link className="font-semibold text-primary-700 hover:underline" to={isRegister ? '/login' : '/register'}>
          {isRegister ? t('signIn') : t('register')}
        </Link>
      </p>
    </div>
  );
}
