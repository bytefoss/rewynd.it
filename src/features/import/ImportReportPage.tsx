import * as React from 'react';
import { History, AlertTriangle } from 'lucide-react';
import { useData } from '../../app/hooks';
import { PageHeader, Section, StatTile } from '../../components/common';
import { VirtualTable } from '../../components/VirtualTable';
import { Badge, NativeSelect } from '../../components/ui';
import type { ImportReportFile } from '../../lib/model';
import { fmt } from '../../lib/cn';

export default function ImportReportPage() {
  const d = useData();
  const r = d.report;
  const [status, setStatus] = React.useState<'all' | ImportReportFile['status']>('all');
  const counts = r.files.reduce<Record<string, number>>((a, f) => ((a[f.status] = (a[f.status] ?? 0) + 1), a), {});
  const rows = status === 'all' ? r.files.filter((f) => f.status !== 'media') : r.files.filter((f) => f.status === status);
  return (
    <div className="space-y-6">
      <PageHeader title="Import report" icon={History} description={`From ${r.sources.join(', ') || 'your files'} · ${r.format.toUpperCase()} format · parsed in ${fmt(r.durationMs)} ms`} />
      {r.warnings.map((w) => (
        <div key={w} role="alert" className="flex items-start gap-2 rounded-xl bg-highlight/15 px-4 py-3 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {w}
        </div>
      ))}
      {r.format === 'html' ? (
        <Section title="This export is in HTML format">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
            <li>Open Instagram → Accounts Center → Your information and permissions → Download your information.</li>
            <li>Request a new download to your device with <strong className="text-foreground">Format: JSON</strong> and <strong className="text-foreground">Date range: All time</strong>.</li>
            <li>When it's ready, drop the new ZIP here. Until then, followers and following are shown on a best-effort basis.</li>
          </ol>
        </Section>
      ) : null}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile label="Entries in archive" value={r.totalEntries} />
        <StatTile label="Parsed" value={counts.parsed ?? 0} />
        <StatTile label="Media files" value={counts.media ?? 0} />
        <StatTile label="Skipped / unrecognized" value={(counts.skipped ?? 0) + (counts.unrecognized ?? 0)} />
        <StatTile label="Errors" value={counts.error ?? 0} />
      </div>
      <Section
        title="Files"
        actions={
          <NativeSelect value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Filter by status" className="h-9">
            <option value="all">All data files</option>
            <option value="parsed">Parsed</option>
            <option value="skipped">Skipped</option>
            <option value="unrecognized">Unrecognized</option>
            <option value="error">Errors</option>
            <option value="media">Media</option>
          </NativeSelect>
        }
      >
        <VirtualTable<ImportReportFile>
          label="Import report"
          rows={rows}
          csvName="import-report"
          rowHeight={48}
          search={(f, q) => f.path.toLowerCase().includes(q)}
          searchPlaceholder="Search file path"
          columns={[
            { key: 'path', header: 'File', width: 'minmax(0,2.5fr)', render: (f) => <span className="font-mono text-xs" title={f.path}>{f.path}</span>, csv: (f) => f.path },
            {
              key: 'status',
              header: 'Status',
              width: '120px',
              render: (f) => <Badge tone={f.status === 'parsed' ? 'accent' : f.status === 'error' ? 'danger' : 'muted'}>{f.status}</Badge>,
              csv: (f) => f.status,
            },
            { key: 'parser', header: 'Parser · records', width: 'minmax(0,1fr)', render: (f) => <span className="text-muted-foreground">{[f.parser, f.records != null ? fmt(f.records) : null, f.message].filter(Boolean).join(' · ')}</span>, csv: (f) => [f.parser, f.records, f.message].filter((x) => x != null).join(' | '), secondary: true },
          ]}
        />
      </Section>
    </div>
  );
}
