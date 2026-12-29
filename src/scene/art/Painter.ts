/**
 * Procedural painterly SVG artwork for the illustrated 2D layers.
 * Every artwork is original and generated locally — no remote assets.
 */

export interface Palette {
  skyTop: string;
  skyMid: string;
  skyLow: string;
  far: string;
  mid: string;
  near: string;
  ground: string;
  groundLight: string;
  accent: string;
  amber: string;
  mist: string;
  ink: string;
}

export const PALETTES: Record<string, Palette> = {
  road: {
    skyTop: '#27385c', skyMid: '#5a7099', skyLow: '#c19a72',
    far: '#556d92', mid: '#466878', near: '#2c4a4c', ground: '#354144',
    groundLight: '#8a8474', accent: '#d97a52', amber: '#f7c46a',
    mist: '#d8e2ee', ink: '#101623',
  },
  village: {
    skyTop: '#27354f', skyMid: '#61708f', skyLow: '#bda078',
    far: '#65748f', mid: '#526666', near: '#384845', ground: '#3c3f42',
    groundLight: '#8d8672', accent: '#d97a52', amber: '#f2bc66',
    mist: '#e2e6ea', ink: '#12161e',
  },
  bamboo: {
    skyTop: '#27404a', skyMid: '#4c7268', skyLow: '#a8b584',
    far: '#587a64', mid: '#4a7560', near: '#2c5242', ground: '#30473c',
    groundLight: '#7d8f6a', accent: '#d97a52', amber: '#f7cc7a',
    mist: '#d8ead6', ink: '#12221c',
  },
  shrine: {
    skyTop: '#24304a', skyMid: '#54607e', skyLow: '#a8917c',
    far: '#63708c', mid: '#526666', near: '#364544', ground: '#3a3d3a',
    groundLight: '#918a74', accent: '#d97a52', amber: '#f8c46e',
    mist: '#e2e0d8', ink: '#12161e',
  },
  tower: {
    skyTop: '#1c2942', skyMid: '#3c5172', skyLow: '#7d8aa2',
    far: '#4a5c7c', mid: '#3a4c60', near: '#283644', ground: '#34383e',
    groundLight: '#8d8574', accent: '#da7a52', amber: '#f8cc76',
    mist: '#ccd6e8', ink: '#0c1018',
  },
  title: {
    skyTop: '#24365c', skyMid: '#556f96', skyLow: '#c19a72',
    far: '#526d92', mid: '#426878', near: '#2a474c', ground: '#354144',
    groundLight: '#8a8474', accent: '#d97a52', amber: '#f7c46a',
    mist: '#d8e2ee', ink: '#0e1420',
  },
};

export class ArtRng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0 || 1;
  }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number {
    return a + this.next() * (b - a);
  }
  int(a: number, b: number): number {
    return Math.floor(this.range(a, b + 1));
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.min(arr.length - 1, Math.floor(this.next() * arr.length))]!;
  }
}

export function svgDoc(w: number, h: number, body: string, defs = ''): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;
}

/** Deterministic ridge silhouette path across the width. */
export function ridgePath(w: number, h: number, baseY: number, amp: number, rng: ArtRng, jagged = 0.5): string {
  const steps = 28;
  let d = `M 0 ${h} L 0 ${baseY.toFixed(1)}`;
  let y = baseY;
  for (let i = 1; i <= steps; i++) {
    const x = (i / steps) * w;
    const target = baseY - rng.range(-amp * 0.35, amp);
    y += (target - y) * (0.35 + jagged * 0.4);
    const midX = x - w / steps / 2;
    const peak = y - rng.range(0, amp * 0.22 * jagged);
    d += ` Q ${midX.toFixed(1)} ${peak.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  d += ` L ${w} ${h} Z`;
  return d;
}

/** Soft painted mist band made from overlapping translucent ellipses. */
export function mistBand(w: number, y: number, h: number, color: string, rng: ArtRng, count = 14): string {
  let s = '';
  for (let i = 0; i < count; i++) {
    const x = rng.range(-w * 0.1, w * 1.1);
    const rx = rng.range(w * 0.08, w * 0.24);
    const ry = rng.range(h * 0.35, h * 1.1);
    const op = rng.range(0.05, 0.17).toFixed(3);
    s += `<ellipse cx="${x.toFixed(1)}" cy="${(y + rng.range(-h * 0.3, h * 0.3)).toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${color}" opacity="${op}"/>`;
  }
  return s;
}

/** Hand-drawn looking pine silhouette with irregular tiered boughs. */
export function pineTree(x: number, y: number, scale: number, color: string, rng: ArtRng): string {
  let s = '';
  const trunkW = 6 * scale;
  s += `<path d="M ${x - trunkW * 0.5} ${y} L ${x - trunkW * 0.25} ${y - 95 * scale} L ${x + trunkW * 0.25} ${y - 95 * scale} L ${x + trunkW * 0.5} ${y} Z" fill="${color}"/>`;
  const tiers = 6;
  for (let t = 0; t < tiers; t++) {
    const ty = y - (24 + t * 14) * scale;
    const spread = (52 - t * 6.5 + rng.range(-6, 6)) * scale;
    const dip = rng.range(8, 16) * scale;
    s += `<path d="M ${(x - spread).toFixed(1)} ${(ty + dip).toFixed(1)} Q ${(x - spread * 0.55).toFixed(1)} ${(ty - 6 * scale).toFixed(1)} ${x.toFixed(1)} ${(ty - 16 * scale).toFixed(1)} Q ${(x + spread * 0.55).toFixed(1)} ${(ty - 6 * scale).toFixed(1)} ${(x + spread).toFixed(1)} ${(ty + dip).toFixed(1)} Q ${x.toFixed(1)} ${(ty + dip * 0.2).toFixed(1)} ${(x - spread).toFixed(1)} ${(ty + dip).toFixed(1)} Z" fill="${color}"/>`;
  }
  return s;
}

/** Maple-like autumn tree with clustered foliage. */
export function mapleTree(x: number, y: number, scale: number, color: string, rng: ArtRng, dark: string): string {
  let s = `<path d="M ${x - 5 * scale} ${y} Q ${x - 2 * scale} ${y - 50 * scale} ${x - 14 * scale} ${y - 90 * scale} L ${x - 8 * scale} ${y - 92 * scale} Q ${x + 4 * scale} ${y - 52 * scale} ${x + 7 * scale} ${y} Z" fill="${dark}"/>`;
  s += `<path d="M ${x - 4 * scale} ${y - 62 * scale} L ${x + 34 * scale} ${y - 102 * scale}" stroke="${dark}" stroke-width="${4 * scale}" fill="none"/>`;
  s += `<path d="M ${x - 6 * scale} ${y - 70 * scale} L ${x - 40 * scale} ${y - 108 * scale}" stroke="${dark}" stroke-width="${3.5 * scale}" fill="none"/>`;
  for (let i = 0; i < 24; i++) {
    const cx = x + rng.range(-62, 62) * scale;
    const cy = y - rng.range(74, 148) * scale;
    const r = rng.range(10, 26) * scale;
    const c = rng.next() < 0.28 ? dark : color;
    const op = rng.range(0.55, 0.95).toFixed(2);
    s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${c}" opacity="${op}"/>`;
  }
  return s;
}

/** Layered bamboo cluster. */
export function bambooStalk(x: number, y: number, height: number, width: number, color: string, highlight: string): string {
  let s = `<path d="M ${x} ${y} L ${x - width * 0.12} ${y - height} L ${x + width * 0.88} ${y - height} L ${x + width} ${y} Z" fill="${color}"/>`;
  s += `<path d="M ${x + width * 0.65} ${y} L ${x + width * 0.53} ${y - height} L ${x + width * 0.88} ${y - height} L ${x + width} ${y} Z" fill="${highlight}" opacity="0.45"/>`;
  const segs = Math.max(4, Math.floor(height / 62));
  for (let i = 1; i < segs; i++) {
    const sy = y - (i / segs) * height;
    s += `<line x1="${(x - 1).toFixed(1)}" y1="${sy.toFixed(1)}" x2="${(x + width + 1).toFixed(1)}" y2="${(sy - 2).toFixed(1)}" stroke="#0d1a14" stroke-width="2" opacity="0.5"/>`;
  }
  // A few sparse leaves near the top
  const top = y - height;
  s += `<path d="M ${x + width * 0.5} ${top + 30} Q ${x + width + 42} ${top + 10} ${x + width + 68} ${top + 24} Q ${x + width + 34} ${top + 32} ${x + width * 0.5} ${top + 30} Z" fill="${color}" opacity="0.9"/>`;
  s += `<path d="M ${x + width * 0.5} ${top + 54} Q ${x - 38} ${top + 34} ${x - 62} ${top + 48} Q ${x - 30} ${top + 56} ${x + width * 0.5} ${top + 54} Z" fill="${color}" opacity="0.8"/>`;
  return s;
}

/** Traditional mountain-province roofed house, drawn as an original silhouette. */
export function villageHouse(x: number, y: number, scale: number, wall: string, roof: string, trim: string, rng: ArtRng, lit = false): string {
  const w = 190 * scale;
  const h = 108 * scale;
  const eave = 26 * scale;
  let s = '';
  // Foundation & walls
  s += `<path d="M ${x - w / 2} ${y} L ${x - w / 2} ${y - h} L ${x + w / 2} ${y - h} L ${x + w / 2} ${y} Z" fill="${wall}"/>`;
  // Vertical timber slats
  for (let i = 1; i < 7; i++) {
    const sx = x - w / 2 + (i / 7) * w;
    s += `<line x1="${sx.toFixed(1)}" y1="${(y - h).toFixed(1)}" x2="${sx.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${trim}" stroke-width="${1.6 * scale}" opacity="0.4"/>`;
  }
  // Curved roof with upturned eaves
  const ry = y - h;
  s += `<path d="M ${x - w / 2 - eave} ${ry + 12 * scale} Q ${x - w * 0.3} ${ry - 22 * scale} ${x} ${ry - 52 * scale} Q ${x + w * 0.3} ${ry - 22 * scale} ${x + w / 2 + eave} ${ry + 12 * scale} Q ${x + w * 0.5} ${ry + 4 * scale} ${x} ${ry - 4 * scale} Q ${x - w * 0.5} ${ry + 4 * scale} ${x - w / 2 - eave} ${ry + 12 * scale} Z" fill="${roof}"/>`;
  s += `<path d="M ${x - w / 2 - eave} ${ry + 12 * scale} Q ${x} ${ry - 6 * scale} ${x + w / 2 + eave} ${ry + 12 * scale}" stroke="${trim}" stroke-width="${2.5 * scale}" fill="none" opacity="0.6"/>`;
  // Door / lattice windows
  const dw = 34 * scale;
  s += `<rect x="${x - dw / 2}" y="${y - 64 * scale}" width="${dw}" height="${64 * scale}" fill="#0c1016"/>`;
  for (const side of [-1, 1]) {
    const wx = x + side * 56 * scale;
    const ww = 30 * scale;
    s += `<rect x="${wx - ww / 2}" y="${y - 80 * scale}" width="${ww}" height="${30 * scale}" fill="${lit ? '#d89b4c' : '#0e131a'}" opacity="${lit ? 0.85 : 0.9}"/>`;
    s += `<line x1="${wx}" y1="${y - 80 * scale}" x2="${wx}" y2="${y - 50 * scale}" stroke="${trim}" stroke-width="${2 * scale}"/>`;
    s += `<line x1="${wx - ww / 2}" y1="${y - 65 * scale}" x2="${wx + ww / 2}" y2="${y - 65 * scale}" stroke="${trim}" stroke-width="${2 * scale}"/>`;
  }
  // Hanging cloth banner
  if (rng.next() < 0.5) {
    const bx = x - w / 2 + 22 * scale;
    s += `<path d="M ${bx} ${ry + 14 * scale} L ${bx + 12 * scale} ${ry + 14 * scale} L ${bx + 11 * scale} ${ry + 52 * scale} L ${bx + 6 * scale} ${ry + 45 * scale} L ${bx + 1 * scale} ${ry + 52 * scale} Z" fill="#b8543f" opacity="0.65"/>`;
  }
  return s;
}

/** Weathered stone lantern with a warm interior glow. */
export function stoneLantern(x: number, y: number, scale: number, lit: boolean, amber: string): string {
  const s = scale;
  let out = '';
  out += `<path d="M ${x - 11 * s} ${y} L ${x + 11 * s} ${y} L ${x + 7 * s} ${y - 10 * s} L ${x - 7 * s} ${y - 10 * s} Z" fill="#3b3d3c"/>`;
  out += `<rect x="${x - 4 * s}" y="${y - 42 * s}" width="${8 * s}" height="${32 * s}" fill="#464746"/>`;
  out += `<path d="M ${x - 14 * s} ${y - 42 * s} L ${x + 14 * s} ${y - 42 * s} L ${x + 11 * s} ${y - 64 * s} L ${x - 11 * s} ${y - 64 * s} Z" fill="${lit ? amber : '#2c3134'}" opacity="${lit ? 0.9 : 1}"/>`;
  out += `<path d="M ${x - 22 * s} ${y - 64 * s} Q ${x} ${y - 82 * s} ${x + 22 * s} ${y - 64 * s} Z" fill="#343739"/>`;
  out += `<circle cx="${x}" cy="${y - 80 * s}" r="${3.5 * s}" fill="#343739"/>`;
  if (lit) {
    out += `<circle cx="${x}" cy="${y - 53 * s}" r="${34 * s}" fill="${amber}" opacity="0.12"/>`;
  }
  return out;
}

/** A small graceful signal-bell post (the province's old network). */
export function bellPost(x: number, y: number, scale: number, ink: string, amber: string, withBell = true): string {
  const s = scale;
  let out = '';
  out += `<path d="M ${x - 5 * s} ${y} L ${x + 5 * s} ${y} L ${x + 3 * s} ${y - 130 * s} L ${x - 3 * s} ${y - 130 * s} Z" fill="${ink}"/>`;
  out += `<path d="M ${x - 24 * s} ${y - 128 * s} Q ${x} ${y - 140 * s} ${x + 24 * s} ${y - 128 * s} L ${x + 18 * s} ${y - 122 * s} Q ${x} ${y - 132 * s} ${x - 18 * s} ${y - 122 * s} Z" fill="${ink}"/>`;
  if (withBell) {
    out += `<line x1="${x + 14 * s}" y1="${y - 125 * s}" x2="${x + 14 * s}" y2="${y - 106 * s}" stroke="${ink}" stroke-width="${2 * s}"/>`;
    out += `<path d="M ${x + 6 * s} ${y - 100 * s} Q ${x + 14 * s} ${y - 110 * s} ${x + 22 * s} ${y - 100 * s} L ${x + 26 * s} ${y - 78 * s} Q ${x + 14 * s} ${y - 72 * s} ${x + 2 * s} ${y - 78 * s} Z" fill="${amber}" opacity="0.8"/>`;
  }
  return out;
}

/** Fine grain / brush marks for a painted texture feel (cheap, no SVG filters). */
export function paintedGrain(w: number, h: number, rng: ArtRng, color: string, count = 380): string {
  let s = `<g opacity="0.055" fill="${color}">`;
  for (let i = 0; i < count; i++) {
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    const rw = rng.range(1, 12);
    const rh = rng.range(0.5, 2.5);
    s += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" transform="rotate(${rng.range(-12, 12).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
  }
  return s + '</g>';
}

/** Sky gradient defs shared by layers. */
export function skyDefs(p: Palette, id: string): string {
  return `
    <linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${p.skyTop}"/>
      <stop offset="55%" stop-color="${p.skyMid}"/>
      <stop offset="100%" stop-color="${p.skyLow}"/>
    </linearGradient>
    <radialGradient id="${id}-glow" cx="72%" cy="30%" r="42%">
      <stop offset="0%" stop-color="${p.mist}" stop-opacity="0.24"/>
      <stop offset="100%" stop-color="${p.mist}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${id}-fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${p.ink}" stop-opacity="0"/>
      <stop offset="100%" stop-color="${p.ink}" stop-opacity="0.72"/>
    </linearGradient>
  `;
}

export function moon(x: number, y: number, r: number, color = '#e9e7d9'): string {
  return `
    <circle cx="${x}" cy="${y}" r="${r * 3.2}" fill="${color}" opacity="0.05"/>
    <circle cx="${x}" cy="${y}" r="${r * 1.8}" fill="${color}" opacity="0.1"/>
    <circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="0.86"/>
    <circle cx="${x + r * 0.25}" cy="${y - r * 0.15}" r="${r * 0.88}" fill="#141d2e" opacity="0.24"/>
  `;
}
