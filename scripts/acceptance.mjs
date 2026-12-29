/**
 * Browser acceptance playtest. Requires `playwright-core` and a locally
 * installed Chromium (see scripts/shot.mjs for how the executable is found).
 * Serves the production build (or uses HOLLOW_URL to point at a dev server)
 * and plays the whole chapter: road echo, guard fight, village takedown,
 * bell distraction, shrine puzzle, boss two phases, both endings.
 *
 * Exits non-zero if any milestone fails or the page throws.
 */

import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

function findChrome() {
  const base = join(homedir(), '.cache', 'ms-playwright');
  if (!existsSync(base)) return null;
  for (const dir of readdirSync(base)) {
    if (!dir.startsWith('chromium_headless_shell')) continue;
    const p = join(base, dir, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
    if (existsSync(p)) return p;
  }
  for (const dir of readdirSync(base)) {
    if (!dir.startsWith('chromium-')) continue;
    const p = join(base, dir, 'chrome-linux', 'chrome');
    if (existsSync(p)) return p;
  }
  return null;
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

async function startServer() {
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
      res.writeHead(404); res.end('not found');
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, url: `http://127.0.0.1:${server.address().port}/` };
}

const failures = [];
const check = (name, cond, detail = '') => {
  if (!cond) failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ` (${detail})` : ''}`);
};

let server = null;
let url = process.env.HOLLOW_URL ?? null;
if (!url) {
  try { await stat(join(dist, 'index.html')); } catch {
    console.log('building dist for browser acceptance…');
    const r = spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' });
    if (r.status !== 0) { console.error('build failed'); process.exit(1); }
  }
  const s = await startServer();
  server = s.server;
  url = s.url;
} else {
  console.log('using HOLLOW_URL', url);
}

const executablePath = process.env.CHROME_PATH || findChrome();
if (!executablePath) {
  console.error('No local Chromium found for the browser smoke test. Set CHROME_PATH or install playwright-core + a browser.');
  if (server) server.close();
  process.exit(2);
}

const browser = await chromium.launch({
  executablePath,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') pageErrors.push(m.text()); });

await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);

const hasTitle = await page.evaluate(() => !!document.querySelector('.title-mark'));
check('title screen visible', hasTitle);
const canvasOk = await page.evaluate(() => {
  const c = document.getElementById('game-canvas');
  return !!c && c.width > 0 && c.height > 0;
});
check('game canvas created', canvasOk);

await page.evaluate(() => { localStorage.clear(); document.querySelector('#title-begin')?.click(); });
await page.mouse.click(640, 360).catch(() => undefined);
await page.waitForTimeout(600);
const mode = () => page.evaluate(() => window.__app.mode);
const gameState = () => page.evaluate(() => ({ mode: window.__game.mode, dlg: window.__game.dialogue.isActive, q: window.__game.dialogueQueue.length, echo: window.__game.echo.isActive }));
async function dismiss() {
  for (let i = 0; i < 60; i++) {
    const g = await gameState();
    if (g.mode !== 'dialogue' && !g.dlg && g.q === 0) break;
    await page.evaluate(() => window.__game.dialogue.skip());
    await page.waitForTimeout(80);
  }
}
/** Poll until predicate true; optionally repeat a key press while waiting. */
async function until(fn, { press = null, every = 220, timeout = 6000 } = {}) {
  const t0 = Date.now();
  let lastPress = 0;
  while (Date.now() - t0 < timeout) {
    if (await fn()) return true;
    if (press && Date.now() - lastPress >= every) {
      lastPress = Date.now();
      await page.keyboard.press(press).catch(() => undefined);
    }
    await page.waitForTimeout(90);
  }
  return fn().catch(() => false);
}
/** Like until(), but dismisses any dialogue and only presses the key while playing. */
async function pressUntil(key, fn, { timeout = 6000, every = 280 } = {}) {
  const t0 = Date.now();
  let lastPress = 0;
  while (Date.now() - t0 < timeout) {
    if (await fn()) return true;
    const g = await gameState();
    if (g.mode === 'dialogue' || g.dlg) {
      await page.evaluate(() => window.__game.dialogue.skip());
    } else if (Date.now() - lastPress >= every) {
      lastPress = Date.now();
      await page.keyboard.press(key).catch(() => undefined);
    }
    await page.waitForTimeout(80);
  }
  return fn().catch(() => false);
}

await dismiss();
check('game starts in playing mode', (await mode()) === 'playing');

// Road Echo
await page.evaluate(() => window.__app.teleport(8.5, 0));
await dismiss();
let prompt = '';
for (let i = 0; i < 12; i++) {
  prompt = await page.evaluate(() => document.querySelector('.prompt')?.textContent ?? '');
  if (prompt.includes('Echo')) break;
  await page.evaluate(() => window.__app.teleport(8.5, 0));
  await dismiss();
  await page.waitForTimeout(220);
}
check('echo prompt near stone', prompt.includes('Echo'), prompt);
const echoOpened = await pressUntil('KeyQ', async () => (await gameState()).echo || (await mode()) === 'echo', { timeout: 6000 });
check('echo overlay opens', echoOpened);
const echoClosed = await pressUntil('KeyE', async () => (await mode()) === 'playing', { timeout: 6000 });
check('echo closes back to playing', echoClosed);

// Guard combat: stay next to the guard and spam quick/heavy swings until it dies.
await page.evaluate(() => window.__app.teleport(33.5, 0));
await page.waitForTimeout(350);
await dismiss();
let guardResult = { hp: 52, dead: false };
for (let i = 0; i < 60; i++) {
  await page.evaluate(() => { const e = window.__game.enemies[0]; if (e) { window.__app.teleport(e.x - 1.25, 0); window.__app.face(e.x >= window.__app.playerX ? 1 : -1); } });
  await dismiss();
  await page.keyboard.press(i % 6 === 5 ? 'KeyK' : 'KeyJ');
  await page.waitForTimeout(210);
  guardResult = await page.evaluate(() => { const e = window.__game.enemies[0]; return e ? { hp: Math.round(e.core.health), dead: e.dead } : { hp: -1, dead: true }; });
  if (guardResult.dead) break;
}
await dismiss();
check('player damages/kills the Wayfinder', guardResult.dead === true || guardResult.hp < 52, JSON.stringify(guardResult));

// Village stealth takedown
await page.evaluate(() => window.__app.loadSection(1));
await page.waitForTimeout(500);
await dismiss();
await page.evaluate(() => { const e = window.__game.enemies[0]; window.__app.teleport(e.x - e.facing * 0.9, e.z); });
await page.waitForTimeout(300);
await dismiss();
const takedown = await pressUntil('KeyE', async () => (await page.evaluate(() => window.__game.enemies[0]?.dead)) === true, { timeout: 6000 });
check('stealth takedown from behind', takedown);

// Bell distraction (village)
await page.evaluate(() => window.__app.loadSection(1));
await page.waitForTimeout(500);
await dismiss();
await page.evaluate(() => window.__app.teleport(21, 0));
await page.waitForTimeout(300);
await dismiss();
const distracted = await pressUntil('KeyQ', async () => {
  const states = await page.evaluate(() => window.__game.enemies.map((e) => e.aiState));
  return states.some((s) => s === 'INVESTIGATE' || s === 'SEARCH');
}, { timeout: 7000 });
const bellState = await page.evaluate(() => window.__game.enemies.map((e) => e.aiState));
check('bell distraction moves a guard to investigate', distracted, bellState.join(','));

// Shrine puzzle
await page.evaluate(() => window.__app.loadSection(3));
await page.waitForTimeout(500);
await dismiss();
async function ringBellUntilProgress(x, wantProgress) {
  await page.evaluate((xx) => window.__app.teleport(xx, 0.2), x);
  await page.waitForTimeout(320);
  await dismiss();
  for (let i = 0; i < 9; i++) {
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(430);
    await dismiss();
    const st2 = await page.evaluate(() => ({ p: window.__game.shrinePuzzle.progress, s: window.__game.shrinePuzzle.solved }));
    if (st2.s || st2.p >= wantProgress) return true;
    // A dialogue or focus quirk may have eaten the press; ensure we're aimed at the bell.
    await page.evaluate((xx) => window.__app.teleport(xx, 0.2), x);
    await page.waitForTimeout(140);
    await dismiss();
  }
  return false;
}
await ringBellUntilProgress(27.5, 1);
await ringBellUntilProgress(32.5, 2);
await ringBellUntilProgress(37.5, 3);
let solved = await page.evaluate(() => window.__game.shrinePuzzle.solved);
if (!solved) {
  // One full retry of the whole sequence.
  await ringBellUntilProgress(27.5, 1);
  await ringBellUntilProgress(32.5, 2);
  await ringBellUntilProgress(37.5, 3);
  solved = await page.evaluate(() => window.__game.shrinePuzzle.solved);
}
check('shrine puzzle solved (Reed→Deep→Crane)', solved === true);

// Boss: spawn, phase 2 via damage, kill, choice, both endings
await page.evaluate(() => window.__app.loadSection(4));
await page.waitForTimeout(500);
await dismiss();
await page.evaluate(() => window.__app.teleport(8, 0));
await page.evaluate(() => window.__app.startBoss());
await page.waitForTimeout(500);
await dismiss();
check('boss spawns', (await page.evaluate(() => window.__app.hasBoss)) === true);
await page.evaluate(() => { window.__game.boss.core.health = 40; });
await page.waitForTimeout(400);
await dismiss();
check('boss enters phase 2 at low health', (await page.evaluate(() => window.__app.bossPhase)) === 2);
for (let i = 0; i < 26; i++) {
  await page.evaluate(() => { const g = window.__game; if (g.boss && !g.boss.dead) window.__app.teleport(g.boss.x - 1.2, 0); });
  await page.keyboard.press('KeyK');
  await page.waitForTimeout(620);
  await dismiss();
  if (await page.evaluate(() => window.__game.boss?.dead)) break;
}
check('boss defeated', (await page.evaluate(() => window.__game.boss?.dead)) === true);
await dismiss();
const choiceOk = await until(async () => {
  const displayed = await page.evaluate(() => getComputedStyle(document.querySelector('.choice-screen')).display);
  return displayed !== 'none';
}, { timeout: 5000 });
check('final choice shown', choiceOk);
await page.evaluate(() => document.querySelectorAll('.choice-card')[0]?.click());
await page.waitForTimeout(500);
const endingOpen = await page.evaluate(() => ({ e: window.__app.ending, t: document.querySelector('.ending-title')?.textContent }));
check('Open Path ending', endingOpen.e === 'open' && endingOpen.t === 'Ring the Bell', JSON.stringify(endingOpen));
await page.evaluate(() => [...document.querySelectorAll('.ending-actions .menu-btn')].find((b) => b.textContent.includes('Replay'))?.click());
await page.waitForTimeout(400);
await page.evaluate(() => document.querySelectorAll('.choice-card')[1]?.click());
await page.waitForTimeout(500);
const endingHidden = await page.evaluate(() => ({ e: window.__app.ending, t: document.querySelector('.ending-title')?.textContent }));
check('Hidden Path ending', endingHidden.e === 'hidden' && endingHidden.t === 'Keep the Bell Silent', JSON.stringify(endingHidden));

check('no page errors', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));

await browser.close();
if (server) server.close();
console.log(failures.length ? `ACCEPTANCE FAIL (${failures.length}):\n${failures.join('\n')}` : 'ACCEPTANCE PASS');
process.exit(failures.length ? 1 : 0);
