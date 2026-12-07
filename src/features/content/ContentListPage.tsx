import * as React from 'react';
import { useParams } from 'react-router';
import { Camera, Clapperboard, Repeat2, Trash2, Zap } from 'lucide-react';
import { useData, useRange } from '../../app/hooks';
import { useTimeZone } from '../../app/store';
import { filterRange, formatDate } from '../../lib/insights/time';
import { NotInExport, PageHeader, Private } from '../../components/common';
import { Lightbox, MediaThumb, type LightboxItem } from './media';
import type { CapabilityKey, ExportData, OwnPost } from '../../lib/model';
import { fmt } from '../../lib/cn';
import { MapButton } from './PostsPage';

const KINDS: Record<string, { title: string; description: string; icon: typeof Camera; cap: CapabilityKey; get: (d: ExportData) => OwnPost[] }> = {
  reels: { title: 'Reels & other content', description: 'Reels and other content you created.', icon: Clapperboard, cap: 'otherContent', get: (d) => d.content.other },
  reposts: { title: 'Reposts', description: "Posts you reposted to your followers.", icon: Repeat2, cap: 'reposts', get: (d) => d.content.reposts },
  instants: { title: 'Instants', description: 'Quick, disappearing photos you shared.', icon: Zap, cap: 'instants', get: (d) => d.content.instants },
  deleted: { title: 'Recently deleted', description: 'Content in your Recently Deleted folder at export time.', icon: Trash2, cap: 'deleted', get: (d) => d.content.deleted },
  'profile-photos': {
    title: 'Profile photo history',
    description: 'Profile pictures stored in your export.',
    icon: Camera,
    cap: 'profilePhotos',
    get: (d) => d.content.profilePhotos.map((s, i) => ({ id: `pp-${i}`, ts: s.ts, media: [{ uri: s.uri, ts: s.ts, kind: s.kind }] })),
  },
};

export default function ContentListPage() {
  const { kind = '' } = useParams();
  const cfg = KINDS[kind];
  const d = useData();
  const range = useRange();
  const tz = useTimeZone();
  const items = React.useMemo(() => (cfg ? [...filterRange(cfg.get(d), range)].sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0)) : []), [cfg, d, range]);
  const [index, setIndex] = React.useState<number | null>(null);
  if (!cfg) return <NotInExport what="content" />;
  if (!d.capabilities[cfg.cap]) return <NotInExport what={cfg.title.toLowerCase()} />;
  const flat = items.flatMap((p) => p.media.map((m) => ({ m, p })));
  const lb: LightboxItem[] = flat.map(({ m, p }) => ({ media: m, caption: <>{formatDate(p.ts, tz)}{p.caption ? <> · <Private>{p.caption}</Private></> : null}</> }));
  let i = -1;
  return (
    <div className="space-y-6">
      <PageHeader title={cfg.title} icon={cfg.icon} description={`${cfg.description} ${fmt(items.length)} items.`} />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {items.map((p) => (
          <article key={p.id} className="overflow-hidden rounded-2xl border border-border bg-card">
            {p.media.length ? (
              p.media.slice(0, 1).map((m) => {
                i = flat.findIndex((x) => x.m === m);
                const idx = i;
                return <MediaThumb key={m.uri} media={m} className="aspect-[4/5] w-full rounded-none" label={`Open item from ${formatDate(p.ts, tz)}`} onClick={() => setIndex(idx)} />;
              })
            ) : (
              <div className="flex aspect-[4/5] items-center justify-center bg-muted p-3 text-center text-xs text-muted-foreground">No media file</div>
            )}
            <div className="space-y-1 p-3">
              <div className="text-xs text-muted-foreground tabular">{formatDate(p.ts, tz)}</div>
              {p.caption ? (
                <p className="line-clamp-2 text-sm">
                  <Private>{p.caption}</Private>
                </p>
              ) : null}
              {p.lat != null && p.lng != null ? <MapButton lat={p.lat} lng={p.lng} /> : null}
            </div>
          </article>
        ))}
      </div>
      <Lightbox items={lb} index={index} onIndex={setIndex} />
    </div>
  );
}
