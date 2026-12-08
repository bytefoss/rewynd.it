/**
 * Shared frame composition for the Wrapped video: each slide's background transitions in, then its content
 * plays the same staggered entrance as the in-app player (fade in and rise), and the slide holds with a gentle zoom.
 * Works on any 2D canvas context (main thread or OffscreenCanvas).
 */
export const VIDEO_W = 1080;
export const VIDEO_H = 1920;
export const FPS = 30;
export const SLIDE_SECONDS = 3;
export const TRANSITION_SECONDS = 0.5;
/** Reveal entrance shared with the in-app player: fade in while rising this many logical px, over this many seconds. */
export const REVEAL_RISE = 24;
export const REVEAL_SECONDS = 0.55;
/** Slides are captured at 2× their logical size. */
const PX = VIDEO_W / 540;

export const totalFrames = (n: number) => Math.round(n * SLIDE_SECONDS * FPS);

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** A block that fades in on its own, in video pixels, with its entrance delay in seconds. */
export interface RevealBox {
  x: number;
  y: number;
  w: number;
  h: number;
  delay: number;
}

/** A captured slide: the finished slide, its background with the blocks hidden, and where the blocks are. */
export interface SlideLayers {
  full: Blob;
  background: Blob;
  reveals: RevealBox[];
}

interface DecodedSlide {
  full: ImageBitmap;
  background: ImageBitmap;
  reveals: RevealBox[];
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** Opacity and remaining rise (video px) of a block `seconds` after its slide appeared. */
export function revealAt(seconds: number, delay: number) {
  const t = Math.min(1, Math.max(0, (seconds - delay) / REVEAL_SECONDS));
  const e = easeOut(t);
  return { alpha: e, rise: (1 - e) * REVEAL_RISE * PX };
}

/** Draws one slide, zoomed around the centre, with its blocks at their entrance state. */
function drawSlide(ctx: Ctx, slide: DecodedSlide, seconds: number, zoomProgress: number, alpha = 1, dx = 0) {
  const z = 1 + 0.035 * zoomProgress;
  ctx.save();
  ctx.translate(VIDEO_W / 2 + dx, VIDEO_H / 2);
  ctx.scale(z, z);
  ctx.translate(-VIDEO_W / 2, -VIDEO_H / 2);
  ctx.globalAlpha = alpha;
  ctx.drawImage(slide.background, 0, 0, VIDEO_W, VIDEO_H);
  for (const b of slide.reveals) {
    const r = revealAt(seconds, b.delay);
    if (r.alpha <= 0) continue;
    ctx.globalAlpha = alpha * r.alpha;
    ctx.drawImage(slide.full, b.x, b.y, b.w, b.h, b.x, b.y + r.rise, b.w, b.h);
  }
  ctx.restore();
}

/** Index of the slide frame `f` belongs to. */
export const slideAt = (f: number, count: number) => Math.min(count - 1, Math.floor(f / (SLIDE_SECONDS * FPS)));

/**
 * Decodes slide PNGs on demand so only the current and next slide are held as bitmaps.
 * A decoded 1080×1920 image is ~8 MB; decoding all of them up front crashed phone tabs.
 */
export class SlideCache {
  private decoded = new Map<number, DecodedSlide>();
  private pending = new Map<number, Promise<DecodedSlide>>();
  private closed = false;
  constructor(private readonly slides: SlideLayers[]) {}

  get count() {
    return this.slides.length;
  }

  get(i: number): DecodedSlide | undefined {
    return this.decoded.get(i);
  }

  async load(i: number): Promise<void> {
    if (this.closed || i < 0 || i >= this.slides.length || this.decoded.has(i)) return;
    let p = this.pending.get(i);
    if (!p) {
      const s = this.slides[i];
      // A non-animated slide uses one image for both layers: decode it once.
      const decode = Promise.all([createImageBitmap(s.full), s.background === s.full ? null : createImageBitmap(s.background)]);
      p = decode.then(([full, background]) => ({ full, background: background ?? full, reveals: s.reveals }));
      this.pending.set(i, p);
    }
    const d = await p;
    this.pending.delete(i);
    if (this.closed) close(d);
    else this.decoded.set(i, d);
  }

  /** Frees every decoded slide outside [from, to]. */
  keep(from: number, to: number) {
    for (const [i, d] of this.decoded)
      if (i < from || i > to) {
        close(d);
        this.decoded.delete(i);
      }
  }

  close() {
    this.closed = true;
    this.keep(1, 0);
  }
}

function close(d: DecodedSlide) {
  d.full.close();
  d.background.close();
}

/** Draws frame `f` (0-based) of the whole sequence. Slides not decoded yet are skipped. */
export function drawFrame(ctx: Ctx, slides: Pick<SlideCache, 'count' | 'get'>, f: number) {
  const perSlide = SLIDE_SECONDS * FPS;
  const tFrames = TRANSITION_SECONDS * FPS;
  const i = slideAt(f, slides.count);
  const local = (f - i * perSlide) / perSlide; // 0..1 within slide
  const intoNext = f - i * perSlide - (perSlide - tFrames); // frames into the transition
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, VIDEO_W, VIDEO_H);
  const cur = slides.get(i);
  // Entrances play once a slide is fully on screen; while it transitions in, only its background shows.
  if (cur) drawSlide(ctx, cur, (f - i * perSlide) / FPS, local);
  const next = slides.get(i + 1);
  if (intoNext > 0 && next) {
    const t = easeInOut(intoNext / tFrames);
    if (i % 2 === 0) {
      drawSlide(ctx, next, -1, 0, t); // crossfade
    } else {
      drawSlide(ctx, next, -1, 0, 1, (1 - t) * VIDEO_W); // slide in from the right
    }
  }
}
