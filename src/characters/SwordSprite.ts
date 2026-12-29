/**
 * The 2D illustrated sword. A deliberately 2D artwork attached to the 3D
 * character's hand socket and kept camera-facing. Purely visual — combat
 * timing and hit volumes are defined independently in CombatConfig /
 * AttackModel, driven by the same attack definitions.
 */

import * as THREE from 'three';

export interface SwordTexture {
  texture: THREE.Texture;
  dispose: () => void;
}

/**
 * Draw an original curved single-edged blade (amahara-style) on canvas.
 * 256x512, blade pointing up. Transparent background.
 */
export function createSwordTexture(): SwordTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.Texture();
    return { texture: tex, dispose: () => tex.dispose() };
  }

  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;

  // --- Blade: curved single-edged, gentle upward taper
  // Building the blade as two Bézier edges.
  const bladeGrad = ctx.createLinearGradient(cx - 26, 0, cx + 26, 0);
  bladeGrad.addColorStop(0, '#59636f');
  bladeGrad.addColorStop(0.28, '#c9d4de');
  bladeGrad.addColorStop(0.5, '#f4f8fb');
  bladeGrad.addColorStop(0.72, '#b7c3cf');
  bladeGrad.addColorStop(1, '#4b555f');

  ctx.beginPath();
  // cutting edge (left)
  ctx.moveTo(cx - 15, 44);
  ctx.quadraticCurveTo(cx - 32, 190, cx - 20, 330);
  ctx.quadraticCurveTo(cx - 12, 420, cx - 2, 470);
  // tip
  ctx.quadraticCurveTo(cx + 6, 412, cx + 13, 330);
  // spine (right)
  ctx.quadraticCurveTo(cx + 23, 190, cx + 14, 48);
  ctx.closePath();
  ctx.fillStyle = bladeGrad;
  ctx.fill();

  // Dark outline for readability against both light and dark backgrounds.
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(9, 12, 18, 0.85)';
  ctx.stroke();

  // Ridge line (fuller) drawn subtly along the spine side.
  ctx.beginPath();
  ctx.moveTo(cx + 9, 62);
  ctx.quadraticCurveTo(cx + 16, 200, cx + 9, 330);
  ctx.strokeStyle = 'rgba(40, 52, 68, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Cutting-edge highlight for the double-outline "painted" look.
  ctx.beginPath();
  ctx.moveTo(cx - 10, 70);
  ctx.quadraticCurveTo(cx - 26, 200, cx - 15, 330);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Blade notch accent near the guard
  ctx.beginPath();
  ctx.moveTo(cx - 13, 132);
  ctx.lineTo(cx - 5, 122);
  ctx.lineTo(cx - 3, 140);
  ctx.closePath();
  ctx.fillStyle = 'rgba(24, 34, 46, 0.4)';
  ctx.fill();

  // --- Guard (tsuba-like, original restrained shape)
  const guardGrad = ctx.createLinearGradient(0, 40, 0, 70);
  guardGrad.addColorStop(0, '#c9903f');
  guardGrad.addColorStop(0.5, '#e6b25a');
  guardGrad.addColorStop(1, '#7a5220');
  ctx.beginPath();
  ctx.ellipse(cx, 58, 44, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = guardGrad;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(9, 12, 18, 0.85)';
  ctx.stroke();
  // guard ornament
  ctx.beginPath();
  ctx.ellipse(cx, 58, 16, 5, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(60, 40, 14, 0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // --- Grip: wrapped cord with a vermilion tie
  ctx.beginPath();
  ctx.moveTo(cx - 11, 68);
  ctx.lineTo(cx + 11, 68);
  ctx.lineTo(cx + 12, 196);
  ctx.lineTo(cx - 12, 196);
  ctx.closePath();
  ctx.fillStyle = '#2d2318';
  ctx.fill();
  ctx.strokeStyle = 'rgba(9, 12, 18, 0.85)';
  ctx.lineWidth = 4;
  ctx.stroke();
  // wrap bands
  for (let i = 0; i < 8; i++) {
    const y = 78 + i * 15;
    ctx.beginPath();
    ctx.moveTo(cx - 11, y);
    ctx.lineTo(cx + 11, y + 6);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(180, 150, 100, 0.55)' : 'rgba(60, 42, 24, 0.9)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // vermilion cord wrap near the guard
  ctx.fillStyle = '#b8543f';
  ctx.fillRect(cx - 12, 70, 24, 16);
  ctx.strokeRect(cx - 12, 70, 24, 16);

  // --- Pommel: a little ring
  ctx.beginPath();
  ctx.arc(cx, 206, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#c9903f';
  ctx.fill();
  ctx.strokeStyle = 'rgba(9, 12, 18, 0.85)';
  ctx.lineWidth = 4;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return { texture: tex, dispose: () => tex.dispose() };
}

/**
 * A sprite-attached 2D sword plane. The plane is billboarded (faces the
 * camera) each frame and uses an alpha-tested sprite material so it merges
 * cleanly into the 3D scene.
 */
export class SwordSprite {
  readonly group = new THREE.Group();
  private geometry: THREE.PlaneGeometry;
  private material: THREE.MeshBasicMaterial;
  private texHandle: SwordTexture;
  /** Swing trail mesh: an additive arc ribbon spawned during swings. */
  readonly width = 0.36;
  readonly height = 1.5;

  constructor() {
    this.texHandle = createSwordTexture();
    this.geometry = new THREE.PlaneGeometry(this.width, this.height);
    this.geometry.translate(0, this.height * 0.5, 0); // pivot at the grip (bottom of the sprite)
    this.material = new THREE.MeshBasicMaterial({
      map: this.texHandle.texture,
      transparent: true,
      alphaTest: 0.12,
      side: THREE.DoubleSide,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.renderOrder = 12;
    mesh.name = 'sword-sprite';
    this.group.add(mesh);
  }

  get mesh(): THREE.Mesh {
    return this.group.children[0] as THREE.Mesh;
  }

  /**
   * Orient the sword plane to face the camera while keeping the 2D swing
   * rotation (rotation about the view axis). The swing angle is applied in
   * camera space so the blade visibly sweeps across the screen.
   */
  faceCamera(cameraQuaternion: THREE.Quaternion, swingAngle = 0): void {
    const parentQ = this.group.parent ? this.group.parent.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion();
    const camLocal = cameraQuaternion.clone().premultiply(parentQ.invert());
    const swing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), swingAngle);
    this.mesh.quaternion.copy(camLocal).multiply(swing);
  }

  /** Apply the plane material tint (e.g. flash on deflection). */
  setTint(color: number, intensity = 0): void {
    this.material.color.setHex(color).lerp(new THREE.Color(0xffffff), 0);
    if (intensity > 0) this.material.color.lerp(new THREE.Color(0xfff0d0), Math.min(1, intensity));
  }

  setOpacity(o: number): void {
    this.material.opacity = o;
    this.material.transparent = true;
    this.material.alphaTest = o >= 0.99 ? 0.12 : 0.01;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.texHandle.dispose();
  }
}

/** A transient 2D slash arc drawn as an additive plane. */
export class SlashArc {
  readonly mesh: THREE.Mesh;
  private geo: THREE.PlaneGeometry;
  private mat: THREE.MeshBasicMaterial;
  private life = 0;
  private maxLife = 0.24;
  private active = false;
  private baseOpacity = 1;

  constructor(color = 0xffe9c4) {
    this.geo = new THREE.PlaneGeometry(1, 1);
    this.geo.translate(0.5, 0.5, 0);
    this.mat = new THREE.MeshBasicMaterial({
      map: createArcTexture(),
      color,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
      opacity: 0,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.visible = false;
    this.mesh.renderOrder = 20;
    this.mesh.frustumCulled = false;
  }

  /** Fire the arc at world position, scale, rotation, direction and colour. */
  fire(opts: { x: number; y: number; z: number; scale: number; flip: 1 | -1; color?: number; life?: number; tilt?: number }): void {
    this.mesh.position.set(opts.x, opts.y, opts.z);
    this.mesh.scale.set(opts.scale * opts.flip, opts.scale, 1);
    this.mesh.rotation.z = opts.tilt ?? 0;
    this.mat.color.setHex(opts.color ?? 0xffe9c4);
    this.life = 0;
    this.maxLife = opts.life ?? 0.22;
    this.active = true;
    this.mesh.visible = true;
    this.mat.opacity = 0.95;
    this.baseOpacity = 0.95;
  }

  update(dt: number): void {
    if (!this.active) return;
    this.life += dt;
    const t = this.life / this.maxLife;
    if (t >= 1) {
      this.active = false;
      this.mesh.visible = false;
      return;
    }
    this.mat.opacity = this.baseOpacity * (1 - t) * (1 - t);
    const sc = this.mesh.scale;
    sc.y *= 1 + dt * 2.2;
  }

  dispose(): void {
    this.mat.map?.dispose();
    this.geo.dispose();
    this.mat.dispose();
  }
}

function createArcTexture(): THREE.Texture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    // Crescent arc from bottom-left sweeping counter-clockwise to the right.
    const grad = ctx.createRadialGradient(60, 200, 10, 60, 200, 220);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(0.72, 'rgba(255, 240, 210, 0.1)');
    grad.addColorStop(0.86, 'rgba(255, 245, 225, 0.9)');
    grad.addColorStop(0.95, 'rgba(255, 255, 255, 0.35)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.beginPath();
    // Outer edge
    ctx.moveTo(20, 250);
    ctx.quadraticCurveTo(40, 70, 200, 24);
    // inner edge
    ctx.quadraticCurveTo(140, 120, 130, 250);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    // Smear edge
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(34, 230);
    ctx.quadraticCurveTo(58, 88, 190, 40);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
