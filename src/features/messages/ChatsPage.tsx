import * as React from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowLeft, ChevronDown, ChevronUp, ExternalLink, MessageCircle, MessagesSquare, Search, Users } from 'lucide-react';
import { useData, useRange } from '../../app/hooks';
import { useTimeZone } from '../../app/store';
import type { Message, Thread } from '../../lib/model';
import { threadPeer, threadStat } from '../../lib/insights/messages';
import { formatDate, inRange, localParts } from '../../lib/insights/time';
import { cn, fmt } from '../../lib/cn';
import { Avatar, EmptyState, NotInExport, PageHeader, Private } from '../../components/common';
import { Button, Input } from '../../components/ui';
import { AudioClip, Lightbox, MediaThumb, type LightboxItem } from '../content/media';
import { mediaKind } from '../../lib/parse/normalize';
import { useMediaQuery } from '../../lib/useMediaQuery';

type Row = { kind: 'date'; key: string; label: string } | { kind: 'msg'; key: string; m: Message; mine: boolean; showName: boolean };

function ThreadList({ threads, activeId, base }: { threads: Thread[]; activeId?: string; base: string }) {
  const d = useData();
  const tz = useTimeZone();
  const [q, setQ] = React.useState('');
  const filtered = React.useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? threads.filter((t) => t.title.toLowerCase().includes(s) || t.participants.some((p) => p.toLowerCase().includes(s))) : threads;
  }, [threads, q]);
  const ref = React.useRef<HTMLDivElement>(null);
  const v = useVirtualizer({ count: filtered.length, getScrollElement: () => ref.current, estimateSize: () => 64, overscan: 10 });
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="relative p-3">
        <Search className="pointer-events-none absolute left-6 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats" className="pl-9" aria-label="Search chats" />
      </div>
      <div ref={ref} className="min-h-0 flex-1 overflow-y-auto px-2 pb-2 scrollbar-thin">
        <ul style={{ height: v.getTotalSize(), position: 'relative' }} aria-label="Chats">
          {v.getVirtualItems().map((vi) => {
            const t = filtered[vi.index];
            const last = t.messages.at(-1);
            const name = threadPeer(t, d.messages.me);
            return (
              <li key={t.id} className="absolute inset-x-0" style={{ transform: `translateY(${vi.start}px)`, height: 64 }}>
                <Link
                  to={`${base}/${encodeURIComponent(t.id)}`}
                  aria-current={activeId === t.id ? 'page' : undefined}
                  className={cn('flex h-[60px] items-center gap-3 rounded-xl px-2.5 transition-colors', activeId === t.id ? 'bg-accent-soft' : 'hover:bg-muted')}
                >
                  {t.isGroup ? (
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      <Users className="size-4" />
                    </span>
                  ) : (
                    <Avatar name={name} size={40} />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">
                        <Private>{name}</Private>
                      </span>
                      <span className="shrink-0 text-[11px] text-muted-foreground tabular">{last ? formatDate(last.ts, tz, { month: 'short', day: 'numeric', year: '2-digit' }) : ''}</span>
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {fmt(t.messages.length)} messages{t.isGroup ? ` · ${t.participants.length} people` : ''}
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
        {!filtered.length ? <p className="py-8 text-center text-sm text-muted-foreground">No chats match.</p> : null}
      </div>
    </div>
  );
}

function ShareCard({ share, mine }: { share: NonNullable<Message['share']>; mine: boolean }) {
  return (
    <div className={cn('mt-1 max-w-[260px] rounded-xl border p-2.5 text-xs', mine ? 'border-white/25 bg-white/10' : 'border-border bg-card')}>
      {share.owner ? (
        <div className="font-semibold">
          <Private>@{share.owner}</Private>
        </div>
      ) : null}
      {share.text ? (
        <p className="mt-0.5 line-clamp-3 opacity-90">
          <Private>{share.text}</Private>
        </p>
      ) : null}
      {share.link ? (
        <a href={share.link} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline">
          <ExternalLink className="size-3" /> Open on Instagram
        </a>
      ) : null}
    </div>
  );
}

function Bubble({ m, mine, showName, highlight, onMedia }: { m: Message; mine: boolean; showName: boolean; highlight: boolean; onMedia: (uri: string) => void }) {
  const tz = useTimeZone();
  const media = [...(m.photos ?? []), ...(m.videos ?? []), ...(m.gifs ?? [])];
  return (
    <div className={cn('flex px-3 py-0.5', mine ? 'justify-end' : 'justify-start')}>
      <div className={cn('max-w-[78%] sm:max-w-[65%]', mine && 'items-end')}>
        {showName ? (
          <div className="mb-0.5 ml-2 text-[11px] text-muted-foreground">
            <Private>{m.sender}</Private>
          </div>
        ) : null}
        <div
          className={cn(
            'relative rounded-2xl px-3.5 py-2 text-[14px] leading-snug',
            mine ? 'rounded-br-md bg-accent text-accent-foreground' : 'rounded-bl-md bg-muted',
            highlight && 'ring-2 ring-highlight ring-offset-2 ring-offset-background',
          )}
          title={formatDate(m.ts, tz, { dateStyle: 'medium', timeStyle: 'short' })}
        >
          {m.text ? (
            <p className="whitespace-pre-wrap break-words" data-private="">
              {m.text}
            </p>
          ) : null}
          {m.share ? <ShareCard share={m.share} mine={mine} /> : null}
          {media.length ? (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {media.map((u) => (
                <MediaThumb key={u} media={{ uri: u, kind: mediaKind(u) }} className="size-32" label="Open photo" onClick={() => onMedia(u)} />
              ))}
            </div>
          ) : null}
          {m.audio?.map((u) => (
            <div key={u} className="mt-1">
              <AudioClip uri={u} />
            </div>
          ))}
          {m.files?.length ? <div className="mt-1 text-xs opacity-80">📎 {m.files.length} file(s)</div> : null}
          {!m.text && !m.share && !media.length && !m.audio && !m.files ? <span className="text-xs italic opacity-70">{m.unsent ? 'Unsent message' : 'Unsupported message'}</span> : null}
          <div className={cn('mt-1 text-right text-[10px] tabular', mine ? 'text-accent-foreground/70' : 'text-muted-foreground')}>
            {formatDate(m.ts, tz, { timeStyle: 'short' })}
          </div>
        </div>
        {m.reactions?.length ? (
          <div className={cn('-mt-1.5 flex gap-1', mine ? 'justify-end pr-2' : 'pl-2')}>
            {m.reactions.map((r, i) => (
              <span key={i} className="rounded-full border border-border bg-card px-1.5 py-0.5 text-xs shadow-sm" title={r.actor}>
                {r.reaction}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ChatViewer({ t, back }: { t: Thread; back: string }) {
  const d = useData();
  const tz = useTimeZone();
  const range = useRange();
  const me = d.messages.me;
  const stat = React.useMemo(() => threadStat(t, me, { start: null, end: null }, tz), [t, me, tz]);
  const [onlyRange, setOnlyRange] = React.useState(false);
  const rows = React.useMemo<Row[]>(() => {
    const out: Row[] = [];
    let lastDay = '';
    let lastSender = '';
    for (const m of t.messages) {
      if (onlyRange && !inRange(m.ts, range)) continue;
      const day = localParts(m.ts, tz).dayKey;
      if (day !== lastDay) {
        out.push({ kind: 'date', key: `d-${day}`, label: formatDate(m.ts, tz, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) });
        lastDay = day;
        lastSender = '';
      }
      const mine = m.sender === me;
      out.push({ kind: 'msg', key: `m-${m.ts}-${out.length}`, m, mine, showName: t.isGroup && !mine && m.sender !== lastSender });
      lastSender = m.sender;
    }
    return out;
  }, [t, tz, me, onlyRange, range]);

  const [q, setQ] = React.useState('');
  const deferred = React.useDeferredValue(q.trim().toLowerCase());
  const hits = React.useMemo(() => {
    if (deferred.length < 2) return [];
    const out: number[] = [];
    rows.forEach((r, i) => {
      if (r.kind === 'msg' && (r.m.text?.toLowerCase().includes(deferred) || r.m.share?.text?.toLowerCase().includes(deferred))) out.push(i);
    });
    return out;
  }, [rows, deferred]);
  const [hit, setHit] = React.useState(0);

  const ref = React.useRef<HTMLDivElement>(null);
  const v = useVirtualizer({
    count: rows.length,
    getScrollElement: () => ref.current,
    estimateSize: (i) => (rows[i].kind === 'date' ? 40 : 64),
    overscan: 10,
    getItemKey: (i) => rows[i].key,
  });
  React.useEffect(() => {
    if (rows.length) v.scrollToIndex(rows.length - 1, { align: 'end' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.id]);
  React.useEffect(() => {
    if (hits.length) v.scrollToIndex(hits[Math.min(hit, hits.length - 1)], { align: 'center' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hit, hits]);

  const mediaRows = React.useMemo(() => t.messages.flatMap((m) => [...(m.photos ?? []), ...(m.videos ?? []), ...(m.gifs ?? [])]), [t]);
  const lb: LightboxItem[] = mediaRows.map((u) => ({ media: { uri: u, kind: mediaKind(u) } }));
  const [lbIndex, setLbIndex] = React.useState<number | null>(null);
  const name = threadPeer(t, me);
  const activeHit = hits.length ? hits[Math.min(hit, hits.length - 1)] : -1;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b border-border px-3 py-3">
        <Button variant="ghost" size="icon" asChild className="md:hidden">
          <Link to={back} aria-label="Back to chats">
            <ArrowLeft />
          </Link>
        </Button>
        {t.isGroup ? <span className="flex size-10 items-center justify-center rounded-full bg-muted"><Users className="size-4" /></span> : <Avatar name={name} size={40} />}
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">
            <Private>{name}</Private>
          </div>
          <div className="truncate text-xs text-muted-foreground tabular">
            {fmt(stat.total)} messages · you {fmt(stat.sent)} · them {fmt(stat.received)} · since {formatDate(stat.first, tz)} · longest streak {stat.longestStreak}d
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setHit(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && hits.length) setHit((h) => (e.shiftKey ? (h - 1 + hits.length) % hits.length : (h + 1) % hits.length));
            }}
            placeholder="Search in this chat"
            className="h-9 pl-9"
            aria-label="Search in this chat"
          />
        </div>
        {deferred.length >= 2 ? (
          <span className="text-xs tabular text-muted-foreground" aria-live="polite">
            {hits.length ? `${Math.min(hit, hits.length - 1) + 1}/${hits.length}` : 'No matches'}
          </span>
        ) : null}
        <Button variant="ghost" size="icon" aria-label="Previous match" disabled={!hits.length} onClick={() => setHit((h) => (h - 1 + hits.length) % hits.length)}>
          <ChevronUp />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Next match" disabled={!hits.length} onClick={() => setHit((h) => (h + 1) % hits.length)}>
          <ChevronDown />
        </Button>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <input type="checkbox" checked={onlyRange} onChange={(e) => setOnlyRange(e.target.checked)} className="accent-[var(--accent)]" /> Only selected date range
        </label>
      </div>
      <div ref={ref} className="min-h-0 flex-1 overflow-y-auto py-3 scrollbar-thin" role="log" aria-label={`Messages with ${name}`}>
        <div style={{ height: v.getTotalSize(), position: 'relative' }}>
          {v.getVirtualItems().map((vi) => {
            const r = rows[vi.index];
            return (
              <div key={vi.key} data-index={vi.index} ref={v.measureElement} className="absolute inset-x-0" style={{ transform: `translateY(${vi.start}px)` }}>
                {r.kind === 'date' ? (
                  <div className="flex justify-center py-2">
                    <span className="rounded-full bg-muted px-3 py-1 text-[11px] font-medium text-muted-foreground">{r.label}</span>
                  </div>
                ) : (
                  <Bubble m={r.m} mine={r.mine} showName={r.showName} highlight={vi.index === activeHit} onMedia={(u) => setLbIndex(mediaRows.indexOf(u))} />
                )}
              </div>
            );
          })}
        </div>
      </div>
      <Lightbox items={lb} index={lbIndex} onIndex={setLbIndex} />
    </div>
  );
}

export default function ChatsPage({ requests }: { requests?: boolean }) {
  const d = useData();
  const { id } = useParams();
  const nav = useNavigate();
  const wide = useMediaQuery('(min-width: 768px)');
  const threads = requests ? d.messages.requests : d.messages.threads;
  const base = requests ? '/messages/requests' : '/messages/chats';
  const active = id ? threads.find((t) => t.id === decodeURIComponent(id)) : undefined;

  React.useEffect(() => {
    if (wide && !id && threads[0]) nav(`${base}/${encodeURIComponent(threads[0].id)}`, { replace: true });
  }, [wide, id, threads, base, nav]);

  if (!threads.length) return requests ? <EmptyState icon={MessageCircle} title="No message requests" description="Your export doesn't include any pending message requests." /> : <NotInExport what="messages" />;

  return (
    <div>
      <PageHeader title={requests ? 'Message requests' : 'Chats'} icon={requests ? MessageCircle : MessagesSquare} description="A read-only viewer for your conversations. Media loads from your ZIP as you scroll." />
      <div className="grid h-[calc(100dvh-14rem)] min-h-[460px] overflow-hidden rounded-2xl border border-border bg-card md:grid-cols-[300px_1fr] lg:grid-cols-[340px_1fr]">
        <div className={cn('min-h-0 border-r border-border', active && !wide && 'hidden')}>
          <ThreadList threads={threads} activeId={active?.id} base={base} />
        </div>
        <div className={cn('min-h-0', !active && !wide && 'hidden')}>
          {active ? <ChatViewer key={active.id} t={active} back={base} /> : <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Select a chat</div>}
        </div>
      </div>
    </div>
  );
}
