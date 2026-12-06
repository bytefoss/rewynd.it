import * as React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useTimeZone } from '../../app/store';
import type { KVRow, KVSection } from '../../lib/model';
import { maskValue } from '../../lib/privacy/mask';
import { formatDateTime } from '../../lib/insights/time';
import { Section } from '../../components/common';
import { Button } from '../../components/ui';

/** A value that is masked by default when sensitive, with a per-field reveal button. */
export function MaskedValue({ value, kind }: { value: string; kind?: KVRow['sensitive'] }) {
  const [shown, setShown] = React.useState(false);
  if (!kind || !value) return <span data-private="">{value || '—'}</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span data-private="" className="tabular">
        {shown ? value : maskValue(value, kind)}
      </span>
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
        aria-label={shown ? 'Hide value' : 'Reveal value'}
        aria-pressed={shown}
      >
        {shown ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
      </button>
    </span>
  );
}

export function FactRows({ rows }: { rows: KVRow[] }) {
  const tz = useTimeZone();
  return (
    <dl>
      {rows.map((r, i) => (
        <div key={`${r.label}-${i}`} className="flex flex-col gap-0.5 border-b border-border/70 py-2 text-sm last:border-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
          <dt className="text-muted-foreground">{r.label || '—'}</dt>
          <dd className="min-w-0 break-words font-medium sm:max-w-[60%] sm:text-right">
            {r.ts ? formatDateTime(r.ts, tz) : <MaskedValue value={r.value} kind={r.sensitive} />}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function FactSections({ sections, initial = 30 }: { sections: KVSection[]; initial?: number }) {
  const [n, setN] = React.useState(initial);
  if (!sections.length) return <p className="text-sm text-muted-foreground">Nothing here.</p>;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {sections.slice(0, n).map((s) => (
        <Section key={s.id} title={s.title}>
          {s.rows.length ? <FactRows rows={s.rows} /> : <p className="text-sm text-muted-foreground">No values.</p>}
        </Section>
      ))}
      {sections.length > n ? (
        <div className="lg:col-span-2">
          <Button variant="outline" onClick={() => setN((x) => x + 30)}>
            Show more ({sections.length - n} more)
          </Button>
        </div>
      ) : null}
    </div>
  );
}
