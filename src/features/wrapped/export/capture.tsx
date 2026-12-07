/**
 * Renders slides off-screen at a fixed 540×960 logical size in their final (static) state
 * and captures them at 2× DPR → 1080×1920 PNGs. Everything happens on-device.
 */
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { domToBlob } from 'modern-screenshot';
import { SLIDE_H, SLIDE_W, SlideCtx } from '../slides/Slide';
import type { SlideSpec } from '../slides/specs';

export async function captureSlide(slide: SlideSpec, anonymize: boolean): Promise<Blob> {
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
    return await domToBlob(node, { scale: 2, width: SLIDE_W, height: SLIDE_H, type: 'image/png', backgroundColor: slide.palette.bg });
  } finally {
    root.unmount();
    host.remove();
  }
}

export async function captureAll(slides: SlideSpec[], anonymize: boolean, onProgress?: (i: number, n: number) => void, signal?: AbortSignal): Promise<Blob[]> {
  const out: Blob[] = [];
  for (let i = 0; i < slides.length; i++) {
    if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    onProgress?.(i, slides.length);
    out.push(await captureSlide(slides[i], anonymize));
  }
  onProgress?.(slides.length, slides.length);
  return out;
}

export const slideFileName = (year: number, i: number, slide: SlideSpec) =>
  `wrapped-${year}-${String(i + 1).padStart(2, '0')}-${slide.id}.png`;
