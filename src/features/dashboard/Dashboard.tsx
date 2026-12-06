import * as React from 'react';
import { Link } from 'react-router';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CircleDashed,
  Film,
  Gift,
  Heart,
  Lock,
  MessagesSquare,
  Star,
  Unlock,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import { useData, useFollowSets, useRange, useRangeLabel, useWrappedWindow } from '../../app/hooks';
import { useTimeZone } from '../../app/store';
import { activityItems, topCounts, weekHourMatrix } from '../../lib/insights/activity';
import { followTimeline } from '../../lib/insights/connections';
import { messageStats, threadPeer } from '../../lib/insights/messages';
import { filterRange, formatDate } from '../../lib/insights/time';
import { fmt } from '../../lib/cn';
import { FadeIn, Private, RankedList, Section, StatTile } from '../../components/common';
import { Heatmap, MonthChart } from '../../components/charts';
import { ProfilePhoto } from '../content/media';
import { Button } from '../../components/ui';
import { formatDistanceStrict } from 'date-fns';

function ProfileHeader() {
  const d = useData();
  const tz = useTimeZone();
  const [now] = React.useState(() => Date.now());
  const p = d.profile;
  if (!p) return null;
  const age = p.signupTs ? formatDistanceStrict(p.signupTs, now) : null;
  return (
    <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-center">
      <ProfilePhoto uri={p.photoUri} name={p.name || p.username} size={88} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            <Private>{p.name || `@${p.username}`}</Private>
          </h1>
          {p.isPrivate !== undefined ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {p.isPrivate ? <Lock className="size-3" /> : <Unlock className="size-3" />}
              {p.isPrivate ? 'Private' : 'Public'}
            </span>
          ) : null}
        </div>
        <div className="mt-0.5 text-sm text-muted-foreground">
          <Private>@{p.username}</Private>
          {age ? (
            <>
              {' · '}On Instagram for {age} (since {formatDate(p.signupTs, tz, { year: 'numeric', month: 'long' })})
            </>
          ) : null}
        </div>
        {p.bio ? (
          <p className="mt-2 max-w-2xl whitespace-pre-line text-sm">
            <Private>{p.bio}</Private>
          </p>
        ) : null}
      </div>
    </div>
  );
}

function WrappedBanner() {
  const w = useWrappedWindow();
  if (!w.active) return null;
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
      <Link
        to="/wrapped"
        className="group relative flex items-center justify-between gap-4 overflow-hidden rounded-2xl p-6 text-white"
        style={{ background: 'linear-gradient(120deg, #0f766e 0%, #1e3a8a 55%, #7c3aed 100%)' }}
      >
        <div className="relative z-10">
          <div className="flex items-center gap-2 text-sm font-medium text-white/80">
            <Gift className="size-4" /> Your year in review is ready
          </div>
          <div className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">Open your {w.year} Wrapped</div>
          <div className="mt-1 text-sm text-white/80">Story-style slides you can save and share — made entirely on your device.</div>
        </div>
        <ArrowRight className="relative z-10 size-7 shrink-0 transition-transform group-hover:translate-x-1" />
        <div className="absolute -right-10 -top-16 size-56 rounded-full bg-white/10 blur-2xl" aria-hidden />
        <div className="absolute -bottom-20 right-40 size-48 rounded-full bg-amber-300/20 blur-2xl" aria-hidden />
      </Link>
    </motion.div>
  );
}

export default function Dashboard() {
  const d = useData();
  const fs = useFollowSets();
  const range = useRange();
  const tz = useTimeZone();
  const rangeLabel = useRangeLabel();
  const caps = d.capabilities;

  const growth = React.useMemo(() => followTimeline(filterRange(d.connections.followers, range), [], tz), [d, range, tz]);
  const heat = React.useMemo(() => weekHourMatrix(activityItems(d, range), tz), [d, range, tz]);
  const msg = React.useMemo(() => messageStats(d.messages.threads, d.messages.me, range, tz), [d, range, tz]);
  const likes = React.useMemo(() => filterRange(d.likes.posts, range), [d, range]);
  const views = React.useMemo(() => filterRange(d.stories.viewed, range), [d, range]);
  const topLiked = React.useMemo(() => topCounts(likes, (l) => l.owner, 5), [likes]);
  const topWatched = React.useMemo(() => topCounts(views, (l) => l.owner, 5), [views]);
  const threadById = new Map(d.messages.threads.map((t) => [t.id, t]));
  const topChats = msg.topChats.slice(0, 5).map((c) => ({ key: threadPeer(threadById.get(c.id)!, d.messages.me), count: c.total }));
  const storiesPosted = filterRange(d.content.stories, range).length;
  const ranged = range.start != null || range.end != null;

  return (
    <div>
      <ProfileHeader />
      <WrappedBanner />
      {ranged ? (
        <p className="mb-4 text-sm text-muted-foreground">
          Showing activity for <strong className="text-foreground">{rangeLabel}</strong>. Follower totals are a snapshot from your export date.
        </p>
      ) : null}
      <FadeIn>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <StatTile label="Followers" icon={Users} value={d.connections.followers.length} to="/connections/followers" disabled={!caps.followers} hint="Snapshot at export" />
          <StatTile label="Following" icon={UserPlus} value={d.connections.following.length} to="/connections/following" disabled={!caps.following} hint="Snapshot at export" />
          <StatTile label="Mutuals" icon={UserCheck} value={fs.mutuals.length} to="/connections/mutuals" disabled={!caps.followers || !caps.following} hint="You follow each other" />
          <StatTile label="Not following back" icon={UserMinus} value={fs.notFollowingBack.length} to="/connections/not-following-back" disabled={!caps.followers || !caps.following} hint="You follow, they don't" />
          <StatTile label="Fans" icon={Star} value={fs.fans.length} to="/connections/fans" disabled={!caps.followers || !caps.following} hint="They follow, you don't" />
          <StatTile label="Messages" icon={MessagesSquare} value={msg.total} to="/messages" disabled={!caps.messages} hint={`${fmt(msg.sent)} sent · ${fmt(msg.received)} received`} />
          <StatTile label="Posts liked" icon={Heart} value={likes.length} to="/activity/likes" disabled={!caps.likes} hint={rangeLabel} />
          <StatTile label="Stories posted" icon={CircleDashed} value={storiesPosted} to="/content/stories" disabled={!caps.stories} hint={rangeLabel} />
          <StatTile label="Stories watched" icon={Film} value={views.length} to="/activity/stories-watched" disabled={!caps.storiesViewed} hint={rangeLabel} />
          <StatTile label="Active chats" icon={MessagesSquare} value={msg.activeChats} to="/messages/chats" disabled={!caps.messages} hint={`${fmt(msg.daysChatted)} days chatted`} />
        </div>
      </FadeIn>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <FadeIn className="lg:col-span-7" delay={0.04}>
          <Section
            title="Follower growth"
            description="Cumulative followers by the month they followed you"
            actions={
              <Button variant="ghost" size="sm" asChild>
                <Link to="/connections/timeline">Details</Link>
              </Button>
            }
          >
            <MonthChart type="area" data={growth as unknown as Record<string, number | string>[]} series={[{ key: 'cumulativeFollowers', name: 'Followers' }]} caption="Cumulative followers by month" height={240} />
          </Section>
        </FadeIn>
        <FadeIn className="lg:col-span-5" delay={0.06}>
          <Section title="When you're active" description="Likes, messages you sent, comments and story views by weekday and hour">
            <Heatmap matrix={heat} caption="Activity by weekday and hour" />
          </Section>
        </FadeIn>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <FadeIn delay={0.08}>
          <Section title="Top chats" description={rangeLabel}>
            <RankedList items={topChats} empty="No messages in this range" />
          </Section>
        </FadeIn>
        <FadeIn delay={0.1}>
          <Section title="Accounts you like most" description={rangeLabel}>
            <RankedList items={topLiked.map((x) => ({ ...x, key: `@${x.key}` }))} empty="No likes in this range" />
          </Section>
        </FadeIn>
        <FadeIn delay={0.12}>
          <Section title="Stories you watch most" description={rangeLabel}>
            <RankedList items={topWatched.map((x) => ({ ...x, key: `@${x.key}` }))} empty="No story views in this range" />
          </Section>
        </FadeIn>
      </div>
    </div>
  );
}
