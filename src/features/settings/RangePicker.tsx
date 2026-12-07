import * as React from 'react';
import { Popover } from 'radix-ui';
import { useApp, useTimeZone } from '../../app/store';
import { useData } from '../../app/hooks';
import { availableYears } from '../../lib/insights/activity';
import { cn } from '../../lib/cn';
import { Button, Input } from '../../components/ui';

export function RangePicker({ trigger }: { trigger: React.ReactNode }) {
  const range = useApp((s) => s.range);
  const setSettings = useApp((s) => s.setSettings);
  const d = useData();
  const tz = useTimeZone();
  const years = React.useMemo(() => availableYears(d, tz), [d, tz]);
  const [start, setStart] = React.useState(range.kind === 'custom' ? range.start : '');
  const [end, setEnd] = React.useState(range.kind === 'custom' ? range.end : '');
  const [open, setOpen] = React.useState(false);
  const opt = (active: boolean) =>
    cn('h-9 rounded-xl px-3 text-sm transition-colors cursor-pointer', active ? 'bg-accent text-accent-foreground' : 'bg-muted hover:bg-border');
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} className="z-50 w-[300px] rounded-2xl border border-border bg-card p-4 shadow-lg">
          <div className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Date range for all stats</div>
          <div className="flex flex-wrap gap-1.5">
            <button
              className={opt(range.kind === 'all')}
              onClick={() => {
                setSettings({ range: { kind: 'all' } });
                setOpen(false);
              }}
            >
              All time
            </button>
            {years.map((y) => (
              <button
                key={y}
                className={cn(opt(range.kind === 'year' && range.year === y), 'tabular')}
                onClick={() => {
                  setSettings({ range: { kind: 'year', year: y } });
                  setOpen(false);
                }}
              >
                {y}
              </button>
            ))}
          </div>
          <div className="mt-4 text-xs font-medium uppercase tracking-wider text-muted-foreground">Custom</div>
          <form
            className="mt-2 grid grid-cols-2 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setSettings({ range: { kind: 'custom', start, end } });
              setOpen(false);
            }}
          >
            <label className="text-xs text-muted-foreground">
              From
              <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="mt-1 h-9" />
            </label>
            <label className="text-xs text-muted-foreground">
              To
              <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="mt-1 h-9" />
            </label>
            <Button type="submit" size="sm" className="col-span-2" disabled={!start && !end}>
              Apply custom range
            </Button>
          </form>
          <p className="mt-3 text-[11px] text-muted-foreground">Times shown in {tz}. Change the time zone in Settings.</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
