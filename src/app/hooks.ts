import { useMemo } from 'react';
import { useApp, useTimeZone } from './store';
import type { ExportData } from '../lib/model';
import { followSets } from '../lib/insights/connections';
import { type DateRange, resolveRange } from '../lib/insights/time';
import { currentSearch, wrappedWindow } from '../lib/insights/wrappedWindow';
import { useLocation } from 'react-router';

export function useData(): ExportData {
  const d = useApp((s) => s.data);
  if (!d) throw new Error('No data loaded');
  return d;
}

export function useRange(): DateRange {
  const r = useApp((s) => s.range);
  const tz = useTimeZone();
  return useMemo(() => resolveRange(r, tz), [r, tz]);
}

const fsCache = new WeakMap<ExportData, ReturnType<typeof followSets>>();
export function useFollowSets() {
  const d = useData();
  let v = fsCache.get(d);
  if (!v) {
    v = followSets(d.connections.followers, d.connections.following);
    fsCache.set(d, v);
  }
  return v;
}

export function useWrappedWindow() {
  // Re-evaluate when the location changes so ?wrapped=1 works from the hash.
  const loc = useLocation();
  return useMemo(() => wrappedWindow(new Date(), currentSearch()), [loc.search, loc.pathname]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function useRangeLabel(): string {
  const r = useApp((s) => s.range);
  if (r.kind === 'all') return 'All time';
  if (r.kind === 'year') return String(r.year);
  return `${r.start || '…'} → ${r.end || '…'}`;
}
