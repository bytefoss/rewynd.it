import * as React from 'react';
import { Image as ImageIcon, MapPin, Smartphone, ExternalLink, Layers } from 'lucide-react';
import { useData, useRange } from '../../app/hooks';
import { useApp, useTimeZone } from '../../app/store';
import { filterRange, formatDate } from '../../lib/insights/time';
import { NotInExport, PageHeader, Private, Section } from '../../components/common';
import { Button, Dialog, DialogContent, SegmentedToggle, Skeleton } from '../../components/ui';
import { Lightbox, MediaThumb, type LightboxItem } from './media';
import type { OwnPost } from '../../lib/model';
import { fmt } from '../../lib/cn';

/** Opt-in external map: warns first, then opens OpenStreetMap in a new tab (no tiles are ever loaded in-app). */
export function MapButton({ lat, lng }: { lat: number; lng: number }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <MapPin /> Show on map
      </Button>
      <DialogContent title="Open this location on a map?" description="This opens OpenStreetMap in a new tab. The map service will receive these coordinates and your IP address — that's the only way a map can show them.">
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button asChild onClick={() => setOpen(false)}>
            <a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=13/${lat}/${lng}`} target="_blank" rel="noopener noreferrer">
              <ExternalLink /> Open map
            </a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const PostGlobe = React.lazy(() => import('../../components/PostGlobe'));

/** Offline plot of post coordinates (relative positions only, no map tiles), with an optional 3D globe. */
function CoordPlot({ posts }: { posts: OwnPost[] }) {
  const pts = React.useMemo(() => posts.filter((p) => p.lat != null && p.lng != null), [posts]);
  const globePoints = React.useMemo(() => pts.map((p) => ({ lat: p.lat!, lng: p.lng!, place: p.place })), [pts]);
  const isBlurred = useApp((s) => s.blur);
  const [view, setView] = React.useState<'flat' | 'globe'>('flat');
  if (pts.length < 1) return null;
  const lats = pts.map((p) => p.lat!);
  const lngs = pts.map((p) => p.lng!);
  const [minLa, maxLa, minLo, maxLo] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const pad = 0.1;
  const w = Math.max(maxLo - minLo, 0.01);
  const h = Math.max(maxLa - minLa, 0.01);
  return (
    <Section
      title="Where you posted"
      description="An offline plot of your posts' coordinates — no map tiles are loaded."
      actions={<SegmentedToggle label="Location view" value={view} onChange={setView} options={[{ value: 'flat', label: 'Flat' }, { value: 'globe', label: 'Globe' }]} />}
    >
      {view === 'globe' ? (
        <React.Suspense fallback={<Skeleton className="h-[340px]" />}>
          <PostGlobe points={globePoints} hideNames={isBlurred} />
        </React.Suspense>
      ) : (
        <svg viewBox="0 0 100 60" className="h-48 w-full rounded-xl bg-muted" role="img" aria-label={`${pts.length} posts with location, spread over ${(h * 111).toFixed(0)} km north–south`}>
          {[20, 40].map((y) => (
            <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="var(--border)" strokeWidth="0.3" />
          ))}
          {[25, 50, 75].map((x) => (
            <line key={x} y1="0" y2="60" x1={x} x2={x} stroke="var(--border)" strokeWidth="0.3" />
          ))}
          {pts.map((p) => (
            <circle key={p.id} cx={5 + ((p.lng! - minLo) / w) * 90 * (1 - pad) + 4.5} cy={55 - ((p.lat! - minLa) / h) * 50 * (1 - pad)} r="1.8" fill="var(--accent)" fillOpacity="0.8" />
          ))}
        </svg>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        {pts.length} of {posts.length} posts have coordinates. Exact values are hidden; open a post to see them.
      </p>
    </Section>
  );
}

export default function PostsPage() {
  const d = useData();
  const range = useRange();
  const tz = useTimeZone();
  const posts = React.useMemo(() => [...filterRange(d.content.posts, range)].reverse(), [d, range]);
  const [index, setIndex] = React.useState<number | null>(null);
  const [selected, setSelected] = React.useState<OwnPost | null>(null);
  if (!d.capabilities.posts) return <NotInExport what="posts" />;
  const items: LightboxItem[] = (selected?.media ?? []).map((m) => ({ media: m, caption: selected?.caption ? <Private>{selected.caption}</Private> : undefined }));
  return (
    <div className="space-y-6">
      <PageHeader title="Posts" icon={ImageIcon} description={`${fmt(posts.length)} posts. Media is extracted from your ZIP only when it scrolls into view.`} />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {posts.map((p) => (
          <article key={p.id} className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="relative">
              <MediaThumb
                media={p.media[0] ?? { uri: '', kind: 'other' }}
                className="aspect-square w-full rounded-none"
                label={`Open post from ${formatDate(p.ts, tz)}`}
                onClick={() => {
                  setSelected(p);
                  setIndex(0);
                }}
              />
              {p.media.length > 1 ? (
                <span className="pointer-events-none absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] text-white">
                  <Layers className="size-3" /> {p.media.length}
                </span>
              ) : null}
            </div>
            <div className="space-y-1.5 p-3">
              <div className="text-xs text-muted-foreground tabular">{formatDate(p.ts, tz)}</div>
              {p.caption ? (
                <p className="line-clamp-2 text-sm">
                  <Private>{p.caption}</Private>
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                {p.device ? (
                  <span className="inline-flex items-center gap-1">
                    <Smartphone className="size-3" /> {p.device}
                  </span>
                ) : null}
                {p.place ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3" /> <Private>{p.place}</Private>
                  </span>
                ) : null}
              </div>
              {p.lat != null && p.lng != null ? <MapButton lat={p.lat} lng={p.lng} /> : null}
            </div>
          </article>
        ))}
      </div>
      <CoordPlot posts={posts} />
      <Lightbox items={items} index={index} onIndex={setIndex} />
    </div>
  );
}
