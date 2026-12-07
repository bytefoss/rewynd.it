import {
  Activity,
  AtSign,
  Ban,
  Bookmark,
  Bot,
  Camera,
  CircleUserRound,
  Clapperboard,
  Clock,
  Contact,
  EyeOff,
  Film,
  Gift,
  Heart,
  History,
  Image,
  Inbox,
  LayoutDashboard,
  Link2,
  LockKeyhole,
  type LucideIcon,
  Megaphone,
  MessageCircle,
  MessageSquareText,
  MessagesSquare,
  Repeat2,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  TrendingUp,
  UserCheck,
  UserMinus,
  UserPlus,
  UserRoundX,
  Users,
  UserX,
  Zap,
  CircleDashed,
  Send,
} from 'lucide-react';
import type { CapabilityKey, ExportData } from '../lib/model';

export interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  cap?: CapabilityKey | CapabilityKey[];
  count?: (d: ExportData, derived: { mutuals: number; fans: number; notBack: number }) => number;
  /** Hide entirely (rather than disable) when data is missing. */
  hideWhenMissing?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { path: '/wrapped', label: 'Wrapped', icon: Gift, hideWhenMissing: true },
    ],
  },
  {
    label: 'Connections',
    items: [
      { path: '/connections/followers', label: 'Followers', icon: Users, cap: 'followers', count: (d) => d.connections.followers.length },
      { path: '/connections/following', label: 'Following', icon: UserPlus, cap: 'following', count: (d) => d.connections.following.length },
      { path: '/connections/mutuals', label: 'Mutuals', icon: UserCheck, cap: ['followers', 'following'], count: (_d, x) => x.mutuals },
      {
        path: '/connections/not-following-back',
        label: 'Not following back',
        icon: UserMinus,
        cap: ['followers', 'following'],
        count: (_d, x) => x.notBack,
      },
      { path: '/connections/fans', label: 'Fans', icon: Star, cap: ['followers', 'following'], count: (_d, x) => x.fans },
      { path: '/connections/pending', label: 'Pending requests', icon: Send, cap: 'pendingSent', count: (d) => d.connections.pendingSent.length },
      { path: '/connections/recent-requests', label: 'Recent requests', icon: Clock, cap: 'recentRequests', count: (d) => d.connections.recentRequests.length, hideWhenMissing: true },
      { path: '/connections/received', label: 'Requests received', icon: Inbox, cap: 'received', count: (d) => d.connections.received.length },
      { path: '/connections/unfollowed', label: 'Recently unfollowed', icon: UserX, cap: 'recentlyUnfollowed', count: (d) => d.connections.recentlyUnfollowed.length },
      { path: '/connections/removed-suggestions', label: 'Removed suggestions', icon: UserRoundX, cap: 'removedSuggestions', count: (d) => d.connections.removedSuggestions.length },
      { path: '/connections/close-friends', label: 'Close friends', icon: Heart, cap: 'closeFriends', count: (d) => d.connections.closeFriends.length, hideWhenMissing: true },
      { path: '/connections/blocked', label: 'Blocked', icon: Ban, cap: 'blocked', count: (d) => d.connections.blocked.length, hideWhenMissing: true },
      { path: '/connections/restricted', label: 'Restricted', icon: LockKeyhole, cap: 'restricted', count: (d) => d.connections.restricted.length, hideWhenMissing: true },
      { path: '/connections/hide-story', label: 'Hide story from', icon: EyeOff, cap: 'hideStoryFrom', count: (d) => d.connections.hideStoryFrom.length, hideWhenMissing: true },
      { path: '/connections/timeline', label: 'Follow timeline', icon: TrendingUp, cap: ['followers'] },
    ],
  },
  {
    label: 'Content',
    items: [
      { path: '/content/posts', label: 'Posts', icon: Image, cap: 'posts', count: (d) => d.content.posts.length },
      { path: '/content/stories', label: 'Stories', icon: CircleDashed, cap: 'stories', count: (d) => d.content.stories.length },
      { path: '/content/reels', label: 'Reels & other', icon: Clapperboard, cap: 'otherContent', count: (d) => d.content.other.length },
      { path: '/content/reposts', label: 'Reposts', icon: Repeat2, cap: 'reposts', count: (d) => d.content.reposts.length },
      { path: '/content/instants', label: 'Instants', icon: Zap, cap: 'instants', count: (d) => d.content.instants.length },
      { path: '/content/deleted', label: 'Recently deleted', icon: Trash2, cap: 'deleted', count: (d) => d.content.deleted.length },
      { path: '/content/profile-photos', label: 'Profile photos', icon: Camera, cap: 'profilePhotos', count: (d) => d.content.profilePhotos.length },
    ],
  },
  {
    label: 'Activity',
    items: [
      { path: '/activity/likes', label: 'Likes', icon: Heart, cap: 'likes', count: (d) => d.likes.posts.length },
      { path: '/activity/comments', label: 'Comments', icon: MessageSquareText, cap: 'comments', count: (d) => d.comments.length },
      { path: '/activity/stories-watched', label: 'Stories watched', icon: Film, cap: ['storiesViewed', 'storyInteractions'], count: (d) => d.stories.viewed.length },
      { path: '/activity/saved', label: 'Saved', icon: Bookmark, cap: 'saved', count: (d) => d.saved.posts.length + d.saved.music.length },
      { path: '/activity/threads', label: 'Threads', icon: AtSign, cap: 'threads', count: (d) => d.threads.viewed.length },
      { path: '/activity/links', label: 'Links opened', icon: Link2, cap: 'links', count: (d) => d.links.length },
    ],
  },
  {
    label: 'Messages',
    items: [
      { path: '/messages', label: 'Overview', icon: Activity, cap: 'messages' },
      { path: '/messages/chats', label: 'Chats', icon: MessagesSquare, cap: 'messages', count: (d) => d.messages.threads.length },
      { path: '/messages/requests', label: 'Message requests', icon: MessageCircle, cap: 'messageRequests', count: (d) => d.messages.requests.length },
      { path: '/messages/ai', label: 'AI conversations', icon: Bot, cap: 'aiConversations', count: (d) => d.messages.ai.length, hideWhenMissing: true },
    ],
  },
  {
    label: 'Your data at Meta',
    items: [
      { path: '/meta/security', label: 'Security', icon: ShieldCheck, cap: 'security', count: (d) => d.security.events.length },
      { path: '/meta/ads', label: 'Ads', icon: Megaphone, cap: 'ads' },
      { path: '/meta/contacts', label: 'Contacts', icon: Contact, cap: 'contacts', count: (d) => d.contacts.length },
      { path: '/meta/about', label: 'About you', icon: CircleUserRound, cap: 'about' },
    ],
  },
  {
    label: 'App',
    items: [
      { path: '/settings', label: 'Settings', icon: Settings },
      { path: '/settings/import-report', label: 'Import report', icon: History },
    ],
  },
];

export const ALL_NAV_ITEMS = NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label })));

export function hasCap(d: ExportData, cap: NavItem['cap']): boolean {
  if (!cap) return true;
  const caps = Array.isArray(cap) ? cap : [cap];
  return caps.some((c) => d.capabilities[c]);
}

export { Sparkles };
