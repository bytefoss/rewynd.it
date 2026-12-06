/**
 * Dev helper: parses a real export locally and prints ONLY aggregate counts
 * (never names, messages or other personal content).
 * Usage: npx tsx scripts/inspect-export.ts path/to/export.zip
 */
import { openAsBlob } from 'node:fs';
import { ZipVFS } from '../src/lib/zip/vfs';
import { buildExport } from '../src/lib/parse/buildExport';

const file = process.argv[2];
if (!file) throw new Error('Pass a zip path');
const vfs = new ZipVFS();
await vfs.add({ name: file, blob: await openAsBlob(file) });
const d = await buildExport({ paths: vfs.paths, readText: (p) => vfs.readText(p), sources: vfs.sources });
const c = d.connections;
const followers = new Set(c.followers.map((u) => u.username));
const following = new Set(c.following.map((u) => u.username));
const mutual = [...followers].filter((u) => following.has(u)).length;
const msgCount = d.messages.threads.reduce((s, t) => s + t.messages.length, 0);
console.log({
  followers: followers.size,
  following: following.size,
  mutual,
  fans: followers.size - mutual,
  notFollowingBack: following.size - mutual,
  threads: d.messages.threads.length,
  requests: d.messages.requests.length,
  messages: msgCount,
  meDetected: !!d.messages.me,
  meMatchesProfileName: d.messages.me === d.profile?.name,
  likes: d.likes.posts.length,
  likesWithOwner: d.likes.posts.filter((l) => l.owner).length,
  likesWithTags: d.likes.posts.filter((l) => l.hashtags?.length).length,
  likedComments: d.likes.comments.length,
  comments: d.comments.length,
  storiesViewed: d.stories.viewed.length,
  storiesViewedOwner: d.stories.viewed.filter((l) => l.owner).length,
  storyLikes: d.stories.likes.length,
  posts: d.content.posts.length,
  postsWithCoords: d.content.posts.filter((p) => p.lat).length,
  postsWithDevice: d.content.posts.filter((p) => p.device).length,
  stories: d.content.stories.length,
  storyMediaResolvable: d.content.stories.filter((s) => vfs.resolve(s.uri)).length,
  other: d.content.other.length,
  reposts: d.content.reposts.length,
  instants: d.content.instants.length,
  savedPosts: d.saved.posts.length,
  savedMusic: d.saved.music.length,
  threadsViewed: d.threads.viewed.length,
  links: d.links.length,
  contacts: d.contacts.length,
  events: d.security.events.length,
  eventsWithTs: d.security.events.filter((e) => e.ts).length,
  advertisers: d.ads.advertisers.reduce((s, a) => s + a.names.length, 0),
  categories: d.ads.categories.length,
  offMeta: d.ads.offMeta.length,
  facts: d.about.facts.length,
  hasProfile: !!d.profile?.username,
  hasSignup: !!d.profile?.signupTs,
  hasPhoto: !!d.profile?.photoUri && !!vfs.resolve(d.profile.photoUri),
  photoMsgsResolvable: d.messages.threads.flatMap((t) => t.messages.flatMap((m) => [...(m.photos ?? []), ...(m.audio ?? [])])).filter((u) => vfs.resolve(u)).length,
  report: Object.entries(d.report.files.reduce<Record<string, number>>((a, f) => ((a[f.status] = (a[f.status] ?? 0) + 1), a), {})),
  errors: d.report.files.filter((f) => f.status === 'error').map((f) => f.path + ': ' + f.message),
  ms: d.report.durationMs,
});
await vfs.close();
