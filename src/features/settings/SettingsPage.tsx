import * as React from 'react';
import { Link } from 'react-router';
import { FileArchive, Monitor, Moon, Settings, ShieldCheck, Sun, Trash2 } from 'lucide-react';
import { useApp, useTimeZone } from '../../app/store';
import { APP_NAME, REPO_LABEL, REPO_URL } from '../../app/brand';
import { GitHubIcon } from '../../components/GitHubIcon';
import { browserTimeZone } from '../../lib/insights/time';
import { PageHeader, Section } from '../../components/common';
import { Button, Dialog, DialogContent, NativeSelect, Switch } from '../../components/ui';
import { RangePicker } from './RangePicker';
import { cn } from '../../lib/cn';

function Row({ title, description, control, id }: { title: string; description?: React.ReactNode; control: React.ReactNode; id?: string }) {
  return (
    <div className="flex flex-col gap-3 border-b border-border/70 py-4 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="max-w-xl">
        <label htmlFor={id} className="font-medium">
          {title}
        </label>
        {description ? <p className="mt-0.5 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}

const zones = (() => {
  try {
    return (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];
  } catch {
    return [];
  }
})();

export default function SettingsPage() {
  const s = useApp();
  const tz = useTimeZone();
  const [confirm, setConfirm] = React.useState(false);
  const reopen = React.useRef<HTMLInputElement>(null);
  const range = s.range.kind === 'all' ? 'All time' : s.range.kind === 'year' ? String(s.range.year) : `${s.range.start} → ${s.range.end}`;
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Settings" icon={Settings} />
      <Section title="Appearance">
        <Row
          title="Theme"
          control={
            <div className="inline-flex rounded-xl bg-muted p-1" role="radiogroup" aria-label="Theme">
              {(
                [
                  ['light', Sun, 'Light'],
                  ['dark', Moon, 'Dark'],
                  ['system', Monitor, 'System'],
                ] as const
              ).map(([v, I, l]) => (
                <button
                  key={v}
                  role="radio"
                  aria-checked={s.theme === v}
                  onClick={() => s.setSettings({ theme: v })}
                  className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm cursor-pointer', s.theme === v ? 'bg-card shadow-sm' : 'text-muted-foreground')}
                >
                  <I className="size-4" /> {l}
                </button>
              ))}
            </div>
          }
        />
      </Section>
      <Section title="Dates">
        <Row
          id="tz"
          title="Time zone"
          description={`Used for every chart, "busiest hour" and "night owl" stat. Browser: ${browserTimeZone()}.`}
          control={
            <NativeSelect id="tz" value={s.timeZone ?? ''} onChange={(e) => s.setSettings({ timeZone: e.target.value || null })} className="max-w-[260px]">
              <option value="">Browser default ({browserTimeZone()})</option>
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </NativeSelect>
          }
        />
        <Row
          title="Date range for all stats"
          description={`Currently: ${range} (${tz})`}
          control={<RangePicker trigger={<Button variant="outline">Change range</Button>} />}
        />
      </Section>
      <Section title="Privacy">
        <Row
          id="blur"
          title="Privacy blur mode"
          description="Blurs usernames, names, message text and media everywhere — handy for screenshots and screen sharing."
          control={<Switch id="blur" checked={s.blur} onCheckedChange={(v) => s.setSettings({ blur: v })} />}
        />
        <Row
          id="remember"
          title="Remember on this device"
          description="Stores only the parsed statistics in this browser's IndexedDB so you don't have to re-import. Never the ZIP, photos, videos or voice notes. Off by default."
          control={<Switch id="remember" checked={s.remember} disabled={s.isDemo} onCheckedChange={(v) => void s.setRemember(v)} />}
        />
        <Row
          title="Open the ZIP again"
          description="Re-load your export (for example to see media after restoring from this device)."
          control={
            <>
              <Button variant="outline" onClick={() => reopen.current?.click()}>
                <FileArchive /> Choose ZIP
              </Button>
              <input ref={reopen} type="file" accept=".zip" multiple hidden onChange={(e) => e.target.files?.length && void s.importFiles([...e.target.files])} />
            </>
          }
        />
        <Row
          title="Clear all data"
          description="Wipes everything from memory and this device: the parsed data, IndexedDB and every media object URL."
          control={
            <Button variant="danger" onClick={() => setConfirm(true)}>
              <Trash2 /> Clear all data
            </Button>
          }
        />
      </Section>
      <Section title="Import">
        <Row title="Import report" description="Which files were found, parsed, skipped or failed." control={<Button variant="outline" asChild><Link to="/settings/import-report">Open report</Link></Button>} />
      </Section>
      <Section title="About">
        <div className="space-y-3 text-sm text-muted-foreground">
          <p className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
            {APP_NAME} runs entirely in your browser. There's no backend, no analytics, no error tracking and no third-party requests. A strict
            Content-Security-Policy enforces this.
          </p>
          <p className="flex items-start gap-2">
            <GitHubIcon className="mt-0.5 size-4 shrink-0 text-foreground" />
            <span>
              <strong className="text-foreground">Open source (MIT license).</strong> Read the code, build it yourself or report a problem at{' '}
              <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-2">
                github.com/{REPO_LABEL}
              </a>
              .
            </span>
          </p>
          <p>
            <strong className="text-foreground">Not affiliated with Instagram or Meta.</strong> Instagram is a trademark of Meta Platforms, Inc. This is an
            independent tool for reading your own data export.
          </p>
          <p>
            Wrapped preview: add <code className="rounded bg-muted px-1">?wrapped=1</code> (or <code className="rounded bg-muted px-1">?wrapped=2025</code>) to the URL to open
            Wrapped outside December.
          </p>
        </div>
      </Section>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent title="Clear all data?" description="This removes your export from memory and from this device. You'll need the ZIP to load it again.">
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => void s.clearAll()}>
              <Trash2 /> Clear everything
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
