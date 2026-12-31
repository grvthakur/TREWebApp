import React, { Suspense, useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppLayout } from './layouts/AppLayout';
import { AdminRouteGuard } from './components/AdminRouteGuard';
import { AuthGatePage } from './pages/AuthGatePage';
import { OnboardingModal } from './pages/OnboardingModal';
import { DashboardPage } from './pages/DashboardPage';
import { WelcomeOverlay } from './components/WelcomeOverlay';
import { getFreshQuote, type QuoteItem } from './data/quotes';

// Route-level code splitting (AUD-03): keep initial student bundle fast on mobile!
const StudyLessonPage = React.lazy(() => import('./pages/StudyLessonPage').then((m) => ({ default: m.StudyLessonPage })));
const VocabularyPage = React.lazy(() => import('./pages/VocabularyPage').then((m) => ({ default: m.VocabularyPage })));
const ComprehensionPage = React.lazy(() => import('./pages/ComprehensionPage').then((m) => ({ default: m.ComprehensionPage })));
const PracticePage = React.lazy(() => import('./pages/PracticePage').then((m) => ({ default: m.PracticePage })));
const TopicPracticePage = React.lazy(() => import('./pages/TopicPracticePage').then((m) => ({ default: m.TopicPracticePage })));
const PYQExplorerPage = React.lazy(() => import('./pages/PYQExplorerPage').then((m) => ({ default: m.PYQExplorerPage })));
const MockTestsPage = React.lazy(() => import('./pages/MockTestsPage').then((m) => ({ default: m.MockTestsPage })));
const MockExamPage = React.lazy(() => import('./pages/MockExamPage').then((m) => ({ default: m.MockExamPage })));
const CustomTestPage = React.lazy(() => import('./pages/CustomTestPage').then((m) => ({ default: m.CustomTestPage })));
const TestHistoryPage = React.lazy(() => import('./pages/TestHistoryPage').then((m) => ({ default: m.TestHistoryPage })));
const CurrentAffairsPage = React.lazy(() => import('./pages/CurrentAffairsPage').then((m) => ({ default: m.CurrentAffairsPage })));
const PlannerPage = React.lazy(() => import('./pages/PlannerPage').then((m) => ({ default: m.PlannerPage })));
const AnalyticsPage = React.lazy(() => import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })));
const SyllabusPage = React.lazy(() => import('./pages/SyllabusPage').then((m) => ({ default: m.SyllabusPage })));
const RevisionBookmarksPage = React.lazy(() => import('./pages/RevisionBookmarksPage').then((m) => ({ default: m.RevisionBookmarksPage })));
const ExamInfoPage = React.lazy(() => import('./pages/ExamInfoPage').then((m) => ({ default: m.ExamInfoPage })));
const SettingsPage = React.lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const AuthPage = React.lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const NotebookPage = React.lazy(() => import('./pages/NotebookPage').then((m) => ({ default: m.NotebookPage })));
const ProfilePage = React.lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const DownloadCentrePage = React.lazy(() => import('./pages/DownloadCentrePage').then((m) => ({ default: m.DownloadCentrePage })));
const FocusTimerPage = React.lazy(() => import('./pages/FocusTimerPage').then((m) => ({ default: m.FocusTimerPage })));
const PYQTrendsPage = React.lazy(() => import('./pages/PYQTrendsPage').then((m) => ({ default: m.PYQTrendsPage })));
const MathematicsPage = React.lazy(() => import('./pages/MathematicsPage').then((m) => ({ default: m.MathematicsPage })));
const GeneralStudiesPage = React.lazy(() => import('./pages/GeneralStudiesPage').then((m) => ({ default: m.GeneralStudiesPage })));
const TextbookLibraryPage = React.lazy(() => import('./pages/TextbookLibraryPage').then((m) => ({ default: m.TextbookLibraryPage })));
const TutorialPage = React.lazy(() => import('./pages/TutorialPage').then((m) => ({ default: m.TutorialPage })));

// Lazy-load Admin Portal so student browsers never even download the admin bundle
const LazyAdminPage = React.lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);
import { applyTheme, getSavedTheme } from './utils/theme';
import { isSupabaseConfigured, supabase } from './services/supabaseClient';
import { checkCurrentUserRole, pullCloudProgress, runCloudSync, setSyncOwner } from './services/syncEngine';
import { db, getOrCreateProfile, switchDatabaseToUser } from './storage/db';
import type { ThemeMode, UserProfile } from './types';

const ScrollToTop: React.FC = () => {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, search]);
  return null;
};

export const App: React.FC = () => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [role, setRole] = useState<'student' | 'admin' | 'guest'>('guest');
  const [roleChecked, setRoleChecked] = useState(!isSupabaseConfigured);
  const [adminViewMode, setAdminViewMode] = useState<'student' | 'admin'>(() => {
    try {
      return localStorage.getItem('tre_admin_workspace_mode') === 'admin' ? 'admin' : 'student';
    } catch { return 'student'; }
  });
  const handleAdminViewChange = (mode: 'student' | 'admin') => {
    setAdminViewMode(mode);
    try { localStorage.setItem('tre_admin_workspace_mode', mode); } catch { /* ignore */ }
  };
  const [welcomeQuote, setWelcomeQuote] = useState<QuoteItem | null>(null);

  useEffect(() => {
    getOrCreateProfile().then((p) => {
      setProfile({ ...p, theme: getSavedTheme() });
    });
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    let mounted = true;
    const hydrateForUser = async (sess: Session | null) => {
      if (!mounted) return;
      setSession(sess);
      if (sess?.user) {
        // Fail-closed: clear role before verifying backend assignment for this UUID
        if (mounted) { setRole('guest'); setRoleChecked(false); }
        const gen = setSyncOwner(sess.user.id);
        await switchDatabaseToUser(sess.user.id);
        const r = await checkCurrentUserRole();
        if (mounted) {
          setRole(r);
          setRoleChecked(true);
          if (r !== 'admin') setAdminViewMode('student');
        }
        await pullCloudProgress(gen).catch(() => {});
        const refreshed = await getOrCreateProfile();
        if (mounted) setProfile({ ...refreshed, theme: getSavedTheme() });
      } else {
        setSyncOwner(null);
        await switchDatabaseToUser(null);
        if (mounted) {
          setRole('guest');
          setRoleChecked(true);
          setAdminViewMode('student');
        }
      }
      if (mounted) setAuthReady(true);
    };

    supabase.auth.getSession().then(({ data }) => hydrateForUser(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((event, sess) => {
      if (event === 'SIGNED_OUT') {
        setSyncOwner(null);
        switchDatabaseToUser(null).finally(() => {
          if (mounted) {
            setSession(null);
            setRole('guest');
            setRoleChecked(true);
            setAdminViewMode('student');
            try { localStorage.removeItem('tre_admin_workspace_mode'); } catch { /* ignore */ }
            setAuthReady(true);
          }
        });
      } else if (event === 'SIGNED_IN') {
        hydrateForUser(sess).then(() => {
          // Play welcome animation ONLY on fresh interactive login (never on page reload/token refresh!)
          if (sessionStorage.getItem('tre_welcome_pending') === '1') {
            sessionStorage.removeItem('tre_welcome_pending');
            setWelcomeQuote(getFreshQuote());
          }
        });
      } else if (event === 'TOKEN_REFRESHED') {
        hydrateForUser(sess);
      }
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!profile) return;
    applyTheme(profile.theme);
    if (profile.theme === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = () => applyTheme('system');
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
  }, [profile?.theme]);

  const updateProfile = async (next: UserProfile) => {
    setProfile(next);
    await db.profile.put(next);
  };

  const handleSignOut = async () => {
    if (supabase) {
      await runCloudSync().catch(() => {});
      await supabase.auth.signOut();
    }
  };

  if (!profile || !authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-muted" style={{ backgroundColor: 'var(--bg)' }}>
        Loading TRE English Academy...
      </div>
    );
  }

  // MANDATORY AUTHENTICATION GATE: No unauthenticated access when Supabase is configured!
  if (isSupabaseConfigured && !session) {
    return (
      <AuthGatePage
        theme={profile.theme}
        onThemeChange={(theme: ThemeMode) => updateProfile({ ...profile, theme })}
        onAuthenticated={() => sessionStorage.setItem('tre_welcome_pending', '1')}
      />
    );
  }

  return (
    <HashRouter>
      <ScrollToTop />
      {welcomeQuote && (
        <WelcomeOverlay name={profile.name} quote={welcomeQuote} onContinue={() => setWelcomeQuote(null)} />
      )}
      {!profile.onboarded && !welcomeQuote && <OnboardingModal profile={profile} onSave={updateProfile} />}
      <AppLayout
        theme={profile.theme}
        onThemeChange={(theme: ThemeMode) => updateProfile({ ...profile, theme })}
        studentName={profile.name}
        userRole={role}
        adminViewMode={role === 'admin' ? adminViewMode : 'student'}
        onToggleAdminView={role === 'admin' ? handleAdminViewChange : undefined}
        onSignOut={isSupabaseConfigured ? handleSignOut : undefined}
      >
        <ErrorBoundary fallbackTitle="Unable to load this page.">
        <Suspense fallback={<div className="card p-6 text-sm text-muted">Loading page...</div>}>
        <Routes>
          <Route path="/" element={<DashboardPage profile={profile} />} />
          <Route path="/study/:moduleSlug" element={<StudyLessonPage />} />
          <Route path="/study/:moduleSlug/:lessonId" element={<StudyLessonPage />} />
          <Route path="/vocabulary" element={<VocabularyPage />} />
          <Route path="/comprehension" element={<ComprehensionPage />} />
          <Route path="/practice" element={<PracticePage />} />
          <Route path="/topic-practice" element={<TopicPracticePage />} />
          <Route path="/pyq" element={<PYQExplorerPage />} />
          <Route path="/pyq-trends" element={<PYQTrendsPage />} />
          <Route path="/mathematics" element={<MathematicsPage />} />
          <Route path="/general-studies" element={<GeneralStudiesPage />} />
          <Route path="/textbooks" element={<TextbookLibraryPage />} />
          <Route path="/tutorial" element={<TutorialPage />} />
          <Route path="/mocks" element={<MockTestsPage />} />
          <Route path="/mocks/:mockId" element={<MockExamPage />} />
          <Route path="/custom-test" element={<CustomTestPage />} />
          <Route path="/test-history" element={<TestHistoryPage />} />
          <Route path="/current-affairs" element={<CurrentAffairsPage />} />
          <Route path="/planner" element={<PlannerPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/syllabus" element={<SyllabusPage />} />
          <Route path="/revision" element={<RevisionBookmarksPage />} />
          <Route path="/bookmarks" element={<RevisionBookmarksPage />} />
          <Route path="/exam-info" element={<ExamInfoPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route
            path="/admin"
            element={
              <AdminRouteGuard
                isAuthenticated={!isSupabaseConfigured || Boolean(session)}
                roleChecked={roleChecked}
                userRole={role}
              >
                <Suspense fallback={<div className="card p-6 text-sm text-muted">Loading Admin Portal...</div>}>
                  <LazyAdminPage />
                </Suspense>
              </AdminRouteGuard>
            }
          />
          <Route path="/notebook" element={<NotebookPage />} />
          <Route path="/downloads" element={<DownloadCentrePage />} />
          <Route path="/focus" element={<FocusTimerPage />} />
          <Route path="/references" element={<Navigate to="/textbooks?tab=references" replace />} />
          <Route path="/profile" element={<ProfilePage profile={profile} userEmail={session?.user.email} userRole={role} onUpdateProfile={updateProfile} onSignOut={isSupabaseConfigured ? handleSignOut : undefined} />} />
          <Route path="/settings" element={<SettingsPage profile={profile} onUpdateProfile={updateProfile} />} />
          <Route path="*" element={<DashboardPage profile={profile} />} />
        </Routes>
        </Suspense>
        </ErrorBoundary>
      </AppLayout>
    </HashRouter>
  );
};
export default App;
