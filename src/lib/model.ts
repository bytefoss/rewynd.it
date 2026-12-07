/**
 * The normalized, typed model of an Instagram export.
 * The UI only ever reads this model (and insights derived from it), never raw JSON.
 * All timestamps are epoch milliseconds; `null` means "unknown".
 */

export type Ts = number | null;

export interface UserRef {
  username: string;
  name?: string;
  ts: Ts;
  href?: string;
}

export interface KVRow {
  label: string;
  value: string;
  ts?: number;
  /** Marks values that should be masked by default (IP, phone, email, coordinates). */
  sensitive?: 'ip' | 'phone' | 'email' | 'coords' | 'generic';
}

export interface KVSection {
  id: string;
  title: string;
  rows: KVRow[];
  ts?: Ts;
}

export interface MediaRef {
  /** Path inside the export (resolved lazily through the zip virtual file system). */
  uri: string;
  ts: Ts;
  caption?: string;
  kind: 'image' | 'video' | 'audio' | 'other';
}

export interface OwnPost {
  id: string;
  ts: Ts;
  caption?: string;
  media: MediaRef[];
  lat?: number;
  lng?: number;
  place?: string;
  device?: string;
  hashtags?: string[];
}

export interface LikedItem {
  ts: Ts;
  owner?: string;
  ownerName?: string;
  url?: string;
  hashtags?: string[];
  brandPartner?: string;
  caption?: string;
  emoji?: string;
}

export interface CommentItem {
  ts: Ts;
  text: string;
  owner?: string;
  kind: 'post' | 'story' | 'reel' | 'other';
}

export interface StoryItem {
  ts: Ts;
  uri: string;
  caption?: string;
  kind: MediaRef['kind'];
}

export interface SavedMusic {
  ts: Ts;
  title: string;
  artist?: string;
}

export interface LinkVisit {
  ts: Ts;
  url: string;
  title?: string;
}

export interface Message {
  ts: number;
  sender: string;
  text?: string;
  share?: { link?: string; text?: string; owner?: string };
  reactions?: { reaction: string; actor: string }[];
  photos?: string[];
  videos?: string[];
  audio?: string[];
  gifs?: string[];
  files?: string[];
  unsent?: boolean;
}

export interface Thread {
  id: string;
  title: string;
  participants: string[];
  isGroup: boolean;
  isRequest: boolean;
  stillParticipant: boolean;
  /** Sorted oldest → newest. */
  messages: Message[];
}

export interface LoginEvent {
  ts: Ts;
  kind: 'login' | 'logout' | 'activity';
  ip?: string;
  port?: string;
  userAgent?: string;
  language?: string;
  cookie?: string;
  app?: string;
  appVersion?: string;
  device?: string;
  type?: string;
}

export interface Contact {
  name: string;
  info: string;
}

export interface Profile {
  username: string;
  name?: string;
  bio?: string;
  gender?: string;
  dateOfBirth?: string;
  website?: string;
  isPrivate?: boolean;
  photoUri?: string;
  signupTs?: Ts;
}

export interface AdvertiserGroup {
  category: string;
  names: string[];
}

export interface OffMetaActivity {
  name: string;
  events: { type?: string; ts: Ts }[];
}

export interface ImportReportFile {
  path: string;
  status: 'parsed' | 'skipped' | 'error' | 'unrecognized' | 'media';
  parser?: string;
  records?: number;
  message?: string;
}

export interface ImportReport {
  sources: string[];
  format: 'json' | 'html' | 'mixed' | 'unknown';
  totalEntries: number;
  mediaEntries: number;
  files: ImportReportFile[];
  durationMs: number;
  warnings: string[];
}

export const CONNECTION_LISTS = [
  'followers',
  'following',
  'pendingSent',
  'recentRequests',
  'received',
  'recentlyUnfollowed',
  'removedSuggestions',
  'closeFriends',
  'blocked',
  'restricted',
  'hideStoryFrom',
] as const;
export type ConnectionListKey = (typeof CONNECTION_LISTS)[number];

export interface ExportData {
  schemaVersion: 1;
  importedAt: number;
  profile: Profile | null;
  connections: Record<ConnectionListKey, UserRef[]>;
  contacts: Contact[];
  likes: { posts: LikedItem[]; comments: LikedItem[] };
  comments: CommentItem[];
  stories: {
    viewed: LikedItem[];
    likes: LikedItem[];
    emojiReactions: LikedItem[];
    polls: (LikedItem & { question?: string })[];
  };
  content: {
    posts: OwnPost[];
    stories: StoryItem[];
    other: OwnPost[];
    reposts: OwnPost[];
    deleted: OwnPost[];
    profilePhotos: StoryItem[];
    instants: OwnPost[];
  };
  saved: { posts: LikedItem[]; music: SavedMusic[] };
  threads: { viewed: LikedItem[] };
  links: LinkVisit[];
  messages: {
    me: string | null;
    threads: Thread[];
    requests: Thread[];
    ai: KVSection[];
  };
  security: {
    events: LoginEvent[];
    signup: KVRow[];
    privacyChanges: { ts: Ts; title: string }[];
    lastKnownLocation: KVRow[];
    profileChanges: { ts: Ts; field: string; previous?: string; next?: string }[];
  };
  ads: {
    advertisers: AdvertiserGroup[];
    categories: string[];
    preferences: KVSection[];
    postsViewed: LikedItem[];
    videosWatched: LikedItem[];
    offMeta: OffMetaActivity[];
  };
  about: {
    locationsOfInterest: string[];
    profileBasedIn: KVRow[];
    consents: KVSection[];
    seeLess: string[];
    downloadRequests: KVSection[];
    facts: KVSection[];
  };
  capabilities: Capabilities;
  report: ImportReport;
}

export type CapabilityKey =
  | 'profile'
  | 'followers'
  | 'following'
  | 'pendingSent'
  | 'recentRequests'
  | 'received'
  | 'recentlyUnfollowed'
  | 'removedSuggestions'
  | 'closeFriends'
  | 'blocked'
  | 'restricted'
  | 'hideStoryFrom'
  | 'contacts'
  | 'likes'
  | 'likedComments'
  | 'comments'
  | 'storiesViewed'
  | 'storyInteractions'
  | 'posts'
  | 'stories'
  | 'otherContent'
  | 'reposts'
  | 'deleted'
  | 'profilePhotos'
  | 'instants'
  | 'saved'
  | 'threads'
  | 'links'
  | 'messages'
  | 'messageRequests'
  | 'aiConversations'
  | 'security'
  | 'ads'
  | 'about';

export type Capabilities = Record<CapabilityKey, boolean>;

export function emptyExport(): ExportData {
  const connections = Object.fromEntries(CONNECTION_LISTS.map((k) => [k, [] as UserRef[]])) as Record<
    ConnectionListKey,
    UserRef[]
  >;
  return {
    schemaVersion: 1,
    importedAt: Date.now(),
    profile: null,
    connections,
    contacts: [],
    likes: { posts: [], comments: [] },
    comments: [],
    stories: { viewed: [], likes: [], emojiReactions: [], polls: [] },
    content: { posts: [], stories: [], other: [], reposts: [], deleted: [], profilePhotos: [], instants: [] },
    saved: { posts: [], music: [] },
    threads: { viewed: [] },
    links: [],
    messages: { me: null, threads: [], requests: [], ai: [] },
    security: { events: [], signup: [], privacyChanges: [], lastKnownLocation: [], profileChanges: [] },
    ads: { advertisers: [], categories: [], preferences: [], postsViewed: [], videosWatched: [], offMeta: [] },
    about: { locationsOfInterest: [], profileBasedIn: [], consents: [], seeLess: [], downloadRequests: [], facts: [] },
    capabilities: {} as Capabilities,
    report: {
      sources: [],
      format: 'unknown',
      totalEntries: 0,
      mediaEntries: 0,
      files: [],
      durationMs: 0,
      warnings: [],
    },
  };
}

export function computeCapabilities(d: ExportData): Capabilities {
  const c = d.connections;
  return {
    profile: !!d.profile,
    followers: c.followers.length > 0,
    following: c.following.length > 0,
    pendingSent: c.pendingSent.length > 0,
    recentRequests: c.recentRequests.length > 0,
    received: c.received.length > 0,
    recentlyUnfollowed: c.recentlyUnfollowed.length > 0,
    removedSuggestions: c.removedSuggestions.length > 0,
    closeFriends: c.closeFriends.length > 0,
    blocked: c.blocked.length > 0,
    restricted: c.restricted.length > 0,
    hideStoryFrom: c.hideStoryFrom.length > 0,
    contacts: d.contacts.length > 0,
    likes: d.likes.posts.length > 0,
    likedComments: d.likes.comments.length > 0,
    comments: d.comments.length > 0,
    storiesViewed: d.stories.viewed.length > 0,
    storyInteractions:
      d.stories.likes.length + d.stories.emojiReactions.length + d.stories.polls.length > 0,
    posts: d.content.posts.length > 0,
    stories: d.content.stories.length > 0,
    otherContent: d.content.other.length > 0,
    reposts: d.content.reposts.length > 0,
    deleted: d.content.deleted.length > 0,
    profilePhotos: d.content.profilePhotos.length > 0,
    instants: d.content.instants.length > 0,
    saved: d.saved.posts.length + d.saved.music.length > 0,
    threads: d.threads.viewed.length > 0,
    links: d.links.length > 0,
    messages: d.messages.threads.length > 0,
    messageRequests: d.messages.requests.length > 0,
    aiConversations: d.messages.ai.length > 0,
    security:
      d.security.events.length + d.security.signup.length + d.security.lastKnownLocation.length > 0,
    ads:
      d.ads.advertisers.length +
        d.ads.categories.length +
        d.ads.preferences.length +
        d.ads.postsViewed.length +
        d.ads.videosWatched.length +
        d.ads.offMeta.length >
      0,
    about:
      d.about.locationsOfInterest.length +
        d.about.profileBasedIn.length +
        d.about.consents.length +
        d.about.seeLess.length +
        d.about.downloadRequests.length +
        d.about.facts.length >
      0,
  };
}
