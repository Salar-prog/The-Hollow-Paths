import { describe, expect, it } from 'vitest';
import { makeCombatant } from '../src/combat/CombatCore';
import { PLAYER_ATTACKS, TIMINGS, type AttackDef } from '../src/combat/CombatConfig';
import { isWithinSwing, SwingHitTracker, type ActorSnapshot } from '../src/combat/AttackModel';

function snap(id: string, x: number, z = 0, y = 0, facing: 1 | -1 = 1): ActorSnapshot {
  return { id, pos: { x, y, z }, facing, radius: 0.42, height: 1.8 };
}

const slash = PLAYER_ATTACKS.quick1!;
const enemySlash: AttackDef = {
  id: 'eSlash', windup: 0.5, active: 0.1, recovery: 0.4, damage: 10, postureDamage: 15,
  range: 1.9, depthTolerance: 0.8, yTolerance: 1.3, forwardImpulse: 0, comboWindow: 0,
  canDeflect: true, unblockable: false, heavy: false, cue: 'x', trail: 'slash',
};

describe('attack windows', () => {
  it('moves windup -> active -> recovery -> idle at exact times', () => {
    const c = makeCombatant('a', 100, 100, 2, 10, 1.5);
    expect(c.tryStartAttack(slash)).toBe(true);
    expect(c.attack.phase).toBe('windup');
    c.update(slash.windup - 0.01);
    expect(c.attack.phase).toBe('windup');
    const r = c.update(0.01);
    expect(r.justActivated).toBe(true);
    expect(c.attack.phase).toBe('active');
    c.update(slash.active - 0.005);
    expect(c.attack.phase).toBe('active');
    c.update(0.005);
    expect(c.attack.phase).toBe('recovery');
    c.update(slash.recovery);
    expect(c.attack.phase).toBe('idle');
    expect(c.attack.def).toBeNull();
  });

  it('hit volume is independent from visuals and respects facing/depth/y', () => {
    const att = snap('a', 0, 0, 0, 1);
    expect(isWithinSwing(att, snap('b', 1.5, 0), 1.85, 0.85, 1.35)).toBe(true);
    expect(isWithinSwing(att, snap('b', -1.5, 0), 1.85, 0.85, 1.35)).toBe(false); // behind
    expect(isWithinSwing(att, snap('b', 1.5, 1.4), 1.85, 0.85, 1.35)).toBe(false); // too far in depth
    expect(isWithinSwing(att, snap('b', 1.5, 0, 2.4), 1.85, 0.85, 1.35)).toBe(false); // jumped above
    expect(isWithinSwing(att, snap('b', 3.5, 0), 1.85, 0.85, 1.35)).toBe(false); // out of range
  });

  it('SwingHitTracker allows only one hit per target per swing', () => {
    const t = new SwingHitTracker();
    t.begin();
    expect(t.tryHit('e1')).toBe(true);
    expect(t.tryHit('e1')).toBe(false);
    expect(t.tryHit('e2')).toBe(true);
    t.begin();
    expect(t.tryHit('e1')).toBe(true);
  });

  it('resolveIncoming applies damage only once per swing even if called repeatedly', () => {
    const att = makeCombatant('a', 100, 100, 2, 10, 1);
    const def = makeCombatant('d', 100, 100, 2, 10, 1);
    att.tryStartAttack(slash);
    att.update(slash.windup + 0.001);
    expect(att.attack.phase).toBe('active');
    const sa = snap('a', 0);
    const sd = snap('d', 1.4);
    const r1 = def.resolveIncoming(att, sa, sd);
    expect(r1.outcome).toBe('hit');
    expect(r1.damage).toBe(slash.damage);
    const r2 = def.resolveIncoming(att, sa, sd);
    expect(r2.outcome).toBe('none');
    expect(def.health).toBe(100 - slash.damage);
  });

  it('rejects attack input while stunned or already attacking', () => {
    const c = makeCombatant('a', 100, 100, 2, 10, 1);
    c.hitstun = 0.3;
    expect(c.tryStartAttack(slash)).toBe(false);
    c.hitstun = 0;
    expect(c.tryStartAttack(slash)).toBe(true);
    expect(c.tryStartAttack(slash)).toBe(false);
  });
});

describe('parry timing', () => {
  function setup() {
    const att = makeCombatant('att', 100, 100, 2, 10, 1);
    const def = makeCombatant('def', 100, 100, 2, 10, 1);
    att.tryStartAttack(enemySlash);
    att.update(enemySlash.windup + 0.001);
    return { att, def };
  }

  it('a parry pressed just before impact is a perfect deflection', () => {
    const { att, def } = setup();
    def.beginParry(TIMINGS.parryWindow);
    const before = att.posture.posture;
    const r = def.resolveIncoming(att, snap('att', 0), snap('def', 1.2));
    expect(r.outcome).toBe('perfectDeflect');
    expect(r.damage).toBe(0);
    expect(def.health).toBe(100);
    expect(att.posture.posture).toBeGreaterThan(before);
    expect(r.postureDamage).toBeGreaterThan(enemySlash.postureDamage);
  });

  it('a parry pressed late is a normal deflection, not a perfect one', () => {
    const { att, def } = setup();
    def.beginParry(0.09); // inside parry window, outside perfect window
    const r = def.resolveIncoming(att, snap('att', 0), snap('def', 1.2));
    expect(r.outcome).toBe('deflected');
  });

  it('a spent parry window counts as failed parry -> clean hit', () => {
    const { att, def } = setup();
    def.beginParry(0.2);
    // Drain the parry window AND the follow-through guard, then let the attack land.
    def.update(TIMINGS.parryWindow + 0.15);
    expect(def.parryTimer).toBe(0);
    expect(def.guardTimer).toBe(0);
    const r = def.resolveIncoming(att, snap('att', 0), snap('def', 1.2));
    expect(r.outcome).toBe('hit');
    expect(def.health).toBe(100 - enemySlash.damage);
  });

  it('perfect parry can break attacker posture', () => {
    const att = makeCombatant('att', 100, 28, 2, 10, 1); // low posture cap (perfect parry deals 28.5)
    const def = makeCombatant('def', 100, 100, 2, 10, 1);
    att.tryStartAttack(enemySlash);
    att.update(enemySlash.windup + 0.001);
    def.beginParry(TIMINGS.parryWindow);
    def.resolveIncoming(att, snap('att', 0), snap('def', 1.2));
    expect(att.posture.isBroken).toBe(true);
  });

  it('unblockable attacks cannot be parried and must be dodged', () => {
    const thrust: AttackDef = { ...enemySlash, id: 'thrust', unblockable: true, canDeflect: false };
    const att = makeCombatant('att', 100, 100, 2, 10, 1);
    const def = makeCombatant('def', 100, 100, 2, 10, 1);
    att.tryStartAttack(thrust);
    att.update(thrust.windup + 0.001);
    def.beginParry(TIMINGS.parryWindow);
    const r = def.resolveIncoming(att, snap('att', 0), snap('def', 1.2));
    expect(r.outcome).toBe('hit');
    expect(def.health).toBeLessThan(100);

    // Dodge avoids it.
    const def2 = makeCombatant('def2', 100, 100, 2, 10, 1);
    def2.beginDodge(TIMINGS.dodgeIFrames);
    const r2 = def2.resolveIncoming(att, snap('att', 0), snap('def2', 1.2));
    expect(r2.outcome).toBe('dodged');
    expect(def2.health).toBe(100);
  });
});

describe('PostureSystem', () => {
  it('accumulates, breaks at max, and resets after the stagger window', async () => {
    const { PostureSystem } = await import('../src/combat/PostureSystem');
    const p = new PostureSystem(100, 1, 20, 1.5);
    expect(p.add(60)).toBe(false);
    expect(p.fraction).toBeCloseTo(0.6);
    expect(p.add(40)).toBe(true);
    expect(p.isBroken).toBe(true);
    p.update(1.0);
    expect(p.isBroken).toBe(true);
    p.update(0.6);
    expect(p.isBroken).toBe(false);
    expect(p.posture).toBe(0);
  });

  it('decays only after the delay', async () => {
    const { PostureSystem } = await import('../src/combat/PostureSystem');
    const p = new PostureSystem(100, 1, 50, 1);
    p.add(50);
    p.update(0.5);
    expect(p.posture).toBe(50);
    p.update(0.4);
    expect(p.posture).toBe(50);
    p.update(0.3); // crosses delay, decays 0.2 * 50 = 10
    expect(p.posture).toBeLessThan(50);
    expect(p.posture).toBeGreaterThan(0);
  });
});
