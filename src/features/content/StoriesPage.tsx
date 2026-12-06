import * as React from 'react';
import { CircleDashed } from 'lucide-react';
import { useData, useRange } from '../../app/hooks';
import { useTimeZone } from '../../app/store';
import { filterRange, formatDate, localParts, monthLabel } from '../../lib/insights/time';
import { byHour, byMonth } from '../../lib/insights/activity';
import { NotInExport, PageHeader, Private, Section, StatTile } from '../../components/common';
import { HourChart, MonthChart } from '../../components/charts';
import { Lightbox, MediaThumb, type LightboxItem } from './media';
import { fmt } from '../../lib/cn';

export default function StoriesPage() {
  const d = useData();
  const range = useRange();
  const tz = useTimeZone();
  const stories = React.useMemo(() => filterRange(d.content.stories, range), [d, range]);
  const months = React.useMemo(() => byMonth(stories, tz), [stories, tz]);
  const groups = React.useMemo(() => {
    const m = new Map<string, typeof stories>();
    for (const s of stories) {
      const k = s.ts ? localParts(s.ts, tz).monthKey : 'unknown';
      m.set(k, [...(m.get(k) ?? []), s]);
    }
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [stories, tz]);
  const flat = groups.flatMap(([, l]) => l);
  const [index, setIndex] = React.useState<number | null>(null);
  if (!d.capabilities.stories) return <NotInExport what="stories" />;
  const best = months.reduce<{ month: string; count: number } | null>((b, x) => (!b || x.count > b.count ? x : b), null);
  const activeMonths = months.filter((m) => m.count > 0).length;
  const items: LightboxItem[] = flat.map((s) => ({ media: s, caption: <>{formatDate(s.ts, tz, { dateStyle: 'medium', timeStyle: 'short' })}{s.caption ? <> · <Private>{s.caption}</Private></> : null}</> }));
  let i = -1;
  return (
    <div className="space-y-6">
      <PageHeader title="Stories" icon={CircleDashed} description="Every story you posted, grouped by month." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Stories posted" value={stories.length} />
        <StatTile label="Most active month" value={best ? monthLabel(best.month) : '—'} hint={best ? `${fmt(best.count)} stories` : undefined} />
        <StatTile label="Months with stories" value={activeMonths} />
        <StatTile label="Videos" value={stories.filter((s) => s.kind === 'video').length} hint={`${fmt(stories.filter((s) => s.kind === 'image').length)} photos`} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Stories by month" className="lg:col-span-2">
          <MonthChart data={months} series={[{ key: 'count', name: 'Stories' }]} caption="Stories posted per month" />
        </Section>
        <Section title="Time of day">
          <HourChart hours={byHour(stories, tz)} caption="Stories posted by hour" />
        </Section>
      </div>
      {groups.map(([month, list]) => (
        <section key={month} aria-labelledby={`m-${month}`}>
          <h2 id={`m-${month}`} className="mb-3 text-sm font-semibold">
            {month === 'unknown' ? 'Unknown date' : monthLabel(month).replace(/ (\d\d)$/, " '$1")} <span className="font-normal text-muted-foreground">· {list.length}</span>
          </h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
            {list.map((s) => {
              i++;
              const idx = i;
              return <MediaThumb key={s.uri + idx} media={s} className="aspect-[9/16] w-full" label={`Story from ${formatDate(s.ts, tz)}`} onClick={() => setIndex(idx)} />;
            })}
          </div>
        </section>
      ))}
      <Lightbox items={items} index={index} onIndex={setIndex} />
    </div>
  );
}
