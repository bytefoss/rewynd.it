/**
 * Shared frame composition for the Wrapped video: each slide holds ~3s with a gentle zoom,
 * then crossfades / slides into the next one. Works on any 2D canvas context (main thread or OffscreenCanvas).
 */
export const VIDEO_W = 1080;
export const VIDEO_H = 1920;
export const FPS = 30;
export const SLIDE_SECONDS = 3;
export const TRANSITION_SECONDS = 0.5;

export const totalFrames = (n: number) => Math.round(n * SLIDE_SECONDS * FPS);

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function drawZoomed(ctx: Ctx, img: ImageBitmap, progress: number, alpha = 1, dx = 0) {
  const z = 1 + 0.035 * progress;
  const w = VIDEO_W * z;
  const h = VIDEO_H * z;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, (VIDEO_W - w) / 2 + dx, (VIDEO_H - h) / 2, w, h);
  ctx.globalAlpha = 1;
}

/** Index of the slide frame `f` belongs to. */
export const slideAt = (f: number, count: number) => Math.min(count - 1, Math.floor(f / (SLIDE_SECONDS * FPS)));

/**
 * Decodes slide PNGs on demand so only the current and next slide are held as bitmaps.
 * A decoded 1080×1920 slide is ~8 MB; decoding all of them up front crashed phone tabs.
 */
export class SlideCache {
  private bitmaps = new Map<number, ImageBitmap>();
  private pending = new Map<number, Promise<ImageBitmap>>();
  private closed = false;
  constructor(private readonly blobs: Blob[]) {}

  get count() {
    return this.blobs.length;
  }

  get(i: number): ImageBitmap | undefined {
    return this.bitmaps.get(i);
  }

  async load(i: number): Promise<void> {
    if (this.closed || i < 0 || i >= this.blobs.length || this.bitmaps.has(i)) return;
    let p = this.pending.get(i);
    if (!p) {
      p = createImageBitmap(this.blobs[i]);
      this.pending.set(i, p);
    }
    const bmp = await p;
    this.pending.delete(i);
    if (this.closed) bmp.close();
    else this.bitmaps.set(i, bmp);
  }

  /** Frees every decoded slide outside [from, to]. */
  keep(from: number, to: number) {
    for (const [i, bmp] of this.bitmaps)
      if (i < from || i > to) {
        bmp.close();
        this.bitmaps.delete(i);
      }
  }

  close() {
    this.closed = true;
    this.keep(1, 0);
  }
}

/** Draws frame `f` (0-based) of the whole sequence. Slides not decoded yet are skipped. */
export function drawFrame(ctx: Ctx, slides: Pick<SlideCache, 'count' | 'get'>, f: number) {
  const perSlide = SLIDE_SECONDS * FPS;
  const i = slideAt(f, slides.count);
  const local = (f - i * perSlide) / perSlide; // 0..1 within slide
  const tFrames = TRANSITION_SECONDS * FPS;
  const intoNext = f - i * perSlide - (perSlide - tFrames); // frames into the transition
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, VIDEO_W, VIDEO_H);
  const cur = slides.get(i);
  if (cur) drawZoomed(ctx, cur, local);
  const next = slides.get(i + 1);
  if (intoNext > 0 && next) {
    const t = ease(intoNext / tFrames);
    if (i % 2 === 0) {
      drawZoomed(ctx, next, 0, t); // crossfade
    } else {
      drawZoomed(ctx, next, 0, 1, (1 - t) * VIDEO_W); // slide in from the right
    }
  }
}
