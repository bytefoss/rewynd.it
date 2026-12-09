import * as React from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { MotionConfig, motion } from 'framer-motion';
import { RefreshCw } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useApp } from './store';
import { Layout } from './Layout';
import { Landing } from '../features/landing/Landing';
import { Button, TooltipProvider, Skeleton } from '../components/ui';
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
      <React.Suspense fallback={<PageFallback />}>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 32 }}>
          {el}
        </motion.div>
      </React.Suspense>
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

const UPDATE_CHECK_MS = 60 * 60 * 1000;

function UpdatePrompt() {
  const hasData = useApp((s) => !!s.data);
  const isDataKept = useApp((s) => s.remember || s.isDemo);
  const {
    needRefresh: [isUpdateReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_url, registration) => registration && setInterval(() => void registration.update(), UPDATE_CHECK_MS),
  });
  React.useEffect(() => {
    if (isUpdateReady && !hasData) void updateServiceWorker(true);
  }, [isUpdateReady, hasData, updateServiceWorker]);
  if (!isUpdateReady || !hasData) return null;
  return (
    <div role="status" className="fixed inset-x-3 bottom-3 z-50 mx-auto flex animate-pop max-w-md items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm shadow-lg">
      <RefreshCw className="size-4 shrink-0 text-accent" aria-hidden />
      <span className="flex-1">
        A new version of rewynd.it is ready.
        {isDataKept ? null : <span className="text-muted-foreground"> Reloading closes your export, so you'll need to open it again.</span>}
      </span>
      <Button size="sm" onClick={() => void updateServiceWorker(true)}>
        Reload
      </Button>
    </div>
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
        <UpdatePrompt />
      </TooltipProvider>
    </MotionConfig>
  );
}
