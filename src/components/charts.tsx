import * as React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useReducedMotion } from 'framer-motion';
import { cn, fmt } from '../lib/cn';
import { SegmentedToggle, Skeleton } from './ui';
import { WEEKDAYS, hourLabel, monthLabel } from '../lib/insights/time';

/** Bars grow and areas sweep in on load and when the range changes; instant with reduced motion. */
function useSeriesAnimation() {
  const reduce = useReducedMotion();
  return { isAnimationActive: !reduce, animationDuration: 700, animationEasing: 'ease-out' } as const;
}

const Skyline3D = React.lazy(() => import('./Skyline3D'));

const axis = { stroke: 'var(--muted-foreground)', fontSize: 11, tickLine: false, axisLine: false } as const;

function ChartTooltip({ active, payload, label, labelFormatter }: { active?: boolean; payload?: { name?: string; value?: number; color?: string }[]; label?: string | number; labelFormatter?: (l: string) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-medium">{labelFormatter ? labelFormatter(String(label)) : label}</div>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2 tabular">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="ml-auto font-medium">{fmt(p.value ?? 0)}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * Screen-reader table alternative for every chart.
 * `sr-only` goes on a wrapper div: a <table> ignores the 1px box and would stretch the page,
 * leaving a blank area to scroll into below the app.
 */
function SrTable({ caption, rows }: { caption: string; rows: [string, ...(string | number)[]][] }) {
  return (
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]}>
              {r.map((c, i) => (i === 0 ? <th key={i}>{c}</th> : <td key={i}>{c}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface Series {
  key: string;
  name: string;
  color?: string;
}

export function MonthChart({
  data,
  series,
  type = 'bar',
  height = 220,
  caption,
  stacked,
}: {
  data: Record<string, number | string>[];
  series: Series[];
  type?: 'bar' | 'area';
  height?: number;
  caption: string;
  stacked?: boolean;
}) {
  const animation = useSeriesAnimation();
  const colors = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)'];
  if (!data.length) return <p className="py-10 text-center text-sm text-muted-foreground">No dated items in this range.</p>;
  const peak = series.length === 1 ? data.reduce((b, x) => (Number(x[series[0].key]) > Number(b[series[0].key]) ? x : b), data[0]) : null;
  return (
    <figure>
      <div style={{ height }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          {type === 'bar' ? (
            <BarChart data={data} margin={{ top: 6, right: 4, left: -18, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="month" tickFormatter={monthLabel} interval="preserveStartEnd" minTickGap={12} {...axis} />
              <YAxis allowDecimals={false} width={44} {...axis} />
              <RTooltip cursor={{ fill: 'var(--muted)' }} content={<ChartTooltip labelFormatter={monthLabel} />} />
              {series.length > 1 ? <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} /> : null}
              {series.map((s, i) => (
                <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color ?? colors[i]} radius={[4, 4, 0, 0]} stackId={stacked ? 'a' : undefined} maxBarSize={28} {...animation} />
              ))}
            </BarChart>
          ) : (
            <AreaChart data={data} margin={{ top: 6, right: 4, left: -18, bottom: 0 }}>
              <defs>
                {series.map((s, i) => (
                  <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={s.color ?? colors[i]} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={s.color ?? colors[i]} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="month" tickFormatter={monthLabel} interval="preserveStartEnd" minTickGap={12} {...axis} />
              <YAxis allowDecimals={false} width={44} {...axis} />
              <RTooltip content={<ChartTooltip labelFormatter={monthLabel} />} />
              {series.length > 1 ? <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} /> : null}
              {series.map((s, i) => (
                <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color ?? colors[i]} strokeWidth={2} fill={`url(#g-${s.key})`} {...animation} />
              ))}
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
      <figcaption className="sr-only">
        {caption}.{peak ? ` Peak: ${monthLabel(String(peak.month))} with ${fmt(Number(peak[series[0].key]))}.` : ''}
      </figcaption>
      <SrTable caption={caption} rows={data.map((d) => [monthLabel(String(d.month)), ...series.map((s) => Number(d[s.key]))])} />
    </figure>
  );
}

export function HourChart({ hours, caption, height = 160 }: { hours: number[]; caption: string; height?: number }) {
  const animation = useSeriesAnimation();
  const data = hours.map((v, h) => ({ hour: h, value: v }));
  const max = Math.max(...hours);
  const peak = hours.indexOf(max);
  return (
    <figure>
      <div style={{ height }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 6, right: 4, left: -18, bottom: 0 }}>
            <XAxis dataKey="hour" tickFormatter={(h: number) => (h % 6 === 0 ? hourLabel(h) : '')} interval={0} {...axis} />
            <YAxis allowDecimals={false} width={44} {...axis} />
            <RTooltip cursor={{ fill: 'var(--muted)' }} content={<ChartTooltip labelFormatter={(l) => hourLabel(Number(l))} />} />
            <Bar dataKey="value" name="Count" radius={[3, 3, 0, 0]} fill="var(--chart-1)" {...animation} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-1 text-xs text-muted-foreground">
        {max > 0 ? `Busiest hour: ${hourLabel(peak)}–${hourLabel((peak + 1) % 24)}` : 'No data in this range'}
      </figcaption>
      <SrTable caption={caption} rows={hours.map((v, h) => [hourLabel(h), v])} />
    </figure>
  );
}

export function Heatmap({ matrix, caption }: { matrix: number[][]; caption: string }) {
  const max = Math.max(1, ...matrix.flat());
  let best = { d: 0, h: 0, v: -1 };
  matrix.forEach((row, d) => row.forEach((v, h) => v > best.v && (best = { d, h, v })));
  const level = (v: number) => (v === 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4)));
  const [view, setView] = React.useState<'grid' | '3d'>('grid');
  return (
    <figure>
      <div className="mb-2 flex justify-end">
        <SegmentedToggle label="Heatmap view" value={view} onChange={setView} options={[{ value: 'grid', label: 'Grid' }, { value: '3d', label: '3D' }]} />
      </div>
      {view === '3d' ? (
        <React.Suspense fallback={<Skeleton className="h-[300px]" />}>
          <Skyline3D matrix={matrix} />
        </React.Suspense>
      ) : (
        <div className="overflow-x-auto scrollbar-thin" aria-hidden>
          <div className="grid min-w-[440px] gap-[3px]" style={{ gridTemplateColumns: '34px repeat(24, minmax(0, 1fr))' }}>
            <span />
            {Array.from({ length: 24 }, (_, h) => (
              <span key={h} className="text-center text-[10px] text-muted-foreground">
                {h % 3 === 0 ? hourLabel(h) : ''}
              </span>
            ))}
            {matrix.map((row, d) => (
              <React.Fragment key={d}>
                <span className="pr-1 text-right text-[11px] leading-[18px] text-muted-foreground">{WEEKDAYS[d]}</span>
                {row.map((v, h) => (
                  <span
                    key={h}
                    title={`${WEEKDAYS[d]} ${hourLabel(h)}: ${fmt(v)}`}
                    className="aspect-square min-h-[14px] rounded-[4px] motion-safe:animate-cell-in"
                    // Diagonal wave from the top-left corner.
                    style={{ background: `var(--heat-${level(v)})`, animationDelay: `${(d + h) * 18}ms` }}
                  />
                ))}
              </React.Fragment>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-muted-foreground">
            Less
            {[0, 1, 2, 3, 4].map((l) => (
              <span key={l} className="size-3 rounded-[3px]" style={{ background: `var(--heat-${l})` }} />
            ))}
            More
          </div>
        </div>
      )}
      <figcaption className="mt-1 text-xs text-muted-foreground">
        {best.v > 0 ? `Most active: ${WEEKDAYS[best.d]}s around ${hourLabel(best.h)}` : 'No activity in this range'}
      </figcaption>
      <SrTable caption={caption} rows={matrix.map((row, d) => [WEEKDAYS[d], ...row])} />
    </figure>
  );
}

export function MiniBars({ values, className }: { values: number[]; className?: string }) {
  const max = Math.max(1, ...values);
  return (
    <div className={cn('flex h-10 items-end gap-[2px]', className)} aria-hidden>
      {values.map((v, i) => (
        <span key={i} className="flex-1 rounded-sm bg-accent/70" style={{ height: `${Math.max(4, (v / max) * 100)}%` }} />
      ))}
    </div>
  );
}
