import { BrowserRouter, Navigate, Routes, Route, useLocation } from 'react-router-dom';
import { useEffect, type ReactNode } from 'react';
import { AuthProvider } from '@/context/AuthContext';
import { useAuth } from '@/context/AuthContext';
import { useLocale } from '@/context/LocaleContext';
import { LocaleProvider } from '@/context/LocaleContext';
import { AppShell } from '@/components';
import {
  Home,
  PapersPage,
  StudyPage,
  StudyHubPage,
  StudyArticlesPage,
  FlashcardsPage,
  CaseLawsPage,
  DashboardPage,
  QuestionsPage,
  QuestionDetailPage,
  AuthPage,
  CompleteProfilePage,
  PasswordResetPage,
  VerifyEmailPage,
  ContactPage,
  AboutPage,
  QuizPage,
  StudyStatePage,
  AdminReviewPage,
  AdminSyllabusPage,
  AdminBulkMappingPage,
  AdminAuditPage,
  AdminFlashcardsPage,
  AdminUsersPage,
  AdminRolesPage,
  AdminWatermarkPage,
  AdminFeedbackPage,
  AdminPaidFeaturesManagerPage,
  ExamSchedulePage,
  AdminDashboardPage,
  AdminAnswerComposerPage,
  PricingPage,
  QuizHistoryPage,
  FlashcardHistoryPage,
  RecommendationsPage,
  SyllabusPage,
  SyllabusDetailPage,
  LawMappingPage,
  LawMappingDetailPage,
  ArticlesPage,
  ArticleDetailPage,
  BlogsPage,
  BlogDetailPage,
  BarEnrollmentPage,
  AibePracticePage,
  NotFound,
} from '@/pages';

function AuthenticatedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <div className="p-8 text-center text-gray-600">Checking sign-in…</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role === 'student' && !user.profileComplete && location.pathname !== '/complete-profile') return <Navigate to="/complete-profile" replace />;
  return <>{children}</>;
}

function AdminRoute({ children, roles = ['admin'] }: { children: ReactNode; roles?: string[] }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <div className="p-8 text-center text-gray-600">Checking sign-in…</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!roles.includes(user.role)) {
    return <div className="rounded-lg bg-white p-8 text-center shadow"><h1 className="text-2xl font-bold">Administrator access required</h1></div>;
  }
  return <>{children}</>;
}

function NonAdminClipboardGuard() {
  const { user } = useAuth();

  useEffect(() => {
    if (!user || user.role === 'admin') return undefined;

    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      return target.tagName === 'INPUT'
        || target.tagName === 'TEXTAREA'
        || target.tagName === 'SELECT'
        || target.isContentEditable;
    };

    const blockClipboardAction = (event: Event) => {
      if (!isEditableTarget(event.target)) event.preventDefault();
    };
    const blockClipboardShortcut = (event: KeyboardEvent) => {
      if (!isEditableTarget(event.target) && (event.ctrlKey || event.metaKey) && ['c', 'x', 'v'].includes(event.key.toLowerCase())) {
        event.preventDefault();
      }
    };

    document.addEventListener('copy', blockClipboardAction);
    document.addEventListener('cut', blockClipboardAction);
    document.addEventListener('paste', blockClipboardAction);
    document.addEventListener('contextmenu', blockClipboardAction);
    document.addEventListener('keydown', blockClipboardShortcut);

    return () => {
      document.removeEventListener('copy', blockClipboardAction);
      document.removeEventListener('cut', blockClipboardAction);
      document.removeEventListener('paste', blockClipboardAction);
      document.removeEventListener('contextmenu', blockClipboardAction);
      document.removeEventListener('keydown', blockClipboardShortcut);
    };
  }, [user]);

  return null;
}

function hasActiveSubscription(user: ReturnType<typeof useAuth>['user']): boolean {
  if (!user) return false;
  if (user.role === 'admin' || user.role === 'instructor' || user.role === 'feature_manager') return true;
  return user.subscription?.status === 'active'
    && Boolean(user.subscription.validUntil)
    && new Date(user.subscription.validUntil as string) > new Date();
}

function SubscribedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const { t } = useLocale();
  const location = useLocation();

  if (loading) return <div className="p-8 text-center text-gray-600">Checking sign-in…</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role === 'student' && !hasActiveSubscription(user)) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-amber-950">{t('subscriptionRequired')}</h1>
        <p className="mt-3 text-sm leading-6 text-amber-900">{t('subscriptionMessage')}</p>
        <a href="/pricing" className="mt-5 inline-flex rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700">{t('viewPlans')}</a>
      </div>
    );
  }
  return <>{children}</>;
}

function DemoSubscriptionGuard({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { t } = useLocale();
  const location = useLocation();
  const allowed = location.pathname === '/questions'
    || location.pathname.startsWith('/questions/')
    || location.pathname === '/syllabi'
    || location.pathname.startsWith('/syllabi/')
    || location.pathname === '/pricing';

  if (user?.role === 'demo' && !allowed) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-amber-950">{t('subscriptionRequired')}</h1>
        <p className="mt-3 text-sm leading-6 text-amber-900">This demo account can view only the IMP-Dec-26 questions and their answers.</p>
        <a href="/pricing" className="mt-5 inline-flex rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700">View subscription plans</a>
      </div>
    );
  }

  return <>{children}</>;
}

function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <LocaleProvider>
        <AuthProvider>
          <NonAdminClipboardGuard />
          <AppShell>
            <DemoSubscriptionGuard>
            <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/dashboard" element={<AuthenticatedRoute><DashboardPage /></AuthenticatedRoute>} />
            <Route path="/my-study" element={<StudyStatePage />} />
            <Route path="/admin" element={<AdminRoute><AdminDashboardPage /></AdminRoute>} />
            <Route path="/admin/answers/new" element={<AdminRoute><AdminAnswerComposerPage /></AdminRoute>} />
            <Route path="/admin/review" element={<AdminRoute><AdminReviewPage /></AdminRoute>} />
            <Route path="/admin/syllabi" element={<AdminRoute><AdminSyllabusPage /></AdminRoute>} />
            <Route path="/admin/mappings" element={<AdminRoute><AdminBulkMappingPage /></AdminRoute>} />
            <Route path="/admin/audit" element={<AdminRoute><AdminAuditPage /></AdminRoute>} />
            <Route path="/admin/flashcards" element={<AdminRoute><AdminFlashcardsPage /></AdminRoute>} />
            <Route path="/admin/users" element={<AdminRoute><AdminUsersPage /></AdminRoute>} />
            <Route path="/admin/paid-features" element={<AdminRoute roles={['admin', 'feature_manager']}><AdminPaidFeaturesManagerPage /></AdminRoute>} />
            <Route path="/admin/roles" element={<AdminRoute><AdminRolesPage /></AdminRoute>} />
            <Route path="/admin/watermark" element={<AdminRoute><AdminWatermarkPage /></AdminRoute>} />
            <Route path="/admin/feedback" element={<AdminRoute><AdminFeedbackPage /></AdminRoute>} />
            <Route path="/recommendations" element={<RecommendationsPage />} />
            <Route path="/syllabi" element={<SyllabusPage />} />
            <Route path="/syllabi/:syllabusId" element={<SyllabusDetailPage />} />
            <Route path="/law-mapping" element={<LawMappingPage />} />
            <Route path="/law-mapping/:slug" element={<LawMappingDetailPage />} />
            <Route path="/articles" element={<ArticlesPage />} />
            <Route path="/articles/:slug" element={<ArticleDetailPage />} />
            <Route path="/blogs" element={<BlogsPage />} />
            <Route path="/blogs/:slug" element={<BlogDetailPage />} />
            <Route path="/papers" element={<AuthenticatedRoute><PapersPage /></AuthenticatedRoute>} />
            <Route path="/questions" element={<AuthenticatedRoute><QuestionsPage /></AuthenticatedRoute>} />
            <Route path="/questions/:questionId" element={<AuthenticatedRoute><QuestionDetailPage /></AuthenticatedRoute>} />
            <Route path="/papers/:paperId" element={<AuthenticatedRoute><StudyPage /></AuthenticatedRoute>} />
            <Route path="/study" element={<StudyHubPage />} />
            <Route path="/study/articles" element={<StudyArticlesPage />} />
            <Route path="/flashcards" element={<AuthenticatedRoute><FlashcardsPage /></AuthenticatedRoute>} />
            <Route path="/flashcard-history" element={<AuthenticatedRoute><FlashcardHistoryPage /></AuthenticatedRoute>} />
            <Route path="/case-laws" element={<CaseLawsPage />} />
            <Route path="/quizzes" element={<AuthenticatedRoute><QuizPage /></AuthenticatedRoute>} />
            <Route path="/quiz-history" element={<AuthenticatedRoute><QuizHistoryPage /></AuthenticatedRoute>} />
            <Route path="/quizzes/:quizId" element={<AuthenticatedRoute><QuizPage /></AuthenticatedRoute>} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route path="/complete-profile" element={<AuthenticatedRoute><CompleteProfilePage /></AuthenticatedRoute>} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/reset-password" element={<PasswordResetPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/exam-schedule" element={<ExamSchedulePage />} />
            <Route path="/bar-enrollment" element={<BarEnrollmentPage />} />
            <Route path="/bar-enrollment/practice" element={<AuthenticatedRoute><AibePracticePage /></AuthenticatedRoute>} />
            <Route path="*" element={<NotFound />} />
            </Routes>
            </DemoSubscriptionGuard>
          </AppShell>
        </AuthProvider>
      </LocaleProvider>
    </BrowserRouter>
  );
}

export default App;
