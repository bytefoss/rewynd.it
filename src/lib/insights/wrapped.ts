import type { ExportData } from '../model';
import { type Counted, topCounts } from './activity';
import { followSets } from './connections';
import { messageStats, threadPeer } from './messages';
import { type DateRange, filterRange, localParts, yearStart } from './time';

export interface ArchetypeInput {
  messagesSent: number;
  likes: number;
  saves: number;
  storiesViewed: number;
  storiesPosted: number;
  posts: number;
  comments: number;
  /** Share (0..1) of timestamped activity between midnight and 5am. */
  nightShare: number;
  activity: number;
}

export interface Archetype {
  id: 'night-owl' | 'storyteller' | 'connector' | 'curator' | 'lurker' | 'explorer';
  title: string;
  tagline: string;
  emoji: string;
  triggers: string[];
}

/** Rule-based "Instagram personality". Rules are checked in order; the first match wins. */
export function archetype(i: ArchetypeInput): Archetype {
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  if (i.activity >= 100 && i.nightShare >= 0.2)
    return {
      id: 'night-owl',
      title: 'The Night Owl',
      emoji: '🦉',
      tagline: 'Your feed comes alive after midnight.',
      triggers: [`${pct(i.nightShare)} of your activity happened between midnight and 5am`],
    };
  if (i.storiesPosted >= 30)
    return {
      id: 'storyteller',
      title: 'The Storyteller',
      emoji: '📸',
      tagline: 'If it happened, it was on your story.',
      triggers: [`${i.storiesPosted} stories posted`],
    };
  if (i.messagesSent >= 500 && i.messagesSent >= i.likes * 0.5)
    return {
      id: 'connector',
      title: 'The Connector',
      emoji: '💬',
      tagline: 'The DMs are where you live.',
      triggers: [`${i.messagesSent.toLocaleString()} messages sent`, `vs ${i.likes.toLocaleString()} likes`],
    };
  if (i.storiesPosted + i.posts <= 10 && i.storiesViewed + i.likes >= 300)
    return {
      id: 'lurker',
      title: 'The Lurker',
      emoji: '👀',
      tagline: 'You see everything. You post (almost) nothing.',
      triggers: [`${(i.storiesViewed + i.likes).toLocaleString()} stories watched & posts liked`, `only ${i.storiesPosted + i.posts} things posted`],
    };
  if (i.likes + i.saves >= 1000 || i.saves >= 50)
    return {
      id: 'curator',
      title: 'The Curator',
      emoji: '✨',
      tagline: 'Your taste is impeccable — and you double-tap to prove it.',
      triggers: [`${i.likes.toLocaleString()} likes`, `${i.saves.toLocaleString()} saves`],
    };
  return {
    id: 'explorer',
    title: 'The Explorer',
    emoji: '🧭',
    tagline: 'A little bit of everything, all year long.',
    triggers: [`${i.likes.toLocaleString()} likes`, `${i.messagesSent.toLocaleString()} messages`, `${i.storiesPosted} stories`],
  };
}

/** A gap above this between two reel views starts a new viewing session. */
const SESSION_GAP_MS = 5 * 60_000;
/** One phone screen per swipe. */
const SWIPE_CM = 15.5;

export interface ReelStats {
  /** Measured from the export's reel history: everything except `perYear`. */
  total: number;
  /** Local day keys (YYYY-MM-DD) of the first and last view. */
  first: string;
  last: string;
  /** Calendar days from the first to the last view, inclusive. */
  days: number;
  perDay: number;
  record: { day: string; count: number };
  hours: number;
  hoursPerDay: number;
  km: number;
  /** Projected: the daily averages × 365. */
  perYear: { hours: number; days: number; months: number; km: number };
}

/** Reel totals and watch time. Instagram keeps ~1 month of reel history, so yearly figures are projections. */
export function reelStats(times: number[], tz: string): ReelStats | null {
  const ts = [...times].sort((a, b) => a - b);
  if (!ts.length) return null;
  const perDayCount = new Map<string, number>();
  let ms = 0;
  ts.forEach((t, i) => {
    const key = localParts(t, tz).dayKey;
    perDayCount.set(key, (perDayCount.get(key) ?? 0) + 1);
    const gap = i ? t - ts[i - 1] : Infinity;
    if (gap <= SESSION_GAP_MS) ms += gap;
  });
  const first = ts[0];
  const last = ts[ts.length - 1];
  const dayMs = (t: number) => Date.parse(`${localParts(t, tz).dayKey}T00:00:00Z`);
  const days = Math.round((dayMs(last) - dayMs(first)) / 86_400_000) + 1;
  let record = { day: '', count: 0 };
  for (const [day, count] of perDayCount) if (count > record.count) record = { day, count };
  const hours = ms / 3_600_000;
  const hoursPerDay = hours / days;
  const km = (ts.length * SWIPE_CM) / 100_000;
  const yearHours = hoursPerDay * 365;
  return {
    total: ts.length,
    first: localParts(first, tz).dayKey,
    last: localParts(last, tz).dayKey,
    days,
    perDay: ts.length / days,
    record,
    hours,
    hoursPerDay,
    km,
    perYear: { hours: yearHours, days: yearHours / 24, months: yearHours / 720, km: (km / days) * 365 },
  };
}

export interface WrappedData {
  year: number;
  name: string;
  followers: { newThisYear: number; newLastYear: number; topMonth: { month: number; count: number } | null; total: number };
  ratio: { mutuals: number; notBack: number; fans: number; following: number };
  messages: {
    sent: number;
    received: number;
    days: number;
    topPeople: Counted[];
    busiestDay: { day: string; count: number } | null;
    peakHour: number | null;
    voiceSent: number;
    voiceReceived: number;
    reactions: number;
    topReaction: string | null;
    sharesSent: number;
    topCreator: Counted | null;
  };
  likes: { total: number; top: Counted[]; hashtags: Counted[]; stories: number; reelShare: number };
  reels: ReelStats | null;
  /** Days with any timestamped activity (incl. reels), and peak local hour, weekday (0 = Mon) and month. */
  habits: { activeDays: number; peakHour: number | null; peakWeekday: number | null; peakMonth: number | null };
  stories: { posted: number; topMonth: { month: number; count: number } | null; watched: number; topWatched: Counted[] };
  saved: { posts: number; music: number; topArtist: string | null };
  comments: { total: number; top: Counted | null };
  posts: number;
  /** Timestamped activity per local hour (24) and month (12); drawn as the Wrapped fingerprint. */
  rhythm: { hours: number[]; months: number[] };
  archetype: Archetype;
}

function topMonth(items: { ts: number | null }[], tz: string) {
  const m = new Array(12).fill(0);
  for (const it of items) if (it.ts) m[localParts(it.ts, tz).month]++;
  const max = Math.max(...m);
  return max > 0 ? { month: m.indexOf(max), count: max } : null;
}

export function computeWrapped(d: ExportData, year: number, tz: string): WrappedData {
  const range: DateRange = { start: yearStart(year, tz), end: yearStart(year + 1, tz) };
  const prev: DateRange = { start: yearStart(year - 1, tz), end: range.start };
  const fol = filterRange(d.connections.followers, range);
  const fs = followSets(d.connections.followers, d.connections.following);
  const ms = messageStats(d.messages.threads, d.messages.me, range, tz);
  const byId = new Map(d.messages.threads.map((t) => [t.id, t]));
  const people = ms.topChats.filter((c) => !c.isGroup).slice(0, 5).map((c) => ({ key: threadPeer(byId.get(c.id)!, d.messages.me), count: c.total }));
  const likes = filterRange(d.likes.posts, range);
  const views = filterRange(d.stories.viewed, range);
  const stories = filterRange(d.content.stories, range);
  const savedPosts = filterRange(d.saved.posts, range);
  const music = filterRange(d.saved.music, range);
  const comments = filterRange(d.comments, range);
  const posts = filterRange(d.content.posts, range).length + filterRange(d.content.other, range).length;

  // Night share across likes, story views, comments and sent messages.
  let night = 0;
  let total = 0;
  const hours = new Array(24).fill(0);
  const months = new Array(12).fill(0);
  const weekdays = new Array(7).fill(0);
  const activeDays = new Set<string>();
  const count = (ts: number | null) => {
    if (!ts) return;
    const at = localParts(ts, tz);
    total++;
    hours[at.hour]++;
    months[at.month]++;
    weekdays[at.weekday]++;
    activeDays.add(at.dayKey);
    if (at.hour < 5) night++;
  };
  likes.forEach((x) => count(x.ts));
  views.forEach((x) => count(x.ts));
  comments.forEach((x) => count(x.ts));
  for (const t of d.messages.threads) for (const m of t.messages) if (m.sender === d.messages.me && m.ts >= range.start! && m.ts < range.end!) count(m.ts);

  const reelTimes = filterRange(d.ads.videosWatched, range).flatMap((r) => (r.ts ? [r.ts] : []));
  // Reels count toward active days only: thousands of views would swamp the personality rules above.
  for (const t of reelTimes) activeDays.add(localParts(t, tz).dayKey);
  const peak = (a: number[]) => (Math.max(...a) > 0 ? a.indexOf(Math.max(...a)) : null);

  let peakHour: number | null = null;
  ms.hours.forEach((v, h) => {
    if (v > 0 && (peakHour == null || v > ms.hours[peakHour])) peakHour = h;
  });
  const reactionsTop = ms.reactions.topGiven[0] ?? ms.reactions.topReceived[0];

  return {
    year,
    name: d.profile?.name || d.profile?.username || 'You',
    followers: {
      newThisYear: fol.length,
      newLastYear: filterRange(d.connections.followers, prev).length,
      topMonth: topMonth(fol, tz),
      total: d.connections.followers.length,
    },
    ratio: { mutuals: fs.mutuals.length, notBack: fs.notFollowingBack.length, fans: fs.fans.length, following: d.connections.following.length },
    messages: {
      sent: ms.sent,
      received: ms.received,
      days: ms.daysChatted,
      topPeople: people,
      busiestDay: ms.busiestDay,
      peakHour,
      voiceSent: ms.voice.sent,
      voiceReceived: ms.voice.received,
      reactions: ms.reactions.given + ms.reactions.received,
      topReaction: reactionsTop?.key ?? null,
      sharesSent: ms.shares.sent,
      topCreator: ms.topSharedCreators[0] ?? null,
    },
    likes: { total: likes.length, top: topCounts(likes, (l) => l.owner, 5), hashtags: topCounts(likes, (l) => l.hashtags, 5),
      stories: filterRange(d.stories.likes, range).length,
      reelShare: likes.length ? likes.filter((l) => l.url?.includes('/reel/')).length / likes.length : 0,
    },
    reels: reelStats(reelTimes, tz),
    habits: { activeDays: activeDays.size, peakHour: peak(hours), peakWeekday: peak(weekdays), peakMonth: peak(months) },
    stories: { posted: stories.length, topMonth: topMonth(stories, tz), watched: views.length, topWatched: topCounts(views, (v) => v.owner, 3) },
    saved: { posts: savedPosts.length, music: music.length, topArtist: topCounts(music, (m) => m.artist, 1)[0]?.key ?? null },
    comments: { total: comments.length, top: topCounts(comments, (c) => c.owner, 1)[0] ?? null },
    posts,
    rhythm: { hours, months },
    archetype: archetype({
      messagesSent: ms.sent,
      likes: likes.length,
      saves: savedPosts.length + music.length,
      storiesViewed: views.length,
      storiesPosted: stories.length,
      posts,
      comments: comments.length,
      nightShare: total ? night / total : 0,
      activity: total,
    }),
  };
}
