import * as React from 'react';
import { MessageSquareText } from 'lucide-react';
import { useData, useRange } from '../../app/hooks';
import { useTimeZone } from '../../app/store';
import { byMonth, topCounts } from '../../lib/insights/activity';
import { filterRange, formatDateTime } from '../../lib/insights/time';
import { extractEmoji } from '../../lib/insights/messages';
import { NotInExport, PageHeader, Private, RankedList, Section, StatTile } from '../../components/common';
import { MonthChart } from '../../components/charts';
import { VirtualTable } from '../../components/VirtualTable';
import type { CommentItem } from '../../lib/model';
import { OwnerCell } from './LikesPage';
import { isoDate } from '../../lib/csv';

export default function CommentsPage() {
  const d = useData();
  const range = useRange();
  const tz = useTimeZone();
  const list = React.useMemo(() => filterRange(d.comments, range), [d, range]);
  const top = React.useMemo(() => topCounts(list, (c) => c.owner, 10), [list]);
  const emoji = React.useMemo(() => topCounts(list.flatMap((c) => extractEmoji(c.text)), (e) => e, 8), [list]);
  const rows = React.useMemo(() => [...list].reverse(), [list]);
  if (!d.capabilities.comments) return <NotInExport what="comments" />;
  const avgLen = list.length ? Math.round(list.reduce((s, c) => s + [...c.text].length, 0) / list.length) : 0;
  return (
    <div className="space-y-6">
      <PageHeader title="Comments" icon={MessageSquareText} description="Comments you wrote on posts, reels and stories." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Comments" value={list.length} />
        <StatTile label="Accounts commented on" value={new Set(list.map((c) => c.owner)).size} />
        <StatTile label="Average length" value={`${avgLen} chars`} />
        <StatTile label="On stories" value={list.filter((c) => c.kind === 'story').length} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Comments by month" className="lg:col-span-2">
          <MonthChart data={byMonth(list, tz)} series={[{ key: 'count', name: 'Comments' }]} caption="Comments per month" />
        </Section>
        <Section title="Who you comment on most">
          <RankedList items={top.map((t) => ({ ...t, key: `@${t.key}` }))} />
          {emoji.length ? (
            <div className="mt-4 flex flex-wrap gap-2 text-lg" aria-label="Top emoji in your comments">
              {emoji.map((e) => (
                <span key={e.key} className="rounded-xl bg-muted px-2 py-1">
                  {e.key} <span className="text-xs text-muted-foreground tabular">{e.count}</span>
                </span>
              ))}
            </div>
          ) : null}
        </Section>
      </div>
      <Section title="All comments">
        <VirtualTable<CommentItem>
          label="Comments"
          rows={rows}
          rowHeight={56}
          csvName="comments"
          search={(r, q) => r.text.toLowerCase().includes(q) || !!r.owner?.includes(q)}
          searchPlaceholder="Search comment text or @account"
          columns={[
            { key: 'text', header: 'Comment', width: 'minmax(0,2fr)', render: (r) => <Private>{r.text}</Private>, csv: (r) => r.text },
            { key: 'owner', header: 'On', width: 'minmax(140px,1fr)', render: (r) => <OwnerCell owner={r.owner} />, csv: (r) => r.owner ?? '', secondary: true },
            { key: 'date', header: 'Date', width: 'minmax(150px,1fr)', render: (r) => formatDateTime(r.ts, tz), csv: (r) => isoDate(r.ts), secondary: true },
          ]}
        />
      </Section>
    </div>
  );
}
