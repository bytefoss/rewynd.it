/**
 * Domain parsers. Each takes parsed (already text-fixed) JSON and writes into the ExportData model.
 * Every parser is defensive: unexpected shapes yield empty results, never exceptions that escape.
 */
import type {
  CommentItem,
  ExportData,
  KVRow,
  KVSection,
  LikedItem,
  LoginEvent,
  Message,
  OwnPost,
  StoryItem,
  Thread,
  UserRef,
} from '../model';
import type { ParserId } from './aliases';
import {
  type FlatRecord,
  type JsonObject,
  type MediaLike,
  classifySensitive,
  findOwner,
  flattenLabelValues,
  hashtagsFrom,
  isArr,
  isObj,
  labelValuesToRows,
  mediaKind,
  normalizeRecord,
  normalizeStringMap,
  normalizeUsername,
  num,
  personFromRecord,
  str,
  toMediaRef,
  toMs,
  unwrapList,
} from './normalize';

export type ParseFn = (json: unknown, d: ExportData, path: string) => number;

/* ----------------------------------------------------------------- helpers */

function people(json: unknown): UserRef[] {
  const out: UserRef[] = [];
  for (const item of unwrapList(json)) {
    const p = personFromRecord(item);
    if (p) out.push(p);
  }
  return out;
}

function likedItem(item: unknown): LikedItem | null {
  const r = normalizeRecord(item);
  if (!r) return null;
  const owner = findOwner(r.flat) ?? (r.title ? { username: normalizeUsername(r.title) } : undefined);
  const smdOwner = r.smd['Media Owner']?.value ?? r.smd.Author?.value;
  const url = str(r.flat.URL) ?? r.sld[0]?.href ?? r.smd.URL?.href;
  const brand = findOwner(r.flat, ['Brand partner']);
  const out: LikedItem = { ts: r.ts };
  const username = owner?.username || (smdOwner ? normalizeUsername(smdOwner) : undefined);
  if (username) out.owner = username;
  if (owner?.name) out.ownerName = owner.name;
  if (url) out.url = url;
  const tags = hashtagsFrom(r.flat);
  if (tags) out.hashtags = tags;
  if (brand?.username || brand?.name) out.brandPartner = brand.username || brand.name;
  const caption = str(r.flat.Caption) || str(r.flat.Title);
  if (caption) out.caption = caption;
  const emoji = str(r.flat.Emoji) ?? r.sld[0]?.value;
  if (emoji && str(r.flat.Emoji)) out.emoji = emoji;
  // A record with no time, owner or link carries no information: skip it.
  if (out.ts == null && !out.owner && !out.url && !out.caption) return null;
  return out;
}

function likedList(json: unknown): LikedItem[] {
  const out: LikedItem[] = [];
  for (const it of unwrapList(json)) {
    const l = likedItem(it);
    if (l) out.push(l);
  }
  return out.sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0));
}

const prettyName = (path: string) =>
  path
    .split('/')
    .pop()!
    .replace(/\.json$/i, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

function smdRows(smd: Record<string, { value?: string; href?: string; ts: number | null }>): KVRow[] {
  return Object.entries(smd).map(([label, e]) =>
    classifySensitive({ label, value: e.value || e.href || '', ...(e.ts ? { ts: e.ts } : {}) }),
  );
}

/** Generic "facts" section(s) for any record list (used for long-tail files). */
export function genericSections(json: unknown, path: string, maxRecords = 200): KVSection[] {
  const list = unwrapList(json);
  const base = prettyName(path);
  const sections: KVSection[] = [];
  list.slice(0, maxRecords).forEach((item, i) => {
    const r = normalizeRecord(item);
    if (!r) return;
    const rows = [
      ...labelValuesToRows(r.raw.label_values),
      ...smdRows(r.smd),
      ...r.sld.map((e) => classifySensitive({ label: r.title ?? 'Value', value: e.value ?? e.href ?? '', ...(e.ts ? { ts: e.ts } : {}) })),
    ].filter((row) => row.label || row.value);
    if (!rows.length && !r.ts) return;
    sections.push({
      id: `${path}#${i}`,
      title: list.length > 1 ? `${base} — ${r.title || `#${i + 1}`}` : r.title || base,
      rows,
      ts: r.ts,
    });
  });
  if (list.length > maxRecords) {
    sections.push({
      id: `${path}#more`,
      title: `${base} — summary`,
      rows: [{ label: 'Records not shown', value: String(list.length - maxRecords) }],
    });
  }
  return sections;
}

/* ------------------------------------------------------------------ media */

function postFromMediaItem(item: unknown, idx: number, prefix: string): OwnPost | null {
  if (!isObj(item)) return null;
  const mediaList = (isArr(item.media) ? item.media : [item]).filter(
    (m): m is JsonObject => isObj(m) && typeof m.uri === 'string',
  ) as unknown as MediaLike[];
  if (!mediaList.length) return null;
  const ts = toMs(item.creation_timestamp) ?? toMs(mediaList[0].creation_timestamp);
  const caption = str(item.title) || str(mediaList[0].title) || undefined;
  return {
    id: `${prefix}-${idx}`,
    ts,
    ...(caption ? { caption } : {}),
    media: mediaList.map((m) => toMediaRef(m, ts)),
  };
}

function postFromRecordB(item: unknown, idx: number, prefix: string): OwnPost | null {
  const r = normalizeRecord(item);
  if (!r) return null;
  const f = r.flat;
  const mediaVal = (Object.values(f).find((v) => Array.isArray(v) && v.length && typeof v[0] === 'object' && 'uri' in (v[0] as object)) ??
    r.media) as MediaLike[];
  const created = typeof f['Creation time'] === 'number' ? toMs(f['Creation time']) : null;
  const ts = created ?? r.ts ?? (mediaVal[0] ? toMs(mediaVal[0].creation_timestamp) : null);
  const caption = str(f.Caption) || str(f.Title) || str(f.Text) || mediaVal[0]?.title || undefined;
  const lat = num(f.Latitude);
  const lng = num(f.Longitude);
  const device = str(f['Device name']);
  const place = typeof f.Place === 'string' ? f.Place : undefined;
  const tags = hashtagsFrom(f);
  return {
    id: `${prefix}-${idx}`,
    ts,
    ...(caption ? { caption } : {}),
    media: (mediaVal ?? []).map((m) => toMediaRef(m, ts)),
    ...(lat !== undefined && lat !== 0 ? { lat } : {}),
    ...(lng !== undefined && lng !== 0 ? { lng } : {}),
    ...(device ? { device } : {}),
    ...(place ? { place } : {}),
    ...(tags ? { hashtags: tags } : {}),
  };
}

function storyItems(json: unknown): StoryItem[] {
  const out: StoryItem[] = [];
  for (const it of unwrapList(json)) {
    if (isObj(it) && typeof it.uri === 'string') {
      const caption = str(it.title);
      out.push({ ts: toMs(it.creation_timestamp), uri: it.uri, ...(caption ? { caption } : {}), kind: mediaKind(it.uri) });
    } else {
      const p = postFromRecordB(it, out.length, 's');
      p?.media.forEach((m) => out.push({ ts: m.ts ?? p.ts, uri: m.uri, ...(p.caption ? { caption: p.caption } : {}), kind: m.kind }));
    }
  }
  return out.sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0));
}

/* --------------------------------------------------------------- messages */

export interface RawThreadPart {
  folder: string;
  isRequest: boolean;
  json: unknown;
}

function mediaUris(v: unknown): string[] | undefined {
  if (!isArr(v)) return undefined;
  const out = v.filter(isObj).map((x) => str(x.uri)).filter((x): x is string => !!x);
  return out.length ? out : undefined;
}

export function parseMessage(m: unknown): Message | null {
  if (!isObj(m)) return null;
  const ts = toMs(m.timestamp_ms);
  const sender = str(m.sender_name);
  if (!ts || sender === undefined) return null;
  const msg: Message = { ts, sender };
  const text = str(m.content);
  if (text) msg.text = text;
  if (isObj(m.share)) {
    const s = m.share;
    const share = {
      ...(str(s.link) ? { link: str(s.link) } : {}),
      ...(str(s.share_text) ? { text: str(s.share_text) } : {}),
      ...(str(s.original_content_owner) || str(s.profile_share_username)
        ? { owner: normalizeUsername(str(s.original_content_owner) || str(s.profile_share_username)) }
        : {}),
    };
    if (Object.keys(share).length) msg.share = share;
  }
  if (isArr(m.reactions)) {
    const r = m.reactions
      .filter(isObj)
      .map((x) => ({ reaction: str(x.reaction) ?? '', actor: str(x.actor) ?? '' }))
      .filter((x) => x.reaction);
    if (r.length) msg.reactions = r;
  }
  const photos = mediaUris(m.photos);
  if (photos) msg.photos = photos;
  const videos = mediaUris(m.videos);
  if (videos) msg.videos = videos;
  const audio = mediaUris(m.audio_files);
  if (audio) msg.audio = audio;
  const gifs = mediaUris(m.gifs);
  if (gifs) msg.gifs = gifs;
  const files = mediaUris(m.files);
  if (files) msg.files = files;
  if (m.is_unsent === true) msg.unsent = true;
  return msg;
}

/** Merges all message_N.json parts of each thread folder and sorts messages oldest → newest. */
export function mergeThreads(parts: RawThreadPart[]): Thread[] {
  const byFolder = new Map<string, { isRequest: boolean; jsons: unknown[] }>();
  for (const p of parts) {
    const e = byFolder.get(p.folder) ?? { isRequest: p.isRequest, jsons: [] };
    e.jsons.push(p.json);
    byFolder.set(p.folder, e);
  }
  const threads: Thread[] = [];
  for (const [folder, { isRequest, jsons }] of byFolder) {
    const participants = new Set<string>();
    let title = '';
    let still = true;
    const messages: Message[] = [];
    const seen = new Set<string>();
    for (const j of jsons) {
      if (!isObj(j)) continue;
      if (isArr(j.participants)) j.participants.filter(isObj).forEach((p) => str(p.name) && participants.add(str(p.name)!));
      if (!title && str(j.title)) title = str(j.title)!;
      if (j.is_still_participant === false) still = false;
      if (isArr(j.messages)) {
        for (const raw of j.messages) {
          const m = parseMessage(raw);
          if (!m) continue;
          const key = `${m.ts}|${m.sender}|${m.text ?? ''}|${m.share?.link ?? ''}|${m.photos?.[0] ?? ''}${m.audio?.[0] ?? ''}`;
          if (seen.has(key)) continue;
          seen.add(key);
          messages.push(m);
        }
      }
    }
    messages.sort((a, b) => a.ts - b.ts);
    const plist = [...participants];
    threads.push({
      id: folder.split('/').pop() ?? folder,
      title: title || plist.join(', ') || folder,
      participants: plist,
      isGroup: plist.length > 2,
      isRequest,
      stillParticipant: still,
      messages,
    });
  }
  return threads.sort((a, b) => (b.messages.at(-1)?.ts ?? 0) - (a.messages.at(-1)?.ts ?? 0));
}

/**
 * Works out which participant is "me": the participant present in (nearly) every thread,
 * cross-checked against the profile name.
 */
export function detectMe(threads: Thread[], profileName?: string | null): string | null {
  if (!threads.length) return profileName ?? null;
  const counts = new Map<string, number>();
  for (const t of threads) for (const p of new Set(t.participants)) counts.set(p, (counts.get(p) ?? 0) + 1);
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (profileName) {
    const pc = counts.get(profileName) ?? 0;
    if (pc >= threads.length * 0.5 && pc >= (ranked[0]?.[1] ?? 0) * 0.8) return profileName;
  }
  const top = ranked[0];
  if (!top) return profileName ?? null;
  // Tie with a single thread: fall back to the most frequent sender overall.
  if (threads.length === 1 || (ranked[1] && ranked[1][1] === top[1])) {
    if (profileName && counts.has(profileName)) return profileName;
    const senders = new Map<string, number>();
    for (const t of threads) for (const m of t.messages) senders.set(m.sender, (senders.get(m.sender) ?? 0) + 1);
    const tied = ranked.filter((r) => r[1] === top[1]).map((r) => r[0]);
    tied.sort((a, b) => (senders.get(b) ?? 0) - (senders.get(a) ?? 0));
    return tied[0];
  }
  return top[0];
}

/* ------------------------------------------------------------ parser table */

const setList =
  (key: keyof ExportData['connections']): ParseFn =>
  (json, d) => {
    const list = people(json);
    d.connections[key].push(...list);
    return list.length;
  };

function loginEvents(json: unknown, kind: LoginEvent['kind']): LoginEvent[] {
  return unwrapList(json)
    .map((item): LoginEvent | null => {
      const r = normalizeRecord(item);
      if (!r) return null;
      const s = r.smd;
      const f = r.flat;
      const pick = (...keys: string[]) => {
        for (const k of keys) {
          const v = s[k]?.value ?? (typeof f[k] === 'string' ? (f[k] as string) : undefined);
          if (v) return v;
        }
        return undefined;
      };
      const ts =
        s.Time?.ts ??
        toMs(s.Time?.value) ??
        toMs(r.title) ??
        (typeof f['Last login'] === 'number' ? toMs(f['Last login']) : null) ??
        r.ts;
      const ev: LoginEvent = { ts, kind };
      const assign = (k: keyof LoginEvent, v: string | undefined) => {
        if (v) (ev as unknown as Record<string, string>)[k] = v;
      };
      assign('ip', pick('IP Address', 'IP address'));
      assign('port', pick('Port', 'Port number'));
      assign('userAgent', pick('User Agent', 'User agent'));
      assign('language', pick('Language Code', 'Language'));
      assign('cookie', pick('Cookie Name', 'Cookie'));
      assign('app', pick('App'));
      assign('appVersion', pick('App version'));
      assign('device', pick('Device ID', 'Device'));
      assign('type', pick('Type'));
      return ev;
    })
    .filter((x): x is LoginEvent => !!x);
}

export const PARSERS: Record<Exclude<ParserId, 'messageThread'>, ParseFn> = {
  followers: setList('followers'),
  following: setList('following'),
  pendingSent: setList('pendingSent'),
  recentRequests: setList('recentRequests'),
  received: setList('received'),
  recentlyUnfollowed: setList('recentlyUnfollowed'),
  removedSuggestions: setList('removedSuggestions'),
  closeFriends: setList('closeFriends'),
  blocked: setList('blocked'),
  restricted: setList('restricted'),
  hideStoryFrom: setList('hideStoryFrom'),

  contacts(json, d) {
    let n = 0;
    for (const item of unwrapList(json)) {
      const r = normalizeRecord(item);
      if (!r) continue;
      const s = r.smd;
      const name = [s['First Name']?.value ?? str(r.flat['First name']), s['Surname']?.value ?? s['Last Name']?.value]
        .filter(Boolean)
        .join(' ')
        .trim();
      const info = s['Contact Information']?.value ?? str(r.flat['Contact information']) ?? s['Phone Number']?.value ?? '';
      if (!name && !info) continue;
      d.contacts.push({ name, info });
      n++;
    }
    return n;
  },

  likedPosts(json, d) {
    const l = likedList(json);
    d.likes.posts.push(...l);
    return l.length;
  },
  likedComments(json, d) {
    const l = likedList(json);
    d.likes.comments.push(...l);
    return l.length;
  },
  comments(json, d, path) {
    const kind: CommentItem['kind'] = /hype|story/.test(path) ? 'story' : /reel/.test(path) ? 'reel' : 'post';
    let n = 0;
    for (const item of unwrapList(json)) {
      const r = normalizeRecord(item);
      if (!r) continue;
      const text = r.smd.Comment?.value ?? str(r.flat.Comment) ?? '';
      const ownerRaw = r.smd['Media Owner']?.value ?? str(r.flat['Media Owner']) ?? findOwner(r.flat)?.username;
      const ts = r.smd.Time?.ts ?? (typeof r.flat.Time === 'number' ? toMs(r.flat.Time) : null) ?? r.ts;
      if (!text && !ts) continue;
      d.comments.push({ ts, text, ...(ownerRaw ? { owner: normalizeUsername(ownerRaw) } : {}), kind });
      n++;
    }
    return n;
  },
  storiesViewed(json, d) {
    const l = likedList(json);
    d.stories.viewed.push(...l);
    return l.length;
  },
  storyLikes(json, d) {
    const l = likedList(json);
    d.stories.likes.push(...l);
    return l.length;
  },
  emojiReactions(json, d) {
    const l = likedList(json);
    d.stories.emojiReactions.push(...l);
    return l.length;
  },
  polls(json, d) {
    const items = unwrapList(json);
    let n = 0;
    for (const it of items) {
      const l = likedItem(it);
      if (!l) continue;
      const r = normalizeRecord(it);
      const q = r ? str(r.flat.Question) : undefined;
      d.stories.polls.push({ ...l, ...(q ? { question: q } : {}) });
      n++;
    }
    return n;
  },
  postsMedia(json, d) {
    const list = unwrapList(json);
    let n = 0;
    list.forEach((it, i) => {
      const p = postFromMediaItem(it, d.content.posts.length + i, 'post');
      if (p) {
        d.content.posts.push(p);
        n++;
      }
    });
    return n;
  },
  postsMeta(json, d) {
    // Metadata (location, device…) keyed by media uri; merged into posts after all files are read.
    const list = unwrapList(json);
    const meta = list.map((it, i) => postFromRecordB(it, i, 'meta')).filter((p): p is OwnPost => !!p);
    (d as ExportData & { __postsMeta?: OwnPost[] }).__postsMeta = meta;
    return meta.length;
  },
  stories(json, d) {
    const s = storyItems(json);
    d.content.stories.push(...s);
    return s.length;
  },
  otherContent(json, d) {
    const l = unwrapList(json)
      .map((it, i) => postFromRecordB(it, i, 'other') ?? postFromMediaItem(it, i, 'other'))
      .filter((p): p is OwnPost => !!p);
    d.content.other.push(...l);
    return l.length;
  },
  reposts(json, d) {
    const l = unwrapList(json)
      .map((it, i) => postFromRecordB(it, i, 'repost'))
      .filter((p): p is OwnPost => !!p);
    d.content.reposts.push(...l);
    return l.length;
  },
  deleted(json, d) {
    const l = unwrapList(json)
      .map((it, i) => postFromRecordB(it, i, 'deleted') ?? postFromMediaItem(it, i, 'deleted'))
      .filter((p): p is OwnPost => !!p);
    d.content.deleted.push(...l);
    return l.length;
  },
  profilePhotos(json, d) {
    const s = storyItems(json);
    d.content.profilePhotos.push(...s);
    return s.length;
  },
  instants(json, d) {
    const l = unwrapList(json)
      .map((it, i) => postFromRecordB(it, i, 'instant'))
      .filter((p): p is OwnPost => !!p);
    d.content.instants.push(...l);
    return l.length;
  },
  savedPosts(json, d) {
    const l = likedList(json);
    d.saved.posts.push(...l);
    return l.length;
  },
  savedMusic(json, d) {
    let n = 0;
    for (const it of unwrapList(json)) {
      const r = normalizeRecord(it);
      if (!r) continue;
      const title = str(r.flat.Title) ?? r.smd.Title?.value ?? r.title ?? '';
      if (!title) continue;
      const artist = str(r.flat.Artist) ?? r.smd.Artist?.value;
      d.saved.music.push({ ts: r.ts, title, ...(artist ? { artist } : {}) });
      n++;
    }
    return n;
  },
  threadsViewed(json, d) {
    const l = likedList(json);
    d.threads.viewed.push(...l);
    return l.length;
  },
  links(json, d) {
    let n = 0;
    for (const it of unwrapList(json)) {
      const r = normalizeRecord(it);
      if (!r) continue;
      const f = r.flat;
      const url =
        str(f['Website link that you visited']) ??
        (Object.entries(f).find(([k, v]) => /link|url/i.test(k) && typeof v === 'string')?.[1] as string | undefined);
      if (!url) continue;
      const title = str(f['Title of website page that you visited']);
      const start = f['Website session start time'];
      d.links.push({ ts: (typeof start === 'number' ? toMs(start) : null) ?? r.ts, url, ...(title ? { title } : {}) });
      n++;
    }
    d.links.sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0));
    return n;
  },
  aiConversations(json, d, path) {
    const s = genericSections(json, path);
    d.messages.ai.push(...s);
    return s.length;
  },
  personal(json, d) {
    const item = unwrapList(json)[0];
    if (!isObj(item)) return 0;
    const r = normalizeRecord(item);
    if (!r) return 0;
    const s = r.smd;
    const f = r.flat;
    const val = (k: string) => s[k]?.value || (typeof f[k] === 'string' ? (f[k] as string) : undefined) || undefined;
    const mmd = isObj(item.media_map_data) ? item.media_map_data : {};
    const photo = isObj(mmd['Profile Photo']) ? str(mmd['Profile Photo'].uri) : undefined;
    const username = normalizeUsername(val('Username'));
    const priv = val('Private Account');
    d.profile = {
      ...(d.profile ?? {}),
      username: username || d.profile?.username || '',
      ...(val('Name') ? { name: val('Name') } : {}),
      ...(val('Bio') ? { bio: val('Bio') } : {}),
      ...(val('Gender') ? { gender: val('Gender') } : {}),
      ...(val('Date of birth') ? { dateOfBirth: val('Date of birth') } : {}),
      ...(val('Website') ? { website: val('Website') } : {}),
      ...(priv ? { isPrivate: /true|yes|private/i.test(priv) } : {}),
      ...(photo ? { photoUri: photo } : {}),
    };
    return 1;
  },
  profileChanges(json, d) {
    let n = 0;
    for (const it of unwrapList(json)) {
      const r = normalizeRecord(it);
      if (!r) continue;
      const s = r.smd;
      d.security.profileChanges.push({
        ts: s['Change date']?.ts ?? r.ts,
        field: s.Changed?.value ?? r.title ?? 'Change',
        ...(s['Previous value']?.value ? { previous: s['Previous value'].value } : {}),
        ...(s['New value']?.value ? { next: s['New value'].value } : {}),
      });
      n++;
    }
    return n;
  },
  signup(json, d) {
    const item = unwrapList(json)[0];
    const r = normalizeRecord(item);
    if (!r) return 0;
    const rows = [...smdRows(r.smd), ...labelValuesToRows(r.raw.label_values)];
    d.security.signup = rows;
    const ts = r.smd.Time?.ts ?? toMs(r.smd.Time?.value) ?? r.ts;
    if (ts) d.profile = { ...(d.profile ?? { username: '' }), signupTs: ts };
    return rows.length;
  },
  loginActivity(json, d) {
    const e = loginEvents(json, 'login');
    d.security.events.push(...e);
    return e.length;
  },
  logoutActivity(json, d) {
    const e = loginEvents(json, 'logout');
    d.security.events.push(...e);
    return e.length;
  },
  profileActivity(json, d) {
    const e = loginEvents(json, 'activity');
    d.security.events.push(...e);
    return e.length;
  },
  privacyChanges(json, d) {
    let n = 0;
    for (const it of unwrapList(json)) {
      const r = normalizeRecord(it);
      if (!r) continue;
      d.security.privacyChanges.push({ ts: r.ts, title: r.title ?? str(r.flat.Type) ?? 'Privacy changed' });
      n++;
    }
    return n;
  },
  lastKnownLocation(json, d) {
    const r = normalizeRecord(unwrapList(json)[0]);
    if (!r) return 0;
    d.security.lastKnownLocation = [...smdRows(r.smd), ...labelValuesToRows(r.raw.label_values)];
    return d.security.lastKnownLocation.length;
  },
  advertisers(json, d) {
    let n = 0;
    for (const it of unwrapList(json)) {
      if (!isObj(it)) continue;
      const lv = isArr(it.label_values) ? it.label_values : [];
      for (const e of lv) {
        if (!isObj(e) || !isArr(e.vec)) continue;
        const names = e.vec.map((v) => (isObj(v) ? str(v.value) : str(v))).filter((x): x is string => !!x);
        d.ads.advertisers.push({ category: str(e.label) ?? 'Advertisers', names });
        n += names.length;
      }
      // Older shape: ig_custom_audiences_all_types: [{advertiser_name, has_data_file_custom_audience…}]
      if (!lv.length) {
        const list = unwrapList(it);
        const names = list.map((x) => (isObj(x) ? str(x.advertiser_name) : undefined)).filter((x): x is string => !!x);
        if (names.length) {
          d.ads.advertisers.push({ category: 'Advertisers using your activity or information', names });
          n += names.length;
        }
      }
    }
    return n;
  },
  otherCategories(json, d) {
    let n = 0;
    for (const it of unwrapList(json)) {
      const r = normalizeRecord(it);
      if (!r) continue;
      for (const v of Object.values(r.flat)) {
        if (Array.isArray(v)) {
          const s = v.filter((x): x is string => typeof x === 'string');
          d.ads.categories.push(...s);
          n += s.length;
        }
      }
    }
    return n;
  },
  adPreferences(json, d, path) {
    const s = genericSections(json, path);
    d.ads.preferences.push(...s);
    return s.length;
  },
  postsViewed(json, d) {
    const l = likedList(json);
    d.ads.postsViewed.push(...l);
    return l.length;
  },
  videosWatched(json, d) {
    const l = likedList(json);
    d.ads.videosWatched.push(...l);
    return l.length;
  },
  offMeta(json, d) {
    let n = 0;
    for (const it of unwrapList(json)) {
      const r = normalizeRecord(it);
      if (!r) continue;
      const events: { type?: string; ts: number | null }[] = [];
      for (const v of Object.values(r.flat)) {
        if (!Array.isArray(v)) continue;
        for (const ev of v) {
          if (typeof ev !== 'object' || Array.isArray(ev)) continue;
          const e = ev as FlatRecord;
          const type = Object.entries(e).find(([k, x]) => /type|event/i.test(k) && typeof x === 'string')?.[1] as string | undefined;
          const tsv = Object.entries(e).find(([k]) => /time|date/i.test(k))?.[1];
          events.push({ ...(type ? { type } : {}), ts: toMs(tsv) });
        }
      }
      const name = r.title ?? str(r.flat.Name) ?? str(r.flat.App) ?? 'Unknown';
      d.ads.offMeta.push({ name, events });
      n++;
    }
    return n;
  },
  locationsOfInterest(json, d) {
    for (const it of unwrapList(json)) {
      const r = normalizeRecord(it);
      if (!r) continue;
      for (const [k, v] of Object.entries(r.flat)) {
        if (/explanation/i.test(k)) continue;
        if (Array.isArray(v)) d.about.locationsOfInterest.push(...v.filter((x): x is string => typeof x === 'string'));
      }
    }
    return d.about.locationsOfInterest.length;
  },
  profileBasedIn(json, d) {
    for (const it of unwrapList(json)) {
      if (isObj(it)) d.about.profileBasedIn.push(...labelValuesToRows(it.label_values), ...smdRows(normalizeStringMap(it.string_map_data)));
    }
    return d.about.profileBasedIn.length;
  },
  consents(json, d, path) {
    const s = genericSections(json, path);
    d.about.consents.push(...s);
    return s.length;
  },
  seeLess(json, d) {
    for (const it of unwrapList(json)) {
      const r = normalizeRecord(it);
      if (!r) continue;
      const topics = r.flat.Topics;
      if (Array.isArray(topics)) d.about.seeLess.push(...topics.filter((x): x is string => typeof x === 'string'));
      else if (typeof topics === 'string' && topics) d.about.seeLess.push(topics);
    }
    return d.about.seeLess.length;
  },
  downloadRequests(json, d, path) {
    const s = genericSections(json, path);
    d.about.downloadRequests.push(...s);
    return s.length;
  },
};

/** Merges posts.json metadata (location, device, place) into posts_N.json entries by media uri. */
export function mergePostMeta(d: ExportData) {
  const meta = (d as ExportData & { __postsMeta?: OwnPost[] }).__postsMeta;
  delete (d as ExportData & { __postsMeta?: OwnPost[] }).__postsMeta;
  if (!meta?.length) return;
  if (!d.content.posts.length) {
    d.content.posts = meta.map((m, i) => ({ ...m, id: `post-${i}` }));
    return;
  }
  const byUri = new Map<string, OwnPost>();
  for (const m of meta) for (const x of m.media) byUri.set(x.uri, m);
  for (const p of d.content.posts) {
    const m = p.media.map((x) => byUri.get(x.uri)).find(Boolean);
    if (!m) continue;
    if (m.lat !== undefined) p.lat = m.lat;
    if (m.lng !== undefined) p.lng = m.lng;
    if (m.device) p.device = m.device;
    if (m.place) p.place = m.place;
    if (m.hashtags) p.hashtags = m.hashtags;
    if (!p.caption && m.caption) p.caption = m.caption;
  }
}

export { flattenLabelValues };
