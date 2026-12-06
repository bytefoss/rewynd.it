import * as React from 'react';
import {
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowDown, ArrowUp, ArrowUpDown, Check, Copy, Download, ExternalLink, Search, X, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import type { RelationRow } from '../../lib/insights/connections';
import { useTimeZone } from '../../app/store';
import { formatDate } from '../../lib/insights/time';
import { copyText, downloadCsv, isoDate } from '../../lib/csv';
import { cn, fmt } from '../../lib/cn';
import { Avatar, EmptyState, PageHeader, Private } from '../../components/common';
import { Button, Input } from '../../components/ui';
import { useMediaQuery } from '../../lib/useMediaQuery';

export interface UserListPageProps {
  title: string;
  description?: React.ReactNode;
  icon?: LucideIcon;
  rows: RelationRow[];
  /** Show "followed you" + "you followed" dates. */
  bothDates?: boolean;
  dateLabel?: string;
  csvName: string;
  emptyText?: string;
}

const ROW_H = 60;

export function UserListPage({ title, description, icon, rows, bothDates, dateLabel = 'Date', csvName, emptyText }: UserListPageProps) {
  const tz = useTimeZone();
  const wide = useMediaQuery('(min-width: 768px)');
  const [globalFilter, setGlobalFilter] = React.useState('');
  const [sorting, setSorting] = React.useState<SortingState>([{ id: 'ts', desc: true }]);
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [copied, setCopied] = React.useState(false);

  const dateFiltered = React.useMemo(() => {
    if (!from && !to) return rows;
    const s = from ? Date.parse(`${from}T00:00:00`) : -Infinity;
    const e = to ? Date.parse(`${to}T23:59:59`) : Infinity;
    return rows.filter((r) => r.ts != null && r.ts >= s && r.ts <= e);
  }, [rows, from, to]);

  const columns = React.useMemo<ColumnDef<RelationRow>[]>(() => {
    const cols: ColumnDef<RelationRow>[] = [
      {
        id: 'select',
        size: 44,
        enableSorting: false,
        header: ({ table }) => (
          <input
            type="checkbox"
            aria-label="Select all"
            className="size-4 accent-[var(--accent)]"
            checked={table.getIsAllRowsSelected()}
            ref={(el) => {
              if (el) el.indeterminate = table.getIsSomeRowsSelected();
            }}
            onChange={table.getToggleAllRowsSelectedHandler()}
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            aria-label={`Select ${row.original.username}`}
            className="size-4 accent-[var(--accent)]"
            checked={row.getIsSelected()}
            onChange={row.getToggleSelectedHandler()}
          />
        ),
      },
      {
        id: 'username',
        accessorFn: (r) => r.username,
        header: 'Account',
        cell: ({ row }) => (
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={row.original.name || row.original.username} />
            <div className="min-w-0">
              <Link to={`/people/${encodeURIComponent(row.original.username)}`} className="block truncate font-medium hover:text-accent">
                <Private>@{row.original.username}</Private>
              </Link>
              {row.original.name ? (
                <div className="truncate text-xs text-muted-foreground">
                  <Private>{row.original.name}</Private>
                </div>
              ) : null}
            </div>
          </div>
        ),
        filterFn: 'includesString',
      },
      {
        id: 'name',
        accessorFn: (r) => r.name ?? '',
        header: 'Name',
        enableSorting: false,
      },
    ];
    if (bothDates) {
      cols.push(
        { id: 'followedYouTs', accessorFn: (r) => r.followedYouTs ?? 0, header: 'Followed you', cell: ({ getValue }) => formatDate((getValue() as number) || null, tz), sortDescFirst: true },
        { id: 'youFollowedTs', accessorFn: (r) => r.youFollowedTs ?? 0, header: 'You followed', cell: ({ getValue }) => formatDate((getValue() as number) || null, tz), sortDescFirst: true },
      );
    }
    cols.push({ id: 'ts', accessorFn: (r) => r.ts ?? 0, header: bothDates ? 'Latest' : dateLabel, cell: ({ getValue }) => formatDate((getValue() as number) || null, tz), sortDescFirst: true });
    cols.push({
      id: 'link',
      size: 48,
      enableSorting: false,
      header: () => <span className="sr-only">Open profile</span>,
      cell: ({ row }) => (
        <a
          href={`https://instagram.com/${encodeURIComponent(row.original.username)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label={`Open @${row.original.username} on Instagram (external)`}
        >
          <ExternalLink className="size-4" />
        </a>
      ),
    });
    return cols;
  }, [bothDates, dateLabel, tz]);

  const table = useReactTable({
    data: dateFiltered,
    columns,
    state: { sorting, globalFilter, rowSelection, columnVisibility: { name: false } },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onRowSelectionChange: setRowSelection,
    getRowId: (r) => r.username,
    globalFilterFn: (row, _id, value: string) => {
      const q = value.trim().replace(/^@/, '').toLowerCase();
      return !q || row.original.username.includes(q) || (row.original.name?.toLowerCase().includes(q) ?? false);
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    enableRowSelection: true,
  });

  const visible = table.getRowModel().rows;
  const selected = table.getSelectedRowModel().rows.map((r) => r.original);
  const target = selected.length ? selected : visible.map((r) => r.original);

  const parentRef = React.useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({ count: visible.length, getScrollElement: () => parentRef.current, estimateSize: () => ROW_H, overscan: 12 });

  const headerGroups = table.getHeaderGroups();
  const dataCols = headerGroups[0].headers.filter((h) => h.column.getIsVisible());
  const gridTemplate = wide
    ? dataCols.map((h) => (h.column.id === 'select' || h.column.id === 'link' ? '44px' : h.column.id === 'username' ? 'minmax(200px, 2fr)' : 'minmax(120px, 1fr)')).join(' ')
    : '36px minmax(0,1fr) 40px';

  const exportCsv = () =>
    downloadCsv(
      target.map((r) => ({
        username: r.username,
        name: r.name ?? '',
        profile_url: `https://instagram.com/${r.username}`,
        ...(bothDates ? { followed_you: isoDate(r.followedYouTs), you_followed: isoDate(r.youFollowedTs) } : { date: isoDate(r.ts) }),
      })),
      `${csvName}.csv`,
    );

  const onCopy = async () => {
    if (await copyText(target.map((r) => r.username).join('\n'))) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div>
      <PageHeader
        title={title}
        icon={icon}
        description={description}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={onCopy} disabled={!target.length}>
              {copied ? <Check /> : <Copy />} Copy {selected.length ? `${fmt(selected.length)} selected` : 'usernames'}
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={!target.length}>
              <Download /> Export CSV
            </Button>
          </>
        }
      />
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={globalFilter} onChange={(e) => setGlobalFilter(e.target.value)} placeholder="Search username or name" className="pl-9" aria-label="Search list" />
        </div>
        <div className="flex items-center gap-2 text-sm">
          <label className="flex items-center gap-1.5 text-muted-foreground">
            From <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 w-[150px]" />
          </label>
          <label className="flex items-center gap-1.5 text-muted-foreground">
            To <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 w-[150px]" />
          </label>
          {from || to ? (
            <Button variant="ghost" size="icon" aria-label="Clear date filter" onClick={() => (setFrom(''), setTo(''))}>
              <X />
            </Button>
          ) : null}
        </div>
        <div className="text-sm tabular text-muted-foreground sm:ml-auto" aria-live="polite">
          {fmt(visible.length)} {visible.length === 1 ? 'account' : 'accounts'}
        </div>
      </div>

      {!rows.length ? (
        <EmptyState title={emptyText ?? 'Nobody here'} description="This list is empty in your export." />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card" role="table" aria-label={title} aria-rowcount={visible.length}>
          <div role="rowgroup" className="border-b border-border bg-muted/40">
            <div role="row" className="grid items-center px-3 text-xs font-medium text-muted-foreground" style={{ gridTemplateColumns: gridTemplate, height: 44 }}>
              {dataCols
                .filter((h) => wide || ['select', 'username', 'link'].includes(h.column.id))
                .map((h) => {
                  const sort = h.column.getIsSorted();
                  return (
                    <div role="columnheader" key={h.id} aria-sort={sort ? (sort === 'asc' ? 'ascending' : 'descending') : undefined} className="px-1">
                      {h.column.getCanSort() ? (
                        <button className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer" onClick={h.column.getToggleSortingHandler()}>
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {sort === 'asc' ? <ArrowUp className="size-3" /> : sort === 'desc' ? <ArrowDown className="size-3" /> : <ArrowUpDown className="size-3 opacity-40" />}
                        </button>
                      ) : (
                        flexRender(h.column.columnDef.header, h.getContext())
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
          <div ref={parentRef} className="overflow-y-auto scrollbar-thin" style={{ height: `min(68dvh, ${Math.max(1, visible.length) * ROW_H + 2}px)` }} role="rowgroup">
            <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
              {virtualizer.getVirtualItems().map((vi) => {
                const row = visible[vi.index];
                return (
                  <div
                    key={row.id}
                    role="row"
                    aria-rowindex={vi.index + 1}
                    className={cn('absolute inset-x-0 grid items-center border-b border-border/60 px-3 text-sm', row.getIsSelected() && 'bg-accent-soft/40')}
                    style={{ height: ROW_H, transform: `translateY(${vi.start}px)`, gridTemplateColumns: gridTemplate }}
                  >
                    {row
                      .getVisibleCells()
                      .filter((c) => wide || ['select', 'username', 'link'].includes(c.column.id))
                      .map((cell) => (
                        <div role="cell" key={cell.id} className="min-w-0 truncate px-1 tabular">
                          {cell.column.id === 'username' && !wide ? (
                            <div className="flex min-w-0 flex-col">
                              {flexRender(cell.column.columnDef.cell, cell.getContext())}
                              <span className="pl-12 text-[11px] text-muted-foreground">
                                {bothDates
                                  ? `Followed you ${formatDate(row.original.followedYouTs, tz)} · You followed ${formatDate(row.original.youFollowedTs, tz)}`
                                  : formatDate(row.original.ts, tz)}
                              </span>
                            </div>
                          ) : (
                            flexRender(cell.column.columnDef.cell, cell.getContext())
                          )}
                        </div>
                      ))}
                  </div>
                );
              })}
            </div>
            {!visible.length ? <p className="py-10 text-center text-sm text-muted-foreground">No accounts match your search.</p> : null}
          </div>
        </div>
      )}
    </div>
  );
}
