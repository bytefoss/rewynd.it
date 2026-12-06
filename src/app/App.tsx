import * as React from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { MotionConfig } from 'framer-motion';
import { useApp } from './store';
import { Layout } from './Layout';
import { Landing } from '../features/landing/Landing';
import { TooltipProvider, Skeleton } from '../components/ui';
import { ErrorBoundary } from './ErrorBoundary';
import { CONNECTION_PAGES } from '../features/connections/configs';

const Dashboard = React.lazy(() => import('../features/dashboard/Dashboard'));
const UserListRoute = React.lazy(() => import('../features/connections/UserListRoute'));
const FollowTimeline = React.lazy(() => import('../features/connections/FollowTimeline'));
const PersonPage = React.lazy(() => import('../features/connections/PersonPage'));
const PostsPage = React.lazy(() => import('../features/content/PostsPage'));
const StoriesPage = React.lazy(() => import('../features/content/StoriesPage'));
const ContentListPage = React.lazy(() => import('../features/content/ContentListPage'));
const LikesPage = React.lazy(() => import('../features/activity/LikesPage'));
const CommentsPage = React.lazy(() => import('../features/activity/CommentsPage'));
const StoriesWatchedPage = React.lazy(() => import('../features/activity/StoriesWatchedPage'));
const SavedPage = React.lazy(() => import('../features/activity/SavedPage'));
const ThreadsPage = React.lazy(() => import('../features/activity/ThreadsPage'));
const LinksPage = React.lazy(() => import('../features/activity/LinksPage'));
const MessagesOverview = React.lazy(() => import('../features/messages/MessagesOverview'));
const ChatsPage = React.lazy(() => import('../features/messages/ChatsPage'));
const AiPage = React.lazy(() => import('../features/messages/AiPage'));
const SecurityPage = React.lazy(() => import('../features/meta-data/SecurityPage'));
const AdsPage = React.lazy(() => import('../features/meta-data/AdsPage'));
const ContactsPage = React.lazy(() => import('../features/meta-data/ContactsPage'));
const AboutPage = React.lazy(() => import('../features/meta-data/AboutPage'));
const SettingsPage = React.lazy(() => import('../features/settings/SettingsPage'));
const ImportReportPage = React.lazy(() => import('../features/import/ImportReportPage'));
const WrappedPage = React.lazy(() => import('../features/wrapped/WrappedPage'));

function useThemeClass() {
  const theme = useApp((s) => s.theme);
  React.useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
}

function PageFallback() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-56" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}

function AppRoutes() {
  const data = useApp((s) => s.data);
  const status = useApp((s) => s.status);
  const restore = useApp((s) => s.restore);
  React.useEffect(() => {
    void restore();
  }, [restore]);

  if (status === 'restoring') return null;
  if (!data) return <Landing />;

  const page = (el: React.ReactNode) => (
    <ErrorBoundary>
      <React.Suspense fallback={<PageFallback />}>{el}</React.Suspense>
    </ErrorBoundary>
  );

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={page(<Dashboard />)} />
        {CONNECTION_PAGES.map((c) => (
          <Route key={c.slug} path={`connections/${c.slug}`} element={page(<UserListRoute slug={c.slug} />)} />
        ))}
        <Route path="connections/timeline" element={page(<FollowTimeline />)} />
        <Route path="people/:username" element={page(<PersonPage />)} />
        <Route path="content/posts" element={page(<PostsPage />)} />
        <Route path="content/stories" element={page(<StoriesPage />)} />
        <Route path="content/:kind" element={page(<ContentListPage />)} />
        <Route path="activity/likes" element={page(<LikesPage />)} />
        <Route path="activity/comments" element={page(<CommentsPage />)} />
        <Route path="activity/stories-watched" element={page(<StoriesWatchedPage />)} />
        <Route path="activity/saved" element={page(<SavedPage />)} />
        <Route path="activity/threads" element={page(<ThreadsPage />)} />
        <Route path="activity/links" element={page(<LinksPage />)} />
        <Route path="messages" element={page(<MessagesOverview />)} />
        <Route path="messages/chats" element={page(<ChatsPage />)} />
        <Route path="messages/chats/:id" element={page(<ChatsPage />)} />
        <Route path="messages/requests" element={page(<ChatsPage requests />)} />
        <Route path="messages/requests/:id" element={page(<ChatsPage requests />)} />
        <Route path="messages/ai" element={page(<AiPage />)} />
        <Route path="meta/security" element={page(<SecurityPage />)} />
        <Route path="meta/ads" element={page(<AdsPage />)} />
        <Route path="meta/contacts" element={page(<ContactsPage />)} />
        <Route path="meta/about" element={page(<AboutPage />)} />
        <Route path="settings" element={page(<SettingsPage />)} />
        <Route path="settings/import-report" element={page(<ImportReportPage />)} />
        <Route path="wrapped" element={page(<WrappedPage />)} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  useThemeClass();
  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={300}>
        <HashRouter>
          <AppRoutes />
        </HashRouter>
      </TooltipProvider>
    </MotionConfig>
  );
}
