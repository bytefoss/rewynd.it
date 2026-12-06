/**
 * Normalizers for the two record shapes found throughout Instagram exports.
 *
 * Shape A (older):   { title, string_list_data: [{href, value, timestamp}], string_map_data: {Label: {href, value, timestamp}} }
 * Shape B (newer):   { timestamp, media, label_values: [{label, value|timestamp_value|vec|dict|media, href}] | [{title, dict: [...]}] }
 *
 * `normalizeRecord` accepts either and produces one unified view so domain parsers stay shape-agnostic.
 */
import { fixMetaText } from './fixMetaText';
import type { KVRow, MediaRef, Ts } from '../model';

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
export type JsonObject = { [k: string]: Json };

export type FlatValue = string | number | FlatValue[] | FlatRecord | MediaLike[];
export interface FlatRecord {
  [label: string]: FlatValue;
}
export interface MediaLike {
  uri: string;
  creation_timestamp?: number;
  title?: string;
  [k: string]: Json | undefined;
}

export const isObj = (v: unknown): v is JsonObject => typeof v === 'object' && v !== null && !Array.isArray(v);
export const isArr = (v: unknown): v is Json[] => Array.isArray(v);
export const str = (v: unknown): string | undefined =>
  typeof v === 'string' ? v : typeof v === 'number' ? String(v) : undefined;

/* ---------------------------------------------------------------- timestamps */

/** Converts a seconds/milliseconds timestamp (or ISO string) to epoch ms. 0 / invalid → null. */
export function toMs(v: unknown): Ts {
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || v <= 0) return null;
    // Heuristic: anything below year ~2286 in seconds is seconds.
    return v < 1e11 ? Math.round(v * 1000) : Math.round(v);
  }
  if (typeof v === 'string' && v.trim()) {
    const s = v.trim();
    if (/^\d{9,13}$/.test(s)) return toMs(Number(s));
    const t = Date.parse(s);
    return Number.isNaN(t) || t <= 0 ? null : t;
  }
  return null;
}

/* ----------------------------------------------------------------- usernames */

const IG_URL = /instagram\.com\/(?:_u\/|stories\/)?([A-Za-z0-9._]{1,30})(?:[/?#]|$)/i;
const RESERVED = new Set(['p', 'reel', 'reels', 'tv', 'stories', 'explore', 'accounts', '_u', 'direct']);

export function usernameFromHref(href: string | undefined): string | undefined {
  if (!href) return undefined;
  const m = IG_URL.exec(href);
  if (!m) return undefined;
  const u = m[1].toLowerCase();
  return RESERVED.has(u) ? undefined : u;
}

export function normalizeUsername(v: string | undefined | null): string {
  if (!v) return '';
  let s = v.trim();
  const fromUrl = /instagram\.com\//i.test(s) ? usernameFromHref(s) : undefined;
  if (fromUrl) return fromUrl;
  s = s.replace(/^@+/, '').trim().toLowerCase();
  return s;
}

export const looksLikeUsername = (s: string) => /^@?[a-z0-9._]{1,30}$/i.test(s.trim());

/* ------------------------------------------------------------------ Shape A */

export interface StringListEntry {
  value?: string;
  href?: string;
  ts: Ts;
}

export function normalizeStringList(item: unknown): StringListEntry[] {
  if (!isObj(item) || !isArr(item.string_list_data)) return [];
  return item.string_list_data.filter(isObj).map((e) => ({
    value: str(e.value),
    href: str(e.href),
    ts: toMs(e.timestamp),
  }));
}

export interface StringMapEntry {
  value?: string;
  href?: string;
  ts: Ts;
}

export function normalizeStringMap(smd: unknown): Record<string, StringMapEntry> {
  const out: Record<string, StringMapEntry> = {};
  if (!isObj(smd)) return out;
  for (const [k, v] of Object.entries(smd)) {
    if (!isObj(v)) continue;
    out[fixMetaText(k)] = { value: str(v.value), href: str(v.href), ts: toMs(v.timestamp) };
  }
  return out;
}

/* ------------------------------------------------------------------ Shape B */

function isMediaList(v: unknown): v is MediaLike[] {
  return isArr(v) && v.length > 0 && v.every((m) => isObj(m) && typeof m.uri === 'string');
}

/**
 * Flattens a `label_values` array into `{ Label: value }`, recursing through nested `dict`s.
 *  - `{label, value}`            → string (falls back to href)
 *  - `{label, timestamp_value}`  → number (epoch seconds as exported)
 *  - `{label, vec: [{value}]}`   → string[] (or FlatRecord[] for vec of dicts)
 *  - `{label, dict: [{label,value}]}` → FlatRecord
 *  - `{title, dict: [{dict: [...], title}]}` → FlatRecord (one group) or FlatRecord[] (many groups)
 *  - `{label, media: [...]}`     → MediaLike[]
 *  - Hashtags groups             → string[]
 */
export function flattenLabelValues(entries: unknown): FlatRecord {
  const out: FlatRecord = {};
  if (!isArr(entries)) return out;
  for (const e of entries) {
    if (!isObj(e)) continue;
    const key = str(e.label) ?? str(e.title) ?? '';
    let val: FlatValue | undefined;
    if (isMediaList(e.media)) {
      val = e.media as unknown as MediaLike[];
    } else if (e.timestamp_value !== undefined) {
      val = typeof e.timestamp_value === 'number' ? e.timestamp_value : (str(e.timestamp_value) ?? '');
    } else if (isArr(e.vec)) {
      val = e.vec.map((v): FlatValue => {
        if (isObj(v)) {
          if (v.value !== undefined) return str(v.value) ?? '';
          if (v.timestamp_value !== undefined) return Number(v.timestamp_value) || 0;
          if (isArr(v.dict)) return flattenLabelValues(v.dict);
        }
        return str(v) ?? '';
      });
    } else if (isArr(e.dict)) {
      const inner = e.dict;
      const grouped = inner.length > 0 && inner.every((g) => isObj(g) && isArr(g.dict));
      if (grouped) {
        const groups = inner.map((g) => flattenLabelValues((g as JsonObject).dict));
        if (/hashtag/i.test(key)) {
          val = groups
            .map((g) => str(g.Name) ?? Object.values(g).find((x) => typeof x === 'string'))
            .filter((x): x is string => !!x);
        } else {
          val = groups.length === 1 ? groups[0] : groups;
        }
      } else {
        val = flattenLabelValues(inner);
      }
    } else {
      const v = str(e.value);
      val = v !== undefined && v !== '' ? v : (str(e.href) ?? v ?? '');
    }
    if (val === undefined) continue;
    let k = key;
    let n = 2;
    while (k in out) k = `${key} (${n++})`;
    out[k] = val;
  }
  return out;
}

/** Turns label_values into display rows (for generic "facts" sections). */
export function labelValuesToRows(entries: unknown, prefix = ''): KVRow[] {
  const rows: KVRow[] = [];
  if (!isArr(entries)) return rows;
  for (const e of entries) {
    if (!isObj(e)) continue;
    const label = prefix + (str(e.label) ?? str(e.title) ?? '');
    if (e.timestamp_value !== undefined) {
      const ts = toMs(e.timestamp_value);
      rows.push({ label, value: ts ? '' : String(e.timestamp_value ?? ''), ...(ts ? { ts } : {}) });
    } else if (isArr(e.vec)) {
      const vals = e.vec.map((v) => (isObj(v) ? (str(v.value) ?? '') : (str(v) ?? ''))).filter(Boolean);
      const dicts = e.vec.filter((v) => isObj(v) && isArr(v.dict));
      if (vals.length) rows.push({ label, value: vals.join(', ') });
      dicts.forEach((d, i) =>
        rows.push(...labelValuesToRows((d as JsonObject).dict, `${label}${dicts.length > 1 ? ` #${i + 1}` : ''} › `)),
      );
      if (!vals.length && !dicts.length) rows.push({ label, value: '—' });
    } else if (isArr(e.dict)) {
      const inner = e.dict;
      if (inner.every((g) => isObj(g) && isArr(g.dict))) {
        inner.forEach((g) => rows.push(...labelValuesToRows((g as JsonObject).dict, label ? `${label} › ` : '')));
      } else {
        rows.push(...labelValuesToRows(inner, label ? `${label} › ` : ''));
      }
      if (!inner.length) rows.push({ label, value: '—' });
    } else if (isMediaList(e.media)) {
      rows.push({ label, value: `${e.media.length} media item(s)` });
    } else {
      const v = str(e.value) ?? str(e.href) ?? '';
      rows.push({ label, value: v });
    }
  }
  return rows.map(classifySensitive);
}

const IPV4 = /\b\d{1,3}(?:\.\d{1,3}){3}\b/;
const IPV6 = /\b(?:[a-f0-9]{1,4}:){3,7}[a-f0-9]{1,4}\b/i;
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const PHONE = /^\+?[\d\s()-]{7,}$/;

export function classifySensitive(row: KVRow): KVRow {
  const l = row.label.toLowerCase();
  const v = row.value;
  let s: KVRow['sensitive'];
  if (/\bip\b|ip address/.test(l) || IPV4.test(v) || IPV6.test(v)) s = 'ip';
  else if (/latitude|longitude|coordinates/.test(l)) s = 'coords';
  else if (/e-?mail/.test(l) || EMAIL.test(v)) s = 'email';
  else if (/phone|contact information|mobile/.test(l) || PHONE.test(v.trim())) s = 'phone';
  else if (/postal|address|cookie|device id|surname|first name|transfer id/.test(l)) s = 'generic';
  return s ? { ...row, sensitive: s } : row;
}

/* --------------------------------------------------------- person heuristics */

export interface PersonLike {
  username?: string;
  name?: string;
  url?: string;
}

function personFromFlat(v: FlatValue | undefined): PersonLike | undefined {
  if (v === undefined) return undefined;
  const rec = Array.isArray(v) ? (v.find((x) => typeof x === 'object' && !Array.isArray(x)) as FlatRecord | undefined) : v;
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return undefined;
  const r = rec as FlatRecord;
  const url = str(r.URL) ?? str(r.Url);
  const username = normalizeUsername(str(r.Username) ?? usernameFromHref(url));
  const name = str(r.Name);
  if (!username && !name) return undefined;
  return { username: username || undefined, name: name || undefined, url: url || undefined };
}

/** Finds an Owner-like person: English label first, then a structural heuristic (localized exports). */
export function findOwner(flat: FlatRecord, labels: string[] = ['Owner', 'Media Owner', 'Author']): PersonLike | undefined {
  for (const l of labels) {
    const v = flat[l];
    if (typeof v === 'string' && v) return { username: normalizeUsername(v) };
    const p = personFromFlat(v);
    if (p) return p;
  }
  // Heuristic: a nested record that has an instagram.com URL and/or a username-like string.
  for (const [k, v] of Object.entries(flat)) {
    if (/brand|partner/i.test(k)) continue;
    if (typeof v === 'object' && !Array.isArray(v)) {
      const vals = Object.values(v).filter((x): x is string => typeof x === 'string');
      const url = vals.find((x) => /instagram\.com\//.test(x));
      const uname = vals.find((x) => looksLikeUsername(x) && !/\s/.test(x));
      if (url || uname) {
        const name = vals.find((x) => x !== url && x !== uname && x.length > 0);
        return { username: normalizeUsername(uname ?? usernameFromHref(url)), name, url };
      }
    }
  }
  return undefined;
}

export function hashtagsFrom(flat: FlatRecord): string[] | undefined {
  const v = flat.Hashtags ?? Object.entries(flat).find(([k]) => /hashtag/i.test(k))?.[1];
  if (!Array.isArray(v)) return typeof v === 'string' && v ? [v.toLowerCase()] : undefined;
  const tags = v
    .map((x) => (typeof x === 'string' ? x : typeof x === 'object' && !Array.isArray(x) ? str((x as FlatRecord).Name) : undefined))
    .filter((x): x is string => !!x)
    .map((t) => (t.startsWith('#') ? t : `#${t}`).toLowerCase());
  return tags.length ? tags : undefined;
}

/* --------------------------------------------------------- unified record */

export interface UnifiedRecord {
  ts: Ts;
  title?: string;
  flat: FlatRecord;
  smd: Record<string, StringMapEntry>;
  sld: StringListEntry[];
  media: MediaLike[];
  raw: JsonObject;
}

export function normalizeRecord(item: unknown): UnifiedRecord | null {
  if (!isObj(item)) return null;
  const flat = flattenLabelValues(item.label_values);
  const smd = normalizeStringMap(item.string_map_data);
  const sld = normalizeStringList(item);
  const media = isMediaList(item.media) ? (item.media as unknown as MediaLike[]) : [];
  const ts =
    toMs(item.timestamp) ??
    toMs(item.creation_timestamp) ??
    sld.find((e) => e.ts)?.ts ??
    smd.Time?.ts ??
    Object.values(smd).find((e) => e.ts)?.ts ??
    null;
  return { ts, title: str(item.title) || undefined, flat, smd, sld, media, raw: item };
}

/** Extracts a person (username/name/date) from any connection-like record of either shape. */
export function personFromRecord(item: unknown): { username: string; name?: string; ts: Ts; href?: string } | null {
  const r = normalizeRecord(item);
  if (!r) return null;
  const first = r.sld[0];
  const url = str(r.flat.URL) ?? first?.href;
  const username = normalizeUsername(
    str(r.flat.Username) ||
      first?.value ||
      (r.title && looksLikeUsername(r.title) ? r.title : undefined) ||
      usernameFromHref(url) ||
      r.smd.Username?.value,
  );
  if (!username) return null;
  const nameRaw = str(r.flat.Name) ?? r.smd.Name?.value;
  return {
    username,
    ...(nameRaw ? { name: nameRaw } : {}),
    ts: first?.ts ?? r.ts,
    ...(url ? { href: url } : {}),
  };
}

/** Unwraps a top-level container: arrays stay, `{ some_key: [...] }` → the inner array, single records → [record]. */
export function unwrapList(json: unknown): unknown[] {
  if (isArr(json)) return json;
  if (!isObj(json)) return [];
  if ('label_values' in json || 'string_map_data' in json || 'string_list_data' in json) return [json];
  for (const [k, v] of Object.entries(json)) {
    if (k === 'media' || k === 'label_values') continue;
    if (isArr(v) && (v.length === 0 || isObj(v[0]))) return v;
  }
  return [json];
}

export function mediaKind(uri: string): MediaRef['kind'] {
  const ext = uri.split('?')[0].split('.').pop()?.toLowerCase() ?? '';
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'avif'].includes(ext)) return 'image';
  if (['mp4', 'mov', 'webm', 'm4v'].includes(ext)) return 'video';
  if (['ogg', 'mp3', 'm4a', 'aac', 'wav', 'opus'].includes(ext)) return 'audio';
  return 'other';
}

export function toMediaRef(m: MediaLike, fallbackTs: Ts = null): MediaRef {
  return {
    uri: m.uri,
    ts: toMs(m.creation_timestamp) ?? fallbackTs,
    ...(m.title ? { caption: m.title } : {}),
    kind: mediaKind(m.uri),
  };
}

export const num = (v: unknown): number | undefined => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number.parseFloat(v) : Number.NaN;
  return Number.isFinite(n) ? n : undefined;
};

export const byTs = <T extends { ts: Ts }>(a: T, b: T) => (a.ts ?? 0) - (b.ts ?? 0);
