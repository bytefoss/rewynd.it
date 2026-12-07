import type { ExportData, LikedItem } from '../model';
import { type DateRange, filterRange, localParts, monthSpan } from './time';

export interface Counted<K = string> {
  key: K;
  count: number;
}

/** Top-N counts of a key, ignoring empty keys. */
export function topCounts<T>(items: Iterable<T>, keyOf: (t: T) => string | string[] | undefined | null, n = 10): Counted[] {
  const m = new Map<string, number>();
  for (const it of items) {
    const k = keyOf(it);
    if (!k) continue;
    for (const x of Array.isArray(k) ? k : [k]) if (x) m.set(x, (m.get(x) ?? 0) + 1);
  }
  return [...m.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n)
    .map(([key, count]) => ({ key, count }));
}

export function byMonth(items: { ts: number | null }[], tz: string): { month: string; count: number }[] {
  const m = new Map<string, number>();
  let min: string | null = null;
  let max: string | null = null;
  for (const it of items) {
    if (!it.ts) continue;
    const k = localParts(it.ts, tz).monthKey;
    m.set(k, (m.get(k) ?? 0) + 1);
    if (!min || k < min) min = k;
    if (!max || k > max) max = k;
  }
  if (!min || !max) return [];
  return monthSpan(min, max).map((month) => ({ month, count: m.get(month) ?? 0 }));
}

export function byHour(items: { ts: number | null }[], tz: string): number[] {
  const h = new Array(24).fill(0);
  for (const it of items) if (it.ts) h[localParts(it.ts, tz).hour]++;
  return h;
}

/** 7 × 24 matrix (Mon..Sun × 0..23). */
export function weekHourMatrix(items: { ts: number | null }[], tz: string): number[][] {
  const m = Array.from({ length: 7 }, () => new Array(24).fill(0));
  for (const it of items) {
    if (!it.ts) continue;
    const p = localParts(it.ts, tz);
    m[p.weekday][p.hour]++;
  }
  return m;
}

/** Combined activity timestamps (likes + messages sent + story views) for the heatmap. */
export function activityItems(d: ExportData, range: DateRange): { ts: number }[] {
  const out: { ts: number }[] = [];
  const push = (l: { ts: number | null }[]) => {
    for (const x of filterRange(l, range)) if (x.ts) out.push({ ts: x.ts });
  };
  push(d.likes.posts);
  push(d.stories.viewed);
  push(d.comments);
  const me = d.messages.me;
  for (const t of d.messages.threads) push(t.messages.filter((m) => m.sender === me));
  return out;
}

export function peakHour(hours: number[]): number | null {
  let best = -1;
  let idx: number | null = null;
  hours.forEach((v, i) => {
    if (v > best && v > 0) {
      best = v;
      idx = i;
    }
  });
  return idx;
}

export function brandPartners(items: LikedItem[], n = 10) {
  return topCounts(items, (l) => l.brandPartner, n);
}

/** Available years across the main timestamped datasets, newest first. */
export function availableYears(d: ExportData, tz: string): number[] {
  const ys = new Set<number>();
  const add = (l: { ts: number | null }[]) => {
    if (!l.length) return;
    // Sample first/last + a stride to keep this cheap on huge lists.
    const step = Math.max(1, Math.floor(l.length / 400));
    for (let i = 0; i < l.length; i += step) if (l[i].ts) ys.add(localParts(l[i].ts!, tz).year);
    const last = l[l.length - 1];
    if (last?.ts) ys.add(localParts(last.ts, tz).year);
  };
  add(d.likes.posts);
  add(d.stories.viewed);
  add(d.connections.followers);
  add(d.connections.following);
  add(d.content.stories);
  add(d.content.posts);
  for (const t of d.messages.threads) add(t.messages);
  return [...ys].filter((y) => y > 2009 && y < 2100).sort((a, b) => b - a);
}
