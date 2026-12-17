import * as React from 'react';
import { Link } from 'react-router';
import { Download, Film, Sparkles, Gift, Image as ImageIcon, Play, Share2, Smartphone, Loader2, X } from 'lucide-react';
import { useData, useWrappedWindow } from '../../app/hooks';
import { useApp, useTimeZone } from '../../app/store';
import { availableYears } from '../../lib/insights/activity';
import { computeWrapped } from '../../lib/insights/wrapped';
import { downloadBlob } from '../../lib/csv';
import { EmptyState, PageHeader, Section } from '../../components/common';
import { Button, Dialog, DialogContent, NativeSelect, Switch } from '../../components/ui';
import { THEME_NAMES, buildSlides, type SlideSpec } from './slides/specs';
import { SLIDE_H, SLIDE_W, SlideCtx } from './slides/Slide';
import { WrappedPlayer } from './WrappedPlayer';
import { captureAll, captureAllLayers, captureSlide, slideFileName } from './export/capture';
import { shareOrDownload, zipBlobs } from './export/share';
import { canEncodeMp4, encodeVideo } from './export/video';

/** Scale factor that fits a full-size slide into the element's current width. */
function useFitScale<T extends HTMLElement>() {
  const ref = React.useRef<T>(null);
  const [scale, setScale] = React.useState(0);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / SLIDE_W);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, scale] as const;
}

function Thumb({ slide, anonymize, onClick, index }: { slide: SlideSpec; anonymize: boolean; onClick: () => void; index: number }) {
  const [ref, s] = useFitScale<HTMLButtonElement>();
  return (
    <button
      ref={ref}
      onClick={onClick}
      className="group relative block w-full overflow-hidden rounded-2xl ring-1 ring-border transition-transform hover:-translate-y-0.5 cursor-pointer"
      style={{ aspectRatio: `${SLIDE_W} / ${SLIDE_H}` }}
      aria-label={`Play from slide ${index + 1}: ${slide.title}`}
    >
      <div style={{ transform: `scale(${s})`, transformOrigin: 'top left', width: SLIDE_W, height: SLIDE_H, visibility: s ? 'visible' : 'hidden' }} aria-hidden>
        <SlideCtx.Provider value={{ isStatic: true, anonymize }}>{slide.render()}</SlideCtx.Provider>
      </div>
      <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/60 to-transparent px-2 pb-1.5 pt-6 text-left text-[11px] font-medium text-white">
        {index + 1}. {slide.title}
      </span>
    </button>
  );
}

type Job = { label: string; progress: number; abort: AbortController } | null;

export default function WrappedPage() {
  const d = useData();
  const tz = useTimeZone();
  const win = useWrappedWindow();
  const anonymize = useApp((s) => s.anonymizeWrapped);
  const setSettings = useApp((s) => s.setSettings);
  const years = React.useMemo(() => availableYears(d, tz), [d, tz]);
  const [year, setYear] = React.useState(win.year);
  const wrapped = React.useMemo(() => computeWrapped(d, year, tz), [d, year, tz]);
  // 'auto' follows the personality the year computes to.
  const [themeChoice, setThemeChoice] = React.useState<keyof typeof THEME_NAMES | 'auto'>('auto');
  const slides = React.useMemo(() => buildSlides(wrapped, themeChoice === 'auto' ? undefined : themeChoice), [wrapped, themeChoice]);
  const [playing, setPlaying] = React.useState<number | null>(null);
  const [job, setJob] = React.useState<Job>(null);
  const [msg, setMsg] = React.useState<string | null>(null);

  if (!win.active)
    return (
      <EmptyState
        icon={Gift}
        title="Wrapped arrives on 1 December"
        description="Your year-in-review shows up from 1 December to 7 January. Want a sneak peek?"
        action={
          <Button asChild>
            <Link to="/wrapped?wrapped=1">Preview Wrapped now</Link>
          </Button>
        }
      />
    );

  const run = async <T,>(label: string, fn: (signal: AbortSignal, progress: (p: number) => void) => Promise<T>) => {
    const abort = new AbortController();
    setJob({ label, progress: 0, abort });
    setMsg(null);
    try {
      const result = await fn(abort.signal, (p) => setJob((j) => (j ? { ...j, progress: p } : j)));
      navigator.vibrate?.([10, 40, 20]);
      return result;
    } catch (e) {
      if ((e as DOMException).name !== 'AbortError') setMsg(`Couldn't finish: ${e instanceof Error ? e.message : String(e)}`);
      return undefined;
    } finally {
      setJob(null);
    }
  };

  const shareSlide = (i: number) =>
    run('Rendering slide…', async () => {
      const blob = await captureSlide(slides[i], anonymize);
      const how = await shareOrDownload(blob, slideFileName(year, i, slides[i]), `My ${year} Wrapped`);
      if (how === 'downloaded') setMsg('Saved to your downloads. On a phone, open it and choose “Save image” to put it in your gallery.');
    });

  const downloadZip = () =>
    run('Rendering slides…', async (signal, progress) => {
      const pngs = await captureAll(slides, anonymize, (i, n) => progress(i / n), signal);
      const zip = await zipBlobs(pngs.map((blob, i) => ({ name: slideFileName(year, i, slides[i]), blob })));
      downloadBlob(zip, `wrapped-${year}.zip`);
    });

  const makeVideo = (animated: boolean) =>
    run('Rendering slides…', async (signal, progress) => {
      const layers = await captureAllLayers(slides, anonymize, animated, (i, n) => progress((i / n) * 0.3), signal);
      setJob((j) => (j ? { ...j, label: canEncodeMp4() ? 'Encoding MP4…' : 'Recording video (real time)…' } : j));
      const res = await encodeVideo(layers, (p) => progress(0.3 + p * 0.7), signal);
      const name = `wrapped-${year}.${res.ext}`;
      const how = await shareOrDownload(res.blob, name, `My ${year} Wrapped`);
      if (how === 'downloaded') setMsg(`Video saved as ${name}.`);
    });

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Your ${year} Wrapped`}
        icon={Gift}
        description="Story-style slides made from your export — rendered, saved and shared entirely on your device."
        actions={
          <Button size="lg" onClick={() => setPlaying(0)} disabled={!slides.length}>
            <Play /> Play Wrapped
          </Button>
        }
      />
      <Section title="Before you share">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex items-center justify-between gap-4 rounded-xl bg-muted/60 p-4">
            <span>
              <span className="block font-medium">Anonymize before sharing</span>
              <span className="text-sm text-muted-foreground">Replaces other people's names with emoji + initials on every slide and export.</span>
            </span>
            <Switch checked={anonymize} onCheckedChange={(v) => setSettings({ anonymizeWrapped: v })} aria-label="Anonymize before sharing" />
          </label>
          <label className="flex items-center justify-between gap-4 rounded-xl bg-muted/60 p-4">
            <span>
              <span className="block font-medium">Year</span>
              <span className="text-sm text-muted-foreground">Slides without enough data for the year are skipped.</span>
            </span>
            <NativeSelect className="shrink-0" value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="Wrapped year">
              {[...new Set([win.year, ...years])].sort((a, b) => b - a).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-muted/60 p-4">
            <span>
              <span className="block font-medium">Colours</span>
              <span className="text-sm text-muted-foreground">Matched to your personality, or pick your own.</span>
            </span>
            <NativeSelect className="w-full" value={themeChoice} onChange={(e) => setThemeChoice(e.target.value as typeof themeChoice)} aria-label="Wrapped colours">
              <option value="auto">Match my personality ({THEME_NAMES[wrapped.archetype.id]})</option>
              {Object.entries(THEME_NAMES).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </NativeSelect>
          </label>
          <div className="flex items-start gap-3 rounded-xl bg-muted/60 p-4 text-sm text-muted-foreground">
            <Smartphone className="mt-0.5 size-4 shrink-0" />
            On a phone, “Save / share” opens the share sheet so a slide can go straight to your story or a chat. Browsers can't write to your gallery
            directly — choose “Save image” from the share sheet.
          </div>
        </div>
      </Section>
      <Section title={`${slides.length} slides`} description="Tap a slide to play from there, or save it on its own.">
        <div className="mb-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Button variant="outline" size="sm" className="w-full sm:w-auto" onClick={() => void downloadZip()} disabled={!!job}>
            <Download /> All slides (ZIP)
          </Button>
          <Button variant="outline" size="sm" className="w-full sm:w-auto" onClick={() => void makeVideo(false)} disabled={!!job}>
            <Film /> Video ({canEncodeMp4() ? 'MP4' : 'WebM'})
          </Button>
          <Button variant="outline" size="sm" className="col-span-2 w-full sm:w-auto" onClick={() => void makeVideo(true)} disabled={!!job} title="Replays each slide's entrance animation. Takes about twice as long.">
            <Sparkles /> Animated video ({canEncodeMp4() ? 'MP4' : 'WebM'})
          </Button>
        </div>
        {msg ? (
          <p role="status" className="mb-4 rounded-xl bg-accent-soft px-4 py-2.5 text-sm text-accent-soft-foreground">
            {msg}
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6">
          {slides.map((s, i) => (
            <div key={s.id} className="flex min-w-0 flex-col gap-1.5">
              <Thumb slide={s} anonymize={anonymize} onClick={() => setPlaying(i)} index={i} />
              <Button variant="ghost" size="sm" className="w-full" onClick={() => void shareSlide(i)} disabled={!!job} aria-label={`Save slide ${i + 1} as PNG`}>
                {typeof navigator !== 'undefined' && 'share' in navigator ? <Share2 /> : <ImageIcon />} PNG
              </Button>
            </div>
          ))}
        </div>
      </Section>

      {playing != null ? <WrappedPlayer slides={slides} anonymize={anonymize} startAt={playing} onClose={() => setPlaying(null)} onShare={(i) => void shareSlide(i)} /> : null}

      <Dialog open={!!job}>
        <DialogContent title={job?.label ?? ''} description="Everything is rendered on this device." onInteractOutside={(e) => e.preventDefault()} onEscapeKeyDown={() => job?.abort.abort()}>
          <div className="mt-5 flex items-center gap-3">
            <Loader2 className="size-5 animate-spin text-accent" aria-hidden />
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round((job?.progress ?? 0) * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${Math.max(3, (job?.progress ?? 0) * 100)}%` }} />
            </div>
            <span className="w-10 text-right text-sm tabular">{Math.round((job?.progress ?? 0) * 100)}%</span>
          </div>
          <div className="mt-5 flex justify-end">
            <Button variant="outline" onClick={() => job?.abort.abort()}>
              <X /> Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
