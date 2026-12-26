import { ReactNode, useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { Footer } from './Footer';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { useAuth } from '@/context/AuthContext';

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user } = useAuth();
  const isAuthPage = pathname === '/login' || pathname === '/register';

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  if (isAuthPage) return <>{children}</>;

  return (
    <div className="min-h-screen bg-app-background text-main">
      <Header showNavigation={Boolean(user)} mobileOpen={sidebarOpen} onMenuToggle={() => setSidebarOpen((value) => !value)} />
      <div className="flex min-h-[calc(100vh-4rem)]">
        {user && <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />}
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
          <Footer />
        </div>
      </div>
      <a
        href="https://wa.me/916359730251"
        target="_blank"
        rel="noreferrer"
        title="WhatsApp Support: +91 6359730251"
        aria-label="WhatsApp Support +91 6359730251"
        className="fixed bottom-4 right-4 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg transition hover:bg-emerald-700"
      >
        <MessageCircle className="h-5 w-5" aria-hidden="true" />
      </a>
    </div>
  );
}
