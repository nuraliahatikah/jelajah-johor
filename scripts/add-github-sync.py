# -*- coding: utf-8 -*-
"""Add GitHub-backed durable sync to the Store: pull before read, push after write,
using the repo's own contents API. Tokens come from env vars (never in code)."""
p = 'server/store.ts'
s = open(p, encoding='utf-8').read()

# 1. blobConfigured → generalize to durableConfigured (Blob OR GitHub)
old = """function blobConfigured(): boolean {
  return !!process.env.BLOB_STORE_ID && !!process.env.BLOB_READ_WRITE_TOKEN && !blobDisabled;
}
the anchor was fine but the file already had blobPush after — use different match
new = """function blobConfigured(): boolean {
  return !!process.env.BLOB_STORE_ID && !!process.env.BLOB_READ_WRITE_TOKEN && !blobDisabled;
}
/** Set when the Blob store rejects writes (e.g. suspended) — stops retry spam. */
let blobDisabled = false;
/** GitHub durable sync: state stored as a file in the repo via the Contents API. */
const GH_TOKEN = process.env.GITHUB_SYNC_TOKEN || '';
const GH_REPO = process.env.GITHUB_SYNC_REPO || '';
const GH_PATH = 'ssm-state/db.json';
const ghConfigured = (): boolean => !!GH_TOKEN && !!GH_REPO;
let ghSha: string | null = null;
async function ghPull(): Promise<DB | null> {
  try {
    const headers = { Authorization: `Bearer ${GH_TOKEN}`, 'User-Agent': 'jelajah-sync', Accept: 'application/vnd.github+json' };
    const res = await fetch(`https://api.github.com/repos/${GH_REPO}/contents/${GH_PATH}`, { headers, cache: 'no-store' });
    if (!res.ok) return null;
    const j: any = await res.json();
    ghSha = j.sha;
    const decoded = JSON.parse(Buffer.from(j.content, 'base64').toString('utf-8'));
    if (decoded && decoded.meta && decoded.operators) return decoded as DB;
    return null;
  } catch { return null; }
}
async function ghPush(db: DB): Promise<void> {
  const headers = { Authorization: `Bearer ${GH_TOKEN}`, 'User-Agent': 'jelajah-sync', Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
  const body: any = { message: `SSM state sync ${new Date().toISOString()}`, content: Buffer.from(JSON.stringify(db)).toString('base64'), branch: 'main' };
  if (ghSha) body.sha = ghSha;
  const res = await fetch(`https://api.github.com/repos/${GH_REPO}/contents/${GH_PATH}`, { method: 'PUT', headers, body: JSON.stringify(body) });
  if (res.ok) { const j: any = await res.json(); ghSha = j.content?.sha ?? ghSha; }
}
/** GitHub durable sync: state stored as a file in the repo via the Contents API. */
const GH_TOKEN = process.env.GITHUB_SYNC_TOKEN || '';
const GH_REPO = process.env.GITHUB_SYNC_REPO || '';
const GH_PATH = 'ssm-state/db.json';
const ghConfigured = (): boolean => !!GH_TOKEN && !!GH_REPO;
let ghSha: string | null = null;
async function ghPull(): Promise<DB | null> {
  try {
    const rq = urllib.request.Request;
    const headers = { Authorization: `Bearer ${GH_TOKEN}`, 'User-Agent': 'jelajah-sync', Accept: 'application/vnd.github+json' };
    const res = await fetch(`https://api.github.com/repos/${GH_REPO}/contents/${GH_PATH}`, { headers, cache: 'no-store' });
    if (!res.ok) return null;
    const j: any = await res.json();
    ghSha = j.sha;
    const decoded = JSON.parse(Buffer.from(j.content, 'base64').toString('utf-8'));
    if (decoded && decoded.meta && decoded.operators) return decoded as DB;
    return null;
  } catch { return null; }
}
async function ghPush(db: DB): Promise<void> {
  const headers = { Authorization: `Bearer ${GH_TOKEN}`, 'User-Agent': 'jelajah-sync', Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
  const body: any = { message: `SSM state sync ${new Date().toISOString()}`, content: Buffer.from(JSON.stringify(db)).toString('base64'), branch: 'main' };
  if (ghSha) body.sha = ghSha;
  const res = await fetch(`https://api.github.com/repos/${GH_REPO}/contents/${GH_PATH}`, { method: 'PUT', headers, body: JSON.stringify(body) });
  if (res.ok) { const j: any = await res.json(); ghSha = j.content?.sha ?? ghSha; }
}"""
assert s.count(old) == 1
s = s.replace(old, new)

# 2. import urllib polyfill: use global fetch — Node 18+ has fetch. Add Buffer import exists already.
old = "import fs from 'node:fs';"
new = "import fs from 'node:fs';"
# already present

# 3. syncFromRemote: try Blob, then GitHub
old = """async function syncFromRemote(): Promise<void> {
  // Vercel Blob is the durable cross-cold-start authority when connected
  if (blobConfigured()) {"""
new = """async function syncFromRemote(): Promise<void> {
  // GitHub durable store (primary when Blob suspended): authoritative shared state
  if (ghConfigured()) {
    const remote = await ghPull();
    if (remote) {
      const remoteRev = (remote as any).rev ?? 0;
      if (remoteRev !== lastKnownRev) {
        (store as any).adoptRemote(remote);
        lastKnownRev = remoteRev;
      }
      return;
    }
    return; // nothing durable yet
  }
  // Vercel Blob is the durable cross-cold-start authority when connected
  if (blobConfigured()) {"""
assert s.count(old) == 1
s = s.replace(old, new)

# 4. persist: push to GitHub when Blob unavailable
old = """  // durable copy to Vercel Blob — survives cold starts on ALL instances
  if (blobConfigured()) {
    pendingBlobPush = pendingBlobPush.then(() => blobPush(db)).catch(() => blobPush(db)) // one retry — a failing push must not be silently lost
      .catch(() => { /* give up; next write retries */ });
  }"""
new = """  // durable copy: Vercel Blob when available, GitHub Contents API otherwise
  if (blobConfigured()) {
    pendingBlobPush = pendingBlobPush.then(() => blobPush(db)).catch(() => blobPush(db)) // one retry — a failing push must not be silently lost
      .catch(() => { /* give up; next write retries */ });
  } else if (ghConfigured()) {
    pendingBlobPush = pendingBlobPush.then(() => ghPush(db)).catch(() => { /* retried on next write */ });
  }"""
assert s.count(old) == 1
s = s.replace(old, new)

open(p, 'w', encoding='utf-8').write(s)
print('GitHub sync wired into store')
