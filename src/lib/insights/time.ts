/**
 * Timezone-aware date helpers. Uses Intl to compute the zone offset once per hour bucket,
 * then plain UTC getters on the shifted time, so bucketing 10k+ items stays fast.
 */
export interface LocalParts {
  year: number;
  month: number; // 0-11
  day: number; // 1-31
  hour: number; // 0-23
  weekday: number; // 0 = Monday … 6 = Sunday
  dayKey: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
}

export const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

const offsetCache = new Map<string, Map<number, number>>();
const fmtCache = new Map<string, Intl.DateTimeFormat>();

function getFmt(tz: string) {
  let f = fmtCache.get(tz);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hourCycle: 'h23',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
      });
    } catch {
      f = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
    }
    fmtCache.set(tz, f);
  }
  return f;
}

/** Offset of `tz` from UTC in ms at instant `ms`. */
export function tzOffset(ms: number, tz: string): number {
  if (tz === 'UTC') return 0;
  let cache = offsetCache.get(tz);
  if (!cache) offsetCache.set(tz, (cache = new Map()));
  const bucket = Math.floor(ms / 3_600_000);
  const hit = cache.get(bucket);
  if (hit !== undefined) return hit;
  const parts = getFmt(tz).formatToParts(new Date(bucket * 3_600_000));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'));
  const off = asUtc - bucket * 3_600_000;
  if (cache.size > 50_000) cache.clear();
  cache.set(bucket, off);
  return off;
}

const pad = (n: number) => (n < 10 ? `0${n}` : String(n));

export function localParts(ms: number, tz: string): LocalParts {
  const d = new Date(ms + tzOffset(ms, tz));
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth();
  const day = d.getUTCDate();
  return {
    year,
    month,
    day,
    hour: d.getUTCHours(),
    weekday: (d.getUTCDay() + 6) % 7,
    dayKey: `${year}-${pad(month + 1)}-${pad(day)}`,
    monthKey: `${year}-${pad(month + 1)}`,
  };
}

/** Start of a local calendar year (ms) in `tz`. */
export function yearStart(year: number, tz: string): number {
  const guess = Date.UTC(year, 0, 1);
  return guess - tzOffset(guess, tz);
}

export interface DateRange {
  start: number | null;
  end: number | null;
}

export type RangeSetting =
  | { kind: 'all' }
  | { kind: 'year'; year: number }
  | { kind: 'custom'; start: string; end: string };

export function resolveRange(r: RangeSetting, tz: string): DateRange {
  if (r.kind === 'all') return { start: null, end: null };
  if (r.kind === 'year') return { start: yearStart(r.year, tz), end: yearStart(r.year + 1, tz) };
  const s = r.start ? Date.parse(`${r.start}T00:00:00Z`) : Number.NaN;
  const e = r.end ? Date.parse(`${r.end}T00:00:00Z`) : Number.NaN;
  return {
    start: Number.isNaN(s) ? null : s - tzOffset(s, tz),
    end: Number.isNaN(e) ? null : e - tzOffset(e, tz) + 86_400_000,
  };
}

export const inRange = (ts: number | null | undefined, r: DateRange) =>
  ts != null && (r.start == null || ts >= r.start) && (r.end == null || ts < r.end);

/** Filters a list by range; items with unknown dates are kept only for "all time". */
export function filterRange<T extends { ts: number | null }>(list: T[], r: DateRange): T[] {
  if (r.start == null && r.end == null) return list;
  return list.filter((x) => inRange(x.ts, r));
}

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
}

/** Enumerates YYYY-MM keys from first to last inclusive. */
export function monthSpan(first: string, last: string): string[] {
  const out: string[] = [];
  let [y, m] = first.split('-').map(Number);
  const [ly, lm] = last.split('-').map(Number);
  let guard = 0;
  while ((y < ly || (y === ly && m <= lm)) && guard++ < 1200) {
    out.push(`${y}-${pad(m)}`);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return out;
}

export function formatDate(ms: number | null | undefined, tz: string, opts: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) {
  if (ms == null) return '—';
  try {
    return new Intl.DateTimeFormat(undefined, { ...opts, timeZone: tz }).format(ms);
  } catch {
    return new Date(ms).toLocaleString();
  }
}

export function formatDateTime(ms: number | null | undefined, tz: string) {
  return formatDate(ms, tz, { dateStyle: 'medium', timeStyle: 'short' });
}

export function hourLabel(h: number) {
  const s = h % 12 === 0 ? 12 : h % 12;
  return `${s}${h < 12 ? 'am' : 'pm'}`;
}
