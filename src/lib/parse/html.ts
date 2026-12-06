/**
 * Best-effort parser for HTML-format exports (followers / following only).
 * Runs inside the worker where DOMParser is unavailable, so it uses tolerant regexes:
 * each profile is an anchor to instagram.com/<user>, usually followed by a date line.
 */
import type { UserRef } from '../model';
import { fixMetaText } from './fixMetaText';
import { normalizeUsername, usernameFromHref } from './normalize';

const ANCHOR = /<a[^>]+href="([^"]*instagram\.com\/[^"]+)"[^>]*>([\s\S]*?)<\/a>([\s\S]{0,400}?)(?=<a[^>]+href="[^"]*instagram\.com|$)/gi;
const DATE = /<div[^>]*>\s*([A-Z][a-z]{2,8}\.? \d{1,2}, \d{4}[^<]*)<\/div>/;

export function parseHtmlConnections(html: string): UserRef[] {
  const out: UserRef[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(ANCHOR)) {
    const username = usernameFromHref(m[1]) ?? normalizeUsername(stripTags(m[2]));
    if (!username || seen.has(username)) continue;
    seen.add(username);
    const dm = DATE.exec(m[3]);
    const t = dm ? Date.parse(dm[1].replace(/(\d)(am|pm)/i, '$1 $2')) : Number.NaN;
    out.push({ username, ts: Number.isNaN(t) ? null : t, href: m[1] });
  }
  return out;
}

const stripTags = (s: string) => fixMetaText(s.replace(/<[^>]+>/g, '').trim());
