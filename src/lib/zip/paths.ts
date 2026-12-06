import { KNOWN_TOP_FOLDERS } from '../parse/aliases';

const TOP = new Set(KNOWN_TOP_FOLDERS);

/**
 * Normalizes a path inside an export: forward slashes, no leading "./" or "/",
 * and any wrapping root folder (e.g. "instagram-user-2026-12-06/") stripped.
 */
export function normalizeExportPath(raw: string): string {
  const parts = raw.replace(/\\/g, '/').replace(/^\.?\/+/, '').split('/').filter(Boolean);
  const idx = parts.findIndex((p, i) => i <= 3 && TOP.has(p.toLowerCase()));
  return (idx > 0 ? parts.slice(idx) : parts).join('/');
}

export const basename = (p: string) => p.slice(p.lastIndexOf('/') + 1);
export const dirname = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');

/**
 * Builds a resolver that maps a media `uri` from the JSON to an actual entry path.
 * Exact match first, then suffix match, then unique basename match.
 */
export function makeResolver(paths: Iterable<string>) {
  const exact = new Set<string>();
  const byBase = new Map<string, string[]>();
  for (const p of paths) {
    exact.add(p);
    const b = basename(p).toLowerCase();
    const list = byBase.get(b);
    if (list) list.push(p);
    else byBase.set(b, [p]);
  }
  return (uri: string): string | null => {
    if (!uri) return null;
    const n = normalizeExportPath(uri);
    if (exact.has(n)) return n;
    const candidates = byBase.get(basename(n).toLowerCase());
    if (!candidates) return null;
    if (candidates.length === 1) return candidates[0];
    return candidates.find((c) => c.endsWith(n) || n.endsWith(c)) ?? candidates[0];
  };
}
