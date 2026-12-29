import { describe, expect, it } from 'vitest';
import { EnemyBrain, type BrainContext, type PatrolPoint } from '../src/ai/EnemyBrain';
import { perceive, hasLineOfSight, type Rect2 } from '../src/ai/Perception';
import type { EnemyRole } from '../src/combat/CombatConfig';

function ctx(over: Partial<BrainContext> = {}): BrainContext {
  return {
    dt: 1 / 60,
    self: { x: 0, z: 0, facing: 1 },
    player: { x: -10, z: 0, crouched: false, noisy: false, dead: false },
    obstacles: [],
    attackPhase: 'idle',
    postureBroken: false,
    postureFraction: 0,
    inHitstun: false,
    dead: false,
    canAttack: true,
    ...over,
  };
}

function tick(brain: EnemyBrain, over: Partial<BrainContext> = {}, n = 1, dt = 1 / 60) {
  let last = brain.update(ctx({ ...over, dt }));
  for (let i = 1; i < n; i++) last = brain.update(ctx({ ...over, dt }));
  return last;
}

const patrol: PatrolPoint[] = [
  { x: 0, z: 0, pause: 1 },
  { x: 6, z: 0, pause: 1 },
];

describe('perception', () => {
  it('sees a target in front within range but not behind', () => {
    const obs = { x: 0, z: 0, facing: 1 as const, viewDistance: 10, halfFov: 1.1, awareness: 1 };
    expect(perceive(obs, { x: 5, z: 0, crouched: false }, []).visible).toBe(true);
    expect(perceive(obs, { x: -5, z: 0, crouched: false }, []).visible).toBe(false);
    expect(perceive(obs, { x: 14, z: 0, crouched: false }, []).visible).toBe(false);
  });

  it('crouching shortens effective range and slows metering', () => {
    const obs = { x: 0, z: 0, facing: 1 as const, viewDistance: 10, halfFov: 1.1, awareness: 1 };
    const stand = perceive(obs, { x: 4.5, z: 0, crouched: false }, []);
    const crouch = perceive(obs, { x: 4.5, z: 0, crouched: true }, []);
    expect(stand.visible).toBe(true);
    expect(crouch.visible).toBe(true);
    expect(crouch.fillRate).toBeLessThan(stand.fillRate);
    // At range, crouching hides the target entirely.
    expect(perceive(obs, { x: 9, z: 0, crouched: false }, []).visible).toBe(true);
    expect(perceive(obs, { x: 9, z: 0, crouched: true }, []).visible).toBe(false);
  });

  it('obstacles block line of sight', () => {
    const wall: Rect2 = { minX: 2, maxX: 3, minZ: -2, maxZ: 2 };
    expect(hasLineOfSight({ x: 0, z: 0 }, { x: 5, z: 0 }, [wall])).toBe(false);
    expect(hasLineOfSight({ x: 0, z: 5 }, { x: 5, z: 5 }, [wall])).toBe(true);
    const obs = { x: 0, z: 0, facing: 1 as const, viewDistance: 10, halfFov: 1.2, awareness: 1 };
    expect(perceive(obs, { x: 5, z: 0, crouched: false }, [wall]).visible).toBe(false);
  });
});

describe('enemy brain state machine', () => {
  it('starts on patrol and moves toward its first waypoint', () => {
    const b = new EnemyBrain('wayfinder', [{ x: 0, z: 0, pause: 0 }, { x: 6, z: 0, pause: 0 }], 1);
    const i = tick(b, {}, 3);
    expect(i.state).toBe('PATROL');
    expect(i.moveX).toBe(1);
  });

  it('notices a visible player, alerts, approaches and attacks with a telegraphed windup', () => {
    const b = new EnemyBrain('wayfinder', patrol, 7);
    let alerted = false;
    let attacked = false;
    for (let i = 0; i < 240; i++) {
      const intent = b.update(ctx({ player: { x: 1.3, z: 0, crouched: false, noisy: false, dead: false } }));
      if (intent.justAlerted) alerted = true;
      if (intent.attack) {
        attacked = true;
        expect(intent.attack.windup).toBeGreaterThanOrEqual(0.45);
        break;
      }
    }
    expect(alerted).toBe(true);
    expect(attacked).toBe(true);
    expect(['ALERT', 'APPROACH', 'STRAFE', 'WINDUP']).toContain(b.state);
  });

  it('a crouched player at distance is not detected while walking', () => {
    const b = new EnemyBrain('wayfinder', [{ x: 0, z: 0, pause: 999 }], 3);
    for (let i = 0; i < 120; i++) {
      b.update(ctx({ player: { x: 8, z: 0, crouched: true, noisy: false, dead: false } }));
    }
    expect(b.isAware).toBe(false);
    expect(b.awarenessMeter).toBeLessThan(1);
  });

  it('does not see through a blocking obstacle', () => {
    const b = new EnemyBrain('wayfinder', [{ x: 0, z: 0, pause: 999 }], 4);
    const wall: Rect2 = { minX: 1.5, maxX: 2.5, minZ: -2, maxZ: 2 };
    for (let i = 0; i < 240; i++) {
      b.update(ctx({ player: { x: 4, z: 0, crouched: false, noisy: false, dead: false }, obstacles: [wall] }));
    }
    expect(b.isAware).toBe(false);
  });

  it('investigates a distraction, then searches and returns to patrol', () => {
    const b = new EnemyBrain('wayfinder', [{ x: 0, z: 0, pause: 0 }], 5);
    expect(b.distract(4, 0)).toBe(true);
    let intent = b.update(ctx({}));
    expect(intent.state).toBe('INVESTIGATE');
    expect(intent.moveX).toBe(1);
    // stay in investigate at the sound point until the look timer runs out, then SEARCH -> RETURN -> PATROL
    const seen = new Set<string>();
    let selfX = 0;
    for (let i = 0; i < 2000; i++) {
      intent = b.update(ctx({ self: { x: selfX, z: 0, facing: 1 } }));
      seen.add(intent.state);
      if (intent.moveX !== 0) selfX = Math.max(-1, Math.min(5, selfX + intent.moveX * 2 * (1 / 60)));
      if (intent.state === 'PATROL' && seen.has('SEARCH')) break;
    }
    expect(seen.has('INVESTIGATE')).toBe(true);
    expect(seen.has('SEARCH')).toBe(true);
    expect(seen.has('RETURN')).toBe(true);
    expect(seen.has('PATROL')).toBe(true);
  });

  it('loses sight, searches, and eventually settles back into patrol', () => {
    const b = new EnemyBrain('wayfinder', [{ x: 0, z: 0, pause: 0 }], 9);
    // Become alert first.
    for (let i = 0; i < 120; i++) {
      b.update(ctx({ player: { x: 2, z: 0, crouched: false, noisy: false, dead: false } }));
      if (b.isAware) break;
    }
    expect(b.isAware).toBe(true);
    // Player vanishes far away.
    const seen = new Set<string>();
    for (let i = 0; i < 2400; i++) {
      const intent = b.update(ctx({ player: { x: -15, z: 0, crouched: false, noisy: false, dead: false }, canAttack: false }));
      seen.add(intent.state);
      if (intent.state === 'PATROL') break;
    }
    expect(seen.has('SEARCH')).toBe(true);
    expect(seen.has('PATROL')).toBe(true);
  });

  it('posture break forces STAGGERED, shows recover after reset', () => {
    const b = new EnemyBrain('wayfinder', patrol, 2);
    b.onPostureBroken();
    let intent = b.update(ctx({ postureBroken: true }));
    expect(intent.state).toBe('STAGGERED');
    intent = b.update(ctx({ postureBroken: false }));
    expect(intent.state).not.toBe('STAGGERED');
  });

  it('Lookout raises a signal exactly once when it first alerts', () => {
    const b = new EnemyBrain('lookout', [{ x: 0, z: 0, pause: 999 }], 11);
    let signals = 0;
    for (let i = 0; i < 200; i++) {
      const intent = b.update(ctx({ player: { x: 2.5, z: 0, crouched: false, noisy: false, dead: false } }));
      if (intent.raisedSignal) signals++;
    }
    expect(signals).toBe(1);
  });

  it('role profiles differ (iron is slower and tankier than wayfinder)', async () => {
    const { ENEMY_PROFILES } = await import('../src/combat/CombatConfig');
    const roles: EnemyRole[] = ['wayfinder', 'iron', 'lookout'];
    expect(new Set(roles).size).toBe(3);
    expect(ENEMY_PROFILES.iron.maxPosture).toBeGreaterThan(ENEMY_PROFILES.wayfinder.maxPosture);
    expect(ENEMY_PROFILES.iron.approachSpeed).toBeLessThan(ENEMY_PROFILES.wayfinder.approachSpeed);
    expect(ENEMY_PROFILES.lookout.viewDistance).toBeGreaterThan(ENEMY_PROFILES.wayfinder.viewDistance);
  });
});
