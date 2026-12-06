import * as React from 'react';
import { Film } from 'lucide-react';
import { useData, useRange } from '../../app/hooks';
import { useTimeZone } from '../../app/store';
import { byHour, byMonth, topCounts } from '../../lib/insights/activity';
import { filterRange, formatDateTime } from '../../lib/insights/time';
import { NotInExport, PageHeader, Private, RankedList, Section, StatTile } from '../../components/common';
import { HourChart, MonthChart } from '../../components/charts';
import { VirtualTable } from '../../components/VirtualTable';
import type { LikedItem } from '../../lib/model';
import { OwnerCell } from './LikesPage';
import { isoDate } from '../../lib/csv';

export default function StoriesWatchedPage() {
  const d = useData();
  const range = useRange();
  const tz = useTimeZone();
  const views = React.useMemo(() => filterRange(d.stories.viewed, range), [d, range]);
  const likes = React.useMemo(() => filterRange(d.stories.likes, range), [d, range]);
  const reactions = React.useMemo(() => filterRange(d.stories.emojiReactions, range), [d, range]);
  const polls = React.useMemo(() => filterRange(d.stories.polls, range), [d, range]);
  const rows = React.useMemo(() => [...views].reverse(), [views]);
  if (!d.capabilities.storiesViewed && !d.capabilities.storyInteractions) return <NotInExport what="story activity" />;
  return (
    <div className="space-y-6">
      <PageHeader title="Stories watched" icon={Film} description="Stories you viewed, liked, reacted to and voted on." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Stories watched" value={views.length} />
        <StatTile label="Accounts watched" value={new Set(views.map((v) => v.owner)).size} />
        <StatTile label="Story likes" value={likes.length} />
        <StatTile label="Emoji reactions · polls" value={`${reactions.length} · ${polls.length}`} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Stories watched by month" className="lg:col-span-2">
          <MonthChart data={byMonth(views, tz)} series={[{ key: 'count', name: 'Stories watched' }]} caption="Stories watched per month" />
        </Section>
        <Section title="Time of day">
          <HourChart hours={byHour(views, tz)} caption="Stories watched by hour" />
        </Section>
      </div>
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Section title="Whose stories you watch most">
          <RankedList items={topCounts(views, (v) => v.owner, 12).map((t) => ({ ...t, key: `@${t.key}` }))} />
        </Section>
        <Section title="Stories you liked most">
          <RankedList items={topCounts(likes, (v) => v.owner, 12).map((t) => ({ ...t, key: `@${t.key}` }))} empty="No story likes" />
        </Section>
        <Section title="Emoji reactions">
          <RankedList items={topCounts(reactions, (v) => v.emoji, 8)} linkUsernames={false} empty="No emoji reactions" />
          {polls.length ? (
            <div className="mt-4 space-y-2">
              <div className="text-xs font-medium text-muted-foreground">Polls you answered</div>
              {polls.slice(-5).map((p, i) => (
                <div key={i} className="rounded-xl bg-muted px-3 py-2 text-sm">
                  <Private>{p.question ?? 'Poll'}</Private> <span className="text-muted-foreground">· @<Private>{p.owner}</Private></span>
                </div>
              ))}
            </div>
          ) : null}
        </Section>
      </div>
      {rows.length ? (
        <Section title="All stories watched">
          <VirtualTable<LikedItem>
            label="Stories watched"
            rows={rows}
            csvName="stories-watched"
            search={(r, q) => !!r.owner?.includes(q)}
            searchPlaceholder="Search @account"
            columns={[
              { key: 'owner', header: 'Account', render: (r) => <OwnerCell owner={r.owner} />, csv: (r) => r.owner ?? '' },
              { key: 'date', header: 'Watched', render: (r) => formatDateTime(r.ts, tz), csv: (r) => isoDate(r.ts), secondary: true },
            ]}
          />
        </Section>
      ) : null}
    </div>
  );
}
