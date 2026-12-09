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
  likes: { total: number; top: Counted[]; hashtags: Counted[] };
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
  const count = (ts: number | null) => {
    if (!ts) return;
    const at = localParts(ts, tz);
    total++;
    hours[at.hour]++;
    months[at.month]++;
    if (at.hour < 5) night++;
  };
  likes.forEach((x) => count(x.ts));
  views.forEach((x) => count(x.ts));
  comments.forEach((x) => count(x.ts));
  for (const t of d.messages.threads) for (const m of t.messages) if (m.sender === d.messages.me && m.ts >= range.start! && m.ts < range.end!) count(m.ts);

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
    likes: { total: likes.length, top: topCounts(likes, (l) => l.owner, 5), hashtags: topCounts(likes, (l) => l.hashtags, 5) },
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
