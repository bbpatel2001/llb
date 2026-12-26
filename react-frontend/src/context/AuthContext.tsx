import { ReactNode, createContext, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '@/lib/api';
import { User } from '@/types';
import { Locale } from '@/i18n';
import { useLocale } from '@/context/LocaleContext';

const TOKEN_KEY = 'llb_access_token';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string, turnstileToken: string) => Promise<User>;
  googleLogin: (credential: string) => Promise<User>;
  register: (payload: { name: string; email: string; mobileNumber: string; password: string; university: string; llbSemester: number; examLanguage: Locale; turnstileToken: string }) => Promise<{ message: string; requiresVerification?: boolean }>;
  updatePreferences: (payload: { university?: string; llbSemester?: number; mobileNumber?: string; examLanguage?: Locale }) => Promise<User>;
  refreshUser: () => Promise<User | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function saveSession(user: User, token: string): User {
  localStorage.setItem(TOKEN_KEY, token);
  return user;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setLocale } = useLocale();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setLoading(false);
      return;
    }

    authApi.me()
      .then((response) => {
        setUser(response.data.user);
        if (response.data.user.examLanguage) setLocale(response.data.user.examLanguage);
      })
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setLoading(false));
  }, [setLocale]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    login: async (email, password, turnstileToken) => {
      const response = await authApi.login(email, password, turnstileToken);
      const sessionUser = saveSession(response.data.user, response.data.token);
      setUser(sessionUser);
      if (sessionUser.examLanguage) setLocale(sessionUser.examLanguage);
      return sessionUser;
    },
    googleLogin: async (credential) => {
      const response = await authApi.googleLogin(credential);
      const sessionUser = saveSession(response.data.user, response.data.token);
      setUser(sessionUser);
      if (sessionUser.examLanguage) setLocale(sessionUser.examLanguage);
      return sessionUser;
    },
    register: async (payload) => {
      const response = await authApi.register(payload);
      return response.data as { message: string; requiresVerification?: boolean };
    },
    updatePreferences: async (payload) => {
      const response = await authApi.updatePreferences(payload);
      const updatedUser = response.data.user as User;
      setUser(updatedUser);
      if (updatedUser.examLanguage) setLocale(updatedUser.examLanguage);
      return updatedUser;
    },
    refreshUser: async () => {
      if (!localStorage.getItem(TOKEN_KEY)) return null;
      const response = await authApi.me();
      const freshUser = response.data.user as User;
      setUser(freshUser);
      return freshUser;
    },
    logout: async () => {
      try {
        if (user) await authApi.logout();
      } finally {
        localStorage.removeItem(TOKEN_KEY);
        setUser(null);
      }
    },
  }), [loading, setLocale, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
