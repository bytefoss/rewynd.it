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

/** Draws frame `f` (0-based) of the whole sequence. */
export function drawFrame(ctx: Ctx, slides: ImageBitmap[], f: number) {
  const perSlide = SLIDE_SECONDS * FPS;
  const i = Math.min(slides.length - 1, Math.floor(f / perSlide));
  const local = (f - i * perSlide) / perSlide; // 0..1 within slide
  const tFrames = TRANSITION_SECONDS * FPS;
  const intoNext = f - i * perSlide - (perSlide - tFrames); // frames into the transition
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, VIDEO_W, VIDEO_H);
  drawZoomed(ctx, slides[i], local);
  if (intoNext > 0 && i < slides.length - 1) {
    const t = ease(intoNext / tFrames);
    if (i % 2 === 0) {
      drawZoomed(ctx, slides[i + 1], 0, t); // crossfade
    } else {
      drawZoomed(ctx, slides[i + 1], 0, 1, (1 - t) * VIDEO_W); // slide in from the right
    }
  }
}
