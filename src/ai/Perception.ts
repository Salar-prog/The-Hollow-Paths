/**
 * Perception: field-of-view, distance, cover occlusion and hearing for the
 * 2.5D lane. Pure math, unit-tested. Obstacles are XZ rectangles (they block
 * sight regardless of height in the narrow lane).
 */

export interface Point2 {
  x: number;
  z: number;
}

export interface Rect2 {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface Observer {
  x: number;
  z: number;
  facing: 1 | -1;
  viewDistance: number;
  /** Half-angle of the view cone, in radians. */
  halfFov: number;
  awareness: number;
}

export interface Target {
  x: number;
  z: number;
  crouched: boolean;
}

export const DEFAULT_HALF_FOV = Math.PI * 0.36; // ~65° half-angle

/** Segment vs axis-aligned rectangle intersection (XZ plane). */
export function segmentIntersectsRect(px: number, pz: number, qx: number, qz: number, r: Rect2): boolean {
  let tmin = 0;
  let tmax = 1;
  const dx = qx - px;
  const dz = qz - pz;
  const checks: Array<[number, number]> = [
    [-dx, px - r.minX],
    [dx, r.maxX - px],
    [-dz, pz - r.minZ],
    [dz, r.maxZ - pz],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) {
        if (t > tmax) return false;
        if (t > tmin) tmin = t;
      } else {
        if (t < tmin) return false;
        if (t < tmax) tmax = t;
      }
    }
  }
  return tmin <= tmax;
}

/** Line of sight between two points, blocked by any rect in `obstacles`. */
export function hasLineOfSight(a: Point2, b: Point2, obstacles: readonly Rect2[]): boolean {
  for (const r of obstacles) {
    if (segmentIntersectsRect(a.x, a.z, b.x, b.z, r)) return false;
  }
  return true;
}

export interface DetectParams {
  /** Current notice meter value 0..1. */
  notice: number;
  /** Seconds to fill the meter at baseline distance when standing. */
  fillTime: number;
  crouched: boolean;
}

/**
 * Whether an observer can currently see a target, and how fast the notice
 * meter should fill. Returns `{ visible, distance, fillRate }`.
 */
export function perceive(obs: Observer, target: Target, obstacles: readonly Rect2[]): { visible: boolean; distance: number; fillRate: number } {
  const dx = target.x - obs.x;
  const dz = target.z - obs.z;
  const distance = Math.hypot(dx, dz);
  const crouchFactor = target.crouched ? 0.55 : 1;
  const effectiveRange = obs.viewDistance * crouchFactor * (0.85 + 0.15 * obs.awareness);

  if (distance > effectiveRange) return { visible: false, distance, fillRate: 0 };

  // Very close: detected regardless of facing (you hear a blade at your back).
  const closeRange = target.crouched ? 1.0 : 1.5;
  const inCloseRange = distance <= closeRange;
  if (!inCloseRange) {
    const facingDot = (dx / (distance || 1)) * obs.facing;
    if (facingDot < Math.cos(obs.halfFov)) return { visible: false, distance, fillRate: 0 };
  }

  if (!inCloseRange && !hasLineOfSight({ x: obs.x, z: obs.z }, { x: target.x, z: target.z }, obstacles)) {
    return { visible: false, distance, fillRate: 0 };
  }

  // Nearer targets fill the meter faster; crouched targets more slowly.
  const proximity = 1 - distance / (effectiveRange + 0.001);
  const fillRate = ((0.55 + 1.35 * proximity) / 0.9) * (target.crouched ? 0.62 : 1);
  return { visible: true, distance, fillRate };
}

/** Radius within which an unprompted sound (running, fighting) is heard. */
export function hearingRadius(observerAwareness: number, base = 7): number {
  return base * (0.7 + 0.3 * observerAwareness);
}

export function canHear(obs: Point2, sound: Point2, radius: number): boolean {
  return Math.hypot(sound.x - obs.x, sound.z - obs.z) <= radius;
}
