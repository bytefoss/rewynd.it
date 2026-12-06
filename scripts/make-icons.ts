/** Renders the PWA icons (public/icon-192.png, public/icon-512.png) without any image dependency. */
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

// Mirrors public/favicon.svg (64×64 viewBox): teal tile, light "H", amber dot.
const ACCENT: [number, number, number] = [15, 118, 110];
const INK: [number, number, number] = [247, 246, 243];
const AMBER: [number, number, number] = [251, 191, 36];
const SEGMENTS = [
  [20, 18, 20, 46],
  [44, 18, 44, 46],
  [20, 32, 44, 32],
];
function segDist(px: number, py: number, [ax, ay, bx, by]: number[]) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

function crc32(buf: Uint8Array) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
}
function chunk(type: string, data: Uint8Array) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  out.set(data, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function render(size: number, maskable = false) {
  const SS = 4;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const pad = 0;
  const radius = maskable ? 0 : size * 0.25;
  const c = size / 2;
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let bg = 0, fg = 0, amber = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const px = x + (sx + 0.5) / SS, py = y + (sy + 0.5) / SS;
          // rounded square
          const qx = Math.max(Math.abs(px - c) - (c - pad - radius), 0);
          const qy = Math.max(Math.abs(py - c) - (c - pad - radius), 0);
          if (Math.hypot(qx, qy) > radius) continue;
          bg++;
          // map to the 64-unit favicon grid (maskable icons keep the mark inside the 80% safe zone)
          const k = maskable ? 0.8 : 1;
          const u = ((px - c) / (size / 64)) / k + 32, v = ((py - c) / (size / 64)) / k + 32;
          if (Math.hypot(u - 44, v - 18) < 5) amber++;
          else if (SEGMENTS.some((sg) => segDist(u, v, sg) < 3)) fg++;
        }
      const n = SS * SS;
      const a = bg / n, f = bg ? fg / bg : 0, g = bg ? amber / bg : 0;
      const o = y * (size * 4 + 1) + 1 + x * 4;
      for (let i = 0; i < 3; i++) raw[o + i] = Math.round(ACCENT[i] * (1 - f - g) + INK[i] * f + AMBER[i] * g);
      raw[o + 3] = Math.round(a * 255);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', new Uint8Array()),
  ]);
}

writeFileSync('public/icon-192.png', render(192));
writeFileSync('public/icon-512.png', render(512));
writeFileSync('public/icon-maskable-512.png', render(512, true));
writeFileSync('public/apple-touch-icon.png', render(180, true));
console.log('icons written');
