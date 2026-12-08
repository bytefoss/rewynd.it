/**
 * Renders public/og-image.png (1200×630), the link preview shown by social apps and chats.
 * Uses the dark logo and the app's own self-hosted fonts, rendered with Playwright's Chromium.
 *
 *   npx tsx scripts/make-og-image.ts
 */
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const W = 1200;
const H = 630;

const font = (path: string) => `data:font/woff2;base64,${readFileSync(path).toString('base64')}`;
const display = font('node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2');
const sans = font('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2');
const logo = readFileSync('src/assets/brand/rewynd-logo-dark.svg', 'utf8').replace('<svg ', '<svg height="64" width="296" style="align-self:flex-start" ');

const html = `<!doctype html>
<html><head><style>
  @font-face { font-family: Display; src: url(${display}) format('woff2'); font-weight: 200 800; }
  @font-face { font-family: Sans; src: url(${sans}) format('woff2'); font-weight: 100 900; }
  * { margin: 0; box-sizing: border-box; }
  body { width: ${W}px; height: ${H}px; background: #0f1115; color: #ecebe7; font-family: Sans; padding: 72px 80px;
         display: flex; flex-direction: column; justify-content: space-between; }
  h1 { font-family: Display; font-weight: 700; font-size: 76px; line-height: 1.02; letter-spacing: -0.025em; max-width: 900px; }
  h1 span { color: #45c1b4; }
  .sub { margin-top: 24px; font-size: 28px; line-height: 1.35; color: #a9adb6; max-width: 860px; }
  .facts { display: flex; gap: 14px; }
  .fact { font-size: 22px; font-weight: 500; padding: 10px 18px; border-radius: 999px; border: 1px solid #2c3037; color: #d5d6d9; }
  .fact b { color: #45c1b4; font-weight: 600; }
</style></head>
<body>
  ${logo}
  <div>
    <h1>See what your Instagram export <span>really says.</span></h1>
    <p class="sub">Followers, top chats, activity and a shareable Wrapped, explored entirely in your browser.</p>
  </div>
  <div class="facts">
    <div class="fact"><b>On-device</b> · nothing is uploaded</div>
    <div class="fact">No account</div>
    <div class="fact">Open source</div>
  </div>
</body></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'public/og-image.png' });
} finally {
  await browser.close();
}
console.log('public/og-image.png written');
