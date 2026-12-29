/**
 * Illustrated parallax backdrops for every section. Each section is composed
 * from separate authored SVG layers (far -> near -> foreground), each drawn
 * with gradients, irregular silhouettes and painted texture marks.
 *
 * Layer planes are camera-facing. `parallax` 0 = locked to the camera,
 * 1 = locked to the world (moves with the player).
 */

import * as THREE from 'three';
import {
  ArtRng, PALETTES, bambooStalk, bellPost, mapleTree, mistBand, moon, paintedGrain, pineTree,
  ridgePath, skyDefs, stoneLantern, svgDoc, villageHouse, type Palette,
} from './art/Painter';

export type SectionId = 'title' | 'road' | 'village' | 'bamboo' | 'shrine' | 'tower';

export interface LayerSpec {
  svg: string;
  /** World width/height of the plane. */
  worldWidth: number;
  worldHeight: number;
  /** Tiling repeat count horizontally (for the seamless ground strip). */
  repeatX?: number;
  /** Parallax factor (0 camera-locked, 1 world). */
  parallax: number;
  /** World Y of the plane center. */
  y: number;
  /** Render order; higher draws on top. */
  order: number;
  /** If true, plane sits in front of gameplay (z>0) and is depth-tested off gameplay. */
  foreground?: boolean;
  opacity?: number;
}

const W = 1920;
const H = 900;

// --------------------------------------------------------------------- layers

function farLayer(p: Palette, seed: number, opts: { moon?: boolean; rainClouds?: boolean } = {}): string {
  const rng = new ArtRng(seed);
  let body = `<rect width="${W}" height="${H}" fill="url(#sky)"/>`;
  body += `<rect width="${W}" height="${H}" fill="url(#glow)"/>`;
  if (opts.moon !== false) body += moon(W * 0.7, H * 0.2, 46);
  // Stars
  for (let i = 0; i < 70; i++) {
    const x = rng.range(0, W);
    const y = rng.range(0, H * 0.42);
    const r = rng.range(0.5, 1.7);
    body += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#d7deea" opacity="${rng.range(0.15, 0.6).toFixed(2)}"/>`;
  }
  // Far mountain range — soft, pale.
  body += `<path d="${ridgePath(W, H, H * 0.58, H * 0.2, rng, 0.5)}" fill="${p.far}" opacity="0.72"/>`;
  body += `<path d="${ridgePath(W, H, H * 0.68, H * 0.16, rng, 0.85)}" fill="${p.mid}" opacity="0.74"/>`;
  if (opts.rainClouds) {
    for (let i = 0; i < 9; i++) {
      body += `<ellipse cx="${rng.range(0, W).toFixed(1)}" cy="${rng.range(H * 0.08, H * 0.3).toFixed(1)}" rx="${rng.range(140, 320).toFixed(1)}" ry="${rng.range(18, 42).toFixed(1)}" fill="${p.mist}" opacity="${rng.range(0.05, 0.13).toFixed(2)}"/>`;
    }
  }
  body += mistBand(W, H * 0.62, 80, p.mist, rng, 16);
  body += paintedGrain(W, H, rng, p.mist, 200);
  return svgDoc(W, H, body, skyDefs(p, 'x'));
}

function midLayer(p: Palette, seed: number, kind: SectionId): string {
  const rng = new ArtRng(seed);
  let body = '';
  const baseY = H * 0.82;
  if (kind === 'village') {
    body += `<path d="${ridgePath(W, H, H * 0.7, H * 0.08, rng, 0.3)}" fill="${p.near}" opacity="0.8"/>`;
    // distant tree mass
    for (let i = 0; i < 18; i++) {
      const x = i * 110 + rng.range(-30, 30);
      body += pineTree(x, baseY - 20 + rng.range(-6, 10), rng.range(1.4, 2.2), p.mid, rng);
    }
    let houses = 6;
    for (let i = 0; i < houses; i++) {
      const x = W * (0.08 + i * 0.16) + rng.range(-40, 40);
      body += villageHouse(x, baseY + rng.range(-10, 14), rng.range(0.55, 0.95), p.mid, p.near, p.ink, rng, rng.next() < 0.55);
    }
    // drifting chimney smoke
    for (let i = 0; i < 5; i++) {
      const sx = W * rng.range(0.05, 0.9);
      for (let k = 0; k < 4; k++) {
        body += `<ellipse cx="${(sx + k * 16).toFixed(1)}" cy="${(baseY - 140 - k * 34).toFixed(1)}" rx="${(18 + k * 10).toFixed(1)}" ry="${(10 + k * 5).toFixed(1)}" fill="${p.mist}" opacity="${(0.14 - k * 0.025).toFixed(2)}"/>`;
      }
    }
  } else if (kind === 'bamboo') {
    body += `<path d="${ridgePath(W, H, H * 0.74, H * 0.1, rng, 0.4)}" fill="${p.mid}" opacity="0.85"/>`;
    for (let i = 0; i < 44; i++) {
      const x = rng.range(-20, W + 20);
      const h = rng.range(H * 0.5, H * 1.02);
      const col = rng.next() < 0.5 ? p.mid : p.far;
      body += bambooStalk(x, baseY + 30, h, rng.range(6, 12), col, p.mist);
    }
    body += mistBand(W, H * 0.64, 70, p.mist, rng, 12);
  } else if (kind === 'shrine') {
    body += `<path d="${ridgePath(W, H, H * 0.76, H * 0.09, rng, 0.35)}" fill="${p.mid}" opacity="0.9"/>`;
    // great sacred tree
    body += mapleTree(W * 0.52, baseY, 2.6, p.mid, rng, p.near);
    body += mapleTree(W * 0.18, baseY, 1.7, p.mid, rng, p.near);
    body += mapleTree(W * 0.86, baseY, 2.0, p.mid, rng, p.near);
    // a faded gate silhouette
    body += `<g opacity="0.72" fill="${p.near}"><rect x="${W * 0.4}" y="${baseY - 240}" width="18" height="240"/><rect x="${W * 0.6}" y="${baseY - 240}" width="18" height="240"/><path d="M ${W * 0.37} ${baseY - 232} Q ${W * 0.5} ${baseY - 262} ${W * 0.63} ${baseY - 232} L ${W * 0.63} ${baseY - 214} Q ${W * 0.5} ${baseY - 240} ${W * 0.37} ${baseY - 214} Z"/></g>`;
    body += mistBand(W, H * 0.7, 66, p.mist, rng, 10);
  } else if (kind === 'tower') {
    body += `<path d="${ridgePath(W, H, H * 0.8, H * 0.12, rng, 0.7)}" fill="${p.mid}" opacity="0.9"/>`;
    for (let i = 0; i < 22; i++) {
      body += pineTree(rng.range(0, W), baseY + 16, rng.range(1.1, 1.9), p.near, rng);
    }
    body += mistBand(W, H * 0.72, 52, p.mist, rng, 10);
  } else {
    // road
    body += `<path d="${ridgePath(W, H, H * 0.75, H * 0.12, rng, 0.4)}" fill="${p.mid}" opacity="0.9"/>`;
    for (let i = 0; i < 26; i++) {
      body += pineTree(rng.range(-20, W + 20), baseY + rng.range(-4, 20), rng.range(0.9, 1.9), p.near, rng);
    }
    body += mapleTree(W * 0.16, baseY - 4, 1.25, p.accent, rng, p.near);
    body += mapleTree(W * 0.78, baseY - 8, 1.05, p.accent, rng, p.near);
    body += mistBand(W, H * 0.72, 56, p.mist, rng, 12);
  }
  body += paintedGrain(W, H, rng, p.mist, 170);
  return svgDoc(W, H, body);
}

function nearLayer(p: Palette, seed: number, kind: SectionId): string {
  const rng = new ArtRng(seed);
  let body = '';
  const groundLine = H * 0.92;
  if (kind === 'village') {
    // A low broken wall and a leaning gate.
    body += `<path d="M 0 ${groundLine} L 0 ${H * 0.74} L ${W * 0.22} ${H * 0.74} L ${W * 0.22} ${H * 0.8} L ${W * 0.5} ${H * 0.8} L ${W * 0.5} ${H * 0.76} L ${W * 0.86} ${H * 0.76} L ${W * 0.86} ${groundLine} Z" fill="${p.near}"/>`;
    body += stoneLantern(W * 0.14, groundLine, 1.5, true, p.amber);
    body += stoneLantern(W * 0.7, groundLine, 1.25, false, p.amber);
  } else if (kind === 'bamboo') {
    for (let i = 0; i < 14; i++) {
      body += bambooStalk(rng.range(0, W), groundLine + 60, rng.range(H * 0.72, H * 1.1), rng.range(12, 22), p.near, p.mid);
    }
  } else if (kind === 'shrine') {
    body += `<path d="M 0 ${groundLine} L 0 ${H * 0.8} Q ${W * 0.12} ${H * 0.77} ${W * 0.25} ${H * 0.81} L ${W * 0.25} ${groundLine} Z" fill="${p.near}"/>`;
    body += `<path d="M ${W * 0.75} ${groundLine} L ${W * 0.75} ${H * 0.8} Q ${W * 0.87} ${H * 0.76} ${W} ${H * 0.8} L ${W} ${groundLine} Z" fill="${p.near}"/>`;
    body += stoneLantern(W * 0.32, groundLine, 1.7, true, p.amber);
    body += stoneLantern(W * 0.64, groundLine, 1.7, true, p.amber);
  } else if (kind === 'tower') {
    body += `<path d="M 0 ${groundLine} L 0 ${H * 0.78} L ${W * 0.3} ${H * 0.78} L ${W * 0.3} ${groundLine} Z" fill="${p.near}"/>`;
    body += `<path d="M ${W * 0.7} ${groundLine} L ${W * 0.7} ${H * 0.8} L ${W} ${H * 0.8} L ${W} ${groundLine} Z" fill="${p.near}"/>`;
    body += bellPost(W * 0.2, groundLine, 1.8, p.near, p.amber, false);
    body += bellPost(W * 0.82, groundLine, 1.8, p.near, p.amber, false);
  } else {
    body += `<path d="M 0 ${groundLine} L 0 ${H * 0.82} Q ${W * 0.2} ${H * 0.78} ${W * 0.4} ${H * 0.84} L ${W * 0.4} ${groundLine} Z" fill="${p.near}"/>`;
    body += `<path d="M ${W * 0.63} ${groundLine} L ${W * 0.63} ${H * 0.82} Q ${W * 0.82} ${H * 0.79} ${W} ${H * 0.84} L ${W} ${groundLine} Z" fill="${p.near}"/>`;
    body += stoneLantern(W * 0.28, groundLine, 1.6, true, p.amber);
    body += stoneLantern(W * 0.72, groundLine, 1.4, true, p.amber);
    body += bellPost(W * 0.52, groundLine, 1.55, p.near, p.amber, true);
  }
  return svgDoc(W, H, body);
}

/** Foreground framing silhouettes: branches/grasses near the top and bottom edges only. */
function foregroundLayer(p: Palette, seed: number, kind: SectionId): string {
  const rng = new ArtRng(seed);
  let body = '';
  // Top branches sweeping in from the corners.
  for (const side of [-1, 1]) {
    const ox = side < 0 ? 0 : W;
    const dir = side < 0 ? 1 : -1;
    for (let b = 0; b < 5; b++) {
      const startY = rng.range(10, 120);
      const endX = ox + dir * rng.range(W * 0.14, W * 0.36);
      const endY = rng.range(H * 0.1, H * 0.24);
      body += `<path d="M ${ox} ${startY} Q ${ox + dir * W * 0.1} ${startY - 20} ${endX.toFixed(1)} ${endY.toFixed(1)}" stroke="${p.ink}" stroke-width="${rng.range(5, 13).toFixed(1)}" fill="none" stroke-linecap="round"/>`;
      if (kind === 'bamboo' || kind === 'shrine') {
        for (let l = 0; l < 6; l++) {
          const t = rng.range(0.25, 1);
          const lx = ox + dir * W * 0.1 * t + (endX - (ox + dir * W * 0.1)) * t * t;
          const ly = startY + (endY - startY) * t + rng.range(-18, 18);
          body += `<ellipse cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" rx="${rng.range(18, 34).toFixed(1)}" ry="${rng.range(4, 8).toFixed(1)}" fill="${p.ink}" transform="rotate(${rng.range(-30, 30).toFixed(1)} ${lx.toFixed(1)} ${ly.toFixed(1)})"/>`;
        }
      } else if (kind === 'road' || kind === 'village') {
        for (let l = 0; l < 4; l++) {
          const t = rng.range(0.4, 1);
          const lx = ox + dir * W * 0.1 * t + (endX - (ox + dir * W * 0.1)) * t * t;
          const ly = startY + (endY - startY) * t + rng.range(-10, 16);
          body += `<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="${rng.range(12, 22).toFixed(1)}" fill="${rng.next() < 0.3 ? p.accent : p.ink}" opacity="${rng.next() < 0.35 ? 0.85 : 1}"/>`;
        }
      }
    }
  }
  // Bottom grasses.
  for (let i = 0; i < 34; i++) {
    const gx = rng.range(0, W);
    const gh = rng.range(H * 0.05, H * 0.13);
    body += `<path d="M ${gx.toFixed(1)} ${H} Q ${(gx + rng.range(-16, 16)).toFixed(1)} ${(H - gh * 0.6).toFixed(1)} ${(gx + rng.range(-34, 34)).toFixed(1)} ${(H - gh).toFixed(1)} Q ${(gx + rng.range(-10, 10)).toFixed(1)} ${(H - gh * 0.5).toFixed(1)} ${(gx + 4).toFixed(1)} ${H} Z" fill="${p.ink}" opacity="${rng.range(0.65, 0.95).toFixed(2)}"/>`;
  }
  return svgDoc(W, H, body);
}

/** Seamless, tileable painted ground strip (world-attached). */
function groundLayer(p: Palette, kind: SectionId): string {
  const w = 1024;
  const h = 256;
  let body = `<rect width="${w}" height="${h}" fill="${p.ground}"/>`;
  const rng = new ArtRng(77);
  // Top lit band + speckled stones.
  body += `<rect x="0" y="0" width="${w}" height="26" fill="${p.groundLight}" opacity="0.34"/>`;
  for (let i = 0; i < 26; i++) {
    const x = rng.range(0, w);
    const y = rng.range(10, 60);
    const rx = rng.range(6, 22);
    const ry = rng.range(2, 7);
    body += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${p.groundLight}" opacity="${rng.range(0.1, 0.28).toFixed(2)}"/>`;
  }
  // Painted flagstone hints for path sections.
  if (kind === 'road' || kind === 'village' || kind === 'shrine' || kind === 'tower') {
    for (let i = 0; i < 16; i++) {
      const x = rng.range(0, w);
      const y = rng.range(8, 44);
      const rw = rng.range(26, 64);
      const rh = rng.range(8, 18);
      body += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" rx="3" fill="${p.groundLight}" opacity="${rng.range(0.14, 0.3).toFixed(2)}"/>`;
    }
  }
  if (kind === 'bamboo' || kind === 'road') {
    for (let i = 0; i < 40; i++) {
      const x = rng.range(0, w);
      const y = rng.range(4, 50);
      body += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x + rng.range(-8, 8)).toFixed(1)}" y2="${(y - rng.range(5, 14)).toFixed(1)}" stroke="${p.groundLight}" stroke-width="1.5" opacity="0.28"/>`;
    }
  }
  // Depth fade toward the bottom (pure CSS-free: gradient rect).
  body += `<defs><linearGradient id="gfade" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${p.ink}" stop-opacity="0.25"/><stop offset="100%" stop-color="${p.ink}" stop-opacity="0.9"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#gfade)" opacity="0.55"/>`;
  return svgDoc(w, h, body);
}

// ------------------------------------------------------------------ registry

/**
 * Layer sizing. The camera shows ~17.8 x 10 world units at 16:9. Each layer
 * is authored at 1920x900 and mapped onto a world rectangle with the same
 * aspect. `y` is the world-space centre; values are chosen so that each
 * artwork's ground line lands near y = 0..1.
 */
const ASPECT = W / H;
function sizeFor(width: number, artTopWorldY: number): { worldWidth: number; worldHeight: number; y: number } {
  const worldHeight = width / ASPECT;
  return { worldWidth: width, worldHeight, y: artTopWorldY - worldHeight / 2 };
}

export function buildBackdrop(section: SectionId): LayerSpec[] {
  const p = PALETTES[section] ?? PALETTES.title!;
  const seed = section.split('').reduce((a, c) => a + c.charCodeAt(0) * 17, 913);
  // Sizes chosen so each artwork's key line lands in the visible band
  // (camera centre y ~2.7, view height 10 => visible y ~ -2.3 .. 7.7).
  const far = sizeFor(36, 11.0);       // ridge base (0.58) ~ 2.1, moon/sky visible
  const mid = sizeFor(40, 15.9);       // tree/house bases (0.82) ~ 0.8
  const near = sizeFor(54, 23.2);      // ground line (0.92) ~ -1.1
  const fg = sizeFor(30, 9.6);         // branches at top, grasses at bottom
  const layers: LayerSpec[] = [
    { svg: farLayer(p, seed + 1, { moon: section !== 'shrine' }), ...far, parallax: 0.1, order: -100 },
    { svg: midLayer(p, seed + 2, section), ...mid, parallax: 0.45, order: -80 },
    { svg: nearLayer(p, seed + 3, section), ...near, parallax: 0.78, order: -60 },
    { svg: groundLayer(p, section), worldWidth: 88, worldHeight: 2.4, y: -1.2, repeatX: 9.2, parallax: 1, order: -40 },
    { svg: foregroundLayer(p, seed + 4, section), ...fg, parallax: 1.08, order: 50, foreground: true },
  ];
  return layers;
}

/** Convert a backdrop layer spec into a Three.js plane with a canvas-backed texture. */
export function makeLayerMesh(spec: LayerSpec, anchorX = 0): { mesh: THREE.Mesh; setOffset: (cameraX: number) => void; dispose: () => void } {
  const tex = loadSvgTexture(spec.svg);
  if (spec.repeatX && spec.repeatX > 0) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(spec.repeatX, 1);
  }
  const geo = new THREE.PlaneGeometry(spec.worldWidth, spec.worldHeight);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    depthTest: !spec.foreground,
    side: THREE.DoubleSide,
    opacity: spec.opacity ?? 1,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  // Background planes sit well behind the gameplay lane; the foreground is in front.
  mesh.position.set(anchorX, spec.y, spec.foreground ? 5 : -12 + (spec.order + 100) * 0.05);
  mesh.renderOrder = spec.order;
  mesh.frustumCulled = false;
  // Parallax: layer centre = camera + (anchor - camera) * parallax.
  // At camera == anchor the layer is exactly centred; far layers (small
  // parallax) lag barely while the foreground (parallax > 1) slides faster.
  const setOffset = (cameraX: number) => {
    mesh.position.x = cameraX + (anchorX - cameraX) * spec.parallax;
  };
  return {
    mesh,
    setOffset,
    dispose: () => {
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}

export function loadSvgTexture(svg: string): THREE.Texture {
  const img = new Image();
  const tex = new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  img.onload = () => {
    tex.needsUpdate = true;
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return tex;
}

/** Whole-scene backdrop mesh group for a section, plus per-frame parallax update. */
export class BackdropSet {
  readonly group = new THREE.Group();
  private layers: Array<{ mesh: THREE.Mesh; spec: LayerSpec; setOffset: (x: number) => void; dispose: () => void }> = [];

  constructor(section: SectionId, anchorX: number) {
    this.setBackdrop(section, anchorX);
  }

  setBackdrop(section: SectionId, anchorX: number): void {
    this.clear();
    for (const spec of buildBackdrop(section)) {
      const l = makeLayerMesh(spec, anchorX);
      this.layers.push({ mesh: l.mesh, spec, setOffset: l.setOffset, dispose: l.dispose });
      this.group.add(l.mesh);
    }
  }

  update(cameraX: number): void {
    for (const l of this.layers) l.setOffset(cameraX);
  }

  private clear(): void {
    for (const l of this.layers) {
      this.group.remove(l.mesh);
      l.dispose();
    }
    this.layers = [];
  }

  dispose(): void {
    this.clear();
  }
}
