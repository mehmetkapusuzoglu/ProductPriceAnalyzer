/**
 * pnpm (hoisted) keeps native packages at the workspace root.
 * Android autolinking / CMake expect them under apps/mobile/node_modules —
 * create junctions (Windows) or symlinks (POSIX) so Gradle resolves them.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mobileRoot = path.resolve(__dirname, '..');
const workspaceRoot = path.resolve(mobileRoot, '../..');
const rootNodeModules = path.join(workspaceRoot, 'node_modules');
const mobileNodeModules = path.join(mobileRoot, 'node_modules');

/** Relative paths under node_modules that Android expects locally. */
const PACKAGES = [
  path.join('@react-native', 'gradle-plugin'),
  'react-native-reanimated',
  'react-native-gesture-handler',
  'react-native-screens',
  'react-native-safe-area-context',
  'react-native-mmkv',
  'react-native-webview',
  'victory-native',
];

function linkDir(linkPath, target) {
  const alreadyOk =
    fs.existsSync(path.join(linkPath, 'package.json')) ||
    fs.existsSync(path.join(linkPath, 'settings.gradle.kts'));
  if (alreadyOk) {
    return 'ok';
  }

  try {
    fs.rmSync(linkPath, { recursive: true, force: true });
  } catch {
    // ignore
  }

  fs.mkdirSync(path.dirname(linkPath), { recursive: true });

  if (process.platform === 'win32') {
    const result = spawnSync(
      'cmd',
      ['/c', 'mklink', '/J', linkPath, target],
      { encoding: 'utf8' },
    );
    if (result.status !== 0) {
      console.warn(result.stdout || '');
      console.warn(result.stderr || '');
      return 'failed';
    }
  } else {
    fs.symlinkSync(target, linkPath, 'dir');
  }
  return 'linked';
}

let linked = 0;
let ok = 0;
let failed = 0;
let missing = 0;

for (const rel of PACKAGES) {
  const target = path.join(rootNodeModules, rel);
  const linkPath = path.join(mobileNodeModules, rel);

  if (!fs.existsSync(target)) {
    console.warn(`[link-android-native-deps] Missing ${target}`);
    missing += 1;
    continue;
  }

  const result = linkDir(linkPath, target);
  if (result === 'linked') {
    console.log(`[link-android-native-deps] Linked ${rel}`);
    linked += 1;
  } else if (result === 'ok') {
    ok += 1;
  } else {
    failed += 1;
  }
}

console.log(
  `[link-android-native-deps] done (ok=${ok}, linked=${linked}, missing=${missing}, failed=${failed})`,
);
