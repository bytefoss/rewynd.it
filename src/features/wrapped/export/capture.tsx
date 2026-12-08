/**
 * Renders slides off-screen at a fixed 540×960 logical size in their final (static) state
 * and captures them at 2× DPR → 1080×1920 PNGs. Everything happens on-device.
 */
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { domToBlob } from 'modern-screenshot';
import { SLIDE_H, SLIDE_W, SlideCtx } from '../slides/Slide';
import type { SlideSpec } from '../slides/specs';
import type { SlideLayers } from './frames';

const SCALE = 2;

async function withRenderedSlide<T>(slide: SlideSpec, anonymize: boolean, withSlide: (node: HTMLElement, shot: () => Promise<Blob>) => Promise<T>): Promise<T> {
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  Object.assign(host.style, { position: 'fixed', left: '-20000px', top: '0', width: `${SLIDE_W}px`, height: `${SLIDE_H}px`, pointerEvents: 'none', zIndex: '-1' });
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    flushSync(() => root.render(<SlideCtx.Provider value={{ isStatic: true, anonymize }}>{slide.render()}</SlideCtx.Provider>));
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const node = host.firstElementChild as HTMLElement;
    const shot = () => domToBlob(node, { scale: SCALE, width: SLIDE_W, height: SLIDE_H, type: 'image/png', backgroundColor: slide.palette.bg });
    return await withSlide(node, shot);
  } finally {
    root.unmount();
    host.remove();
  }
}

export function captureSlide(slide: SlideSpec, anonymize: boolean): Promise<Blob> {
  return withRenderedSlide(slide, anonymize, (_node, shot) => shot());
}

export function captureSlideLayers(slide: SlideSpec, anonymize: boolean): Promise<SlideLayers> {
  return withRenderedSlide(slide, anonymize, async (node, shot) => {
    const full = await shot();
    const origin = node.getBoundingClientRect();
    // Outermost blocks only: a nested one already moves with its parent.
    const blocks = [...node.querySelectorAll<HTMLElement>('[data-reveal]')].filter((el) => !el.parentElement?.closest('[data-reveal]'));
    const reveals = blocks.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: (r.left - origin.left) * SCALE, y: (r.top - origin.top) * SCALE, w: r.width * SCALE, h: r.height * SCALE, delay: Number(el.dataset.reveal) || 0 };
    });
    blocks.forEach((el) => (el.style.visibility = 'hidden'));
    const background = await shot();
    return { full, background, reveals };
  });
}

async function captureEach<T>(slides: SlideSpec[], capture: (s: SlideSpec) => Promise<T>, onProgress?: (i: number, n: number) => void, signal?: AbortSignal): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < slides.length; i++) {
    if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    onProgress?.(i, slides.length);
    out.push(await capture(slides[i]));
  }
  onProgress?.(slides.length, slides.length);
  return out;
}

export const captureAll = (slides: SlideSpec[], anonymize: boolean, onProgress?: (i: number, n: number) => void, signal?: AbortSignal) =>
  captureEach(slides, (s) => captureSlide(s, anonymize), onProgress, signal);

/** Layers for the video. Not animated: one capture per slide, drawn whole (about twice as fast). */
export const captureAllLayers = (slides: SlideSpec[], anonymize: boolean, animated: boolean, onProgress?: (i: number, n: number) => void, signal?: AbortSignal) =>
  captureEach(
    slides,
    async (s): Promise<SlideLayers> => {
      if (animated) return captureSlideLayers(s, anonymize);
      const full = await captureSlide(s, anonymize);
      return { full, background: full, reveals: [] };
    },
    onProgress,
    signal,
  );

export const slideFileName = (year: number, i: number, slide: SlideSpec) =>
  `wrapped-${year}-${String(i + 1).padStart(2, '0')}-${slide.id}.png`;
