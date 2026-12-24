import { LucideIcon } from 'lucide-react';
import {
  BookMarked,
  BookOpen,
  Bookmark,
  BrainCircuit,
  ClipboardList,
  CreditCard,
  CalendarDays,
  FileText,
  Globe2,
  GraduationCap,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  MessageSquare,
  Newspaper,
  Scale,
  Settings,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useLocale } from '@/context/LocaleContext';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

interface SidebarLink {
  label: string;
  to: string;
  icon: LucideIcon;
}

interface SidebarGroup {
  label: string;
  links: SidebarLink[];
}

const getNavigationGroups = (t: ReturnType<typeof useLocale>['t']): SidebarGroup[] => [
  {
    label: t('overview'),
    links: [
      { label: t('dashboard'), to: '/dashboard', icon: LayoutDashboard },
    ],
  },
  {
    label: t('study'),
    links: [
      { label: t('studyMaterial'), to: '/study', icon: BookOpen },
      { label: t('studyArticles'), to: '/study/articles', icon: Newspaper },
      { label: t('questionPapers'), to: '/papers', icon: FileText },
      { label: t('questionBank'), to: '/questions', icon: ClipboardList },
      { label: t('subjectsAndSyllabi'), to: '/syllabi', icon: GraduationCap },
      { label: t('lawMapping'), to: '/law-mapping', icon: Scale },
    ],
  },
  {
    label: t('practice'),
    links: [
      { label: t('practiceTests'), to: '/quizzes', icon: Trophy },
      { label: t('flashcards'), to: '/flashcards', icon: BookMarked },
      { label: t('flashcardScores'), to: '/flashcard-history', icon: History },
    ],
  },
  {
    label: t('resources'),
    links: [
      { label: t('caseLaws'), to: '/case-laws', icon: Scale },
      { label: t('articles'), to: '/articles', icon: FileText },
      { label: t('blogs'), to: '/blogs', icon: Newspaper },
      { label: t('examSchedule'), to: '/exam-schedule', icon: CalendarDays },
      { label: t('aibeBarEnrollment'), to: '/bar-enrollment', icon: ShieldCheck },
    ],
  },
  {
    label: t('account'),
    links: [
      { label: t('myStudy'), to: '/my-study', icon: Bookmark },
      { label: t('quizHistory'), to: '/quiz-history', icon: History },
      { label: t('recommendations'), to: '/recommendations', icon: BrainCircuit },
      { label: 'Plans & Billing', to: '/pricing', icon: CreditCard },
    ],
  },
];

const adminLinks: SidebarLink[] = [
  { label: 'Admin Dashboard', to: '/admin', icon: ShieldCheck },
  { label: 'Content Review', to: '/admin/review', icon: FileText },
  { label: 'Create Multilingual Answer', to: '/admin/answers/new', icon: FileText },
  { label: 'Syllabus Admin', to: '/admin/syllabi', icon: GraduationCap },
  { label: 'Bulk Mapping', to: '/admin/mappings', icon: Scale },
  { label: 'Flashcard Diagnostics', to: '/admin/flashcards', icon: BookMarked },
  { label: 'Audit Log', to: '/admin/audit', icon: History },
  { label: 'Registered Users', to: '/admin/users', icon: ShieldCheck },
  { label: 'Paid Features', to: '/admin/paid-features', icon: CreditCard },
  { label: 'Roles & Permissions', to: '/admin/roles', icon: ShieldCheck },
  { label: 'Watermark Settings', to: '/admin/watermark', icon: ShieldCheck },
];

function LinkItem({ link, onClose }: { link: SidebarLink; onClose: () => void }) {
  const Icon = link.icon;
  return (
    <NavLink
      to={link.to}
      end={link.to === '/'}
      onClick={onClose}
      className={({ isActive }) => `group flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition ${isActive
        ? 'bg-light-blue text-primary-700 shadow-sm'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{link.label}</span>
    </NavLink>
  );
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { user, logout, updatePreferences } = useAuth();
  const { locale, setLocale, t } = useLocale();
  const navigationGroups = getNavigationGroups(t);

  const handleLogout = () => {
    void logout();
    onClose();
  };

  return (
    <>
      {open && <button type="button" aria-label="Close navigation" onClick={onClose} className="fixed inset-0 z-30 bg-slate-950/30 md:hidden" />}
      <aside className={`${open ? 'translate-x-0' : '-translate-x-full'} fixed inset-y-16 left-0 z-40 flex w-60 flex-col border-r border-border bg-card px-3 py-4 shadow-xl transition-transform md:sticky md:top-16 md:z-0 md:h-[calc(100vh-4rem)] md:translate-x-0 md:shadow-none`}>
        <nav aria-label="Main navigation" className="flex-1 overflow-y-auto pr-1">
          {navigationGroups.map((group) => (
            <div key={group.label} className="mb-5 last:mb-0">
              <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">{group.label}</p>
              <div className="space-y-0.5">
                {group.links.map((link) => <LinkItem key={link.to} link={link} onClose={onClose} />)}
              </div>
            </div>
          ))}

          {(user?.role === 'admin' || user?.role === 'feature_manager') && (
            <div className="mb-5 border-t border-slate-100 pt-4">
              <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">{t('manage')}</p>
              <div className="space-y-0.5">
                {adminLinks.filter((link) => user?.role === 'admin' || link.to === '/admin/paid-features').map((link) => <LinkItem key={link.to} link={link} onClose={onClose} />)}
              </div>
            </div>
          )}
        </nav>

        <div className="space-y-1 border-t border-slate-100 pt-3">
          <label className="flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-slate-600" htmlFor="sidebar-locale">
            <Globe2 className="h-4 w-4" aria-hidden="true" />
            <span className="flex-1">{t('language')}</span>
            <select id="sidebar-locale" value={locale} onChange={(event) => { const nextLocale = event.target.value as typeof locale; setLocale(nextLocale); if (user) void updatePreferences({ examLanguage: nextLocale }); }} className="max-w-20 border-0 bg-transparent text-right text-xs outline-none">
              <option value="en">English</option><option value="gu">ગુજરાતી</option><option value="mr">मराठी</option><option value="hi">हिन्दी</option><option value="ta">தமிழ்</option><option value="te">తెలుగు</option><option value="or">ଓଡ଼ିଆ</option><option value="kn">ಕನ್ನಡ</option>
            </select>
          </label>
          <LinkItem link={{ label: t('contactFeedback'), to: '/contact', icon: MessageSquare }} onClose={onClose} />
          <LinkItem link={{ label: t('settings'), to: '/my-study', icon: Settings }} onClose={onClose} />
          {user ? (
            <button type="button" onClick={handleLogout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{t('signOut')}</span>
            </button>
          ) : (
            <Link to="/login" onClick={onClose} className="flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium text-primary-700 transition hover:bg-light-blue">
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>{t('signIn')}</span>
            </Link>
          )}
        </div>
      </aside>
    </>
  );
}
