import { FPS, VIDEO_H, VIDEO_W, drawFrame, totalFrames } from './frames';

export interface VideoResult {
  blob: Blob;
  ext: 'mp4' | 'webm';
}

export const canEncodeMp4 = () => typeof VideoEncoder !== 'undefined' && typeof OffscreenCanvas !== 'undefined';

/** Encodes slide PNGs into a video. MP4 via WebCodecs in a worker; WebM via MediaRecorder as a fallback. */
export async function encodeVideo(pngs: Blob[], onProgress: (p: number) => void, signal: AbortSignal): Promise<VideoResult> {
  const bitmaps = await Promise.all(pngs.map((b) => createImageBitmap(b)));
  if (canEncodeMp4()) {
    try {
      return await encodeMp4(bitmaps, onProgress, signal);
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') throw e;
      console.warn('MP4 encoding failed, falling back to WebM', e);
      // bitmaps were transferred; recreate them
      const again = await Promise.all(pngs.map((b) => createImageBitmap(b)));
      return encodeWebm(again, onProgress, signal);
    }
  }
  return encodeWebm(bitmaps, onProgress, signal);
}

function encodeMp4(bitmaps: ImageBitmap[], onProgress: (p: number) => void, signal: AbortSignal): Promise<VideoResult> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('../../../workers/video.worker.ts', import.meta.url), { type: 'module', name: 'video' });
    const abort = () => {
      w.terminate();
      reject(new DOMException('Cancelled', 'AbortError'));
    };
    signal.addEventListener('abort', abort, { once: true });
    w.onmessage = (e: MessageEvent<{ type: string; value?: number; buffer?: ArrayBuffer; message?: string }>) => {
      if (e.data.type === 'progress') onProgress(e.data.value ?? 0);
      else if (e.data.type === 'done') {
        signal.removeEventListener('abort', abort);
        w.terminate();
        resolve({ blob: new Blob([e.data.buffer!], { type: 'video/mp4' }), ext: 'mp4' });
      } else if (e.data.type === 'error') {
        signal.removeEventListener('abort', abort);
        w.terminate();
        reject(new Error(e.data.message));
      }
    };
    w.onerror = (e) => {
      w.terminate();
      reject(new Error(e.message));
    };
    w.postMessage({ slides: bitmaps }, bitmaps);
  });
}

/** Real-time fallback: draws frames onto a canvas and records its stream. */
function encodeWebm(bitmaps: ImageBitmap[], onProgress: (p: number) => void, signal: AbortSignal): Promise<VideoResult> {
  return new Promise((resolve, reject) => {
    if (typeof MediaRecorder === 'undefined') return reject(new Error('Video recording is not supported in this browser'));
    const canvas = document.createElement('canvas');
    canvas.width = VIDEO_W;
    canvas.height = VIDEO_H;
    const ctx = canvas.getContext('2d')!;
    const stream = canvas.captureStream(FPS);
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) ?? 'video/webm';
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      bitmaps.forEach((b) => b.close());
      if (signal.aborted) reject(new DOMException('Cancelled', 'AbortError'));
      else resolve({ blob: new Blob(chunks, { type: 'video/webm' }), ext: 'webm' });
    };
    const n = totalFrames(bitmaps.length);
    let f = 0;
    let start = 0;
    rec.start(250);
    const tick = (now: number) => {
      if (signal.aborted) return rec.stop();
      if (!start) start = now;
      const target = Math.floor(((now - start) / 1000) * FPS);
      while (f <= target && f < n) drawFrame(ctx, bitmaps, f++);
      onProgress(f / n);
      if (f >= n) rec.stop();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
