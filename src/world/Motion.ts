/**
 * Lightweight kinematic movement + collision for the 2.5D lane.
 * Pure simulation: no Three.js, fully unit-tested.
 *
 * Coordinates: X = left/right, Y = up, Z = narrow depth lane.
 * A mover's position is at its feet.
 */

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  groundY: number;
}

export interface Solid {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface MoveConfig {
  walkSpeed: number;
  runSpeed: number;
  crouchSpeed: number;
  acceleration: number;
  airAcceleration: number;
  jumpVelocity: number;
  gravity: number;
  radius: number;
  height: number;
  stepUp: number;
}

export interface MoveInput {
  /** Desired horizontal direction, -1..1 */
  x: number;
  /** Desired depth direction, -1..1 */
  z: number;
  /** Run modifier */
  run: boolean;
  crouch: boolean;
  jump: boolean;
}

export interface MoverState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  facing: 1 | -1;
  crouched: boolean;
  /** Whether the last update landed from a jump (for dust effects). */
  justLanded: boolean;
}

export function createMover(x: number, y: number, z: number, facing: 1 | -1 = 1): MoverState {
  return { x, y, z, vx: 0, vy: 0, vz: 0, grounded: true, facing, crouched: false, justLanded: false };
}

function overlapsXZ(x: number, z: number, s: Solid, r: number): boolean {
  return x + r > s.minX && x - r < s.maxX && z + r > s.minZ && z - r < s.maxZ;
}

function overlapsY(y: number, height: number, s: Solid, eps = 0.001): boolean {
  return y + height > s.minY + eps && y < s.maxY - eps;
}

/**
 * Find the support height at (x, z) at or below `maxTop`.
 * Returns bounds.groundY if no solid supports.
 */
export function supportHeight(x: number, z: number, bounds: WorldBounds, solids: readonly Solid[], maxTop: number, r: number): number {
  let best = bounds.groundY;
  for (const s of solids) {
    if (s.maxY > maxTop + 1e-6) continue;
    if (!overlapsXZ(x, z, s, r * 0.85)) continue;
    if (s.maxY > best) best = s.maxY;
  }
  return best;
}

/** Whether a solid blocks horizontal motion at this vertical span. */
function blocksHorizontally(y: number, height: number, s: Solid): boolean {
  return overlapsY(y, height, s);
}

/**
 * Advance a mover by dt. Returns events (landed) without mutating anything but state.
 */
export function stepMover(
  m: MoverState,
  input: MoveInput,
  cfg: MoveConfig,
  bounds: WorldBounds,
  solids: readonly Solid[],
  dt: number,
): { landed: boolean; hitWall: boolean } {
  const result = { landed: false, hitWall: false };
  if (dt <= 0) return result;

  m.crouched = input.crouch && m.grounded;
  const speed = m.crouched ? cfg.crouchSpeed : input.run ? cfg.runSpeed : cfg.walkSpeed;
  const height = m.crouched ? cfg.height * 0.62 : cfg.height;
  const r = cfg.radius;

  // --- Horizontal acceleration toward desired velocity ---
  const targetVx = clampUnit(input.x) * speed;
  const targetVz = clampUnit(input.z) * (m.crouched ? cfg.crouchSpeed * 0.75 : speed * 0.8);
  const accel = m.grounded ? cfg.acceleration : cfg.airAcceleration;
  m.vx = approach(m.vx, targetVx, accel * dt);
  m.vz = approach(m.vz, targetVz, accel * dt);

  if (Math.abs(input.x) > 0.05) {
    m.facing = input.x > 0 ? 1 : -1;
  }

  // Auto-face movement only; explicit facing is set by controllers during combat.

  // --- Jump ---
  if (input.jump && m.grounded) {
    m.vy = cfg.jumpVelocity;
    m.grounded = false;
  }

  // --- Move X with collision ---
  const prevX = m.x;
  m.x += m.vx * dt;
  // World X bounds
  if (m.x < bounds.minX + r) {
    m.x = bounds.minX + r;
    if (m.vx < 0) m.vx = 0;
    result.hitWall = true;
  } else if (m.x > bounds.maxX - r) {
    m.x = bounds.maxX - r;
    if (m.vx > 0) m.vx = 0;
    result.hitWall = true;
  }
  // Solids
  for (const s of solids) {
    if (!blocksHorizontally(m.y, height, s)) continue;
    if (!overlapsXZ(m.x, m.z, s, r)) continue;
    // Step-up: if the solid's top is within stepUp, climb it instead of blocking.
    const top = s.maxY;
    if (m.grounded && top - m.y <= cfg.stepUp + 1e-4 && top > m.y) {
      m.y = top;
      continue;
    }
    // Block: push back along X.
    m.x = prevX;
    if (m.vx !== 0) m.vx = 0;
    result.hitWall = true;
    break;
  }

  // --- Move Z with collision and lane clamp ---
  const prevZ = m.z;
  m.z += m.vz * dt;
  if (m.z < bounds.minZ + r * 0.6) {
    m.z = bounds.minZ + r * 0.6;
    if (m.vz < 0) m.vz = 0;
  } else if (m.z > bounds.maxZ - r * 0.6) {
    m.z = bounds.maxZ - r * 0.6;
    if (m.vz > 0) m.vz = 0;
  }
  for (const s of solids) {
    if (!blocksHorizontally(m.y, height, s)) continue;
    if (!overlapsXZ(m.x, m.z, s, r)) continue;
    const top = s.maxY;
    if (m.grounded && top - m.y <= cfg.stepUp + 1e-4 && top > m.y) {
      m.y = top;
      continue;
    }
    m.z = prevZ;
    m.vz = 0;
    break;
  }

  // --- Vertical ---
  const wasGrounded = m.grounded;
  const prevY = m.y;
  m.vy += cfg.gravity * dt;
  m.y += m.vy * dt;

  const support = supportHeight(m.x, m.z, bounds, solids, prevY + cfg.stepUp + 0.05, r);
  if (m.y <= support && m.vy <= 0) {
    m.y = support;
    m.vy = 0;
    m.grounded = true;
    if (!wasGrounded) {
      m.justLanded = true;
      result.landed = true;
    }
  } else {
    m.grounded = false;
    m.justLanded = false;
  }

  // Never fall below the world floor even if bounds were odd.
  if (m.y < bounds.groundY) {
    m.y = bounds.groundY;
    m.vy = 0;
    m.grounded = true;
  }

  return result;
}

export function approach(current: number, target: number, maxDelta: number): number {
  if (current < target) return Math.min(target, current + maxDelta);
  if (current > target) return Math.max(target, current - maxDelta);
  return target;
}

function clampUnit(v: number): number {
  return Math.max(-1, Math.min(1, Number.isFinite(v) ? v : 0));
}

/**
 * Simple circle-vs-circle push-apart for actors sharing the lane, constrained
 * by the world bounds. Keeps characters from overlapping without a physics engine.
 */
export function resolveActorOverlap(
  a: { x: number; z: number },
  b: { x: number; z: number },
  minDist: number,
  bounds: WorldBounds,
): void {
  let dx = b.x - a.x;
  let dz = b.z - a.z;
  let dist = Math.hypot(dx, dz);
  if (dist >= minDist) return;
  if (dist < 1e-5) {
    dx = 1;
    dz = 0;
    dist = 1;
  }
  const push = (minDist - dist) * 0.5;
  const nx = (dx / dist) * push;
  const nz = (dz / dist) * push;
  a.x = Math.max(bounds.minX + 0.4, Math.min(bounds.maxX - 0.4, a.x - nx));
  a.z = Math.max(bounds.minZ + 0.25, Math.min(bounds.maxZ - 0.25, a.z - nz));
  b.x = Math.max(bounds.minX + 0.4, Math.min(bounds.maxX - 0.4, b.x + nx));
  b.z = Math.max(bounds.minZ + 0.25, Math.min(bounds.maxZ - 0.25, b.z + nz));
}
