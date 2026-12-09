import * as React from 'react';
import { Megaphone } from 'lucide-react';
import { useData, useRange } from '../../app/hooks';
import { useTimeZone } from '../../app/store';
import { brandPartners, topCounts } from '../../lib/insights/activity';
import { filterRange, formatDate } from '../../lib/insights/time';
import { NotInExport, PageHeader, Private, RankedList, Section, StatTile } from '../../components/common';
import { VirtualTable } from '../../components/VirtualTable';
import { Badge } from '../../components/ui';
import { FactSections } from './FactSections';
import { fmt } from '../../lib/cn';

export default function AdsPage() {
  const d = useData();
  const range = useRange();
  const tz = useTimeZone();
  const advertisers = React.useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const g of d.ads.advertisers) for (const n of g.names) (m.get(n) ?? m.set(n, new Set()).get(n)!).add(g.category);
    return [...m.entries()].map(([name, cats]) => ({ name, cats: [...cats] })).sort((a, b) => a.name.localeCompare(b.name));
  }, [d]);
  const posts = filterRange(d.ads.postsViewed, range);
  const videos = filterRange(d.ads.videosWatched, range);
  if (!d.capabilities.ads) return <NotInExport what="ads information" />;
  const shortCat = (c: string) =>
    /store you visited/i.test(c) ? 'Store visit' : /website, app or store/i.test(c) ? 'Your activity' : /audience list/i.test(c) ? 'Uploaded your info' : c.slice(0, 32);
  return (
    <div className="space-y-6">
      <PageHeader title="Ads" icon={Megaphone} description="How Meta uses your information for ads, and which advertisers have uploaded lists that matched you." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Advertisers using your info" value={advertisers.length} />
        <StatTile label="Ad categories" value={d.ads.categories.length} />
        <StatTile label="Ad posts viewed" value={posts.length} />
        <StatTile label="Ad videos watched" value={videos.length} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Advertisers using your activity or information" description={`${fmt(advertisers.length)} unique advertisers`} className="lg:col-span-2">
          <VirtualTable<{ name: string; cats: string[] }>
            label="Advertisers"
            rows={advertisers}
            csvName="advertisers"
            search={(r, q) => r.name.toLowerCase().includes(q)}
            searchPlaceholder="Search advertisers"
            columns={[
              { key: 'name', header: 'Advertiser', width: 'minmax(0,1.4fr)', render: (r) => <Private>{r.name}</Private>, csv: (r) => r.name },
              {
                key: 'cats',
                header: 'How they matched you',
                width: 'minmax(0,1fr)',
                render: (r) => (
                  <span className="flex gap-1">
                    {r.cats.map((c) => (
                      <Badge key={c} title={c}>
                        {shortCat(c)}
                      </Badge>
                    ))}
                  </span>
                ),
                csv: (r) => r.cats.join(' | '),
                secondary: true,
              },
            ]}
          />
        </Section>
        <div className="space-y-6">
          <Section title="Categories used to reach you">
            {d.ads.categories.length ? (
              <div className="flex flex-wrap gap-1.5">
                {d.ads.categories.map((c) => (
                  <Badge key={c} tone="accent">
                    {c}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">None listed.</p>
            )}
          </Section>
          <Section title="Ads you saw most" description="Accounts behind ad posts and videos">
            <RankedList items={topCounts([...posts, ...videos], (x) => x.owner, 8).map((t) => ({ ...t, key: `@${t.key}` }))} empty="No ad views recorded" />
          </Section>
          <Section title="Brand partners in ads">
            <RankedList items={brandPartners([...posts, ...videos], 6).map((t) => ({ ...t, key: `@${t.key}` }))} empty="None" />
          </Section>
        </div>
      </div>
      {d.ads.offMeta.length ? (
        <Section title="Off-Meta activity" description="Apps and websites that shared your activity with Meta">
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {d.ads.offMeta.map((o) => (
              <li key={o.name} className="rounded-xl bg-muted/60 px-3 py-2.5">
                <Private as="div" className="font-medium">
                  {o.name}
                </Private>
                <div className="text-xs text-muted-foreground">
                  {fmt(o.events.length)} events
                  {o.events.length ? ` · latest ${formatDate(Math.max(...o.events.map((e) => e.ts ?? 0)) || null, tz)}` : ''}
                  {o.events.length ? ` · ${[...new Set(o.events.map((e) => e.type).filter(Boolean))].slice(0, 3).join(', ')}` : ''}
                </div>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      {d.ads.preferences.length ? (
        <div>
          <h2 className="mb-3 text-lg font-semibold tracking-tight">Ad preferences</h2>
          <FactSections sections={d.ads.preferences} />
        </div>
      ) : null}
    </div>
  );
}
