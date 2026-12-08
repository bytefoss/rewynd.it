/// <reference lib="webworker" />
/**
 * Encodes the Wrapped slideshow to MP4 (H.264) off the main thread with WebCodecs + mp4-muxer.
 *
 * Memory stays bounded so it also runs on phones: slides arrive as PNG layers and only the
 * current and next one are decoded, and drawing pauses until the encoder has caught up
 * (each queued 1080×1920 frame holds ~8 MB).
 */
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { FPS, SlideCache, VIDEO_H, VIDEO_W, drawFrame, slideAt, totalFrames, type SlideLayers } from '../features/wrapped/export/frames';

const CODECS = ['avc1.640028', 'avc1.4d0028', 'avc1.42003e', 'avc1.420034'];
const MAX_QUEUE = 2;

/** Resolves once the encoder has taken frames off its queue (or after a short timeout). */
const dequeued = (encoder: VideoEncoder) =>
  new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      encoder.removeEventListener('dequeue', done);
      resolve();
    };
    const timer = setTimeout(done, 20);
    encoder.addEventListener('dequeue', done);
  });

self.onmessage = async (e: MessageEvent<{ slides: SlideLayers[] }>) => {
  const slides = new SlideCache(e.data.slides);
  try {
    let codec: string | null = null;
    for (const c of CODECS) {
      const s = await VideoEncoder.isConfigSupported({ codec: c, width: VIDEO_W, height: VIDEO_H, bitrate: 6_000_000, framerate: FPS });
      if (s.supported) {
        codec = c;
        break;
      }
    }
    if (!codec) throw new Error('H.264 encoding is not supported in this browser');
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({ target, video: { codec: 'avc', width: VIDEO_W, height: VIDEO_H, frameRate: FPS }, fastStart: 'in-memory' });
    let failed: Error | null = null;
    const encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => (failed = err as Error),
    });
    encoder.configure({ codec, width: VIDEO_W, height: VIDEO_H, bitrate: 6_000_000, framerate: FPS, avc: { format: 'avc' } });
    const canvas = new OffscreenCanvas(VIDEO_W, VIDEO_H);
    const ctx = canvas.getContext('2d')!;
    const n = totalFrames(slides.count);
    let current = -1;
    for (let f = 0; f < n; f++) {
      if (failed) throw failed;
      const i = slideAt(f, slides.count);
      if (i !== current) {
        current = i;
        slides.keep(i, i + 1);
        await Promise.all([slides.load(i), slides.load(i + 1)]);
      }
      drawFrame(ctx, slides, f);
      const frame = new VideoFrame(canvas, { timestamp: Math.round((f * 1_000_000) / FPS), duration: Math.round(1_000_000 / FPS) });
      encoder.encode(frame, { keyFrame: f % (FPS * 2) === 0 });
      frame.close();
      while (encoder.encodeQueueSize > MAX_QUEUE && !failed) await dequeued(encoder);
      if (f % 10 === 0) self.postMessage({ type: 'progress', value: f / n });
    }
    await encoder.flush();
    if (failed) throw failed;
    encoder.close();
    muxer.finalize();
    slides.close();
    const buf = target.buffer;
    self.postMessage({ type: 'done', buffer: buf }, [buf]);
  } catch (err) {
    slides.close();
    self.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
