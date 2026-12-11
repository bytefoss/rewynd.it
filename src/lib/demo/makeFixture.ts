/**
 * Generates a fully SYNTHETIC Instagram export ZIP (no real people or content).
 * Covers both record shapes, Meta's mojibake text encoding (incl. Malayalam + emoji),
 * a multi-part followers file, and a multi-part message thread.
 * Used by the "Try with demo data" button, unit tests and the Playwright smoke test.
 */
import { strToU8, zipSync, zlibSync } from 'fflate';

/* --------------------------------------------------------------- utilities */

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Encodes a string the way Meta does: UTF-8 bytes written as Latin-1 code points. */
export function toMojibake(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let out = '';
  for (const b of bytes) out += String.fromCharCode(b);
  return out;
}

const ADJ = ['quiet', 'sunny', 'mellow', 'brisk', 'lucky', 'cosmic', 'velvet', 'amber', 'misty', 'urban', 'pixel', 'lunar', 'coral', 'nimble', 'rusty', 'polar'];
const NOUN = ['fox', 'otter', 'comet', 'maple', 'harbor', 'falcon', 'meadow', 'canvas', 'lantern', 'pebble', 'sparrow', 'tide', 'orbit', 'willow', 'ember', 'koala'];
const FIRST = ['Avery', 'Jordan', 'Riley', 'Casey', 'Morgan', 'Quinn', 'Skyler', 'Rowan', 'Emery', 'Sage', 'Reese', 'Finley', 'Harper', 'Kai', 'Noor', 'Ira'];
const LAST = ['Stone', 'Rivers', 'Hale', 'Brook', 'Vale', 'Frost', 'Lane', 'Marsh', 'Wilde', 'Grey', 'Shore', 'Reed'];
const TAGS = ['#travel', '#food', '#sunset', '#music', '#design', '#coffee', '#football', '#art', '#nature', '#photography', '#books', '#tech'];
const BRANDS = ['northwind_co', 'acme_studio', 'globex_store', 'initech_labs'];
const LINES = [
  'hey! how are you?',
  'did you see that reel 😂',
  'on my way',
  'haha same',
  'let’s catch up this weekend',
  'ok 👍',
  'that’s amazing 🔥🔥',
  'good night 🌙',
  'സുഖമാണോ? 😊',
  'നന്ദി! ❤️',
  'brb',
  'where are you?',
  'call me when free',
  'lol',
];

/** Minimal PNG encoder (solid gradient), so demo media renders without shipping binary assets. */
function makePng(w: number, h: number, hue: number): Uint8Array {
  const raw = new Uint8Array((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const t = (x + y) / (w + h);
      const [r, g, b] = hsl(hue + t * 60, 0.55, 0.45 + t * 0.2);
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = r;
      raw[o + 1] = g;
      raw[o + 2] = b;
    }
  }
  const chunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, data.length);
    out.set(strToU8(type), 4);
    out.set(data, 8);
    dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
    return out;
  };
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w);
  dv.setUint32(4, h);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlibSync(raw)), chunk('IEND', new Uint8Array())];
  const total = parts.reduce((s, p) => s + p.length, 0);
  const png = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    png.set(p, off);
    off += p.length;
  }
  return png;
}

let CRC_TABLE: Uint32Array | null = null;
function crc32(buf: Uint8Array) {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRC_TABLE[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function hsl(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

/** Tiny mono WAV beep (stands in for a voice note). */
function makeWav(seconds = 0.6, freq = 440): Uint8Array {
  const rate = 8000;
  const n = Math.floor(seconds * rate);
  const buf = new Uint8Array(44 + n * 2);
  const dv = new DataView(buf.buffer);
  const w = (o: number, s: string) => buf.set(strToU8(s), o);
  w(0, 'RIFF');
  dv.setUint32(4, 36 + n * 2, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true);
  dv.setUint32(28, rate * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  w(36, 'data');
  dv.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) dv.setInt16(44 + i * 2, Math.sin((2 * Math.PI * freq * i) / rate) * 8000 * Math.min(1, (n - i) / 800), true);
  return buf;
}

/* --------------------------------------------------------------- generator */

export interface DemoOptions {
  now?: number;
  seed?: number;
  root?: string;
}

export function makeDemoExport(opts: DemoOptions = {}): Uint8Array {
  const now = opts.now ?? Date.now();
  const r = rng(opts.seed ?? 7);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const nowS = Math.floor(now / 1000);
  const DAY = 86400;
  const span = 2 * 365 * DAY;
  const randTs = (maxAgo = span) => nowS - Math.floor(r() * maxAgo);
  // Bias towards evenings / late nights for a believable heatmap.
  const humanTs = (maxAgo = span) => {
    const t = randTs(maxAgo);
    const dayStart = t - (t % DAY);
    const hour = pick([9, 12, 13, 18, 19, 20, 21, 22, 22, 23, 23, 0, 1]);
    return dayStart + hour * 3600 + Math.floor(r() * 3600) - 19800; // shifted so local evenings dominate in IST-ish zones
  };

  const files: Record<string, Uint8Array> = {};
  const root = opts.root ?? 'instagram-demo_user-export';
  const put = (path: string, data: unknown) => (files[`${root}/${path}`] = strToU8(JSON.stringify(data)));
  const putBin = (path: string, data: Uint8Array) => (files[`${root}/${path}`] = data);

  // People
  const people: { username: string; name: string }[] = [];
  const used = new Set<string>();
  while (people.length < 260) {
    const u = `${pick(ADJ)}${pick(['.', '_', '', '__'])}${pick(NOUN)}${r() < 0.5 ? Math.floor(r() * 99) : ''}`;
    if (used.has(u)) continue;
    used.add(u);
    people.push({ username: u, name: `${pick(FIRST)} ${pick(LAST)}` });
  }
  const followers = people.slice(0, 200);
  const following = [...people.slice(0, 180), ...people.slice(200, 235)]; // 180 mutuals, 20 fans, 35 not-following-back

  const me = { username: 'demo_user', name: 'Demo User' };

  // Shape A followers, split into two parts; mix case/URL variants to exercise normalization.
  const followerRecord = (p: { username: string }, i: number) => ({
    title: '',
    media_list_data: [],
    string_list_data: [
      {
        href: `https://www.instagram.com/${p.username}`,
        value: i % 17 === 0 ? p.username.toUpperCase() : p.username,
        timestamp: randTs(),
      },
    ],
  });
  put('connections/followers_and_following/followers_1.json', followers.slice(0, 120).map(followerRecord));
  put('connections/followers_and_following/followers_2.json', followers.slice(120).map((p, i) => followerRecord(p, i + 120)));
  // Shape A following: username in title, href uses /_u/
  put('connections/followers_and_following/following.json', {
    relationships_following: following.map((p) => ({
      title: p.username,
      string_list_data: [{ href: `https://www.instagram.com/_u/${p.username}`, timestamp: randTs() }],
    })),
  });
  // Shape B lists
  const bPerson = (p: { username: string; name: string }) => ({
    timestamp: randTs(),
    media: [],
    label_values: [
      { label: 'URL', value: `https://www.instagram.com/${p.username}`, href: `https://www.instagram.com/${p.username}` },
      { label: 'Name', value: toMojibake(p.name) },
      { label: 'Username', value: p.username },
    ],
  });
  put('connections/followers_and_following/pending_follow_requests.json', people.slice(235, 245).map(bPerson));
  put("connections/followers_and_following/follow_requests_you've_received.json", people.slice(245, 250).map(bPerson));
  put('connections/followers_and_following/recently_unfollowed_profiles.json', people.slice(250, 256).map(bPerson));
  put('connections/followers_and_following/removed_suggestions.json', people.slice(256, 260).map(bPerson));
  put('connections/followers_and_following/close_friends.json', {
    relationships_close_friends: people.slice(0, 12).map((p) => ({ title: '', string_list_data: [{ href: `https://www.instagram.com/${p.username}`, value: p.username, timestamp: randTs() }] })),
  });

  put('connections/contacts/synced_contacts.json', {
    contacts_contact_info: Array.from({ length: 60 }, (_, i) => ({
      string_map_data: {
        'First Name': { href: '', value: toMojibake(i % 9 === 0 ? 'അമ്മ' : pick(FIRST)), timestamp: 0 },
        Surname: { href: '', value: pick(LAST), timestamp: 0 },
        'Contact Information': { href: '', value: `${pick(['+1', '+44', '+91', '+91', '+91', '+61'])}55501${String(1000 + i).slice(-4)}`, timestamp: 0 },
      },
    })),
  });

  // Profile
  put('personal_information/personal_information/personal_information.json', {
    profile_user: [
      {
        title: '',
        media_map_data: { 'Profile Photo': { uri: 'media/profile/202401/profile.png', creation_timestamp: nowS - span, title: '' } },
        string_map_data: {
          Username: { href: '', value: me.username, timestamp: 0 },
          Name: { href: '', value: me.name, timestamp: 0 },
          Bio: { href: '', value: toMojibake('Synthetic demo account ✨ | ഡെമോ'), timestamp: 0 },
          Gender: { href: '', value: 'Prefer not to say', timestamp: 0 },
          'Private Account': { href: '', value: 'False', timestamp: 0 },
          Website: { href: '', value: 'https://example.com', timestamp: 0 },
        },
      },
    ],
  });
  putBin('media/profile/202401/profile.png', makePng(96, 96, 170));
  put('security_and_login_information/login_and_profile_creation/signup_details.json', {
    account_history_registration_info: [
      {
        title: '',
        media_map_data: {},
        string_map_data: {
          Username: { href: '', value: me.username, timestamp: 0 },
          'IP Address': { href: '', value: '203.0.113.42', timestamp: 0 },
          Time: { href: '', value: '', timestamp: nowS - 6 * 365 * DAY },
          Email: { href: '', value: 'demo@example.com', timestamp: 0 },
          'Phone Number': { href: '', value: '+15555550100', timestamp: 0 },
          Device: { href: '', value: 'Pixel 8 Pro', timestamp: 0 },
        },
      },
    ],
  });
  const UAS = [
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36 Instagram 350.0.0.30.98 Android',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 352.1.0.33.80',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  ];
  put('security_and_login_information/login_and_profile_creation/login_activity.json', {
    account_history_login_history: Array.from({ length: 14 }, () => {
      const t = randTs(400 * DAY);
      return {
        title: new Date(t * 1000).toISOString(),
        media_map_data: {},
        string_map_data: {
          'Cookie Name': { href: '', value: 'abcDEF123', timestamp: 0 },
          'IP Address': { href: '', value: `198.51.100.${Math.floor(r() * 250)}`, timestamp: 0 },
          'Language Code': { href: '', value: 'en', timestamp: 0 },
          Time: { href: '', value: '', timestamp: t },
          'User Agent': { href: '', value: pick(UAS), timestamp: 0 },
        },
      };
    }),
  });
  put('security_and_login_information/login_and_profile_creation/last_known_location.json', {
    account_history_imprecise_last_known_location: [
      {
        title: '',
        media_map_data: {},
        string_map_data: {
          'Imprecise latitude': { href: '', value: '10.0', timestamp: 0 },
          'Imprecise longitude': { href: '', value: '76.3', timestamp: 0 },
          'Precise latitude': { href: '', value: '10.01234', timestamp: 0 },
          'Precise longitude': { href: '', value: '76.31234', timestamp: 0 },
        },
      },
    ],
  });

  // Likes (Shape B with Owner + Hashtags + Brand partner)
  const favs = people.slice(0, 25);
  const ownerDict = (p: { username: string; name: string }) => ({
    title: 'Owner',
    dict: [
      {
        dict: [
          { label: 'URL', value: '' },
          { label: 'Name', value: toMojibake(p.name) },
          { label: 'Username', value: p.username },
        ],
        title: '',
      },
    ],
  });
  const liked = Array.from({ length: 1600 }, () => {
    const owner = r() < 0.6 ? pick(favs) : pick(people);
    const url = r() < 0.4 ? 'https://www.instagram.com/reel/DEMO/' : 'https://www.instagram.com/p/DEMO/';
    const lv: unknown[] = [{ label: 'URL', value: url, href: url }, ownerDict(owner)];
    if (r() < 0.6)
      lv.push({ title: 'Hashtags', dict: [{ dict: [{ label: 'Name', value: pick(TAGS) }], title: '' }, { dict: [{ label: 'Name', value: pick(TAGS) }], title: '' }] });
    if (r() < 0.05) lv.push({ title: 'Brand partner', dict: [{ dict: [{ label: 'Name', value: 'Brand' }, { label: 'Username', value: pick(BRANDS) }], title: '' }] });
    return { timestamp: humanTs(), media: [], label_values: lv };
  });
  put('your_instagram_activity/likes/liked_posts.json', liked);
  put('your_instagram_activity/likes/liked_comments.json', {
    likes_comment_likes: Array.from({ length: 20 }, () => {
      const p = pick(people);
      return { title: p.username, string_list_data: [{ href: 'https://www.instagram.com/p/DEMO/', value: toMojibake('👍'), timestamp: humanTs() }] };
    }),
  });
  put('your_instagram_activity/story_interactions/stories_viewed.json', Array.from({ length: 700 }, () => ({
    timestamp: humanTs(),
    media: [],
    label_values: [{ label: 'URL', value: 'https://www.instagram.com/stories/demo/', href: '' }, ownerDict(r() < 0.5 ? pick(favs) : pick(people))],
  })));
  put('your_instagram_activity/story_interactions/story_likes.json', Array.from({ length: 60 }, () => ({
    timestamp: humanTs(),
    media: [],
    label_values: [ownerDict(pick(favs))],
  })));
  // Reel history: Instagram keeps ~1 month, watched in sessions of reels seconds apart.
  const reelViews: unknown[] = [];
  for (let day = 0; day < 30; day++)
    for (let s = 1 + Math.floor(r() * 4); s > 0; s--) {
      let t = nowS - day * DAY - Math.floor(r() * DAY);
      for (let n = 10 + Math.floor(r() * 70); n > 0; n--, t += 8 + Math.floor(r() * 25))
        if (t < nowS) reelViews.push({ timestamp: t, media: [], label_values: [ownerDict(pick(people))] });
    }
  put('ads_information/ads_and_topics/videos_watched.json', reelViews);
  put('your_instagram_activity/story_interactions/emoji_story_reactions.json', Array.from({ length: 8 }, () => ({
    timestamp: humanTs(),
    media: [],
    label_values: [ownerDict(pick(favs)), { label: 'Emoji', value: toMojibake(pick(['😂', '😍', '🔥', '👏'])) }],
  })));
  put('your_instagram_activity/comments/post_comments_1.json', Array.from({ length: 35 }, () => ({
    media_list_data: [{ uri: '' }],
    string_map_data: {
      Comment: { value: toMojibake(pick(['Love this! 😍', 'So good 🔥', 'Congrats!!', 'അടിപൊളി 👌', 'Where is this?'])) },
      'Media Owner': { value: pick(favs).username },
      Time: { timestamp: humanTs() },
    },
  })));

  // Own posts + media
  const posts = Array.from({ length: 9 }, (_, i) => {
    const t = randTs();
    return { uri: `media/posts/${ym(t)}/post_${i}.png`, t, i };
  });
  posts.forEach((p) => putBin(p.uri, makePng(120, 120, (p.i * 47) % 360)));
  put('your_instagram_activity/media/posts_1.json', posts.map((p) => ({
    media: [{ uri: p.uri, creation_timestamp: p.t, title: toMojibake(pick(['Golden hour 🌅', 'Weekend vibes', 'കടൽ 🌊', 'New beginnings ✨'])) }],
  })));
  put('your_instagram_activity/media/posts.json', posts.map((p) => ({
    timestamp: p.t,
    media: [],
    label_values: [
      { label: 'Media', media: [{ uri: p.uri, creation_timestamp: p.t, title: '' }] },
      { label: 'Latitude', value: (9.9 + r() * 0.3).toFixed(5) },
      { label: 'Longitude', value: (76.2 + r() * 0.3).toFixed(5) },
      { label: 'Device name', value: 'Pixel 8 Pro' },
    ],
  })));
  const stories = Array.from({ length: 40 }, (_, i) => {
    const t = humanTs();
    return { uri: `media/stories/${ym(t)}/story_${i}.png`, creation_timestamp: t, title: i % 5 === 0 ? toMojibake('🔥🔥') : '' };
  });
  stories.forEach((s, i) => putBin(s.uri, makePng(90, 160, (i * 23) % 360)));
  put('your_instagram_activity/media/stories.json', { ig_stories: stories });
  put('your_instagram_activity/media/profile_photos.json', { ig_profile_picture: [{ uri: 'media/profile/202401/profile.png', creation_timestamp: nowS - span, title: '' }] });

  put('your_instagram_activity/saved/saved_posts.json', Array.from({ length: 14 }, () => ({ timestamp: humanTs(), media: [], label_values: [{ label: 'URL', value: 'https://www.instagram.com/p/DEMO/' }, ownerDict(pick(people))] })));
  put('your_instagram_activity/saved/saved_music.json', [
    { timestamp: humanTs(), media: [], label_values: [{ label: 'Title', value: 'Synthetic Sunrise' }, { label: 'Artist', value: 'The Placeholders' }] },
    { timestamp: humanTs(), media: [], label_values: [{ label: 'Title', value: 'Lorem Ipsum Blues' }, { label: 'Artist', value: 'The Placeholders' }] },
    { timestamp: humanTs(), media: [], label_values: [{ label: 'Title', value: 'Demo Track 3' }, { label: 'Artist', value: 'Example Ensemble' }] },
  ]);
  put('your_instagram_activity/threads/threads_viewed.json', {
    text_post_app_text_post_app_posts_seen: Array.from({ length: 30 }, () => ({ string_map_data: { Author: { value: pick(favs).username }, Time: { timestamp: humanTs() }, URL: { href: 'https://www.threads.net/' } } })),
  });
  put('logged_information/link_history/link_history.json', Array.from({ length: 8 }, () => ({
    timestamp: humanTs(),
    media: [],
    label_values: [
      { label: 'Website link that you visited', value: pick(['https://example.com/article', 'https://example.org/recipe', 'https://example.net/shop']) },
      { label: 'Title of website page that you visited', value: pick(['An example article', 'A sample recipe', 'Demo shop']) },
      { label: 'Website session start time', timestamp_value: humanTs() },
    ],
  })));

  // Ads
  put('ads_information/instagram_ads_and_businesses/advertisers_using_your_activity_or_information.json', {
    media: [],
    label_values: [
      { label: 'Advertisers that have uploaded an audience list containing entries that were matched to your Instagram profile', vec: Array.from({ length: 40 }, (_, i) => ({ value: `Example Advertiser ${i + 1}` })) },
      { label: 'Advertisers whose store you visited', vec: [{ value: 'Demo Mart' }, { value: 'Sample Outfitters' }] },
    ],
  });
  put('ads_information/instagram_ads_and_businesses/other_categories_used_to_reach_you.json', {
    media: [],
    label_values: [{ label: 'Name', vec: [{ value: 'Weekend hikers' }, { value: 'Technology early adopters' }, { value: 'Coffee lovers' }] }],
  });
  put('apps_and_websites_off_of_instagram/apps_and_websites/your_activity_off_meta_technologies.json', [
    {
      title: 'Demo Mart',
      media: [],
      label_values: [
        { label: 'ID', value: '000000' },
        { label: 'Events', vec: [{ dict: [{ label: 'Type', value: 'PURCHASE' }, { label: 'Time', timestamp_value: humanTs() }] }, { dict: [{ label: 'Type', value: 'PAGE_VIEW' }, { label: 'Time', timestamp_value: humanTs() }] }] },
      ],
    },
  ]);
  put('personal_information/information_about_you/locations_of_interest.json', { media: [], label_values: [{ label: 'Locations of interest', vec: [{ value: 'Sample City' }, { value: 'Example Town' }] }] });
  put('preferences/settings/consents.json', { timestamp: nowS, media: [], label_values: [{ label: "Consent for the processing of user's data by ad partners on Instagram", value: 'Not given' }] });

  // Messages: 14 threads; one big thread split across message_1 / message_2 (newest first, like Meta).
  const threadPeople = favs.slice(0, 14);
  threadPeople.forEach((p, ti) => {
    const folder = `${p.username.replace(/[^a-z]/g, '')}_${100000 + ti}`;
    const n = ti === 0 ? 420 : Math.floor(20 + r() * 140);
    let t = (nowS - Math.floor(r() * 300 * DAY)) * 1000;
    const msgs: Record<string, unknown>[] = [];
    for (let i = 0; i < n; i++) {
      t += Math.floor((r() < 0.7 ? r() * 600 : r() * 2 * DAY) * 1000);
      if (t > now) t = now - Math.floor(r() * 3600_000);
      const mine = r() < 0.5;
      const m: Record<string, unknown> = { sender_name: toMojibake(mine ? me.name : p.name), timestamp_ms: t, is_geoblocked_for_viewer: false };
      const roll = r();
      if (roll < 0.12) {
        const creator = pick(people);
        m.share = { link: `https://www.instagram.com/reel/DEMO${i}/`, share_text: 'demo reel', original_content_owner: creator.username };
      } else if (roll < 0.16) {
        const uri = `your_instagram_activity/messages/inbox/${folder}/audio/voice_${i}.wav`;
        putBin(uri, makeWav(0.4 + r(), 330 + Math.floor(r() * 300)));
        m.audio_files = [{ uri, creation_timestamp: Math.floor(t / 1000) }];
      } else if (roll < 0.18) {
        const uri = `your_instagram_activity/messages/inbox/${folder}/photos/photo_${i}.png`;
        putBin(uri, makePng(100, 80, Math.floor(r() * 360)));
        m.photos = [{ uri, creation_timestamp: Math.floor(t / 1000) }];
      } else {
        m.content = toMojibake(pick(LINES));
      }
      if (r() < 0.12) m.reactions = [{ reaction: toMojibake(pick(['❤', '😂', '👍', '🔥'])), actor: toMojibake(mine ? p.name : me.name) }];
      msgs.push(m);
    }
    msgs.reverse(); // newest first
    const base = { participants: [{ name: toMojibake(p.name) }, { name: toMojibake(me.name) }], title: toMojibake(p.name), is_still_participant: true, thread_path: `inbox/${folder}`, magic_words: [] };
    if (ti === 0) {
      put(`your_instagram_activity/messages/inbox/${folder}/message_1.json`, { ...base, messages: msgs.slice(0, 200) });
      put(`your_instagram_activity/messages/inbox/${folder}/message_2.json`, { ...base, messages: msgs.slice(200) });
    } else {
      put(`your_instagram_activity/messages/inbox/${folder}/message_1.json`, { ...base, messages: msgs });
    }
  });
  // A group chat
  const group = favs.slice(14, 18);
  put('your_instagram_activity/messages/inbox/weekendcrew_999001/message_1.json', {
    participants: [...group.map((g) => ({ name: toMojibake(g.name) })), { name: me.name }],
    title: toMojibake('Weekend crew 🎉'),
    is_still_participant: true,
    thread_path: 'inbox/weekendcrew_999001',
    messages: Array.from({ length: 80 }, (_, i) => ({
      sender_name: toMojibake(i % 4 === 0 ? me.name : pick(group).name),
      timestamp_ms: (nowS - (80 - i) * 3 * DAY) * 1000,
      content: toMojibake(pick(LINES)),
    })).reverse(),
  });
  put('your_instagram_activity/messages/message_requests/stranger_999002/message_1.json', {
    participants: [{ name: 'Unknown Sender' }, { name: me.name }],
    title: 'Unknown Sender',
    is_still_participant: true,
    thread_path: 'message_requests/stranger_999002',
    messages: [{ sender_name: 'Unknown Sender', timestamp_ms: (nowS - 10 * DAY) * 1000, content: 'hi' }],
  });

  return zipSync(files, { level: 1 });
}

function ym(ts: number) {
  const d = new Date(ts * 1000);
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
