import type { UserRef } from '../model';
import { normalizeUsername } from '../parse/normalize';
import { localParts, monthSpan } from './time';

export interface RelationRow extends UserRef {
  /** When they followed you. */
  followedYouTs?: number | null;
  /** When you followed them. */
  youFollowedTs?: number | null;
}

export interface FollowSets {
  mutuals: RelationRow[];
  fans: RelationRow[];
  notFollowingBack: RelationRow[];
}

/** Computes mutuals / fans / not-following-back. Usernames are normalized (case, @, URL variants). */
export function followSets(followers: UserRef[], following: UserRef[]): FollowSets {
  const fMap = new Map<string, UserRef>();
  for (const u of followers) fMap.set(normalizeUsername(u.username), u);
  const gMap = new Map<string, UserRef>();
  for (const u of following) gMap.set(normalizeUsername(u.username), u);
  const mutuals: RelationRow[] = [];
  const fans: RelationRow[] = [];
  const notFollowingBack: RelationRow[] = [];
  for (const [name, u] of fMap) {
    const g = gMap.get(name);
    if (g) {
      mutuals.push({
        ...u,
        username: name,
        name: u.name ?? g.name,
        ts: Math.max(u.ts ?? 0, g.ts ?? 0) || null,
        followedYouTs: u.ts,
        youFollowedTs: g.ts,
      });
    } else fans.push({ ...u, username: name, followedYouTs: u.ts });
  }
  for (const [name, g] of gMap) {
    if (!fMap.has(name)) notFollowingBack.push({ ...g, username: name, youFollowedTs: g.ts });
  }
  const byTs = (a: RelationRow, b: RelationRow) => (b.ts ?? 0) - (a.ts ?? 0);
  return { mutuals: mutuals.sort(byTs), fans: fans.sort(byTs), notFollowingBack: notFollowingBack.sort(byTs) };
}

export interface MonthPoint {
  month: string;
  followers: number;
  following: number;
  cumulativeFollowers: number;
  cumulativeFollowing: number;
}

/** Monthly new followers / following and cumulative totals, from follow timestamps. */
export function followTimeline(followers: UserRef[], following: UserRef[], tz: string): MonthPoint[] {
  const a = new Map<string, number>();
  const b = new Map<string, number>();
  let min: string | null = null;
  let max: string | null = null;
  const add = (m: Map<string, number>, ts: number | null) => {
    if (!ts) return;
    const k = localParts(ts, tz).monthKey;
    m.set(k, (m.get(k) ?? 0) + 1);
    if (!min || k < min) min = k;
    if (!max || k > max) max = k;
  };
  followers.forEach((u) => add(a, u.ts));
  following.forEach((u) => add(b, u.ts));
  if (!min || !max) return [];
  let cf = 0;
  let cg = 0;
  return monthSpan(min, max).map((month) => {
    const f = a.get(month) ?? 0;
    const g = b.get(month) ?? 0;
    cf += f;
    cg += g;
    return { month, followers: f, following: g, cumulativeFollowers: cf, cumulativeFollowing: cg };
  });
}

export function oldestNewest(list: UserRef[], n = 5) {
  const dated = list.filter((u) => u.ts).sort((x, y) => (x.ts ?? 0) - (y.ts ?? 0));
  return { oldest: dated.slice(0, n), newest: dated.slice(-n).reverse() };
}
