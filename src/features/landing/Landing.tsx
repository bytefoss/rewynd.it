import * as React from 'react';
import { ChevronDown, FileArchive, FolderOpen, Lock, ShieldCheck, Sparkles, Upload, WifiOff, Moon, Sun } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '../../app/store';
import { APP_NAME, APP_TAGLINE, REPO_LABEL, REPO_URL } from '../../app/brand';
import { GitHubIcon } from '../../components/GitHubIcon';
import { Button } from '../../components/ui';
import { cn } from '../../lib/cn';
import { Logo } from '../../components/Logo';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { ImportProgress } from '../import/ImportProgress';

function Disclosure({ title, children, defaultOpen }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="group rounded-2xl border border-border bg-card px-5 py-4 open:pb-5" open={defaultOpen}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="mt-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </details>
  );
}

export function Landing() {
  const importFiles = useApp((s) => s.importFiles);
  const status = useApp((s) => s.status);
  const error = useApp((s) => s.error);
  const theme = useApp((s) => s.theme);
  const setSettings = useApp((s) => s.setSettings);
  const [drag, setDrag] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const dirRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    dirRef.current?.setAttribute('webkitdirectory', '');
  }, []);

  const onFiles = (list: FileList | File[] | null) => {
    const files = [...(list ?? [])];
    if (files.length) void importFiles(files);
  };

  const loadDemo = async () => {
    const { makeDemoExport } = await import('../../lib/demo/makeFixture');
    const bytes = makeDemoExport();
    const file = new File([bytes as BlobPart], 'demo-export.zip', { type: 'application/zip' });
    await importFiles([file], { demo: true });
  };

  // Derive from state, not the DOM: the <html> class is only updated in an effect after this render.
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
  const isDark = theme === 'dark' || (theme === 'system' && prefersDark);

  if (status === 'importing') return <ImportProgress />;

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo className="h-8 w-auto" />
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" asChild>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer" aria-label={`Open source: view the code on GitHub (${REPO_LABEL})`}>
              <GitHubIcon className="size-4" />
              <span className="hidden sm:inline">Open source</span>
            </a>
          </Button>
          <Button variant="ghost" size="icon" aria-label="Toggle theme" onClick={() => setSettings({ theme: isDark ? 'light' : 'dark' })}>
            {isDark ? <Sun /> : <Moon />}
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20">
        <section className="grid items-center gap-10 py-8 lg:grid-cols-[1.05fr_1fr] lg:py-16">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-3 py-1 text-xs font-medium text-success">
              <ShieldCheck className="size-3.5" aria-hidden /> Processed on your device — nothing is uploaded
            </span>
            <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              See what your Instagram export really says.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">
              {APP_TAGLINE} Followers who don't follow back, your top chats, what you like at 2am, which advertisers have your data — and a
              shareable Wrapped every December.
            </p>
            <ul className="mt-8 space-y-3 text-sm">
              {[
                { icon: Lock, t: 'No server, no account, no upload. The ZIP is read inside this browser tab.' },
                { icon: WifiOff, t: 'Works offline once loaded. Nothing is fetched from Instagram or any third party.' },
                { icon: ShieldCheck, t: 'Kept in memory only. Close the tab — or press “Clear all data” — and it’s gone.' },
              ].map(({ icon: I, t }) => (
                <li key={t} className="flex items-start gap-3">
                  <span className="mt-0.5 rounded-lg bg-accent-soft p-1.5 text-accent-soft-foreground">
                    <I className="size-4" aria-hidden />
                  </span>
                  <span className="text-foreground/85">{t}</span>
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: 0.05 }}>
            <div
              role="button"
              tabIndex={0}
              aria-label="Drop your Instagram export ZIP here, or press Enter to choose files"
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                onFiles(e.dataTransfer.files);
              }}
              className={cn(
                'flex min-h-[340px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed bg-card p-8 text-center transition-colors duration-150',
                drag ? 'border-accent bg-accent-soft/50' : 'border-border hover:border-accent/60',
              )}
            >
              <div className="mb-5 rounded-2xl bg-accent-soft p-4 text-accent-soft-foreground">
                <FileArchive className="size-8" aria-hidden />
              </div>
              <p className="text-lg font-medium">Drop your export ZIP here</p>
              <p className="mt-1 text-sm text-muted-foreground">Several parts? Drop them all at once (“part 1 of 3”…). Large files are fine.</p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <Button
                  onClick={(e) => {
                    e.stopPropagation();
                    fileRef.current?.click();
                  }}
                >
                  <Upload /> Choose ZIP files
                </Button>
                <Button
                  variant="outline"
                  onClick={(e) => {
                    e.stopPropagation();
                    dirRef.current?.click();
                  }}
                >
                  <FolderOpen /> Open unzipped folder
                </Button>
              </div>
              <input ref={fileRef} type="file" accept=".zip,application/zip" multiple hidden onChange={(e) => onFiles(e.target.files)} />
              <input ref={dirRef} type="file" multiple hidden onChange={(e) => onFiles(e.target.files)} />
            </div>
            {error ? (
              <p role="alert" className="mt-3 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
                Couldn't read that file: {error}. Make sure it's the ZIP you downloaded from Instagram.
              </p>
            ) : null}
            <div className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              No export handy?
              <Button variant="link" onClick={() => void loadDemo()}>
                <Sparkles /> Try with demo data
              </Button>
            </div>
          </motion.div>
        </section>

        <section className="grid gap-4 lg:grid-cols-2" aria-label="Help">
          <div className="space-y-3">
            <h2 className="mb-2 font-display text-2xl font-semibold tracking-tight">Get your export</h2>
            <Disclosure title="Step by step: download your Instagram data (JSON)" defaultOpen>
              <ol className="list-decimal space-y-2 pl-5">
                <li>
                  In the Instagram app or on the web, open <strong>Accounts Center</strong> → <strong>Your information and permissions</strong> →{' '}
                  <strong>Download your information</strong>.
                </li>
                <li>
                  Choose <strong>Download or transfer information</strong>, pick your Instagram account, then <strong>All available information</strong>.
                </li>
                <li>
                  Select <strong>Download to device</strong>. Set <strong>Date range: All time</strong> and <strong>Format: JSON</strong> (not HTML). Media
                  quality can be low to keep the file small.
                </li>
                <li>Submit. Instagram emails you when it's ready (minutes to a couple of days). Download every part.</li>
                <li>Drop the ZIP file(s) above. You don't need to unzip them.</li>
              </ol>
            </Disclosure>
            <Disclosure title="How can I verify nothing is uploaded?">
              <p>
                Open your browser's DevTools (F12) → <strong>Network</strong> tab, then load your export. You'll see no requests leave this site — only
                local <code>blob:</code> URLs. Or simply load the page, <strong>turn off Wi-Fi</strong>, and then drop your ZIP: everything still works.
              </p>
              <p className="mt-2">
                The page also ships a strict Content-Security-Policy that blocks connections to any other server, and there are no analytics, trackers,
                remote fonts or third-party scripts.
              </p>
            </Disclosure>
          </div>
          <div className="space-y-3">
            <h2 className="mb-2 font-display text-2xl font-semibold tracking-tight">FAQ</h2>
            <Disclosure title="Is this an official Instagram tool?">
              No. {APP_NAME} is an independent, open-source tool and is not affiliated with, endorsed by, or connected to Instagram or Meta.
            </Disclosure>
            <Disclosure title="Can I check the code?">
              Yes. {APP_NAME} is open source: the full source code is on GitHub at{' '}
              <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-2">
                {REPO_LABEL}
              </a>
              . You can read it, build it yourself, or report a problem there.
            </Disclosure>
            <Disclosure title="I downloaded the HTML format. Does it work?">
              Partly — we can read your followers and following, but everything else needs the JSON format. Request a new export with Format: JSON.
            </Disclosure>
            <Disclosure title="Does it remember my data?">
              Not by default. In Settings you can opt in to “Remember on this device”, which stores only the parsed statistics (never the ZIP, photos or
              videos) in your browser's IndexedDB. “Clear all data” wipes it.
            </Disclosure>
            <Disclosure title="Why are some people missing from “not following back”?">
              Instagram's export is a snapshot from when you requested it, and deactivated accounts can still appear. Lists compare usernames
              case-insensitively.
            </Disclosure>
            <Disclosure title="My export is several gigabytes. Will it crash?">
              No. The archive is read lazily: only the small JSON files are extracted up front. Photos, videos and voice notes are extracted one at a time,
              only when you scroll to them.
            </Disclosure>
          </div>
        </section>
        <footer className="mt-16 space-y-2 text-center text-xs text-muted-foreground">
          <p>
            {APP_NAME} is open source under the MIT license.{' '}
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-2">
              <GitHubIcon className="size-3.5" />
              {REPO_LABEL}
            </a>
          </p>
          <p>{APP_NAME} is not affiliated with Instagram or Meta. Instagram is a trademark of Meta Platforms, Inc.</p>
        </footer>
      </main>
    </div>
  );
}
