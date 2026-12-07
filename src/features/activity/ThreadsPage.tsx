import * as React from 'react';
import { AtSign } from 'lucide-react';
import { useData, useRange } from '../../app/hooks';
import { useTimeZone } from '../../app/store';
import { byMonth, topCounts } from '../../lib/insights/activity';
import { filterRange, formatDateTime } from '../../lib/insights/time';
import { NotInExport, PageHeader, RankedList, Section, StatTile } from '../../components/common';
import { MonthChart } from '../../components/charts';
import { VirtualTable } from '../../components/VirtualTable';
import type { LikedItem } from '../../lib/model';
import { OwnerCell, UrlCell } from './LikesPage';
import { isoDate } from '../../lib/csv';

export default function ThreadsPage() {
  const d = useData();
  const range = useRange();
  const tz = useTimeZone();
  const list = React.useMemo(() => filterRange(d.threads.viewed, range), [d, range]);
  if (!d.capabilities.threads) return <NotInExport what="Threads activity" />;
  return (
    <div className="space-y-6">
      <PageHeader title="Threads" icon={AtSign} description="Threads posts you viewed while using Instagram." />
      <div className="grid grid-cols-2 gap-3">
        <StatTile label="Threads posts viewed" value={list.length} />
        <StatTile label="Different authors" value={new Set(list.map((l) => l.owner)).size} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="By month" className="lg:col-span-2">
          <MonthChart data={byMonth(list, tz)} series={[{ key: 'count', name: 'Viewed' }]} caption="Threads posts viewed per month" />
        </Section>
        <Section title="Top authors">
          <RankedList items={topCounts(list, (l) => l.owner, 10).map((t) => ({ ...t, key: `@${t.key}` }))} />
        </Section>
      </div>
      <Section title="All viewed">
        <VirtualTable<LikedItem>
          label="Threads viewed"
          rows={[...list].reverse()}
          csvName="threads-viewed"
          search={(r, q) => !!r.owner?.includes(q)}
          columns={[
            { key: 'owner', header: 'Author', render: (r) => <OwnerCell owner={r.owner} />, csv: (r) => r.owner ?? '' },
            { key: 'date', header: 'Viewed', render: (r) => formatDateTime(r.ts, tz), csv: (r) => isoDate(r.ts), secondary: true },
            { key: 'url', header: '', width: '40px', render: (r) => <UrlCell url={r.url} />, csv: (r) => r.url ?? '' },
          ]}
        />
      </Section>
    </div>
  );
}
