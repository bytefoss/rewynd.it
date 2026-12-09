import * as React from 'react';
import { Link } from 'react-router';
import { ArrowRight, Inbox, type LucideIcon } from 'lucide-react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { cn, fmt } from '../lib/cn';
import { Card, CardContent, CardHeader, CardTitle } from './ui';

/** Wraps personal data so Privacy blur mode can blur it. */
export function Private({ children, as: As = 'span', className }: { children: React.ReactNode; as?: 'span' | 'div'; className?: string }) {
  return (
    <As data-private="" className={className}>
      {children}
    </As>
  );
}

export function PageHeader({ title, description, actions, icon: Icon }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; icon?: LucideIcon }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight">
          {Icon ? <Icon className="size-6 text-accent" aria-hidden /> : null}
          {title}
        </h1>
        {description ? <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** Counts up to `value` the first time it shows, so numbers land with a little momentum. */
function CountUp({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = React.useState(0);
  React.useEffect(() => {
    if (reduce) return;
    const run = animate(0, value, { duration: 0.9, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setShown(Math.round(v)) });
    return () => run.stop();
  }, [value, reduce]);
  return <>{fmt(reduce ? value : shown)}</>;
}

export function StatTile({
  label,
  value,
  hint,
  to,
  icon: Icon,
  disabled,
}: {
  label: string;
  value: number | string | null | undefined;
  hint?: React.ReactNode;
  to?: string;
  icon?: LucideIcon;
  disabled?: boolean;
}) {
  const linked = !!to && !disabled;
  const body = (
    <div
      className={cn(
        'group relative flex h-full flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-4',
        // Clickable tiles read as raised cards with a visible arrow, so they look tappable without hover (phones).
        linked &&
          'shadow-sm transition-[border-color,box-shadow,transform] duration-150 group-hover/tile:-translate-y-0.5 group-hover/tile:border-accent/60 group-hover/tile:shadow-md group-active/tile:translate-y-0 group-active/tile:scale-[0.99] motion-reduce:transform-none',
        disabled && 'opacity-55',
      )}
      title={disabled ? 'Not in your export' : undefined}
    >
      <div className="flex items-start justify-between gap-2 text-[13px] text-muted-foreground">
        <span className="flex items-start gap-1.5 pt-1">
          {Icon ? <Icon className="mt-px size-4 shrink-0" aria-hidden /> : null}
          {label}
        </span>
        {linked ? (
          <span
            className="grid size-7 shrink-0 place-items-center rounded-full border border-border bg-muted/60 text-foreground/70 transition-colors duration-150 group-hover/tile:border-accent group-hover/tile:bg-accent group-hover/tile:text-accent-foreground"
            aria-hidden
          >
            <ArrowRight className="size-3.5 transition-transform duration-150 group-hover/tile:translate-x-0.5 motion-reduce:transform-none" />
          </span>
        ) : null}
      </div>
      <div>
        <div className="font-display text-[28px] font-semibold leading-none tracking-tight tabular">
          {disabled ? '—' : typeof value === 'number' ? <CountUp value={value} /> : (value ?? '—')}
        </div>
        {hint ? <div className="mt-1.5 text-xs text-muted-foreground">{disabled ? 'Not in your export' : hint}</div> : null}
      </div>
    </div>
  );
  if (linked)
    return (
      <Link
        to={to}
        className="group/tile block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        aria-label={`${label}: ${typeof value === 'number' ? fmt(value) : value}. View details`}
      >
        {body}
      </Link>
    );
  return body;
}

export function EmptyState({ title, description, icon: Icon = Inbox, action }: { title: string; description?: React.ReactNode; icon?: LucideIcon; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border px-6 py-14 text-center">
      <div className="mb-3 rounded-2xl bg-muted p-3 text-muted-foreground">
        <Icon className="size-6" aria-hidden />
      </div>
      <h3 className="font-medium">{title}</h3>
      {description ? <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function NotInExport({ what }: { what: string }) {
  return (
    <EmptyState
      title={`No ${what} in your export`}
      description="This file wasn't included in the archive you loaded. If you requested a partial export or a short date range, request a new one with “All time” and every information type selected."
    />
  );
}

/* ------------------------------------------------------------------ Avatar */
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function Avatar({ name, size = 36, className }: { name: string; size?: number; className?: string }) {
  const h = hash(name || '?');
  const h1 = h % 360;
  const h2 = (h1 + 40 + ((h >> 8) % 60)) % 360;
  const letters = (name || '?')
    .replace(/^[@._]+/, '')
    .replace(/[._]+/g, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => [...p][0] ?? '')
    .join('')
    .toUpperCase();
  return (
    <span
      aria-hidden
      data-private=""
      className={cn('inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white', className)}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.38,
        background: `linear-gradient(135deg, oklch(0.62 0.13 ${h1}), oklch(0.5 0.14 ${h2}))`,
      }}
    >
      {letters || '?'}
    </span>
  );
}

/* ------------------------------------------------------------ RankedList */
export function RankedList({
  items,
  empty = 'Nothing to show',
  render,
  max,
  linkUsernames = true,
}: {
  items: { key: string; count: number }[];
  empty?: string;
  render?: (key: string) => React.ReactNode;
  max?: number;
  linkUsernames?: boolean;
}) {
  if (!items.length) return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>;
  const top = max ?? items[0].count;
  return (
    <ol className="space-y-1.5">
      {items.map((it, i) => (
        <li key={it.key} className="relative flex items-center gap-3 overflow-hidden rounded-xl px-2.5 py-2">
          <span
            className="absolute inset-y-0 left-0 rounded-xl bg-accent-soft/70"
            style={{ width: `${Math.max(4, (it.count / top) * 100)}%` }}
            aria-hidden
          />
          <span className="relative w-5 text-right text-xs tabular text-muted-foreground">{i + 1}</span>
          <span className="relative min-w-0 flex-1 truncate text-sm">
            {render ? (
              render(it.key)
            ) : linkUsernames ? (
              <Private>{it.key}</Private>
            ) : (
              it.key
            )}
          </span>
          <span className="relative text-sm font-medium tabular">{fmt(it.count)}</span>
        </li>
      ))}
    </ol>
  );
}

export function Section({ title, description, children, className, actions }: { title: string; description?: string; children: React.ReactNode; className?: string; actions?: React.ReactNode }) {
  return (
    <Card className={cn('min-w-0', className)}>
      <CardHeader>
        <div>
          <CardTitle>{title}</CardTitle>
          {description ? <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p> : null}
        </div>
        {actions}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function FadeIn({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={cn('min-w-0', className)}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
}

export function ProfileLink({ username, children, className }: { username: string; children?: React.ReactNode; className?: string }) {
  return (
    <a
      href={`https://instagram.com/${encodeURIComponent(username)}`}
      target="_blank"
      rel="noopener noreferrer"
      className={cn('inline-flex items-center gap-1 hover:text-accent hover:underline', className)}
      aria-label={`Open ${username} on Instagram (external)`}
    >
      {children ?? <Private>@{username}</Private>}
    </a>
  );
}

export function KV({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/70 py-2 text-sm last:border-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-medium">{children}</dd>
    </div>
  );
}
