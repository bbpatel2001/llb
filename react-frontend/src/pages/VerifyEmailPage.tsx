import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authApi } from '@/lib/api';
import { getErrorMessage } from '@/lib/utils';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>(token ? 'verifying' : 'error');
  const [message, setMessage] = useState(
    token ? 'Verifying your email address…' : 'This verification link is missing its token.'
  );

  useEffect(() => {
    if (!token) return;
    let active = true;

    authApi.verifyEmail(token)
      .then((response) => {
        if (!active) return;
        setStatus('success');
        setMessage(response.data.message || 'Email verified successfully. Your account is now active.');
      })
      .catch((error) => {
        if (!active) return;
        setStatus('error');
        setMessage(getErrorMessage(error));
      });

    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="mx-auto max-w-md rounded-lg bg-white p-8 text-center shadow">
      <h1 className="text-2xl font-bold text-gray-900">Email Verification</h1>
      <p
        className={`mt-4 rounded p-3 text-sm ${
          status === 'success'
            ? 'bg-green-50 text-green-700'
            : status === 'error'
              ? 'bg-red-50 text-red-700'
              : 'bg-blue-50 text-blue-700'
        }`}
      >
        {message}
      </p>
      <p className="mt-6 text-sm">
        <Link className="font-semibold text-primary-700 hover:underline" to="/login">
          Go to sign in
        </Link>
      </p>
    </div>
  );
}
