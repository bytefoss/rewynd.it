import type { Message, Thread } from '../model';
import { type Counted, topCounts } from './activity';
import { type DateRange, inRange, localParts, monthSpan } from './time';

const PICTO = /\p{Extended_Pictographic}/u;
const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

export function extractEmoji(text: string): string[] {
  if (!PICTO.test(text)) return [];
  const out: string[] = [];
  if (segmenter) {
    for (const { segment } of segmenter.segment(text)) if (PICTO.test(segment)) out.push(segment);
  } else {
    for (const ch of text) if (PICTO.test(ch)) out.push(ch);
  }
  return out;
}

export const wordCount = (s: string) => (s.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu) ?? []).length;

/** Meta auto-generated texts we shouldn't count as words/emoji (e.g. "Reacted ❤ to your message"). */
const SYSTEM_TEXT = /^(reacted .* to your message|liked a message|sent an attachment\.?|.* sent an attachment\.?|you sent an attachment\.?)$/i;
export const isSystemText = (s: string | undefined) => !!s && SYSTEM_TEXT.test(s.trim());

export interface ThreadStat {
  id: string;
  title: string;
  isGroup: boolean;
  total: number;
  sent: number;
  received: number;
  starts: { me: number; them: number };
  longestStreak: number;
  first: number | null;
  last: number | null;
}

export interface MessageStats {
  total: number;
  sent: number;
  received: number;
  activeChats: number;
  daysChatted: number;
  topChats: ThreadStat[];
  starts: { me: number; them: number };
  replyMedianMs: { me: number | null; them: number | null };
  heat: number[][];
  hours: number[];
  longestStreak: { thread: string; days: number } | null;
  voice: { sent: number; received: number };
  photos: { sent: number; received: number };
  shares: { sent: number; received: number };
  topSharedCreators: Counted[];
  reactions: { given: number; received: number; topGiven: Counted[]; topReceived: Counted[] };
  topEmoji: Counted[];
  words: number;
  byMonth: { month: string; sent: number; received: number }[];
  busiestDay: { day: string; count: number } | null;
}

const GAP = 6 * 3_600_000;

function median(a: number[]): number | null {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function streak(days: Set<string>): number {
  if (!days.size) return 0;
  const sorted = [...days].sort();
  let best = 1;
  let cur = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = Date.parse(`${sorted[i - 1]}T00:00:00Z`);
    const now = Date.parse(`${sorted[i]}T00:00:00Z`);
    if (now - prev === 86_400_000) cur++;
    else cur = 1;
    if (cur > best) best = cur;
  }
  return best;
}

export function threadStat(t: Thread, me: string | null, range: DateRange, tz: string): ThreadStat {
  const msgs = t.messages.filter((m) => inRange(m.ts, range));
  let sent = 0;
  const starts = { me: 0, them: 0 };
  const days = new Set<string>();
  let prevTs = 0;
  for (const m of msgs) {
    const mine = m.sender === me;
    if (mine) sent++;
    if (!prevTs || m.ts - prevTs > GAP) starts[mine ? 'me' : 'them']++;
    prevTs = m.ts;
    days.add(localParts(m.ts, tz).dayKey);
  }
  return {
    id: t.id,
    title: t.title,
    isGroup: t.isGroup,
    total: msgs.length,
    sent,
    received: msgs.length - sent,
    starts,
    longestStreak: streak(days),
    first: msgs[0]?.ts ?? null,
    last: msgs.at(-1)?.ts ?? null,
  };
}

export function messageStats(threads: Thread[], me: string | null, range: DateRange, tz: string): MessageStats {
  const heat = Array.from({ length: 7 }, () => new Array(24).fill(0));
  const hours = new Array(24).fill(0);
  const allDays = new Map<string, number>();
  const months = new Map<string, { sent: number; received: number }>();
  const replyMe: number[] = [];
  const replyThem: number[] = [];
  const emoji: string[] = [];
  const givenR: string[] = [];
  const receivedR: string[] = [];
  const sharedCreators: Message[] = [];
  let words = 0;
  const voice = { sent: 0, received: 0 };
  const photos = { sent: 0, received: 0 };
  const shares = { sent: 0, received: 0 };
  const stats: ThreadStat[] = [];
  let best: { thread: string; days: number } | null = null;

  for (const t of threads) {
    const st = threadStat(t, me, range, tz);
    if (!st.total) continue;
    stats.push(st);
    if (!best || st.longestStreak > best.days) best = { thread: t.title, days: st.longestStreak };
    let prev: Message | null = null;
    for (const m of t.messages) {
      if (!inRange(m.ts, range)) continue;
      const mine = m.sender === me;
      const p = localParts(m.ts, tz);
      heat[p.weekday][p.hour]++;
      hours[p.hour]++;
      allDays.set(p.dayKey, (allDays.get(p.dayKey) ?? 0) + 1);
      const mo = months.get(p.monthKey) ?? { sent: 0, received: 0 };
      if (mine) mo.sent++;
      else mo.received++;
      months.set(p.monthKey, mo);
      if (m.audio) voice[mine ? 'sent' : 'received'] += m.audio.length;
      if (m.photos) photos[mine ? 'sent' : 'received'] += m.photos.length;
      if (m.share) {
        shares[mine ? 'sent' : 'received']++;
        if (mine && m.share.owner) sharedCreators.push(m);
      }
      if (m.reactions) {
        for (const r of m.reactions) {
          if (r.actor === me) givenR.push(r.reaction);
          else if (mine) receivedR.push(r.reaction);
        }
      }
      if (mine && m.text && !isSystemText(m.text) && !m.share) {
        words += wordCount(m.text);
        emoji.push(...extractEmoji(m.text));
      }
      if (prev && prev.sender !== m.sender && !t.isGroup) {
        const dt = m.ts - prev.ts;
        if (dt > 0 && dt < 24 * 3_600_000) (mine ? replyMe : replyThem).push(dt);
      }
      prev = m;
    }
  }

  const total = stats.reduce((s, x) => s + x.total, 0);
  const sent = stats.reduce((s, x) => s + x.sent, 0);
  let busiestDay: { day: string; count: number } | null = null;
  for (const [day, count] of allDays) if (!busiestDay || count > busiestDay.count) busiestDay = { day, count };
  const mk = [...months.keys()].sort();
  return {
    total,
    sent,
    received: total - sent,
    activeChats: stats.length,
    daysChatted: allDays.size,
    topChats: [...stats].sort((a, b) => b.total - a.total),
    starts: stats.reduce((s, x) => ({ me: s.me + x.starts.me, them: s.them + x.starts.them }), { me: 0, them: 0 }),
    replyMedianMs: { me: median(replyMe), them: median(replyThem) },
    heat,
    hours,
    longestStreak: best && best.days > 0 ? best : null,
    voice,
    photos,
    shares,
    topSharedCreators: topCounts(sharedCreators, (m) => m.share?.owner, 10),
    reactions: {
      given: givenR.length,
      received: receivedR.length,
      topGiven: topCounts(givenR, (r) => r, 5),
      topReceived: topCounts(receivedR, (r) => r, 5),
    },
    topEmoji: topCounts(emoji, (e) => e, 10),
    words,
    byMonth: mk.length
      ? monthSpan(mk[0], mk[mk.length - 1]).map((month) => ({ month, ...(months.get(month) ?? { sent: 0, received: 0 }) }))
      : [],
    busiestDay,
  };
}

export function formatDuration(ms: number | null): string {
  if (ms == null) return '—';
  const s = ms / 1000;
  if (s < 60) return `${Math.round(s)}s`;
  const m = s / 60;
  if (m < 60) return `${Math.round(m)} min`;
  const h = m / 60;
  return `${h.toFixed(h < 10 ? 1 : 0)} h`;
}

/** Display name for a thread participant (non-me participants, comma separated). */
export function threadPeer(t: Thread, me: string | null): string {
  if (t.isGroup) return t.title;
  return t.participants.find((p) => p !== me) ?? t.title;
}
