// zips dist/ into release/bsky-twitch-<version>.zip for twitch hosted test.
// files sit at the zip root (no dist/ folder, no ./ prefixes) because twitch
// serves the zip root as the asset base. uses bsdtar, which ships with
// windows 10+ and macos, so no zip dependency is needed.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const outDir = join(root, 'release');
const out = join(outDir, `bsky-twitch-${version}.zip`);

/**
 * stops the script with an actionable message
 *
 * @param {string} message - what went wrong and what to do
 * @returns {never} exits the process with code 1
 */
function fail(message) {
  console.error(`package-zip: ${message}`);
  process.exit(1);
}

if (!existsSync(dist)) fail('dist/ not found. Run "npm run build" first.');
const entries = readdirSync(dist);
for (const page of ['panel.html', 'config.html']) {
  if (!entries.includes(page)) fail(`dist/${page} missing. Check rollupOptions.input in vite.config.ts.`);
}

mkdirSync(outDir, { recursive: true });
rmSync(out, { force: true });
// on windows, git bash puts gnu tar first on PATH; it cannot write zips and
// reads "C:" as a remote host. call the bundled bsdtar by absolute path.
const tar = process.platform === 'win32' ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
const result = spawnSync(tar, ['-a', '-c', '-f', out, '-C', dist, ...entries], { stdio: 'inherit' });
if (result.status !== 0) fail('tar failed. On Linux install bsdtar, or zip the contents of dist/ by hand.');
console.log(`package-zip: wrote ${out}`);
