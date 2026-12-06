import * as React from 'react';
import { Link } from 'react-router';
import { Activity } from 'lucide-react';
import { useData, useRange, useRangeLabel } from '../../app/hooks';
import { useTimeZone } from '../../app/store';
import { formatDuration, messageStats, threadPeer } from '../../lib/insights/messages';
import { formatDate } from '../../lib/insights/time';
import { NotInExport, PageHeader, Private, RankedList, Section, StatTile } from '../../components/common';
import { Heatmap, MonthChart } from '../../components/charts';
import { fmt, pct } from '../../lib/cn';

export default function MessagesOverview() {
  const d = useData();
  const range = useRange();
  const tz = useTimeZone();
  const label = useRangeLabel();
  const s = React.useMemo(() => messageStats(d.messages.threads, d.messages.me, range, tz), [d, range, tz]);
  if (!d.capabilities.messages) return <NotInExport what="messages" />;
  const byId = new Map(d.messages.threads.map((t) => [t.id, t]));
  const top = s.topChats.slice(0, 10);
  const startsTotal = s.starts.me + s.starts.them;
  return (
    <div className="space-y-6">
      <PageHeader title="Messages" icon={Activity} description={`Your DMs at a glance · ${label}. Read-only — nothing is ever sent.`} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatTile label="Messages" value={s.total} hint={`${fmt(s.sent)} sent · ${fmt(s.received)} received`} />
        <StatTile label="Active chats" value={s.activeChats} to="/messages/chats" />
        <StatTile label="Days chatted" value={s.daysChatted} />
        <StatTile label="You start" value={pct(s.starts.me, startsTotal)} hint="of conversations (after 6h quiet)" />
        <StatTile label="Your reply time" value={formatDuration(s.replyMedianMs.me)} hint={`Theirs: ${formatDuration(s.replyMedianMs.them)} (median, 1:1)`} />
        <StatTile label="Words you sent" value={s.words} />
        <StatTile label="Voice notes" value={s.voice.sent + s.voice.received} hint={`${fmt(s.voice.sent)} sent · ${fmt(s.voice.received)} received`} />
        <StatTile label="Photos" value={s.photos.sent + s.photos.received} hint={`${fmt(s.photos.sent)} sent · ${fmt(s.photos.received)} received`} />
        <StatTile label="Posts & reels shared" value={s.shares.sent + s.shares.received} hint={`${fmt(s.shares.sent)} sent · ${fmt(s.shares.received)} received`} />
        <StatTile label="Reactions" value={s.reactions.given + s.reactions.received} hint={`${fmt(s.reactions.given)} given · ${fmt(s.reactions.received)} received`} />
        <StatTile label="Longest streak" value={s.longestStreak ? `${s.longestStreak.days} days` : '—'} hint={s.longestStreak ? <Private>{s.longestStreak.thread}</Private> : undefined} />
        <StatTile label="Busiest day" value={s.busiestDay ? formatDate(Date.parse(`${s.busiestDay.day}T12:00:00Z`), 'UTC') : '—'} hint={s.busiestDay ? `${fmt(s.busiestDay.count)} messages` : undefined} />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Section title="Top 10 chats" className="lg:col-span-5">
          <RankedList
            items={top.map((c) => ({ key: c.id, count: c.total }))}
            render={(id) => {
              const t = byId.get(id)!;
              return (
                <Link to={`/messages/chats/${encodeURIComponent(id)}`} className="hover:text-accent">
                  <Private>{threadPeer(t, d.messages.me)}</Private>
                  {t.isGroup ? <span className="ml-1 text-xs text-muted-foreground">· group</span> : null}
                </Link>
              );
            }}
          />
        </Section>
        <Section title="When you chat" className="lg:col-span-7">
          <Heatmap matrix={s.heat} caption="Messages by weekday and hour" />
        </Section>
      </div>

      <Section title="Chats by month">
        <MonthChart
          data={s.byMonth}
          stacked
          series={[
            { key: 'sent', name: 'Sent' },
            { key: 'received', name: 'Received' },
          ]}
          caption="Messages sent and received per month"
        />
      </Section>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <Section title="Who starts conversations" description="First message after 6+ hours of silence">
          <div className="space-y-3">
            {top.slice(0, 6).map((c) => {
              const tot = c.starts.me + c.starts.them;
              const mine = tot ? (c.starts.me / tot) * 100 : 0;
              return (
                <div key={c.id}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="truncate">
                      <Private>{threadPeer(byId.get(c.id)!, d.messages.me)}</Private>
                    </span>
                    <span className="tabular text-muted-foreground">You {Math.round(mine)}%</span>
                  </div>
                  <div className="flex h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <span className="bg-accent" style={{ width: `${mine}%` }} />
                    <span className="bg-[var(--chart-2)]" style={{ width: `${100 - mine}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Section>
        <Section title="Creators you share most" description="Posts & reels you sent in DMs">
          <RankedList items={s.topSharedCreators.slice(0, 8).map((t) => ({ ...t, key: `@${t.key}` }))} empty="No shared posts" />
        </Section>
        <Section title="Your emoji">
          <div className="flex flex-wrap gap-2">
            {s.topEmoji.length ? (
              s.topEmoji.map((e) => (
                <span key={e.key} className="rounded-xl bg-muted px-2.5 py-1.5 text-xl">
                  {e.key} <span className="text-xs text-muted-foreground tabular">{fmt(e.count)}</span>
                </span>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No emoji in your messages.</p>
            )}
          </div>
        </Section>
        <Section title="Reactions">
          <div className="space-y-3 text-sm">
            <div>
              <div className="mb-1.5 text-xs text-muted-foreground">You react with</div>
              <div className="flex flex-wrap gap-2">
                {s.reactions.topGiven.map((r) => (
                  <span key={r.key} className="rounded-xl bg-muted px-2.5 py-1 text-lg">
                    {r.key} <span className="text-xs text-muted-foreground tabular">{fmt(r.count)}</span>
                  </span>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-xs text-muted-foreground">People react to you with</div>
              <div className="flex flex-wrap gap-2">
                {s.reactions.topReceived.map((r) => (
                  <span key={r.key} className="rounded-xl bg-muted px-2.5 py-1 text-lg">
                    {r.key} <span className="text-xs text-muted-foreground tabular">{fmt(r.count)}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Section>
      </div>
    </div>
  );
}
