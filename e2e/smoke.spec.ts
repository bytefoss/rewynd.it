import { expect, test, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const FIXTURE = fileURLToPath(new URL('./fixtures/demo-export.zip', import.meta.url));

/** Fails the test if anything tries to leave the origin. */
function guardNetwork(page: Page) {
  const offOrigin: string[] = [];
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (!['localhost', '127.0.0.1'].includes(url.hostname) && !['blob:', 'data:'].includes(url.protocol)) offOrigin.push(req.url());
  });
  return offOrigin;
}

test('imports a synthetic export and browses the app without network calls', async ({ page }) => {
  const offOrigin = guardNetwork(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto('./');
  await expect(page.getByText(/nothing is uploaded/i).first()).toBeVisible();

  await page.locator('input[type=file][accept*="zip"]').setInputFiles(FIXTURE);
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.getByRole('link', { name: 'Followers 200' })).toBeVisible({ timeout: 60_000 });
  await expect(nav.getByRole('link', { name: 'Mutuals 180' })).toBeVisible();

  const go = (hash: string) => page.evaluate((h) => (location.hash = h), hash);
  await go('#/connections/not-following-back');
  await expect(page.getByText(/35/).first()).toBeVisible();

  await go('#/messages/chats');
  await expect(page.getByRole('heading', { name: 'Chats', level: 1 })).toBeVisible();
  await expect(page.getByRole('log')).toBeVisible();

  await go('#/settings/import-report');
  await expect(page.getByRole('heading', { name: 'Import report' })).toBeVisible();

  expect(offOrigin, 'no request may leave the device').toEqual([]);
  expect(errors.filter((e) => !/favicon|manifest/i.test(e))).toEqual([]);
});

test('Wrapped exports a PNG and a ZIP of all slides', async ({ page }) => {
  test.setTimeout(180_000);
  // Force the download path (headless Chromium may expose navigator.share).
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'share', { value: undefined }));
  await page.goto('./?wrapped=2026#/');
  await page.getByRole('button', { name: /demo data/i }).click();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible({ timeout: 60_000 });
  await page.evaluate(() => (location.hash = '#/wrapped'));
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60_000 }),
    page.getByRole('button', { name: /save slide 1 as png/i }).first().click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^wrapped-2026-.*\.png$/);

  const [zip] = await Promise.all([
    page.waitForEvent('download', { timeout: 120_000 }),
    page.getByRole('button', { name: /all slides \(zip\)/i }).click(),
  ]);
  expect(zip.suggestedFilename()).toMatch(/\.zip$/);
});

test('clear all data returns to the landing page', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: /demo data/i }).click();
  await page.getByRole('button', { name: 'Data menu' }).click();
  await page.getByRole('menuitem', { name: /clear all data/i }).click();
  await expect(page.getByText(/nothing is uploaded/i).first()).toBeVisible();
});

test('works offline once installed (PWA)', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
    return reg.active?.state;
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/nothing is uploaded/i).first()).toBeVisible();
  await page.getByRole('button', { name: /demo data/i }).click();
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Followers 200' })).toBeVisible({ timeout: 60_000 });
  await context.setOffline(false);
});

test('landing theme toggle flips on every click', async ({ page }) => {
  await page.goto('./');
  const isDark = () => page.evaluate(() => document.documentElement.classList.contains('dark'));
  const toggle = page.getByRole('button', { name: 'Toggle theme' });
  let prev = await isDark();
  for (let k = 0; k < 4; k++) {
    await toggle.click();
    await expect.poll(isDark).toBe(!prev);
    prev = !prev;
  }
});

test('dashboard does not scroll the page past the app shell', async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 864 });
  await page.goto('./');
  await page.locator('input[type=file][accept*="zip"]').setInputFiles(FIXTURE);
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Followers 200' })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('#main figure').first()).toBeVisible();
  const [scroll, viewport] = await page.evaluate(() => [document.documentElement.scrollHeight, window.innerHeight]);
  expect(scroll).toBeLessThanOrEqual(viewport);
});
