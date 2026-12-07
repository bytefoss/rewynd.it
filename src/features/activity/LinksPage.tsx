import * as React from 'react';
import { Link2 } from 'lucide-react';
import { useData, useRange } from '../../app/hooks';
import { useTimeZone } from '../../app/store';
import { topCounts } from '../../lib/insights/activity';
import { filterRange, formatDateTime } from '../../lib/insights/time';
import { NotInExport, PageHeader, Private, RankedList, Section, StatTile } from '../../components/common';
import { VirtualTable } from '../../components/VirtualTable';
import type { LinkVisit } from '../../lib/model';
import { isoDate } from '../../lib/csv';

const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return u;
  }
};

export default function LinksPage() {
  const d = useData();
  const range = useRange();
  const tz = useTimeZone();
  const list = React.useMemo(() => [...filterRange(d.links, range)].reverse(), [d, range]);
  if (!d.capabilities.links) return <NotInExport what="link history" />;
  return (
    <div className="space-y-6">
      <PageHeader title="Links opened" icon={Link2} description="Websites you opened from inside Instagram (Instagram's in-app browser keeps this history)." />
      <div className="grid grid-cols-2 gap-3">
        <StatTile label="Links opened" value={list.length} />
        <StatTile label="Different sites" value={new Set(list.map((l) => host(l.url))).size} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Top sites">
          <RankedList items={topCounts(list, (l) => host(l.url), 10)} linkUsernames={false} />
        </Section>
        <Section title="History" className="lg:col-span-2">
          <VirtualTable<LinkVisit>
            label="Links opened"
            rows={list}
            rowHeight={56}
            csvName="link-history"
            search={(r, q) => r.url.toLowerCase().includes(q) || !!r.title?.toLowerCase().includes(q)}
            columns={[
              {
                key: 'title',
                header: 'Page',
                width: 'minmax(0,2fr)',
                render: (r) => (
                  <div className="min-w-0">
                    <div className="truncate font-medium">
                      <Private>{r.title || host(r.url)}</Private>
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      <Private>{host(r.url)}</Private>
                    </div>
                  </div>
                ),
                csv: (r) => r.title ?? '',
              },
              { key: 'url', header: 'URL', render: () => null, csv: (r) => r.url, csvOnly: true },
              { key: 'date', header: 'Opened', width: 'minmax(150px,1fr)', render: (r) => formatDateTime(r.ts, tz), csv: (r) => isoDate(r.ts), secondary: true },
            ]}
          />
        </Section>
      </div>
    </div>
  );
}
