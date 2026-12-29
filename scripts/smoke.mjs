/**
 * Smoke test (no browser required):
 *  1. Build the production output if missing.
 *  2. Serve dist/ statically.
 *  3. Request the entry page and confirm HTTP 200.
 *  4. Verify every referenced JS/CSS/asset resolves.
 *  5. Exit non-zero on any failure.
 */

import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, stat, readdir } from 'node:fs/promises';
import { join, extname, dirname, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

async function ensureBuilt() {
  try {
    await stat(join(dist, 'index.html'));
    return true;
  } catch {
    console.log('dist/ missing — running build…');
    const r = spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' });
    if (r.status !== 0) throw new Error('build failed');
    return true;
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
};

async function serveAndCheck() {
  const server = createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\//, '');
      const file = join(dist, rel);
      if (!file.startsWith(dist)) { res.writeHead(403); res.end(); return; }
      const data = await readFile(file);
      res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('not found');
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/`;
  try {
    const res = await fetch(base);
    if (!res.ok) throw new Error(`entry page status ${res.status}`);
    const html = await res.text();
    if (!html.includes('id="game-canvas"')) throw new Error('entry page missing game canvas');
    if (!html.includes('The Hollow Path')) throw new Error('entry page missing title');

    // Collect referenced assets.
    const refs = new Set();
    const attrRe = /(?:src|href)="([^"]+)"/g;
    let m;
    while ((m = attrRe.exec(html)) !== null) {
      const u = m[1];
      if (u.startsWith('http://') || u.startsWith('https://') || u.startsWith('data:') || u.startsWith('#')) continue;
      refs.add(u.replace(/^\.\//, '').replace(/^\//, ''));
    }
    // Also walk dist for JS/CSS and check their internal imports? (Vite emits flat files.)
    const assetsDir = join(dist, 'assets');
    try {
      const files = await readdir(assetsDir, { withFileTypes: true });
      for (const f of files) if (f.isFile()) refs.add(`assets/${f.name}`);
    } catch { /* no assets dir */ }

    const failures = [];
    for (const ref of refs) {
      const url = new URL(ref, base).toString();
      const r = await fetch(url, { method: 'HEAD' }).catch(async () => fetch(url));
      if (!r.ok) failures.push(`${ref} -> ${r.status}`);
    }
    // Required local assets.
    for (const required of ['index.html', 'favicon.svg']) {
      try { await stat(join(dist, required)); } catch { failures.push(`missing ${required}`); }
    }
    if (failures.length) {
      console.error('SMOKE FAILURES:\n' + failures.join('\n'));
      process.exitCode = 1;
      return;
    }
    console.log(`smoke ok: ${refs.size} referenced assets resolve; entry page 200.`);
  } finally {
    server.close();
  }
}

await ensureBuilt();
await serveAndCheck();
if (process.exitCode) process.exit(process.exitCode);
console.log('SMOKE PASS');
