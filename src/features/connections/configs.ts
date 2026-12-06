import { Ban, Clock, EyeOff, Heart, Inbox, LockKeyhole, type LucideIcon, Send, Star, UserCheck, UserMinus, UserPlus, UserRoundX, Users, UserX } from 'lucide-react';
import type { ConnectionListKey, ExportData } from '../../lib/model';
import type { FollowSets, RelationRow } from '../../lib/insights/connections';

export interface ConnectionPage {
  slug: string;
  title: string;
  description: string;
  icon: LucideIcon;
  bothDates?: boolean;
  dateLabel?: string;
  rows: (d: ExportData, fs: FollowSets) => RelationRow[];
}

const list = (key: ConnectionListKey) => (d: ExportData) => d.connections[key];

export const CONNECTION_PAGES: ConnectionPage[] = [
  { slug: 'followers', title: 'Followers', description: 'Everyone who follows you, with the date they started.', icon: Users, dateLabel: 'Followed you', rows: list('followers') },
  { slug: 'following', title: 'Following', description: 'Accounts you follow, with the date you followed them.', icon: UserPlus, dateLabel: 'You followed', rows: list('following') },
  { slug: 'mutuals', title: 'Mutuals', description: 'You follow each other.', icon: UserCheck, bothDates: true, rows: (_d, fs) => fs.mutuals },
  {
    slug: 'not-following-back',
    title: 'Not following you back',
    description: "You follow them, but they don't follow you. Some may be deactivated, celebrities or brands.",
    icon: UserMinus,
    bothDates: true,
    rows: (_d, fs) => fs.notFollowingBack,
  },
  { slug: 'fans', title: 'Fans', description: "They follow you, but you don't follow them back.", icon: Star, bothDates: true, rows: (_d, fs) => fs.fans },
  { slug: 'pending', title: 'Pending requests (sent)', description: "Follow requests you sent to private accounts that haven't been accepted yet.", icon: Send, dateLabel: 'Requested', rows: list('pendingSent') },
  { slug: 'recent-requests', title: 'Recent follow requests', description: 'Follow requests you sent recently.', icon: Clock, dateLabel: 'Requested', rows: list('recentRequests') },
  { slug: 'received', title: 'Requests received', description: 'People who asked to follow you.', icon: Inbox, dateLabel: 'Requested', rows: list('received') },
  { slug: 'unfollowed', title: 'Recently unfollowed', description: 'Accounts you unfollowed recently.', icon: UserX, dateLabel: 'Unfollowed', rows: list('recentlyUnfollowed') },
  { slug: 'removed-suggestions', title: 'Removed suggestions', description: 'Suggested accounts you dismissed.', icon: UserRoundX, dateLabel: 'Removed', rows: list('removedSuggestions') },
  { slug: 'close-friends', title: 'Close friends', description: 'Your Close Friends list.', icon: Heart, dateLabel: 'Added', rows: list('closeFriends') },
  { slug: 'blocked', title: 'Blocked', description: 'Accounts you blocked.', icon: Ban, dateLabel: 'Blocked', rows: list('blocked') },
  { slug: 'restricted', title: 'Restricted', description: 'Accounts you restricted.', icon: LockKeyhole, dateLabel: 'Restricted', rows: list('restricted') },
  { slug: 'hide-story', title: 'Hide story from', description: "Accounts that can't see your stories.", icon: EyeOff, dateLabel: 'Added', rows: list('hideStoryFrom') },
];
