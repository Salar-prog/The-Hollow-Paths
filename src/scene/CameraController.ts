import * as THREE from 'three';

export interface CameraBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface CameraOptions {
  /** Visible world height (units) at zoom 1. */
  viewHeight?: number;
  /** Downward tilt in degrees (slight three-quarter view). */
  pitchDeg?: number;
}

/**
 * Orthographic 2.5D camera. Looks along -Z at the X/Y play plane with a
 * slight downward pitch for volume, follows the target with smoothing and
 * clamped level bounds, and provides a bounded, amplitude-controlled shake.
 */
export class CameraController {
  readonly camera: THREE.OrthographicCamera;
  readonly pitchRad: number;
  readonly tanPitch: number;
  private baseDistance = 18;
  private viewHeight: number;
  private aspect = 16 / 9;
  private pos = new THREE.Vector2(0, 0);
  private target = new THREE.Vector2(0, 0);
  private lookAhead = 0;
  private shakeTime = 0;
  private shakeAmp = 0;
  private shakeScale = 1;
  private followRate = 4.2;
  private bounds: CameraBounds | null = null;
  private manualTarget: { x: number; y: number; rate: number } | null = null;
  private camXOffset = 0;
  private zoomLevel = 1;
  private zoomTarget = 1;
  private shakeOffset = new THREE.Vector2(0, 0);

  constructor(options: CameraOptions = {}) {
    this.viewHeight = options.viewHeight ?? 10;
    const pitchDeg = options.pitchDeg ?? 11;
    this.pitchRad = THREE.MathUtils.degToRad(pitchDeg);
    this.tanPitch = Math.tan(this.pitchRad);
    const halfH = this.viewHeight / 2;
    const halfW = halfH * this.aspect;
    this.camera = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 0.1, 120);
  }

  get focusX(): number {
    return this.pos.x;
  }

  get focusY(): number {
    return this.pos.y;
  }

  setAspect(aspect: number): void {
    this.aspect = Math.max(0.5, aspect);
    this.applyZoom();
  }

  setZoom(z: number): void {
    this.zoomTarget = Math.min(1.25, Math.max(0.78, z));
  }

  setBounds(bounds: CameraBounds | null): void {
    this.bounds = bounds;
  }

  setShakeScale(scale: number): void {
    this.shakeScale = Math.max(0, scale);
  }

  /** Snap the camera to a position without smoothing. */
  snapTo(x: number, y: number): void {
    this.pos.set(x, y);
    this.target.set(x, y);
    this.lookAhead = 0;
    this.manualTarget = null;
  }

  /** Aim at an authored framing for a moment (dialogue, boss intro). */
  frameAt(x: number, y: number, rate = 2.2): void {
    this.manualTarget = { x, y, rate };
  }

  clearFrame(): void {
    this.manualTarget = null;
  }

  addShake(amplitude: number): void {
    const a = amplitude * this.shakeScale;
    if (a <= 0) return;
    if (a >= this.shakeAmp || this.shakeTime <= 0) {
      this.shakeAmp = Math.min(0.35, a);
      this.shakeTime = 0.16 + a * 0.35;
    }
  }

  /**
   * Follow an actor. `facing` drives a small look-ahead in the movement direction.
   */
  update(dt: number, targetX: number, targetY: number, facing: 1 | -1 = 1, moving = false, snap = false): void {
    const clampedDt = Math.min(dt, 0.05);
    if (this.manualTarget) {
      this.target.set(this.manualTarget.x, this.manualTarget.y);
      const r = 1 - Math.exp(-this.manualTarget.rate * clampedDt);
      this.pos.lerp(this.target, r);
    } else {
      // Mild look-ahead in the facing direction when moving, otherwise recenter.
      const wantAhead = moving ? facing * 1.25 : 0;
      const aheadRate = 1 - Math.exp(-(moving ? 2.2 : 1.4) * clampedDt);
      this.lookAhead += (wantAhead - this.lookAhead) * aheadRate;

      let tx = targetX + this.lookAhead;
      let ty = 2.7 + Math.max(-0.2, targetY * 0.35);

      if (this.bounds) {
        const halfViewH = (this.viewHeight / this.zoomLevel) / 2;
        const halfViewW = halfViewH * this.aspect;
        // Clamp X so background edges never show, unless the level is narrower than the view.
        if (this.bounds.maxX - this.bounds.minX <= halfViewW * 2) {
          tx = (this.bounds.minX + this.bounds.maxX) / 2;
        } else {
          tx = Math.min(this.bounds.maxX - halfViewW, Math.max(this.bounds.minX + halfViewW, tx));
        }
        // Keep the ground line and ceiling sensible vertically. Only clamp
        // when the content is taller than the view; otherwise keep ty as-is.
        if (this.bounds.maxY - this.bounds.minY > halfViewH * 2) {
          ty = Math.min(this.bounds.maxY - halfViewH, Math.max(this.bounds.minY + halfViewH, ty));
        } else {
          ty = Math.max(this.bounds.minY + halfViewH * 0.4, Math.min(this.bounds.maxY + halfViewH * 0.4, ty));
        }
      }
      this.target.set(tx, ty);
      if (snap) {
        this.pos.copy(this.target);
      } else {
        const r = 1 - Math.exp(-this.followRate * clampedDt);
        this.pos.lerp(this.target, r);
      }
    }

    // Zoom interpolation
    this.zoomLevel += (this.zoomTarget - this.zoomLevel) * Math.min(1, clampedDt * 3);
    this.applyZoom();

    // Shake decay
    if (this.shakeTime > 0) {
      this.shakeTime -= clampedDt;
      const k = Math.max(0, this.shakeTime);
      const amp = this.shakeAmp * k * k * 4;
      this.shakeOffset.set(
        (Math.sin(this.shakeTime * 137.0) + Math.sin(this.shakeTime * 71.3) * 0.5) * amp,
        (Math.cos(this.shakeTime * 113.0) + Math.sin(this.shakeTime * 59.1) * 0.5) * amp * 0.7,
      );
      if (this.shakeTime <= 0) {
        this.shakeTime = 0;
        this.shakeAmp = 0;
        this.shakeOffset.set(0, 0);
      }
    }

    this.placeCamera();
  }

  private applyZoom(): void {
    const halfH = (this.viewHeight / this.zoomLevel) / 2;
    const halfW = halfH * this.aspect;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
  }

  private placeCamera(): void {
    const fx = this.pos.x + this.shakeOffset.x + this.camXOffset;
    const fy = this.pos.y + this.shakeOffset.y;
    const p = this.pitchRad;
    this.camera.position.set(fx, fy + this.baseDistance * Math.sin(p), this.baseDistance * Math.cos(p));
    this.camera.lookAt(fx, fy, 0);
  }

  /** Screen-space conversion used by HUD tags. Returns CSS pixels within the canvas rect. */
  project(worldX: number, worldY: number, worldZ: number, width: number, height: number): { x: number; y: number; visible: boolean } {
    const v = new THREE.Vector3(worldX, worldY, worldZ).project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * width,
      y: (-v.y * 0.5 + 0.5) * height,
      visible: v.z < 1 && v.z > -1,
    };
  }

  dispose(): void {
    // Ortho camera has no GPU resources; nothing to free.
  }
}
