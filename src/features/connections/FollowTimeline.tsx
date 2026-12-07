import * as React from 'react';
import { Link } from 'react-router';
import { TrendingUp } from 'lucide-react';
import { useData } from '../../app/hooks';
import { useTimeZone } from '../../app/store';
import { followTimeline, oldestNewest } from '../../lib/insights/connections';
import { formatDate } from '../../lib/insights/time';
import { Avatar, PageHeader, Private, Section } from '../../components/common';
import { MonthChart } from '../../components/charts';
import type { UserRef } from '../../lib/model';

function PeopleList({ list }: { list: UserRef[] }) {
  const tz = useTimeZone();
  return (
    <ul className="space-y-1">
      {list.map((u) => (
        <li key={u.username}>
          <Link to={`/people/${encodeURIComponent(u.username)}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-muted">
            <Avatar name={u.username} size={32} />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              <Private>@{u.username}</Private>
            </span>
            <span className="text-xs text-muted-foreground tabular">{formatDate(u.ts, tz)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function FollowTimeline() {
  const d = useData();
  const tz = useTimeZone();
  const data = React.useMemo(() => followTimeline(d.connections.followers, d.connections.following, tz), [d, tz]);
  const f = oldestNewest(d.connections.followers);
  const g = oldestNewest(d.connections.following);
  return (
    <div className="space-y-6">
      <PageHeader title="Follow timeline" icon={TrendingUp} description="When people followed you and when you followed others, month by month. Based on the follow dates in your export (accounts that unfollowed aren't included)." />
      <Section title="Cumulative growth">
        <MonthChart
          type="area"
          data={data as unknown as Record<string, number | string>[]}
          series={[
            { key: 'cumulativeFollowers', name: 'Followers' },
            { key: 'cumulativeFollowing', name: 'Following' },
          ]}
          caption="Cumulative followers and following by month"
          height={280}
        />
      </Section>
      <Section title="New per month">
        <MonthChart
          data={data as unknown as Record<string, number | string>[]}
          series={[
            { key: 'followers', name: 'New followers' },
            { key: 'following', name: 'You followed' },
          ]}
          caption="New followers and new follows per month"
        />
      </Section>
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <Section title="Oldest followers">
          <PeopleList list={f.oldest} />
        </Section>
        <Section title="Newest followers">
          <PeopleList list={f.newest} />
        </Section>
        <Section title="First accounts you followed">
          <PeopleList list={g.oldest} />
        </Section>
        <Section title="Most recently followed">
          <PeopleList list={g.newest} />
        </Section>
      </div>
    </div>
  );
}
