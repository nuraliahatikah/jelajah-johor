#!/usr/bin/env node
/** Copy static assets into public/ (deploy root). JS is compiled directly to public/js by tsc. */
import { cpSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');

mkdirSync(join(pub, 'css'), { recursive: true });
// css bundle
const css = join(root, 'dist', 'css');
if (existsSync(css)) {
  cpSync(css, join(pub, 'css'), { recursive: true });
} else {
  // fallback: bundle inline is handled by build-css writing to dist; ensure dir exists
  mkdirSync(join(pub, 'css'), { recursive: true });
}

console.log('assets copied → public/');
