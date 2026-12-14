import { ThemeSync } from './components/theme';
import {useAccountProgress} from './accountProgress';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { AppShell, AuthGate } from './components/layout';

import { lazy, Suspense } from 'react';
import { courses } from './worldProgress';
import { LandingPage } from './pages/landing';

import { InstallPrompt } from './components/install';
import { NotFoundPage } from './components/states';
import { useAuthStore } from './stores/auth.store';

const SituationPage = lazy(() => import('./pages/situations'));
const LoginPage = lazy(async () => ({ default: (await import('./pages/auth')).LoginPage }));
const RegisterPage = lazy(async () => ({ default: (await import('./pages/auth')).RegisterPage }));
const ForgotPasswordPage = lazy(async () => ({ default: (await import('./pages/auth')).ForgotPasswordPage }));
const DashboardPage = lazy(async () => ({ default: (await import('./pages/dashboard')).DashboardPage }));
const CourseDetailPage = lazy(async () => ({ default: (await import('./pages/courses')).CourseDetailPage }));
const CoursesPage = lazy(async () => ({ default: (await import('./pages/courses')).CoursesPage }));
const LessonPage = lazy(async () => ({ default: (await import('./pages/lesson')).LessonPage }));
const CharactersPage = lazy(async () => ({ default: (await import('./pages/learning')).CharactersPage }));
const GrammarPage = lazy(async () => ({ default: (await import('./pages/learning')).GrammarPage }));
const RadicalsPage = lazy(async () => ({ default: (await import('./pages/learning')).RadicalsPage }));
const ReviewPage = lazy(async () => ({ default: (await import('./pages/learning')).ReviewPage }));
const SkillPage = lazy(async () => ({ default: (await import('./pages/learning')).SkillPage }));
const VocabularyPage = lazy(async () => ({ default: (await import('./pages/learning')).VocabularyPage }));
const HskPage = lazy(async () => ({ default: (await import('./pages/misc')).HskPage }));
const NotebookPage = lazy(async () => ({ default: (await import('./pages/misc')).NotebookPage }));
const NotificationsPage = lazy(async () => ({ default: (await import('./pages/misc')).NotificationsPage }));
const SearchPage = lazy(async () => ({ default: (await import('./pages/misc')).SearchPage }));
const SettingsPage = lazy(async () => ({ default: (await import('./pages/misc')).SettingsPage }));
const LeaderboardPage = lazy(async () => ({ default: (await import('./pages/progress')).LeaderboardPage }));
const ProfilePage = lazy(async () => ({ default: (await import('./pages/progress')).ProfilePage }));
const StatisticsPage = lazy(async () => ({ default: (await import('./pages/progress')).StatisticsPage }));
const AdminCoursesPage = lazy(async () => ({ default: (await import('./pages/admin')).AdminCoursesPage }));
const AdminHskPage = lazy(async () => ({ default: (await import('./pages/admin')).AdminHskPage }));
const AdminLessonContentPage = lazy(async () => ({
  default: (await import('./pages/admin')).AdminLessonContentPage,
}));
const AdminLessonsContentTreePage = lazy(async () => ({
  default: (await import('./pages/admin')).AdminLessonsContentTreePage,
}));
const AdminNotificationsPage = lazy(async () => ({
  default: (await import('./pages/admin')).AdminNotificationsPage,
}));
const AdminPage = lazy(async () => ({ default: (await import('./pages/admin')).AdminPage }));
const AdminStatisticsPage = lazy(async () => ({
  default: (await import('./pages/admin')).AdminStatisticsPage,
}));
const AdminUsersPage = lazy(async () => ({ default: (await import('./pages/admin')).AdminUsersPage }));
const AdminVocabularyPage = lazy(async () => ({
  default: (await import('./pages/admin')).AdminVocabularyPage,
}));
const World = lazy(async () => ({default:(await import('./pages/world')).World}));
const Explore = lazy(async () => ({ default: (await import('./pages/explore')).Explore }));
const Academy = lazy(async () => ({ default: (await import('./pages/academy')).Academy }));

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
});

function Bootstrap() {
  const { pathname, search, hash } = useLocation();
  useEffect(() => {
    if (!hash && pathname !== '/tra-tu') window.scrollTo(0, 0);
  }, [pathname, search, hash]);
  const bootstrap = useAuthStore((state) => state.bootstrap);
  useEffect(() => {
    const expire = () => {
      useAuthStore.getState().clearSession();
      queryClient.clear();
    };
    window.addEventListener('hanlearn:session-expired', expire);
    void bootstrap();
    return () => window.removeEventListener('hanlearn:session-expired', expire);
  }, [bootstrap]);
  const synced=useAccountProgress();
  if(!synced)return <p role="status">Đang đồng bộ tiến độ…</p>;
  const legacy: Record<string, string> = {
    '#topics': '/chu-de',
    '#dialogues': '/hoi-thoai',
    '#practice': '/ky-nang',
  };
  if (pathname === '/' && legacy[hash]) return <Navigate replace to={legacy[hash]} />;
  if (pathname === '/hoc' && new URLSearchParams(search).has('search'))
    return <Navigate replace to="/tra-tu" />;
  return (
    <Routes>
      <Route path="/" element={<World />} />
      <Route path="/tieng-trung" element={<LandingPage />} />
      {!search && (['ja', 'en', 'ko'] as const).map(lang => (
        <Route key={lang} path={courses[lang][2]} element={<World lang={lang} catalog />} />
      ))}
      <Route element={<AuthGate><Outlet /></AuthGate>}>
        {['/ky-nang', '/chu-de', '/tra-tu', '/hoi-thoai'].map((path) => (
          <Route key={path} path={path} element={<Explore />} />
        ))}
        <Route
          path="/hoc"
          element={
            <Suspense fallback={<p role="status">Đang mở bài học…</p>}>
              <Academy />
            </Suspense>
          }
        />
        <Route path="/tieng-nhat/*" element={<World lang="ja" />} />
        <Route path="/tieng-anh/*" element={<World lang="en" />} />
        <Route path="/tieng-han/*" element={<World lang="ko" />} />
      </Route>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route
        element={
          <AuthGate>
            <AppShell />
          </AuthGate>
        }
      >
        <Route path="/chuyen-de/:lang/:slug/:unit" element={<SituationPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/courses" element={<CoursesPage />} />
        <Route path="/courses/:slug" element={<CourseDetailPage />} />
        <Route path="/lessons/:id" element={<LessonPage />} />
        <Route path="/vocabulary" element={<VocabularyPage />} />
        <Route path="/my-vocabulary" element={<VocabularyPage />} />
        <Route path="/review" element={<ReviewPage />} />
        <Route path="/listening" element={<SkillPage type="listening" />} />
        <Route path="/speaking" element={<SkillPage type="speaking" />} />
        <Route path="/speaking/conversation" element={<SkillPage type="speaking" />} />
        <Route path="/reading" element={<SkillPage type="reading" />} />
        <Route path="/writing" element={<SkillPage type="writing" />} />
        <Route path="/characters" element={<CharactersPage />} />
        <Route path="/radicals" element={<RadicalsPage />} />
        <Route path="/grammar" element={<GrammarPage />} />
        <Route path="/hsk" element={<HskPage />} />
        <Route path="/hsk/:level" element={<HskPage />} />
        <Route path="/statistics" element={<StatisticsPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/notebook" element={<NotebookPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/admin/users" element={<AdminUsersPage />} />
        <Route path="/admin/courses" element={<AdminCoursesPage />} />
        <Route path="/admin/lessons" element={<AdminLessonsContentTreePage />} />
        <Route path="/admin/lessons/:id/content" element={<AdminLessonContentPage />} />
        <Route path="/admin/vocabulary" element={<AdminVocabularyPage />} />
        <Route path="/admin/hsk" element={<AdminHskPage />} />
        <Route path="/admin/notifications" element={<AdminNotificationsPage />} />
        <Route path="/admin/statistics" element={<AdminStatisticsPage />} />
      </Route>
      <Route path="/home" element={<World home />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<p role="status">Đang tải…</p>}>
          <Bootstrap />
        </Suspense>
        <InstallPrompt />
        <ThemeSync />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
