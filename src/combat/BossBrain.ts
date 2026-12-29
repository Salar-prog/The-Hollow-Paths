/**
 * Deterministic boss controller (Sada, the Last Guardian).
 *
 * Two phases:
 *  - Phase 1: three-part rhythm — measured slash, delayed heavy, thrust (unblockable, dodge it).
 *  - Phase 2: adds bell resonance + tighter combinations, faster cooldowns.
 *
 * The controller is a pure decision engine: it emits START_MOVE intents which
 * the BossController in the game layer executes against the CombatantCore.
 * Attack selection is a fixed cycle, so the fight is deterministic and
 * learnable (and testable).
 */

export type BossPhase = 1 | 2;

export interface BossAttackPattern {
  /** Attack ids from CombatConfig BOSS.attacks, executed in order. */
  moves: readonly string[];
  /** Pause after the last move before the next pattern may begin. */
  cooldown: number;
  /** Pause between moves inside the pattern. */
  link: number;
}

export const BOSS_PHASE_1_PATTERN: readonly BossAttackPattern[] = [
  { moves: ['slash', 'delayedHeavy', 'thrust'], cooldown: 1.05, link: 0.3 },
  { moves: ['slash', 'slash'], cooldown: 0.8, link: 0.28 },
  { moves: ['delayedHeavy'], cooldown: 0.7, link: 0.25 },
  { moves: ['thrust'], cooldown: 0.85, link: 0.25 },
];

export const BOSS_PHASE_2_PATTERN: readonly BossAttackPattern[] = [
  { moves: ['slash', 'slash'], cooldown: 0.55, link: 0.2 },
  { moves: ['bellWave'], cooldown: 0.7, link: 0.2 },
  { moves: ['doubleCut', 'slash'], cooldown: 0.55, link: 0.2 },
  { moves: ['delayedHeavy', 'thrust'], cooldown: 0.6, link: 0.22 },
  { moves: ['leapingCut', 'slash'], cooldown: 0.55, link: 0.2 },
  { moves: ['thrust'], cooldown: 0.5, link: 0.2 },
];

export const PHASE_2_HEALTH_FRACTION = 0.5;

export interface BossIntent {
  kind: 'IDLE' | 'WALK' | 'START_MOVE' | 'WAIT';
  moveX: number;
  moveZ: number;
  facing: 1 | -1 | null;
  moveId: string | null;
  /** Fires once on the frame the boss transitions to phase 2. */
  justEnteredPhase2: boolean;
}

export interface BossContext {
  dt: number;
  bossX: number;
  bossZ: number;
  playerX: number;
  playerZ: number;
  healthFraction: number;
  /** True when the combat core is idle and free to accept a new attack. */
  canAttack: boolean;
  attackPhase: 'windup' | 'active' | 'recovery' | 'idle';
  postureBroken: boolean;
  /** Distance desired for melee engagement. */
  preferredRange: number;
}

export class BossBrain {
  phase: BossPhase = 1;
  private queue: string[] = [];
  private gap = 0;
  private cooldown = 1.3;
  private patternIndex = 0;
  private phase2Announced = false;

  get currentPattern(): BossAttackPattern {
    const table = this.phase === 1 ? BOSS_PHASE_1_PATTERN : BOSS_PHASE_2_PATTERN;
    return table[this.patternIndex % table.length]!;
  }

  get nextPhaseOnePattern(): BossAttackPattern {
    return BOSS_PHASE_1_PATTERN[this.patternIndex % BOSS_PHASE_1_PATTERN.length]!;
  }

  reset(): void {
    this.phase = 1;
    this.queue = [];
    this.gap = 0;
    this.cooldown = 1.3;
    this.patternIndex = 0;
    this.phase2Announced = false;
  }

  update(ctx: BossContext): BossIntent {
    const intent: BossIntent = {
      kind: 'IDLE',
      moveX: 0,
      moveZ: 0,
      facing: null,
      moveId: null,
      justEnteredPhase2: false,
    };

    // Phase transition is deterministic: at half health.
    if (this.phase === 1 && ctx.healthFraction <= PHASE_2_HEALTH_FRACTION) {
      this.phase = 2;
      if (!this.phase2Announced) {
        this.phase2Announced = true;
        intent.justEnteredPhase2 = true;
      }
      // Cancel the current string of moves; take a breath before phase 2 opens.
      this.queue = [];
      this.gap = 0;
      this.cooldown = 0.85;
      this.patternIndex = 0;
    }

    const dx = ctx.playerX - ctx.bossX;
    const dz = ctx.playerZ - ctx.bossZ;
    const facePlayer: 1 | -1 = dx >= 0 ? 1 : -1;
    const distX = Math.abs(dx);

    if (ctx.postureBroken) {
      this.queue = [];
      return intent;
    }

    // Mid-swig: let the combat core drive, keep facing the player.
    if (ctx.attackPhase === 'windup' || ctx.attackPhase === 'active' || ctx.attackPhase === 'recovery') {
      intent.kind = 'WAIT';
      intent.facing = facePlayer;
      return intent;
    }

    this.cooldown = Math.max(0, this.cooldown - ctx.dt);
    this.gap = Math.max(0, this.gap - ctx.dt);

    // Continue an in-progress string of moves.
    if (this.queue.length > 0) {
      if (this.gap <= 0 && ctx.canAttack) {
        const moveId = this.queue.shift()!;
        intent.kind = 'START_MOVE';
        intent.moveId = moveId;
        intent.facing = facePlayer;
        return intent;
      }
      intent.kind = 'WAIT';
      intent.facing = facePlayer;
      return intent;
    }

    // Reposition to a preferred range and align in depth.
    const preferred = ctx.preferredRange;
    if (distX > preferred + 0.55) {
      intent.kind = 'WALK';
      intent.moveX = dx >= 0 ? 1 : -1;
      intent.moveZ = clampUnit(dz * 1.6);
      intent.facing = facePlayer;
      return intent;
    }
    if (distX < preferred - 0.8) {
      intent.kind = 'WALK';
      intent.moveX = dx >= 0 ? -1 : 1;
      intent.moveZ = clampUnit(-dz * 1.2);
      intent.facing = facePlayer;
      return intent;
    }
    if (Math.abs(dz) > 0.5) {
      intent.kind = 'WALK';
      intent.moveX = 0;
      intent.moveZ = dz >= 0 ? 1 : -1;
      intent.facing = facePlayer;
      return intent;
    }

    // In range: open the next pattern when the cooldown allows.
    if (this.cooldown <= 0 && ctx.canAttack) {
      const pattern = this.currentPattern;
      const table = this.phase === 1 ? BOSS_PHASE_1_PATTERN : BOSS_PHASE_2_PATTERN;
      this.queue = pattern.moves.slice(1);
      this.cooldown = pattern.cooldown;
      this.gap = pattern.link;
      this.patternIndex = (this.patternIndex + 1) % table.length;
      const moveId = pattern.moves[0]!;
      intent.kind = 'START_MOVE';
      intent.moveId = moveId;
      intent.facing = facePlayer;
      return intent;
    }

    intent.facing = facePlayer;
    return intent;
  }
}

function clampUnit(v: number): number {
  return Math.max(-1, Math.min(1, v));
}
