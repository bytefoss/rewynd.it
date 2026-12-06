import * as React from 'react';
import { Heart, ExternalLink } from 'lucide-react';
import { Link } from 'react-router';
import { useData, useRange } from '../../app/hooks';
import { useTimeZone } from '../../app/store';
import { brandPartners, byHour, byMonth, topCounts } from '../../lib/insights/activity';
import { filterRange, formatDateTime } from '../../lib/insights/time';
import { NotInExport, PageHeader, Private, RankedList, Section, StatTile } from '../../components/common';
import { HourChart, MonthChart } from '../../components/charts';
import { VirtualTable } from '../../components/VirtualTable';
import type { LikedItem } from '../../lib/model';
import { fmt } from '../../lib/cn';
import { isoDate } from '../../lib/csv';

export function OwnerCell({ owner }: { owner?: string }) {
  if (!owner) return <span className="text-muted-foreground">Unknown</span>;
  return (
    <Link to={`/people/${encodeURIComponent(owner)}`} className="font-medium hover:text-accent">
      <Private>@{owner}</Private>
    </Link>
  );
}

export function UrlCell({ url }: { url?: string }) {
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-lg p-1 text-muted-foreground hover:text-foreground" aria-label="Open post on Instagram (external)">
      <ExternalLink className="size-4" />
    </a>
  );
}

export default function LikesPage() {
  const d = useData();
  const range = useRange();
  const tz = useTimeZone();
  const likes = React.useMemo(() => filterRange(d.likes.posts, range), [d, range]);
  const months = React.useMemo(() => byMonth(likes, tz), [likes, tz]);
  const hours = React.useMemo(() => byHour(likes, tz), [likes, tz]);
  const top = React.useMemo(() => topCounts(likes, (l) => l.owner, 15), [likes]);
  const tags = React.useMemo(() => topCounts(likes, (l) => l.hashtags, 15), [likes]);
  const brands = React.useMemo(() => brandPartners(likes, 10), [likes]);
  const rows = React.useMemo(() => [...likes].reverse(), [likes]);
  const comments = React.useMemo(() => filterRange(d.likes.comments, range), [d, range]);
  if (!d.capabilities.likes) return <NotInExport what="likes" />;
  const distinct = new Set(likes.map((l) => l.owner)).size;
  const days = months.filter((m) => m.count).length;
  return (
    <div className="space-y-6">
      <PageHeader title="Likes" icon={Heart} description="Every post you liked, who posted it and when." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Posts liked" value={likes.length} />
        <StatTile label="Different accounts" value={distinct} />
        <StatTile label="Per active month" value={days ? Math.round(likes.length / days) : 0} hint="average" />
        <StatTile label="Comments liked" value={comments.length} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Likes by month" className="lg:col-span-2">
          <MonthChart data={months} series={[{ key: 'count', name: 'Likes' }]} caption="Likes per month" />
        </Section>
        <Section title="Time of day">
          <HourChart hours={hours} caption="Likes by hour of day" />
        </Section>
      </div>
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Section title="Accounts you like most">
          <RankedList items={top.map((t) => ({ ...t, key: `@${t.key}` }))} />
        </Section>
        <Section title="Top hashtags" description="From posts you liked">
          <RankedList items={tags} empty="No hashtags on liked posts" />
        </Section>
        <Section title="Brand partnerships" description="Paid-partnership posts you liked">
          <RankedList items={brands.map((t) => ({ ...t, key: `@${t.key}` }))} empty="None of your liked posts were paid partnerships" />
        </Section>
      </div>
      <Section title="All liked posts" description={`${fmt(rows.length)} in range`}>
        <VirtualTable<LikedItem>
          label="Liked posts"
          rows={rows}
          csvName="liked-posts"
          search={(r, q) => !!r.owner?.includes(q) || !!r.hashtags?.some((h) => h.includes(q)) || !!r.ownerName?.toLowerCase().includes(q)}
          searchPlaceholder="Search @account or #hashtag"
          columns={[
            { key: 'owner', header: 'Account', width: 'minmax(160px,1.2fr)', render: (r) => <OwnerCell owner={r.owner} />, csv: (r) => r.owner ?? '' },
            { key: 'date', header: 'Liked', width: 'minmax(150px,1fr)', render: (r) => formatDateTime(r.ts, tz), csv: (r) => isoDate(r.ts), secondary: true },
            { key: 'tags', header: 'Hashtags', width: 'minmax(0,1.5fr)', render: (r) => <span className="text-muted-foreground">{r.hashtags?.join(' ')}</span>, csv: (r) => r.hashtags?.join(' ') ?? '', secondary: true },
            { key: 'url', header: '', width: '40px', render: (r) => <UrlCell url={r.url} />, csv: (r) => r.url ?? '' },
          ]}
        />
      </Section>
    </div>
  );
}
