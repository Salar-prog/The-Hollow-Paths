import { describe, expect, it } from 'vitest';
import { BossBrain, BOSS_PHASE_1_PATTERN, BOSS_PHASE_2_PATTERN, type BossContext } from '../src/combat/BossBrain';
import { EchoPuzzle, SHRINE_SOLUTION } from '../src/story/EchoPuzzle';

function bossCtx(over: Partial<BossContext> = {}): BossContext {
  return {
    dt: 1 / 60,
    bossX: 0,
    bossZ: 0,
    playerX: 2.0,
    playerZ: 0,
    healthFraction: 1,
    canAttack: true,
    attackPhase: 'idle',
    postureBroken: false,
    preferredRange: 2.1,
    ...over,
  };
}

/** Drive the brain as a real fight would: execute each START_MOVE through windup/active/recovery. */
function fight(brain: BossBrain, over: Partial<BossContext>, seconds: number): string[] {
  const moves: string[] = [];
  let current: string | null = null;
  let phaseTime = 0;
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    let attackPhase: BossContext['attackPhase'] = 'idle';
    if (current) {
      phaseTime += 1 / 60;
      attackPhase = phaseTime < 0.5 ? 'windup' : phaseTime < 0.6 ? 'active' : phaseTime < 1.0 ? 'recovery' : 'idle';
      if (attackPhase === 'idle') current = null;
    }
    const intent = brain.update(bossCtx({ ...over, attackPhase, canAttack: current === null && attackPhase === 'idle' }));
    if (intent.kind === 'START_MOVE' && intent.moveId) {
      moves.push(intent.moveId);
      current = intent.moveId;
      phaseTime = 0;
    }
  }
  return moves;
}

describe('boss brain', () => {
  it('phase 1 opens with the measured slash -> delayed heavy -> thrust rhythm', () => {
    const b = new BossBrain();
    const moves = fight(b, {}, 6);
    expect(moves.slice(0, 3)).toEqual(['slash', 'delayedHeavy', 'thrust']);
  });

  it('waits out the cooldown between patterns instead of chaining endlessly', () => {
    const b = new BossBrain();
    // Let the opening cooldown elapse -> one START_MOVE.
    let intent = b.update(bossCtx({ dt: 1.5 }));
    expect(intent.kind).toBe('START_MOVE');
    expect(intent.moveId).toBe('slash');
    // Immediately asking again must NOT start another move (queue gap + cooldown).
    intent = b.update(bossCtx());
    expect(intent.kind).toBe('WAIT');
    expect(intent.moveId).toBeNull();
  });

  it('transitions to phase 2 at half health, exactly once, and announces it', () => {
    const b = new BossBrain();
    expect(b.phase).toBe(1);
    let announced = 0;
    for (let i = 0; i < 10; i++) {
      const intent = b.update(bossCtx({ healthFraction: 0.49 }));
      if (intent.justEnteredPhase2) announced++;
    }
    expect(b.phase).toBe(2);
    expect(announced).toBe(1);
  });

  it('phase 2 patterns include the bell resonance attack', () => {
    const all = BOSS_PHASE_2_PATTERN.flatMap((p) => p.moves);
    expect(all).toContain('bellWave');
    expect(BOSS_PHASE_1_PATTERN.flatMap((p) => p.moves)).not.toContain('bellWave');
    const b = new BossBrain();
    const moves = fight(b, { healthFraction: 0.4 }, 14);
    expect(moves).toContain('bellWave');
  });

  it('never attacks while posture broken or mid-attack', () => {
    const b = new BossBrain();
    for (let i = 0; i < 300; i++) {
      const intent = b.update(bossCtx({ postureBroken: true }));
      expect(intent.kind).toBe('IDLE');
    }
    const b2 = new BossBrain();
    for (let i = 0; i < 300; i++) {
      const intent = b2.update(bossCtx({ attackPhase: 'windup' }));
      expect(intent.kind).toBe('WAIT');
    }
  });

  it('walks toward the player when out of range and never starts a move from afar', () => {
    const b = new BossBrain();
    for (let i = 0; i < 120; i++) {
      const intent = b.update(bossCtx({ playerX: 9 }));
      expect(intent.kind).toBe('WALK');
      expect(intent.moveX).toBe(1);
    }
  });
});

describe('shrine echo puzzle', () => {
  it('advances on the right sequence and solves', () => {
    const p = new EchoPuzzle(SHRINE_SOLUTION);
    expect(p.ring('reed')).toBe('correct');
    expect(p.ring('deep')).toBe('correct');
    expect(p.ring('crane')).toBe('solved');
    expect(p.solved).toBe(true);
    expect(p.ring('reed')).toBe('ignored');
  });

  it('resets progress on a wrong bell', () => {
    const p = new EchoPuzzle(SHRINE_SOLUTION);
    p.ring('reed');
    expect(p.progress).toBe(1);
    expect(p.ring('crane')).toBe('wrong');
    expect(p.progress).toBe(0);
    expect(p.solved).toBe(false);
  });

  it('works with a generic solution', () => {
    const p = new EchoPuzzle(['a', 'b']);
    expect(p.expected).toBe('a');
    expect(p.ring('a')).toBe('correct');
    expect(p.expected).toBe('b');
    expect(p.ring('b')).toBe('solved');
  });
});
