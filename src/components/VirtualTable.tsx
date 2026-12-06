import * as React from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Download, Search } from 'lucide-react';
import { cn, fmt } from '../lib/cn';
import { Button, Input } from './ui';
import { downloadCsv } from '../lib/csv';
import { useMediaQuery } from '../lib/useMediaQuery';

export interface VColumn<T> {
  key: string;
  header: string;
  width?: string;
  render: (row: T) => React.ReactNode;
  /** Plain value for CSV export. */
  csv?: (row: T) => string | number;
  /** Hide on narrow screens (shown inside the first column's card instead). */
  secondary?: boolean;
  align?: 'right';
  /** Only exported to CSV, never displayed. */
  csvOnly?: boolean;
}

export function VirtualTable<T>({
  rows,
  columns,
  search,
  searchPlaceholder = 'Search',
  rowHeight = 52,
  csvName,
  label,
  empty = 'Nothing to show',
  maxHeight = '64dvh',
}: {
  rows: T[];
  columns: VColumn<T>[];
  search?: (row: T, q: string) => boolean;
  searchPlaceholder?: string;
  rowHeight?: number;
  csvName?: string;
  label: string;
  empty?: string;
  maxHeight?: string;
}) {
  const [q, setQ] = React.useState('');
  const deferred = React.useDeferredValue(q);
  const wide = useMediaQuery('(min-width: 768px)');
  const filtered = React.useMemo(() => {
    const s = deferred.trim().toLowerCase();
    return s && search ? rows.filter((r) => search(r, s)) : rows;
  }, [rows, deferred, search]);
  const shown = columns.filter((c) => !c.csvOnly);
  const cols = wide ? shown : shown.filter((c) => !c.secondary);
  const secondary = wide ? [] : shown.filter((c) => c.secondary);
  const h = wide ? rowHeight : rowHeight + secondary.length * 14;
  const template = cols.map((c) => c.width ?? 'minmax(0,1fr)').join(' ');
  const ref = React.useRef<HTMLDivElement>(null);
  const v = useVirtualizer({ count: filtered.length, getScrollElement: () => ref.current, estimateSize: () => h, overscan: 12 });

  return (
    <div>
      {(search || csvName) && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {search ? (
            <div className="relative min-w-0 flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} className="pl-9" aria-label={`Search ${label}`} />
            </div>
          ) : null}
          <span className="text-sm tabular text-muted-foreground" aria-live="polite">
            {fmt(filtered.length)} rows
          </span>
          {csvName ? (
            <Button
              variant="outline"
              size="sm"
              className="ml-auto"
              onClick={() =>
                downloadCsv(
                  filtered.map((r) => Object.fromEntries(columns.filter((c) => c.csv).map((c) => [c.key, c.csv!(r)]))),
                  `${csvName}.csv`,
                )
              }
            >
              <Download /> Export CSV
            </Button>
          ) : null}
        </div>
      )}
      <div className="overflow-hidden rounded-2xl border border-border bg-card" role="table" aria-label={label} aria-rowcount={filtered.length}>
        <div role="row" className="grid items-center gap-3 border-b border-border bg-muted/40 px-4 text-xs font-medium text-muted-foreground" style={{ gridTemplateColumns: template, height: 40 }}>
          {cols.map((c) => (
            <div role="columnheader" key={c.key} className={cn(c.align === 'right' && 'text-right')}>
              {c.header}
            </div>
          ))}
        </div>
        <div ref={ref} className="overflow-y-auto scrollbar-thin" style={{ maxHeight, height: Math.min(filtered.length * h, 2000) || 120 }}>
          {!filtered.length ? <p className="py-10 text-center text-sm text-muted-foreground">{empty}</p> : null}
          <div style={{ height: v.getTotalSize(), position: 'relative' }}>
            {v.getVirtualItems().map((vi) => {
              const r = filtered[vi.index];
              return (
                <div
                  role="row"
                  key={vi.key}
                  className="absolute inset-x-0 grid items-center gap-3 border-b border-border/60 px-4 text-sm"
                  style={{ height: h, transform: `translateY(${vi.start}px)`, gridTemplateColumns: template }}
                >
                  {cols.map((c, ci) => (
                    <div role="cell" key={c.key} className={cn('min-w-0 truncate tabular', c.align === 'right' && 'text-right')}>
                      {c.render(r)}
                      {ci === 0 && secondary.length ? (
                        <div className="truncate text-[11px] text-muted-foreground">
                          {secondary.map((s, i) => (
                            <span key={s.key}>
                              {i ? ' · ' : ''}
                              {s.render(r)}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
