import { FormEvent, useState } from 'react';
import { Bell, Globe2, Menu, Search, UserCircle, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useLocale } from '@/context/LocaleContext';
import { BrandMark } from './BrandMark';
import { localeLabels, supportedLocales } from '@/i18n';

interface HeaderProps {
  showNavigation: boolean;
  mobileOpen: boolean;
  onMenuToggle: () => void;
}

export function Header({ showNavigation, mobileOpen, onMenuToggle }: HeaderProps) {
  const { user, updatePreferences } = useAuth();
  const { locale, setLocale, t } = useLocale();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    navigate(search.trim() ? `/case-laws?search=${encodeURIComponent(search.trim())}` : '/case-laws');
  };

  const initials = user?.name
    ? user.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()
    : 'X';

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-7">
        {showNavigation && <button type="button" onClick={onMenuToggle} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden" aria-label="Toggle navigation" aria-expanded={mobileOpen}>
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>}
        <Link to={user ? '/dashboard' : '/'} className="shrink-0"><BrandMark /></Link>
        <div className="hidden text-[10px] leading-3 text-slate-400 xl:block">{t('headerTagline')}</div>

        {!user && <nav className="ml-auto hidden items-center gap-5 text-sm font-medium text-slate-600 lg:flex" aria-label="Public navigation"><Link to="/exam-schedule" className="hover:text-primary-700">{t('examSchedule')}</Link><Link to="/about" className="hover:text-primary-700">{t('about')}</Link><a href="/#features" className="hover:text-primary-700">{t('features')}</a><a href="/#study-loop" className="hover:text-primary-700">{t('howItWorks')}</a><Link to="/contact" className="hover:text-primary-700">{t('contact')}</Link></nav>}

        <form onSubmit={submitSearch} className={`${user ? 'hidden md:block' : 'hidden'} relative ml-auto w-full max-w-[490px]`}>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-16 text-xs text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-primary-400 focus:bg-white focus:ring-2 focus:ring-primary-100" placeholder={t('searchPlaceholder')} aria-label="Search the platform" />
          <kbd className="absolute right-2 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] text-slate-400">Ctrl K</kbd>
        </form>

        <div className={`${user ? 'ml-auto md:ml-5' : 'ml-3'} flex items-center gap-2 sm:gap-4`}>
          <label className="flex shrink-0 items-center gap-1.5 text-xs text-slate-500" htmlFor="header-locale">
            <Globe2 className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">Language</span>
            <select id="header-locale" value={locale} aria-label="Language" onChange={(event) => { const nextLocale = event.target.value as typeof locale; setLocale(nextLocale); if (user) void updatePreferences({ examLanguage: nextLocale }); }} className="max-w-[92px] cursor-pointer border-0 bg-transparent pr-1 text-xs text-slate-600 outline-none sm:max-w-none">
              {supportedLocales.map((code) => <option key={code} value={code}>{localeLabels[code]}</option>)}
            </select>
          </label>
          {user && <button type="button" className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Notifications">
            <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-rose-500" />
          </button>}
          <Link to={user ? '/complete-profile' : '/login'} title={user ? 'Edit profile' : undefined} aria-label={user ? user.name : t('signIn')} className={`${user ? 'px-1.5 py-1.5' : 'px-2 py-2'} flex items-center gap-2 rounded-lg text-xs font-semibold text-slate-700 transition hover:bg-slate-100`}>
            {user ? (
              <>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-600 font-semibold text-white">{initials}</span>
                <span className="hidden max-w-28 truncate sm:inline">{user.name}</span>
                <span className="hidden rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold capitalize text-primary-700 border border-primary-200 sm:inline">
                  {user.role.replace('_', ' ')}
                </span>
                <span className="hidden text-slate-400 sm:inline">⌄</span>
              </>
            ) : (
              <><UserCircle className="h-5 w-5" /><span>Sign in</span></>
            )}
          </Link>
          {!user && <Link to="/register" className="hidden rounded-lg bg-primary-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-primary-700 sm:inline-flex">{t('createAccount')}</Link>}
        </div>
      </div>
    </header>
  );
}
