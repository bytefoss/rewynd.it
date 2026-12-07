/**
 * Path-alias table: maps each parser to the path patterns it accepts.
 * Paths are matched against the *normalized* path (root folder stripped, forward slashes,
 * lower-case). Patterns match on the tail so older export layouts
 * (e.g. `followers_and_following/` or `messages/inbox/` at the root, `content/posts_1.json`) still work.
 *
 * To support a new location, add a RegExp to the relevant entry. To support a new file,
 * add an entry here and a parser in `parsers.ts`.
 */
export type ParserId =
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
  | 'likedPosts'
  | 'likedComments'
  | 'comments'
  | 'storiesViewed'
  | 'storyLikes'
  | 'emojiReactions'
  | 'polls'
  | 'postsMedia'
  | 'postsMeta'
  | 'stories'
  | 'otherContent'
  | 'reposts'
  | 'deleted'
  | 'profilePhotos'
  | 'instants'
  | 'savedPosts'
  | 'savedMusic'
  | 'threadsViewed'
  | 'links'
  | 'messageThread'
  | 'aiConversations'
  | 'personal'
  | 'profileChanges'
  | 'signup'
  | 'loginActivity'
  | 'logoutActivity'
  | 'profileActivity'
  | 'privacyChanges'
  | 'lastKnownLocation'
  | 'advertisers'
  | 'otherCategories'
  | 'adPreferences'
  | 'postsViewed'
  | 'videosWatched'
  | 'offMeta'
  | 'locationsOfInterest'
  | 'profileBasedIn'
  | 'consents'
  | 'seeLess'
  | 'downloadRequests';

const f = (name: string) => new RegExp(`(^|/)${name}$`);

export const PATH_ALIASES: { id: ParserId; patterns: RegExp[]; exclude?: RegExp }[] = [
  { id: 'followers', patterns: [f('followers(_\\d+)?\\.json')] },
  { id: 'following', patterns: [f('following(_\\d+)?\\.json')] },
  { id: 'pendingSent', patterns: [f('pending_follow_requests\\.json')] },
  { id: 'recentRequests', patterns: [f('recent_follow_requests\\.json')] },
  { id: 'received', patterns: [f("follow_requests_you'?ve_received\\.json")], exclude: /(^|\/)threads\// },
  { id: 'recentlyUnfollowed', patterns: [f('recently_unfollowed_(profiles|accounts)\\.json')] },
  { id: 'removedSuggestions', patterns: [f('removed_suggestions\\.json')] },
  { id: 'closeFriends', patterns: [f('close_friends\\.json')] },
  { id: 'blocked', patterns: [f('blocked_(profiles|accounts|users)\\.json')] },
  { id: 'restricted', patterns: [f('restricted_(profiles|accounts|users)\\.json')] },
  { id: 'hideStoryFrom', patterns: [f('hide_story_from\\.json')] },
  { id: 'contacts', patterns: [f('synced_contacts\\.json')] },
  { id: 'likedPosts', patterns: [f('liked_posts\\.json')] },
  { id: 'likedComments', patterns: [f('liked_comments\\.json')] },
  {
    id: 'comments',
    patterns: [f('post_comments(_\\d+)?\\.json'), f('reels_comments(_\\d+)?\\.json'), f('comments/hype\\.json'), f('comments/[a-z_]*comments(_\\d+)?\\.json')],
  },
  { id: 'storiesViewed', patterns: [f('stories_viewed\\.json')] },
  { id: 'storyLikes', patterns: [f('story_likes\\.json')] },
  { id: 'emojiReactions', patterns: [f('emoji_story_reactions\\.json')] },
  { id: 'polls', patterns: [f('story_interactions/polls\\.json'), f('polls\\.json')] },
  { id: 'postsMedia', patterns: [f('posts_\\d+\\.json')] },
  { id: 'postsMeta', patterns: [f('(media|content)/posts\\.json')] },
  { id: 'stories', patterns: [f('(media|content)/stories\\.json')] },
  { id: 'otherContent', patterns: [f('other_content\\.json')] },
  { id: 'reposts', patterns: [f('reposts\\.json')] },
  { id: 'deleted', patterns: [f('recently_deleted_content\\.json')] },
  { id: 'profilePhotos', patterns: [f('profile_photos\\.json')] },
  { id: 'instants', patterns: [f('your_instants\\.json')] },
  { id: 'savedPosts', patterns: [f('saved_posts\\.json')] },
  { id: 'savedMusic', patterns: [f('saved_music\\.json')] },
  { id: 'threadsViewed', patterns: [f('threads_viewed\\.json')] },
  { id: 'links', patterns: [f('link_history\\.json')] },
  {
    id: 'messageThread',
    patterns: [/(^|\/)messages\/(inbox|message_requests|filtered_threads|archived_threads)\/[^/]+\/message_\d+\.json$/],
  },
  { id: 'aiConversations', patterns: [f('ai_conversations\\.json')] },
  { id: 'personal', patterns: [f('personal_information\\.json')] },
  { id: 'profileChanges', patterns: [f('profile_changes\\.json')] },
  { id: 'signup', patterns: [f('signup_details\\.json'), f('signup_information\\.json')] },
  { id: 'loginActivity', patterns: [f('login_activity\\.json')] },
  { id: 'logoutActivity', patterns: [f('logout_activity\\.json')] },
  { id: 'profileActivity', patterns: [f('profile_activity\\.json')] },
  { id: 'privacyChanges', patterns: [f('profile_privacy_changes\\.json'), f('account_privacy_changes\\.json')] },
  { id: 'lastKnownLocation', patterns: [f('last_known_location\\.json')] },
  { id: 'advertisers', patterns: [f('advertisers_using_your_activity_or_information\\.json')] },
  { id: 'otherCategories', patterns: [f('other_categories_used_to_reach_you\\.json')] },
  { id: 'adPreferences', patterns: [f('ad_preferences\\.json'), f('ads_about_meta\\.json'), f('ads_interests\\.json')] },
  { id: 'postsViewed', patterns: [f('ads_and_topics/posts_viewed\\.json'), f('posts_viewed\\.json'), f('ads_viewed\\.json')] },
  { id: 'videosWatched', patterns: [f('videos_watched\\.json')] },
  { id: 'offMeta', patterns: [f('your_activity_off_meta_technologies\\.json'), f('off_meta_activity\\.json')] },
  { id: 'locationsOfInterest', patterns: [f('locations_of_interest\\.json')] },
  { id: 'profileBasedIn', patterns: [f('profile_based_in\\.json')] },
  { id: 'consents', patterns: [f('consents\\.json')] },
  { id: 'seeLess', patterns: [f('see_less_topics\\.json')] },
  { id: 'downloadRequests', patterns: [f('your_information_download_requests\\.json')] },
];

export function matchParser(path: string): ParserId | null {
  const p = path.toLowerCase();
  for (const a of PATH_ALIASES) {
    if (a.exclude?.test(p)) continue;
    if (a.patterns.some((re) => re.test(p))) return a.id;
  }
  return null;
}

/** Known top-level folders of an export, used to strip an extra wrapping root folder. */
export const KNOWN_TOP_FOLDERS = [
  'ads_information',
  'apps_and_websites_off_of_instagram',
  'connections',
  'logged_information',
  'media',
  'personal_information',
  'preferences',
  'security_and_login_information',
  'your_instagram_activity',
  'followers_and_following',
  'messages',
  'content',
  'comments',
  'likes',
  'saved',
  'story_sticker_interactions',
  'information_about_you',
  'login_and_account_creation',
  'account_information',
  'ads_and_topics',
  'recent_searches',
  'monetization',
];
