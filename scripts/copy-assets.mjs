#!/usr/bin/env node
/** Copy static assets into public/ (deploy root). */
import { cpSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');

mkdirSync(join(pub, 'css'), { recursive: true });
mkdirSync(join(pub, 'js'), { recursive: true });

// compiled frontend modules
if (existsSync(join(root, 'dist'))) {
  cpSync(join(root, 'dist'), join(pub, 'js'), { recursive: true });
}
// css bundle
if (existsSync(join(root, 'dist', 'css'))) {
  cpSync(join(root, 'dist', 'css'), join(pub, 'css'), { recursive: true });
}
// public root assets (images, favicon) if any
const srcPub = join(root, 'public-src');
if (existsSync(srcPub)) cpSync(srcPub, pub, { recursive: true });

console.log('assets copied → public/');
