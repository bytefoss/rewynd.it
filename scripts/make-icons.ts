/**
 * Renders public/icon-maskable-512.png from the rewynd.it mark.
 *
 * The other icons (favicon.svg, favicon-32.png, apple-touch-icon.png, icon-192.png, icon-512.png)
 * come ready-made from the logo package. Maskable icons need the tile colour to run edge to edge
 * with the mark inside the central 80% safe zone, so this one is rendered here with Playwright's
 * Chromium (already a dev dependency for the e2e tests).
 *
 *   npx tsx scripts/make-icons.ts
 */
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const SIZE = 512;
const SAFE = 0.8;

// Light-theme mark: near-black tile, white rewind arc, teal dot.
const mark = readFileSync('src/assets/brand/rewynd-mark-light.svg', 'utf8');
const tile = /<rect [^>]*fill="(#[0-9A-Fa-f]{6})"/.exec(mark)?.[1];
if (!tile) throw new Error('Could not read the tile colour from the mark SVG');
// Drop the rounded tile: the full-bleed background replaces it.
const glyph = mark.replace(/<rect [^>]*\/>/, '').replace('<svg ', `<svg width="${SIZE * SAFE}" height="${SIZE * SAFE}" `);

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
  await page.setContent(
    `<body style="margin:0;width:${SIZE}px;height:${SIZE}px;background:${tile};display:grid;place-items:center">${glyph}</body>`,
  );
  await page.screenshot({ path: 'public/icon-maskable-512.png' });
} finally {
  await browser.close();
}
console.log('public/icon-maskable-512.png written');
