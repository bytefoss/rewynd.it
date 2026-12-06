import { execSync } from 'node:child_process';

/** Generate the synthetic fixture ZIP (gitignored, like every *.zip). */
export default function globalSetup() {
  execSync('npx tsx scripts/make-fixture-zip.ts', { stdio: 'inherit' });
}
