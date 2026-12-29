/**
 * Production packaging: builds the game, then creates
 * `the-hollow-path.zip` containing the static `dist/` output plus a README
 * with hosting instructions. Implemented with Node's zlib so no external
 * `zip` binary is required.
 */

import { spawnSync } from 'node:child_process';
import { createWriteStream, readFileSync, writeFileSync, existsSync, readdirSync, statSync, rmSync } from 'node:fs';
import { deflateRawSync, crc32 } from 'node:zlib';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const outZip = join(root, 'the-hollow-path.zip');

console.log('Building production bundle…');
const build = spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' });
if (build.status !== 0) { console.error('build failed'); process.exit(1); }

// Distributable README inside dist/
const readme = `# The Hollow Path — static distribution

A short 2.5D story-driven browser action-adventure (~20 minutes). No backend,
no account, no installation.

## Run locally
\`\`\`bash
python3 -m http.server 8000
# then open http://localhost:8000/
\`\`\`
Or use any static server: \`npx serve .\`, \`npx http-server\`, nginx, Apache, etc.

## Host
Upload this folder's contents to any static host (GitHub Pages, Netlify,
Cloudflare Pages, a plain web server). The game uses only relative asset
paths, so it works from any base path. No server-side code is required.

## Controls
Move A/D · Depth W/S · Jump Space · Dodge Shift · Crouch Ctrl ·
Quick attack J · Heavy K · Parry L · Interact E · Echo bell Q · Pause Esc

## Notes
- Progress, settings and the selected ending are saved in browser localStorage.
- Best played in a modern desktop browser with sound on.
`;
writeFileSync(join(dist, 'README.md'), readme);

// Collect files (skip nothing in dist).
function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}
const files = walk(dist);

if (existsSync(outZip)) rmSync(outZip);
const ws = createWriteStream(outZip);

function u16le(v) { const b = Buffer.alloc(2); b.writeUInt16LE(v); return b; }
function u32le(v) { const b = Buffer.alloc(4); b.writeUInt32LE(v >>> 0); return b; }

const central = [];
let offset = 0;
const DOS_TIME = 0;
const DOS_DATE = ((2026 - 1980) << 9) | (12 << 5) | 29;

for (const file of files) {
  const name = relative(dist, file).replace(/\\/g, '/');
  const data = readFileSync(file);
  const compressed = deflateRawSync(data, { level: 9 });
  const crc = crc32(data);
  const local = Buffer.concat([
    u32le(0x04034b50), u16le(20), u16le(0x0800), u16le(8),
    u16le(DOS_TIME), u16le(DOS_DATE),
    u32le(crc), u32le(compressed.length), u32le(data.length),
    u16le(Buffer.byteLength(name)), u16le(0),
    Buffer.from(name, 'utf8'),
  ]);
  ws.write(local);
  ws.write(compressed);
  const centralRec = Buffer.concat([
    u32le(0x02014b50), u16le(20), u16le(20), u16le(0x0800), u16le(8),
    u16le(DOS_TIME), u16le(DOS_DATE),
    u32le(crc), u32le(compressed.length), u32le(data.length),
    u16le(Buffer.byteLength(name)), u16le(0), u16le(0), u16le(0), u16le(0),
    u32le(0), u32le(offset),
    Buffer.from(name, 'utf8'),
  ]);
  central.push(centralRec);
  offset += local.length + compressed.length;
}
const centralStart = offset;
let centralSize = 0;
for (const c of central) { ws.write(c); centralSize += c.length; }
ws.write(Buffer.concat([
  u32le(0x06054b50), u16le(0), u16le(0),
  u16le(central.length), u16le(central.length),
  u32le(centralSize), u32le(centralStart), u16le(0),
]));
await new Promise((res, rej) => { ws.end(res); ws.on('error', rej); });
console.log(`✓ packaged ${files.length} files -> ${outZip}`);
