import { useLanguages } from './features/study/accountProgress';
import { LanguageSetup } from './features/auth/LanguageSetup';
import { ThemeSync } from './components/theme';
import {useAccountProgress} from './features/study/accountProgress';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { AppShell, AuthGate } from './components/layout';

import { lazy, Suspense } from 'react';
import { courses } from './features/study/worldProgress';
import { LandingPage } from './features/catalog/landing';

import { InstallPrompt } from './components/install';
import { NotFoundPage } from './components/states';
import { useAuthStore } from './stores/auth.store';

const SituationPage = lazy(() => import('./features/study/situations'));
const LoginPage = lazy(async () => ({ default: (await import('./features/auth/auth')).LoginPage }));
const RegisterPage = lazy(async () => ({ default: (await import('./features/auth/auth')).RegisterPage }));
const ForgotPasswordPage = lazy(async () => ({ default: (await import('./features/auth/auth')).ForgotPasswordPage }));
const DashboardPage = lazy(async () => ({ default: (await import('./features/account/dashboard')).DashboardPage }));
const CourseDetailPage = lazy(async () => ({ default: (await import('./features/catalog/courses')).CourseDetailPage }));
const CoursesPage = lazy(async () => ({ default: (await import('./features/catalog/courses')).CoursesPage }));
const LessonPage = lazy(async () => ({ default: (await import('./features/study/lesson')).LessonPage }));
const CharactersPage = lazy(async () => ({ default: (await import('./features/study/learning')).CharactersPage }));
const GrammarPage = lazy(async () => ({ default: (await import('./features/study/learning')).GrammarPage }));
const RadicalsPage = lazy(async () => ({ default: (await import('./features/study/learning')).RadicalsPage }));
const ReviewPage = lazy(async () => ({ default: (await import('./features/study/learning')).ReviewPage }));
const SkillPage = lazy(async () => ({ default: (await import('./features/study/learning')).SkillPage }));
const VocabularyPage = lazy(async () => ({ default: (await import('./features/study/learning')).VocabularyPage }));
const HskPage = lazy(async () => ({ default: (await import('./features/system/misc')).HskPage }));
const NotebookPage = lazy(async () => ({ default: (await import('./features/system/misc')).NotebookPage }));
const NotificationsPage = lazy(async () => ({ default: (await import('./features/system/misc')).NotificationsPage }));
const SearchPage = lazy(async () => ({ default: (await import('./features/system/misc')).SearchPage }));
const SettingsPage = lazy(async () => ({ default: (await import('./features/system/misc')).SettingsPage }));
const LeaderboardPage = lazy(async () => ({ default: (await import('./features/account/progress')).LeaderboardPage }));
const ProfilePage = lazy(async () => ({ default: (await import('./features/account/progress')).ProfilePage }));
const StatisticsPage = lazy(async () => ({ default: (await import('./features/account/progress')).StatisticsPage }));
const AdminCoursesPage = lazy(async () => ({ default: (await import('./features/admin/admin')).AdminCoursesPage }));
const AdminHskPage = lazy(async () => ({ default: (await import('./features/admin/admin')).AdminHskPage }));
const AdminLessonContentPage = lazy(async () => ({
  default: (await import('./features/admin/admin')).AdminLessonContentPage,
}));
const AdminLessonsContentTreePage = lazy(async () => ({
  default: (await import('./features/admin/admin')).AdminLessonsContentTreePage,
}));
const AdminNotificationsPage = lazy(async () => ({
  default: (await import('./features/admin/admin')).AdminNotificationsPage,
}));
const AdminPage = lazy(async () => ({ default: (await import('./features/admin/admin')).AdminPage }));
const AdminStatisticsPage = lazy(async () => ({
  default: (await import('./features/admin/admin')).AdminStatisticsPage,
}));
const AdminUsersPage = lazy(async () => ({ default: (await import('./features/admin/admin')).AdminUsersPage }));
const AdminVocabularyPage = lazy(async () => ({
  default: (await import('./features/admin/admin')).AdminVocabularyPage,
}));
const World = lazy(async () => ({default:(await import('./features/study/world')).World}));
const Explore = lazy(async () => ({ default: (await import('./features/study/explore')).Explore }));
const Academy = lazy(async () => ({ default: (await import('./features/study/academy')).Academy }));

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
});

// Keep existing bookmarks, including lesson numbers and links saved before the URL migration.
const oldSegments = new Map(Object.entries({
  "tieng-trung": "chinese",
  "tieng-anh": "english",
  "tieng-han": "korean",
  "tieng-nhat": "japanese",
  "hoc": "learn",
  "chuyen-de": "situations",
  "ky-nang": "skills",
  "chu-de": "topics",
  "hoi-thoai": "dialogues",
  "tra-tu": "dictionary",
  "bai-hoc": "lessons",
  "bang-chu": "alphabet",
  "tong-quan": "overview",
  "so-tu": "wordbook",
  "on-tap": "review",
  "tu-dien": "dictionary",
  "hoc-tu": "vocabulary",
  "luyen-nghe": "listening",
  "luyen-noi": "speaking",
  "luyen-doc": "reading",
  "luyen-viet": "writing",
  "kiem-tra": "quiz",
  "bai-tap": "exercises",
  "du-lich": "travel",
  "am-thuc": "food",
  "mua-sam": "shopping",
  "cong-viec": "work",
  "nha-o": "housing",
  "ban-be": "friends"
}));
function englishLocation(pathname: string, search: string, hash: string) {
  const parts = pathname.split('/');
  const root = oldSegments.get(parts[1]) || parts[1];
  parts[1] = root;
  const language = ['english', 'japanese', 'korean'].includes(root);
  if (language && parts[2]) parts[2] = oldSegments.get(parts[2]) || parts[2];
  if (root === 'situations' && parts[3]) parts[3] = oldSegments.get(parts[3]) || parts[3];
  const path = parts.join('/');
  const query = language
    ? search.replace(/([?&])chang=/g, '$1stage=').replace(/([?&])the=/g, '$1card=').replace(/([?&])lo-trinh=/g, '$1roadmap=')
    : search;
  const anchor = hash === '#chuyen-de' ? '#situations' : hash === '#bai-tap' ? '#exercises' : hash;
  if (path !== pathname || query !== search || anchor !== hash) return { pathname: path, search: query, hash: anchor };
}

function Bootstrap() {
  const { mask } = useLanguages();
  const { pathname, search, hash } = useLocation();
  useEffect(() => {
    if (!hash && pathname !== '/dictionary') window.scrollTo(0, 0);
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
  if (synced && mask === -1) return <LanguageSetup />;
  if(!synced)return <p role="status">Đang đồng bộ tiến độ…</p>;
  const canonical = englishLocation(pathname, search, hash);
  if (canonical) return <Navigate replace to={canonical} />;
  const legacy: Record<string, string> = {
    '#topics': '/topics',
    '#dialogues': '/dialogues',
    '#practice': '/skills',
  };
  if (pathname === '/' && legacy[hash]) return <Navigate replace to={legacy[hash]} />;
  if (pathname === '/learn' && new URLSearchParams(search).has('search'))
    return <Navigate replace to="/dictionary" />;
  return (
    <Routes>
      <Route path="/" element={<World />} />
      <Route path="/chinese" element={<LandingPage />} />
      {!search && (['ja', 'en', 'ko'] as const).map(lang => (
        <Route key={lang} path={courses[lang][2]} element={<World lang={lang} catalog />} />
      ))}
      <Route element={<AuthGate><Outlet /></AuthGate>}>
        {['/skills', '/topics', '/dictionary', '/dialogues'].map((path) => (
          <Route key={path} path={path} element={<Explore />} />
        ))}
        <Route
          path="/learn"
          element={
            <Suspense fallback={<p role="status">Đang mở bài học…</p>}>
              <Academy />
            </Suspense>
          }
        />
        <Route path="/japanese/*" element={<World lang="ja" />} />
        <Route path="/english/*" element={<World lang="en" />} />
        <Route path="/korean/*" element={<World lang="ko" />} />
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
        <Route path="/situations/:lang/:slug/:unit" element={<SituationPage />} />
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
