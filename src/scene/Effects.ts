/**
 * Pooled combat & traversal effects: slash arcs, impact sparks, blade
 * sparks, defensive rings, dust puffs and floating posture-break marks.
 * Everything is a reused mesh — no per-hit allocations.
 */

import * as THREE from 'three';
import { SlashArc } from '../characters/SwordSprite';

function ringTexture(inner = 0.62, outer = 1): THREE.Texture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(s / 2, s / 2, s * 0.2, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(inner, 'rgba(255,255,255,0)');
    g.addColorStop(Math.min(0.98, inner + 0.14), 'rgba(255,248,230,0.95)');
    g.addColorStop(Math.min(1, outer), 'rgba(255,220,170,0.3)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function starTexture(): THREE.Texture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.translate(s / 2, s / 2);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.5);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.2, 'rgba(255,236,190,0.9)');
    g.addColorStop(0.5, 'rgba(255,170,90,0.34)');
    g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const r = i % 2 === 0 ? s * 0.5 : s * 0.13;
      ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.closePath();
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function puffTexture(): THREE.Texture {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(230,220,200,0.7)');
    g.addColorStop(0.6, 'rgba(200,190,170,0.25)');
    g.addColorStop(1, 'rgba(200,190,170,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

interface PooledSprite {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  grow: number;
  spin: number;
  active: boolean;
  baseScale: number;
  baseOpacity: number;
}

export class Effects {
  readonly group = new THREE.Group();
  private arcs: SlashArc[] = [];
  private arcIndex = 0;
  private sparks: PooledSprite[] = [];
  private rings: PooledSprite[] = [];
  private puffs: PooledSprite[] = [];
  private sparkTex: THREE.Texture;
  private ringTex: THREE.Texture;
  private puffTex: THREE.Texture;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor() {
    this.sparkTex = starTexture();
    this.ringTex = ringTexture();
    this.puffTex = puffTexture();
    for (let i = 0; i < 4; i++) {
      const arc = new SlashArc(0xffe9c4);
      this.arcs.push(arc);
      this.group.add(arc.mesh);
    }
    this.sparks = this.makePool(10, this.sparkTex, THREE.AdditiveBlending);
    this.rings = this.makePool(5, this.ringTex, THREE.AdditiveBlending);
    this.puffs = this.makePool(8, this.puffTex, THREE.NormalBlending);
  }

  private makePool(count: number, tex: THREE.Texture, blending: THREE.Blending): PooledSprite[] {
    const out: PooledSprite[] = [];
    for (let i = 0; i < count; i++) {
      const geo = new THREE.PlaneGeometry(1, 1);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending,
        opacity: 0,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 25;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      out.push({ mesh, life: 0, maxLife: 1, vx: 0, vy: 0, grow: 0, spin: 0, active: false, baseScale: 1, baseOpacity: 1 });
    }
    return out;
  }

  private firePool(pool: PooledSprite[], opts: { x: number; y: number; z: number; scale: number; life: number; color: number; grow: number; opacity: number; vx?: number; vy?: number; spin?: number; startScale?: number }): void {
    const item = pool.find((p) => !p.active) ?? pool.reduce((a, b) => (a.life > b.life ? a : b));
    item.active = true;
    item.life = opts.life;
    item.maxLife = opts.life;
    item.vx = opts.vx ?? 0;
    item.vy = opts.vy ?? 0;
    item.grow = opts.grow;
    item.spin = opts.spin ?? 0;
    item.mesh.visible = true;
    item.mesh.position.set(opts.x, opts.y, opts.z);
    item.mesh.scale.setScalar(opts.startScale ?? opts.scale * 0.5);
    item.mesh.rotation.z = Math.random() * Math.PI * 2;
    item.mesh.material.color.setHex(opts.color);
    item.mesh.material.opacity = opts.opacity;
    (item as PooledSprite).baseScale = opts.scale;
    item.baseOpacity = opts.opacity;
  }

  /** Crescent slash trail. flip=+1 sweeps right, -1 sweeps left. */
  slash(x: number, y: number, z: number, facing: 1 | -1, heavy = false, color = 0xffeccb): void {
    const arc = this.arcs[this.arcIndex % this.arcs.length]!;
    this.arcIndex++;
    arc.fire({
      x: x + facing * 0.55,
      y: y + (heavy ? 0.55 : 1.0),
      z: z + 0.75,
      scale: heavy ? 2.5 : 1.9,
      flip: facing,
      color,
      life: heavy ? 0.26 : 0.2,
      tilt: heavy ? 0.25 : 0.05,
    });
  }

  /** Bright metal-clash star burst. big=true for perfect deflects. */
  spark(x: number, y: number, z: number, big = false, color = 0xffe2a8): void {
    this.firePool(this.sparks, {
      x, y, z: z + 0.7, scale: big ? 2.4 : 1.5, startScale: big ? 0.7 : 0.45,
      life: big ? 0.3 : 0.2, color, grow: big ? 4.5 : 3, opacity: 1,
      spin: (Math.random() - 0.5) * 8,
    });
    // A few smaller satellite sparks.
    const n = big ? 5 : 2;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = (big ? 3.6 : 2.4) * (0.5 + Math.random());
      this.firePool(this.sparks, {
        x, y, z: z + 0.72, scale: big ? 0.9 : 0.6, startScale: 0.3,
        life: 0.2 + Math.random() * 0.14, color, grow: -1.4, opacity: 0.95,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp + 0.8, spin: 9,
      });
    }
  }

  /** Expanding resonance ring (perfect deflection / Echo pulse / bell wave). */
  ring(x: number, y: number, z: number, color: number, maxScale: number, life: number, opacity = 0.9): void {
    this.firePool(this.rings, { x, y, z: z + 0.6, scale: maxScale, startScale: 0.2, life, color, grow: 2.2, opacity });
  }

  /** Dust puff on landing / dodge. */
  dust(x: number, y: number, z: number, scale = 1, color = 0xcfc4ae, opacity = 0.5): void {
    for (let i = 0; i < 3; i++) {
      this.firePool(this.puffs, {
        x: x + (Math.random() - 0.5) * 0.5 * scale, y: y + 0.08 + Math.random() * 0.1, z: z + 0.55,
        scale: (0.7 + Math.random() * 0.5) * scale, startScale: 0.35 * scale,
        life: 0.35 + Math.random() * 0.2, color, grow: 1.4, opacity,
        vx: (Math.random() - 0.5) * 1.2, vy: 0.5 + Math.random() * 0.5, spin: 0.6,
      });
    }
  }

  /** Soft expanding aura — used for enemy awareness/break cues. */
  pulse(x: number, y: number, z: number, color: number, maxScale = 1.6, life = 0.35): void {
    this.ring(x, y, z, color, maxScale, life, 0.6);
  }

  update(dt: number): void {
    for (const arc of this.arcs) arc.update(dt);
    for (const pool of [this.sparks, this.rings, this.puffs]) {
      for (const item of pool) {
        if (!item.active) continue;
        item.life -= dt;
        if (item.life <= 0) {
          item.active = false;
          item.mesh.visible = false;
          continue;
        }
        const t = 1 - item.life / item.maxLife;
        item.mesh.position.x += item.vx * dt;
        item.mesh.position.y += item.vy * dt;
        item.vy -= 2.6 * dt;
        item.mesh.rotation.z += item.spin * dt;
        const s = item.baseScale * (0.35 + t * (item.grow > 1 ? item.grow * 0.6 : 1));
        item.mesh.scale.setScalar(Math.max(0.01, s));
        item.mesh.material.opacity = item.baseOpacity * Math.pow(1 - t, 1.4);
      }
    }
  }

  clear(): void {
    for (const pool of [this.sparks, this.rings, this.puffs]) {
      for (const item of pool) {
        item.active = false;
        item.mesh.visible = false;
      }
    }
    for (const arc of this.arcs) {
      arc.mesh.visible = false;
    }
  }

  dispose(): void {
    for (const arc of this.arcs) arc.dispose();
    for (const pool of [this.sparks, this.rings, this.puffs]) {
      for (const item of pool) {
        item.mesh.geometry.dispose();
        item.mesh.material.dispose();
      }
    }
    this.sparkTex.dispose();
    this.ringTex.dispose();
    this.puffTex.dispose();
    for (const d of this.disposables) d.dispose();
  }
}
