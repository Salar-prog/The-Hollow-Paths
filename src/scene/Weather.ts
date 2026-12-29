/**
 * A compact retro action game used for the browser's "no audio" / autoplay
 * warmup? No — this module holds the particle & weather system used across
 * scenes (leaves, rain, embers, fireflies, petals, dust), a pooled sprite
 * layer.
 */

import * as THREE from 'three';

export type WeatherKind = 'leaves' | 'rain' | 'fireflies' | 'embers' | 'petals' | 'dust';

interface ParticleLayer {
  kind: WeatherKind;
  points: THREE.Points;
  velocities: Float32Array;
  phases: Float32Array;
  count: number;
  geometry: THREE.BufferGeometry;
  material: THREE.PointsMaterial;
  tex: THREE.Texture | null;
}

function makeSoftDotTexture(inner: string, outer: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, inner);
    g.addColorStop(0.45, outer);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeLeafTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 32, 32);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.moveTo(16, 3);
    ctx.quadraticCurveTo(28, 14, 16, 29);
    ctx.quadraticCurveTo(4, 14, 16, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(16, 5);
    ctx.lineTo(16, 27);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface ParticleSpec {
  tex: THREE.Texture | null;
  color: number;
  size: number;
  count: number;
  additive: boolean;
  opacity: number;
}

const SPEC: Record<WeatherKind, ParticleSpec> = {
  leaves: { tex: null, color: 0xb8543f, size: 0.26, count: 46, additive: false, opacity: 0.85 },
  rain: { tex: null, color: 0xa9b6cc, size: 0.13, count: 140, additive: false, opacity: 0.42 },
  fireflies: { tex: null, color: 0xf2c06a, size: 0.18, count: 26, additive: true, opacity: 0.9 },
  embers: { tex: null, color: 0xf2a04a, size: 0.14, count: 36, additive: true, opacity: 0.85 },
  petals: { tex: null, color: 0xe9b7a6, size: 0.2, count: 34, additive: false, opacity: 0.72 },
  dust: { tex: null, color: 0xd9c9a3, size: 0.12, count: 30, additive: false, opacity: 0.4 },
};

/**
 * Weather/particle field around the camera focus. Uses THREE.Points with one
 * draw call per weather kind and a cheap per-frame position update.
 */
export class Weather {
  readonly group = new THREE.Group();
  private layers: ParticleLayer[] = [];
  private rngSeed = 1234;
  private center = new THREE.Vector2();
  private halfWidth = 14;
  private time = 0;

  private rand(): number {
    this.rngSeed = (this.rngSeed * 1664525 + 1013904223) >>> 0;
    return this.rngSeed / 4294967296;
  }

  setKind(kind: WeatherKind | 'none', seed = 5): void {
    this.clear();
    if (kind === 'none') return;
    this.rngSeed = seed;
    const spec = SPEC[kind];
    const count = spec.count;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 2);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (this.rand() - 0.5) * 40;
      positions[i * 3 + 1] = this.rand() * 12;
      positions[i * 3 + 2] = -1 + this.rand() * 3.2;
      const c = new THREE.Color(spec.color);
      // Gentle colour variation per particle
      const jitter = 0.82 + this.rand() * 0.32;
      colors[i * 3] = c.r * jitter;
      colors[i * 3 + 1] = c.g * jitter;
      colors[i * 3 + 2] = c.b * jitter;
      if (kind === 'rain') {
        velocities[i * 2] = -1.4;
        velocities[i * 2 + 1] = -11 - this.rand() * 5;
      } else if (kind === 'embers') {
        velocities[i * 2] = (this.rand() - 0.3) * 0.6;
        velocities[i * 2 + 1] = 0.7 + this.rand() * 1.2;
      } else if (kind === 'fireflies') {
        velocities[i * 2] = (this.rand() - 0.5) * 0.5;
        velocities[i * 2 + 1] = (this.rand() - 0.5) * 0.3;
      } else if (kind === 'petals') {
        velocities[i * 2] = -0.8 - this.rand() * 0.6;
        velocities[i * 2 + 1] = -0.7 - this.rand() * 0.5;
      } else if (kind === 'dust') {
        velocities[i * 2] = (this.rand() - 0.3) * 0.35;
        velocities[i * 2 + 1] = 0.12 + this.rand() * 0.25;
      } else {
        velocities[i * 2] = -1.2 - this.rand() * 0.9;
        velocities[i * 2 + 1] = -0.55 - this.rand() * 0.5;
      }
      phases[i] = this.rand() * Math.PI * 2;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    let tex: THREE.Texture;
    if (kind === 'leaves' || kind === 'petals') tex = makeLeafTexture();
    else if (kind === 'rain') tex = makeSoftDotTexture('rgba(230,238,250,0.9)', 'rgba(190,205,225,0.4)');
    else if (kind === 'embers') tex = makeSoftDotTexture('rgba(255,230,170,1)', 'rgba(255,160,80,0.55)');
    else tex = makeSoftDotTexture('rgba(255,240,200,1)', 'rgba(230,180,100,0.35)');
    const material = new THREE.PointsMaterial({
      size: spec.size,
      map: tex,
      vertexColors: true,
      transparent: true,
      opacity: spec.opacity,
      depthWrite: false,
      depthTest: true,
      blending: spec.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      sizeAttenuation: false,
      toneMapped: false,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = 30;
    this.group.add(points);
    this.layers.push({ kind, points, velocities, phases, count, geometry, material, tex });
  }

  setCenter(x: number, y: number, halfWidth: number): void {
    this.center.set(x, y);
    this.halfWidth = halfWidth;
  }

  update(dt: number): void {
    this.time += dt;
    const cdt = Math.min(dt, 0.05);
    for (const layer of this.layers) {
      const pos = layer.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      const spanX = this.halfWidth * 2 + 6;
      const spanY = 11;
      for (let i = 0; i < layer.count; i++) {
        const ix = i * 3;
        let x = arr[ix]!;
        let y = arr[ix + 1]!;
        let z = arr[ix + 2]!;
        const vx = layer.velocities[i * 2]!;
        const vy = layer.velocities[i * 2 + 1]!;
        const ph = layer.phases[i]!;
        if (layer.kind === 'fireflies') {
          x += Math.sin(this.time * 0.7 + ph) * 0.35 * cdt * 3 + vx * cdt;
          y += Math.cos(this.time * 0.9 + ph * 1.3) * 0.28 * cdt * 3 + vy * cdt;
          z = arr[ix + 2]!;
          // keep them near the ground band
          y = Math.max(0.4, Math.min(4.6, y));
        } else if (layer.kind === 'leaves' || layer.kind === 'petals') {
          x += (vx + Math.sin(this.time * 1.3 + ph) * 0.7) * cdt;
          y += vy * cdt + Math.sin(this.time * 2.1 + ph * 2) * 0.14 * cdt * 6;
        } else if (layer.kind === 'embers' || layer.kind === 'dust') {
          x += (vx + Math.sin(this.time * 1.1 + ph) * 0.25) * cdt;
          y += vy * cdt;
        } else {
          // rain
          x += vx * cdt;
          y += vy * cdt;
        }
        // Recycle relative to camera centre.
        const relX = x - this.center.x;
        if (relX < -this.halfWidth - 3) x += spanX;
        else if (relX > this.halfWidth + 3) x -= spanX;
        if (y < -0.5) {
          y += spanY;
        } else if (y > spanY - 0.5) {
          y -= spanY;
        }
        arr[ix] = x;
        arr[ix + 1] = y;
        // Keep the z in the plane range — slight animation for parallax feel.
        arr[ix + 2] = z;
      }
      pos.needsUpdate = true;
      if (layer.kind === 'fireflies') {
        // Twinkle opacity via material (cheap global shimmer).
        layer.material.opacity = 0.75 + Math.sin(this.time * 1.7) * 0.15;
      }
    }
  }

  clear(): void {
    for (const layer of this.layers) {
      this.group.remove(layer.points);
      layer.geometry.dispose();
      layer.material.dispose();
      layer.tex?.dispose();
    }
    this.layers = [];
  }

  dispose(): void {
    this.clear();
  }
}
