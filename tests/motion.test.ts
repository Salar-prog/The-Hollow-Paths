import { describe, expect, it } from 'vitest';
import { createMover, stepMover, type MoveConfig, type WorldBounds, type Solid } from '../src/world/Motion';

const cfg: MoveConfig = {
  walkSpeed: 4,
  runSpeed: 6,
  crouchSpeed: 2,
  acceleration: 40,
  airAcceleration: 20,
  jumpVelocity: 8,
  gravity: -20,
  radius: 0.4,
  height: 1.8,
  stepUp: 0.5,
};

const bounds: WorldBounds = { minX: -20, maxX: 20, minZ: -3, maxZ: 1, groundY: 0 };

function run(steps: number, m: ReturnType<typeof createMover>, input: Parameters<typeof stepMover>[1], solids: Solid[] = [], dt = 1 / 60) {
  let landed = false;
  for (let i = 0; i < steps; i++) {
    const res = stepMover(m, input, cfg, bounds, solids, dt);
    if (res.landed) landed = true;
  }
  return landed;
}

describe('kinematic movement', () => {
  it('accelerates toward walk speed rather than snapping', () => {
    const m = createMover(0, 0, 0);
    // one frame at 1/60: vx should be accel*dt, not 4
    stepMover(m, { x: 1, z: 0, run: false, crouch: false, jump: false }, cfg, bounds, [], 1 / 60);
    expect(m.vx).toBeCloseTo(40 / 60, 5);
    expect(m.vx).toBeLessThan(cfg.walkSpeed);
    run(60, m, { x: 1, z: 0, run: false, crouch: false, jump: false });
    expect(m.vx).toBeCloseTo(4, 2);
  });

  it('reverses direction and updates facing', () => {
    const m = createMover(0, 0, 0, 1);
    run(30, m, { x: 1, z: 0, run: false, crouch: false, jump: false });
    expect(m.facing).toBe(1);
    run(60, m, { x: -1, z: 0, run: false, crouch: false, jump: false });
    expect(m.facing).toBe(-1);
    expect(m.vx).toBeLessThan(-3);
  });

  it('jumps and lands back on the ground', () => {
    const m = createMover(0, 0, 0);
    run(2, m, { x: 0, z: 0, run: false, crouch: false, jump: false });
    expect(m.grounded).toBe(true);
    stepMover(m, { x: 0, z: 0, run: false, crouch: false, jump: true }, cfg, bounds, [], 1 / 60);
    expect(m.grounded).toBe(false);
    expect(m.vy).toBeGreaterThan(6);
    let maxY = 0;
    let landed = false;
    for (let i = 0; i < 120; i++) {
      const r = stepMover(m, { x: 0, z: 0, run: false, crouch: false, jump: false }, cfg, bounds, [], 1 / 60);
      maxY = Math.max(maxY, m.y);
      if (r.landed) landed = true;
    }
    expect(maxY).toBeGreaterThan(1.0);
    expect(landed).toBe(true);
    expect(m.y).toBe(0);
  });

  it('clamps to depth lane and never leaves it', () => {
    const m = createMover(0, 0, 0);
    run(120, m, { x: 0, z: 1, run: false, crouch: false, jump: false });
    expect(m.z).toBeLessThanOrEqual(bounds.maxZ);
    run(240, m, { x: 0, z: -1, run: false, crouch: false, jump: false });
    expect(m.z).toBeGreaterThanOrEqual(bounds.minZ);
  });

  it('is blocked by a tall wall and cannot pass through it', () => {
    const wall: Solid = { id: 'w', minX: 2, maxX: 2.5, minY: 0, maxY: 3, minZ: -4, maxZ: 4 };
    const m = createMover(0, 0, 0);
    run(180, m, { x: 1, z: 0, run: true, crouch: false, jump: false }, [wall]);
    expect(m.x).toBeLessThanOrEqual(2 - cfg.radius + 1e-6);
  });

  it('steps up onto a low obstacle', () => {
    const ledge: Solid = { id: 'l', minX: 1, maxX: 40, minY: -1, maxY: 0.45, minZ: -4, maxZ: 4 };
    const m = createMover(0, 0, 0);
    run(120, m, { x: 1, z: 0, run: false, crouch: false, jump: false }, [ledge]);
    expect(m.y).toBeCloseTo(0.45, 3);
    expect(m.x).toBeGreaterThan(1);
  });

  it('cannot jump over a wall taller than the jump', () => {
    const wall: Solid = { id: 'w', minX: 2, maxX: 2.4, minY: 0, maxY: 8, minZ: -4, maxZ: 4 };
    const m = createMover(0, 0, 0);
    for (let i = 0; i < 200; i++) {
      stepMover(m, { x: 1, z: 0, run: true, crouch: false, jump: i % 50 === 0 }, cfg, bounds, [wall], 1 / 60);
    }
    expect(m.x).toBeLessThanOrEqual(2 - cfg.radius + 1e-6);
  });

  it('crouching slows movement and lowers height', () => {
    const m = createMover(0, 0, 0);
    run(90, m, { x: 1, z: 0, run: false, crouch: true, jump: false });
    expect(m.crouched).toBe(true);
    expect(m.vx).toBeCloseTo(2, 2);
  });

  it('stays stable with huge dt (delta clamp is caller job, sim still sane)', () => {
    const m = createMover(0, 0, 0);
    stepMover(m, { x: 1, z: 0, run: false, crouch: false, jump: false }, cfg, bounds, [], 0.25);
    expect(Number.isFinite(m.x)).toBe(true);
    expect(m.x).toBeLessThan(2);
  });
});
