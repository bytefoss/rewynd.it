/**
 * Wrapped availability: 1 December → 7 January (local time). In January it shows the previous year.
 * Dev override: `?wrapped=1` (current/last year) or `?wrapped=2025` (specific year) enables it any time.
 */
export interface WrappedWindow {
  active: boolean;
  year: number;
  forced: boolean;
}

export function wrappedWindow(now: Date, search = ''): WrappedWindow {
  const month = now.getMonth(); // local time
  const day = now.getDate();
  const y = now.getFullYear();
  const inSeason = month === 11 || (month === 0 && day <= 7);
  const defaultYear = month === 0 ? y - 1 : y;
  const param = new URLSearchParams(search.startsWith('?') ? search : `?${search}`).get('wrapped');
  if (param) {
    const n = Number(param);
    if (Number.isInteger(n) && n >= 2010 && n <= 2100) return { active: true, year: n, forced: true };
    if (param === '1' || param === 'true') return { active: true, year: inSeason ? defaultYear : month < 11 ? y - 1 : y, forced: true };
  }
  return { active: inSeason, year: defaultYear, forced: false };
}

/** Reads the override from both the real query string and the hash query (HashRouter). */
export function currentSearch(): string {
  if (typeof window === 'undefined') return '';
  const hashQ = window.location.hash.includes('?') ? window.location.hash.slice(window.location.hash.indexOf('?')) : '';
  const q = window.location.search || hashQ;
  // Keep a dev override for the rest of the session so navigating away doesn't hide Wrapped.
  const v = new URLSearchParams(q).get('wrapped');
  try {
    if (v) sessionStorage.setItem('hindsight:wrapped', v);
    const saved = sessionStorage.getItem('hindsight:wrapped');
    if (!v && saved) return `?wrapped=${saved}`;
  } catch {
    /* storage unavailable */
  }
  return q;
}
