import * as React from 'react';
import { useParams } from 'react-router';
import { ExternalLink, UserRound } from 'lucide-react';
import { useData } from '../../app/hooks';
import { useTimeZone } from '../../app/store';
import { formatDate } from '../../lib/insights/time';
import { Avatar, KV, PageHeader, Private, Section, StatTile } from '../../components/common';
import { Badge, Button } from '../../components/ui';
import type { ConnectionListKey } from '../../lib/model';
import { CONNECTION_LISTS } from '../../lib/model';

const LIST_LABEL: Record<ConnectionListKey, string> = {
  followers: 'Follows you',
  following: 'You follow',
  pendingSent: 'Pending request (sent)',
  recentRequests: 'Recent request (sent)',
  received: 'Requested to follow you',
  recentlyUnfollowed: 'Recently unfollowed',
  removedSuggestions: 'Removed suggestion',
  closeFriends: 'Close friend',
  blocked: 'Blocked',
  restricted: 'Restricted',
  hideStoryFrom: 'Hidden from your stories',
};

export default function PersonPage() {
  const { username = '' } = useParams();
  const u = decodeURIComponent(username).toLowerCase();
  const d = useData();
  const tz = useTimeZone();
  const info = React.useMemo(() => {
    const lists = CONNECTION_LISTS.map((k) => ({ k, ref: d.connections[k].find((x) => x.username === u) })).filter((x) => x.ref);
    const name = lists.find((l) => l.ref?.name)?.ref?.name ?? d.likes.posts.find((l) => l.owner === u && l.ownerName)?.ownerName;
    const likes = d.likes.posts.filter((l) => l.owner === u);
    const stories = d.stories.viewed.filter((l) => l.owner === u);
    const storyLikes = d.stories.likes.filter((l) => l.owner === u);
    const comments = d.comments.filter((c) => c.owner === u);
    let shared = 0;
    for (const t of d.messages.threads) for (const m of t.messages) if (m.share?.owner === u) shared++;
    return { lists, name, likes, stories, storyLikes, comments, shared };
  }, [d, u]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`@${u}`}
        icon={UserRound}
        description="Everything your export says about your interactions with this account."
        actions={
          <Button variant="outline" size="sm" asChild>
            <a href={`https://instagram.com/${encodeURIComponent(u)}`} target="_blank" rel="noopener noreferrer">
              <ExternalLink /> Open on Instagram
            </a>
          </Button>
        }
      />
      <div className="flex items-center gap-4">
        <Avatar name={info.name || u} size={64} />
        <div>
          <div className="text-lg font-semibold">
            <Private>{info.name || `@${u}`}</Private>
          </div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {info.lists.length ? info.lists.map((l) => <Badge key={l.k} tone={l.k === 'followers' || l.k === 'following' ? 'accent' : 'muted'}>{LIST_LABEL[l.k]}</Badge>) : <Badge>No connection</Badge>}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatTile label="Posts you liked" value={info.likes.length} />
        <StatTile label="Stories watched" value={info.stories.length} />
        <StatTile label="Story likes" value={info.storyLikes.length} />
        <StatTile label="Your comments" value={info.comments.length} />
        <StatTile label="Shared in DMs" value={info.shared} hint="Their posts/reels in chats" />
        <StatTile label="Lists" value={info.lists.length} />
      </div>
      <Section title="Timeline">
        <dl>
          {info.lists.map((l) => (
            <KV key={l.k} label={LIST_LABEL[l.k]}>
              {formatDate(l.ref!.ts, tz)}
            </KV>
          ))}
          <KV label="First like">{formatDate(info.likes[0]?.ts, tz)}</KV>
          <KV label="Latest like">{formatDate(info.likes.at(-1)?.ts, tz)}</KV>
          <KV label="Latest story watched">{formatDate(info.stories.at(-1)?.ts, tz)}</KV>
        </dl>
      </Section>
    </div>
  );
}
