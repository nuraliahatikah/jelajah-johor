#!/usr/bin/env node
/** Build script: bundles src/css/*.css into dist/css/jelajah.css (tokens first). */
import { readdirSync, readFileSync, mkdirSync, writeFileSync, watch } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'src', 'css');
const outDir = join(root, 'dist', 'css');

const ORDER = ['tokens.css', 'base.css', 'components.css', 'heritage.css', 'premium.css', 'overrides.css'];

function bundle() {
  const files = readdirSync(srcDir).filter(f => f.endsWith('.css'))
    .sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  const out = files.map(f => `/* ===== ${f} ===== */\n` + readFileSync(join(srcDir, f), 'utf-8')).join('\n\n');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'jelajah.css'), out);
  console.log(`bundled ${files.length} css files -> dist/css/jelajah.css (${out.length} chars)`);
}

bundle();
if (process.argv.includes('--watch')) {
  console.log('watching src/css ...');
  watch(srcDir, () => bundle());
}
