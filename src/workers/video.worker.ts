/// <reference lib="webworker" />
/**
 * Encodes the Wrapped slideshow to MP4 (H.264) off the main thread with WebCodecs + mp4-muxer.
 */
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { FPS, VIDEO_H, VIDEO_W, drawFrame, totalFrames } from '../features/wrapped/export/frames';

const CODECS = ['avc1.640028', 'avc1.4d0028', 'avc1.42003e', 'avc1.420034'];

self.onmessage = async (e: MessageEvent<{ slides: ImageBitmap[] }>) => {
  try {
    const slides = e.data.slides;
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
    const n = totalFrames(slides.length);
    for (let f = 0; f < n; f++) {
      if (failed) throw failed;
      drawFrame(ctx, slides, f);
      const frame = new VideoFrame(canvas, { timestamp: Math.round((f * 1_000_000) / FPS), duration: Math.round(1_000_000 / FPS) });
      encoder.encode(frame, { keyFrame: f % (FPS * 2) === 0 });
      frame.close();
      if (encoder.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 0));
      if (f % 10 === 0) self.postMessage({ type: 'progress', value: f / n });
    }
    await encoder.flush();
    muxer.finalize();
    slides.forEach((s) => s.close());
    const buf = target.buffer;
    self.postMessage({ type: 'done', buffer: buf }, [buf]);
  } catch (err) {
    self.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
