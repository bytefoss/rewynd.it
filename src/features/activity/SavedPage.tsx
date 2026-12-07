import * as React from 'react';
import { Bookmark, Music } from 'lucide-react';
import { useData, useRange } from '../../app/hooks';
import { useTimeZone } from '../../app/store';
import { topCounts } from '../../lib/insights/activity';
import { filterRange, formatDate, formatDateTime } from '../../lib/insights/time';
import { NotInExport, PageHeader, RankedList, Section, StatTile } from '../../components/common';
import { VirtualTable } from '../../components/VirtualTable';
import type { LikedItem } from '../../lib/model';
import { OwnerCell, UrlCell } from './LikesPage';
import { isoDate } from '../../lib/csv';

export default function SavedPage() {
  const d = useData();
  const range = useRange();
  const tz = useTimeZone();
  const posts = React.useMemo(() => [...filterRange(d.saved.posts, range)].reverse(), [d, range]);
  const music = React.useMemo(() => filterRange(d.saved.music, range), [d, range]);
  if (!d.capabilities.saved) return <NotInExport what="saved items" />;
  const artists = topCounts(music, (m) => m.artist, 5);
  return (
    <div className="space-y-6">
      <PageHeader title="Saved" icon={Bookmark} description="Posts and music you saved." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatTile label="Saved posts" value={posts.length} />
        <StatTile label="Saved songs" value={music.length} />
        <StatTile label="Top artist" value={artists[0]?.key ?? '—'} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Saved posts" className="lg:col-span-2">
          <VirtualTable<LikedItem>
            label="Saved posts"
            rows={posts}
            csvName="saved-posts"
            search={(r, q) => !!r.owner?.includes(q)}
            columns={[
              { key: 'owner', header: 'Account', render: (r) => <OwnerCell owner={r.owner} />, csv: (r) => r.owner ?? '' },
              { key: 'date', header: 'Saved', render: (r) => formatDateTime(r.ts, tz), csv: (r) => isoDate(r.ts), secondary: true },
              { key: 'url', header: '', width: '40px', render: (r) => <UrlCell url={r.url} />, csv: (r) => r.url ?? '' },
            ]}
          />
        </Section>
        <Section title="Saved music">
          {music.length ? (
            <ul className="space-y-2">
              {music.map((m, i) => (
                <li key={i} className="flex items-center gap-3 rounded-xl bg-muted/60 px-3 py-2.5">
                  <Music className="size-4 shrink-0 text-accent" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{m.title}</div>
                    <div className="truncate text-xs text-muted-foreground">{m.artist ?? 'Unknown artist'}</div>
                  </div>
                  <span className="text-xs text-muted-foreground">{formatDate(m.ts, tz)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No saved music.</p>
          )}
          {artists.length > 1 ? (
            <div className="mt-4">
              <div className="mb-2 text-xs font-medium text-muted-foreground">Top artists</div>
              <RankedList items={artists} linkUsernames={false} />
            </div>
          ) : null}
        </Section>
      </div>
    </div>
  );
}
