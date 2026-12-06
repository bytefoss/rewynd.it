/**
 * Writes a fully synthetic Instagram-style export to e2e/fixtures/demo-export.zip.
 * No real data is involved: everything comes from the seeded generator in
 * src/lib/demo/makeFixture.ts.
 *
 *   npm run fixture [-- --seed 42]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeDemoExport } from '../src/lib/demo/makeFixture';

const args = process.argv.slice(2);
const seedIdx = args.indexOf('--seed');
const seed = seedIdx >= 0 ? Number(args[seedIdx + 1]) : 7;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'e2e/fixtures/demo-export.zip');
mkdirSync(dirname(out), { recursive: true });
const bytes = makeDemoExport({ seed, now: Date.UTC(2026, 11, 6, 12) });
writeFileSync(out, bytes);
console.log(`Wrote ${out} (${(bytes.byteLength / 1024).toFixed(0)} KB, seed ${seed})`);
