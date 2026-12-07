import * as React from 'react';
import { ImageOff, Play, Mic, ChevronLeft, ChevronRight } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useZipMedia } from '../import/mediaCache';
import { useApp } from '../../app/store';
import { cn } from '../../lib/cn';
import { Avatar } from '../../components/common';
import type { MediaRef } from '../../lib/model';

/** True once the element has scrolled near the viewport (then stays true). */
export function useInView<T extends Element>(rootMargin = '300px'): [React.RefObject<T | null>, boolean] {
  const ref = React.useRef<T>(null);
  const [seen, setSeen] = React.useState(false);
  React.useEffect(() => {
    if (seen || !ref.current) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setSeen(true), { rootMargin });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen, rootMargin]);
  return [ref, seen];
}

export function ProfilePhoto({ uri, name, size = 80 }: { uri?: string; name: string; size?: number }) {
  const { url } = useZipMedia(uri);
  if (!url) return <Avatar name={name} size={size} />;
  return <img src={url} alt="Your profile photo" data-private="" className="shrink-0 rounded-full object-cover ring-1 ring-border" style={{ width: size, height: size }} />;
}

export function MediaThumb({
  media,
  className,
  onClick,
  label,
  fit = 'cover',
}: {
  media: Pick<MediaRef, 'uri' | 'kind'>;
  className?: string;
  onClick?: () => void;
  label: string;
  fit?: 'cover' | 'contain';
}) {
  const mediaAvailable = useApp((s) => s.mediaAvailable);
  const [ref, inView] = useInView<HTMLButtonElement>();
  const { url, loading, failed } = useZipMedia(media.uri, inView && mediaAvailable);
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn('group relative block overflow-hidden rounded-xl bg-muted cursor-pointer focus-visible:outline-2 focus-visible:outline-ring', className)}
    >
      {url && media.kind === 'image' ? (
        <img src={url} alt="" loading="lazy" decoding="async" data-private="" className={cn('size-full transition-transform duration-200 group-hover:scale-[1.02]', fit === 'cover' ? 'object-cover' : 'object-contain')} />
      ) : url && media.kind === 'video' ? (
        <>
          <video src={url} muted playsInline preload="metadata" data-private="" className={cn('size-full', fit === 'cover' ? 'object-cover' : 'object-contain')} />
          <span className="absolute right-2 top-2 rounded-full bg-black/55 p-1.5 text-white">
            <Play className="size-3.5" aria-hidden />
          </span>
        </>
      ) : loading ? (
        <span className="skeleton absolute inset-0" />
      ) : (
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-xs text-muted-foreground">
          {media.kind === 'audio' ? <Mic className="size-5" /> : <ImageOff className="size-5" />}
          {!mediaAvailable ? 'Load ZIP for media' : failed ? 'Not in archive' : ''}
        </span>
      )}
    </button>
  );
}

export interface LightboxItem {
  media: Pick<MediaRef, 'uri' | 'kind'>;
  caption?: React.ReactNode;
}

function LightboxMedia({ item }: { item: LightboxItem }) {
  const { url, loading } = useZipMedia(item.media.uri);
  if (loading) return <div className="skeleton h-[60dvh] w-[min(80vw,520px)] rounded-xl" />;
  if (!url) return <div className="flex h-[40dvh] w-[min(80vw,520px)] items-center justify-center text-white/70">Media not available</div>;
  if (item.media.kind === 'video') return <video src={url} controls autoPlay playsInline className="max-h-[78dvh] max-w-[92vw] rounded-xl" data-private="" />;
  if (item.media.kind === 'audio') return <audio src={url} controls autoPlay />;
  return <img src={url} alt="" className="max-h-[78dvh] max-w-[92vw] rounded-xl object-contain" data-private="" />;
}

export function Lightbox({ items, index, onIndex }: { items: LightboxItem[]; index: number | null; onIndex: (i: number | null) => void }) {
  const open = index != null && !!items[index];
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' && index! < items.length - 1) onIndex(index! + 1);
      if (e.key === 'ArrowLeft' && index! > 0) onIndex(index! - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, index, items.length, onIndex]);
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onIndex(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/85" />
        <Dialog.Content className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 p-4 focus:outline-none" onClick={() => onIndex(null)}>
          <Dialog.Title className="sr-only">Media viewer</Dialog.Title>
          <Dialog.Description className="sr-only">Use arrow keys to move between items; Escape to close.</Dialog.Description>
          {open ? (
            <div onClick={(e) => e.stopPropagation()} className="flex flex-col items-center gap-3">
              <LightboxMedia key={items[index!].media.uri} item={items[index!]} />
              {items[index!].caption ? <div className="max-w-xl text-center text-sm text-white/85">{items[index!].caption}</div> : null}
            </div>
          ) : null}
          {open && index! > 0 ? (
            <button
              className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
              onClick={(e) => (e.stopPropagation(), onIndex(index! - 1))}
              aria-label="Previous"
            >
              <ChevronLeft />
            </button>
          ) : null}
          {open && index! < items.length - 1 ? (
            <button
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
              onClick={(e) => (e.stopPropagation(), onIndex(index! + 1))}
              aria-label="Next"
            >
              <ChevronRight />
            </button>
          ) : null}
          <Dialog.Close className="absolute right-4 top-4 rounded-full bg-white/10 px-3 py-1.5 text-sm text-white hover:bg-white/20">Close</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function AudioClip({ uri }: { uri: string }) {
  const mediaAvailable = useApp((s) => s.mediaAvailable);
  const [want, setWant] = React.useState(false);
  const { url, loading } = useZipMedia(uri, want && mediaAvailable);
  if (!mediaAvailable) return <span className="inline-flex items-center gap-1 text-xs opacity-80"><Mic className="size-3.5" /> Voice note</span>;
  if (!want)
    return (
      <button onClick={() => setWant(true)} className="inline-flex items-center gap-1.5 rounded-full bg-black/10 px-3 py-1.5 text-xs font-medium hover:bg-black/15 dark:bg-white/10 cursor-pointer">
        <Play className="size-3.5" /> Voice note
      </button>
    );
  if (loading || !url) return <span className="text-xs opacity-70">Loading…</span>;
  return <audio src={url} controls autoPlay className="h-9 max-w-[240px]" />;
}
