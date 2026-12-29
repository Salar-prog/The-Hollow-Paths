/**
 * Central tuning module. Every combat and movement value lives here so a
 * playtest tweak touches one file.
 */

export interface AttackDef {
  id: string;
  windup: number;
  active: number;
  recovery: number;
  damage: number;
  postureDamage: number;
  range: number;
  depthTolerance: number;
  yTolerance: number;
  forwardImpulse: number;
  comboWindow: number;
  canDeflect: boolean;
  unblockable: boolean;
  heavy: boolean;
  cue: string;
  trail: 'slash' | 'heavy' | 'thrust' | 'bell';
}

export interface Timings {
  parryWindow: number;
  parryAssistWindow: number;
  inputBuffer: number;
  dodgeDuration: number;
  dodgeIFrames: number;
  hitstun: number;
  staggerPlayer: number;
  knockbackSmall: number;
  knockbackLarge: number;
}

export const TIMINGS: Timings = {
  parryWindow: 0.2,
  parryAssistWindow: 0.3,
  inputBuffer: 0.19,
  dodgeDuration: 0.35,
  dodgeIFrames: 0.24,
  hitstun: 0.32,
  staggerPlayer: 1.25,
  knockbackSmall: 2.2,
  knockbackLarge: 4.2,
};

export const PLAYER = {
  maxHealth: 100,
  maxPosture: 100,
  postureDecayDelay: 1.4,
  postureDecayRate: 26,
  healthRegenAfterNoDamage: 0,
  walkSpeed: 4.3,
  runSpeed: 6.4,
  crouchSpeed: 2.1,
  acceleration: 46,
  airAcceleration: 22,
  jumpVelocity: 8.6,
  gravity: -24,
  dodgeSpeed: 11.5,
  invulnAfterHit: 0.55,
  radius: 0.42,
  height: 1.82,
  stepUp: 0.55,
  turnsFast: true,
} as const;

export const PLAYER_ATTACKS: Record<string, AttackDef> = {
  quick1: {
    id: 'quick1', windup: 0.09, active: 0.09, recovery: 0.17, damage: 9, postureDamage: 11,
    range: 1.85, depthTolerance: 0.85, yTolerance: 1.35, forwardImpulse: 2.4,
    comboWindow: 0.34, canDeflect: true, unblockable: false, heavy: false, cue: 'swingLight', trail: 'slash',
  },
  quick2: {
    id: 'quick2', windup: 0.08, active: 0.09, recovery: 0.16, damage: 10, postureDamage: 13,
    range: 1.85, depthTolerance: 0.85, yTolerance: 1.35, forwardImpulse: 2.8,
    comboWindow: 0.34, canDeflect: true, unblockable: false, heavy: false, cue: 'swingLight', trail: 'slash',
  },
  quick3: {
    id: 'quick3', windup: 0.1, active: 0.1, recovery: 0.26, damage: 13, postureDamage: 18,
    range: 1.95, depthTolerance: 0.9, yTolerance: 1.4, forwardImpulse: 3.4,
    comboWindow: 0, canDeflect: true, unblockable: false, heavy: false, cue: 'swingLight', trail: 'slash',
  },
  heavy: {
    id: 'heavy', windup: 0.32, active: 0.11, recovery: 0.42, damage: 21, postureDamage: 34,
    range: 2.0, depthTolerance: 0.9, yTolerance: 1.45, forwardImpulse: 3.0,
    comboWindow: 0, canDeflect: true, unblockable: false, heavy: true, cue: 'swingHeavy', trail: 'heavy',
  },
};

export type EnemyRole = 'wayfinder' | 'iron' | 'lookout';
export type BossMoveId = 'slash' | 'delayedHeavy' | 'thrust' | 'doubleCut' | 'bellWave' | 'leapingCut';

export const ENEMY_PROFILES: Record<EnemyRole, {
  maxHealth: number;
  maxPosture: number;
  postureDecayDelay: number;
  postureDecayRate: number;
  staggerWindow: number;
  walkSpeed: number;
  strafeSpeed: number;
  approachSpeed: number;
  damageTakenMultiplier: number;
  attacks: AttackDef[];
  attackCooldown: [number, number];
  awareness: number;
  viewDistance: number;
}> = {
  wayfinder: {
    maxHealth: 52,
    maxPosture: 62,
    postureDecayDelay: 2.2,
    postureDecayRate: 12,
    staggerWindow: 1.9,
    walkSpeed: 1.9,
    strafeSpeed: 1.5,
    approachSpeed: 3.1,
    damageTakenMultiplier: 1,
    attackCooldown: [0.7, 1.4],
    awareness: 1,
    viewDistance: 9.5,
    attacks: [
      {
        id: 'wfSlash', windup: 0.52, active: 0.1, recovery: 0.42, damage: 11, postureDamage: 16,
        range: 1.85, depthTolerance: 0.85, yTolerance: 1.35, forwardImpulse: 0,
        comboWindow: 0, canDeflect: true, unblockable: false, heavy: false, cue: 'enemySwing', trail: 'slash',
      },
      {
        id: 'wfSlash2', windup: 0.48, active: 0.1, recovery: 0.38, damage: 12, postureDamage: 18,
        range: 1.85, depthTolerance: 0.85, yTolerance: 1.35, forwardImpulse: 0,
        comboWindow: 0, canDeflect: true, unblockable: false, heavy: false, cue: 'enemySwing', trail: 'slash',
      },
    ],
  },
  iron: {
    maxHealth: 88,
    maxPosture: 118,
    postureDecayDelay: 2.6,
    postureDecayRate: 10,
    staggerWindow: 2.2,
    walkSpeed: 1.3,
    strafeSpeed: 1.0,
    approachSpeed: 2.4,
    damageTakenMultiplier: 0.95,
    attackCooldown: [1.2, 2.0],
    awareness: 0.95,
    viewDistance: 8.5,
    attacks: [
      {
        id: 'igChop', windup: 0.68, active: 0.12, recovery: 0.55, damage: 16, postureDamage: 24,
        range: 2.0, depthTolerance: 0.9, yTolerance: 1.45, forwardImpulse: 0,
        comboWindow: 0, canDeflect: true, unblockable: false, heavy: false, cue: 'enemySwing', trail: 'heavy',
      },
      {
        id: 'igGuardBreak', windup: 0.78, active: 0.13, recovery: 0.7, damage: 24, postureDamage: 36,
        range: 2.1, depthTolerance: 0.95, yTolerance: 1.5, forwardImpulse: 0,
        comboWindow: 0, canDeflect: true, unblockable: false, heavy: true, cue: 'enemySwingHeavy', trail: 'heavy',
      },
    ],
  },
  lookout: {
    maxHealth: 40,
    maxPosture: 48,
    postureDecayDelay: 2.4,
    postureDecayRate: 12,
    staggerWindow: 1.8,
    walkSpeed: 1.6,
    strafeSpeed: 1.3,
    approachSpeed: 2.7,
    damageTakenMultiplier: 1,
    attackCooldown: [1.1, 1.8],
    awareness: 1.25,
    viewDistance: 12,
    attacks: [
      {
        id: 'lkSignal', windup: 0.55, active: 0.1, recovery: 0.5, damage: 12, postureDamage: 12,
        range: 2.2, depthTolerance: 1.0, yTolerance: 1.45, forwardImpulse: 0,
        comboWindow: 0, canDeflect: true, unblockable: false, heavy: false, cue: 'signalThrow', trail: 'thrust',
      },
      {
        id: 'lkStab', windup: 0.5, active: 0.1, recovery: 0.45, damage: 13, postureDamage: 16,
        range: 1.9, depthTolerance: 0.85, yTolerance: 1.35, forwardImpulse: 0,
        comboWindow: 0, canDeflect: true, unblockable: false, heavy: false, cue: 'enemySwing', trail: 'thrust',
      },
    ],
  },
};

export const BOSS = {
  maxHealth: 230,
  maxPosture: 150,
  postureDecayDelay: 2.0,
  postureDecayRate: 13,
  staggerWindow: 1.6,
  phase2Posture: 195,
  walkSpeed: 1.7,
  approachSpeed: 3.2,
  minSpacing: 2.3,
  attacks: {
    slash: {
      id: 'slash', windup: 0.5, active: 0.1, recovery: 0.4, damage: 13, postureDamage: 20,
      range: 2.0, depthTolerance: 0.9, yTolerance: 1.4, forwardImpulse: 0,
      comboWindow: 0, canDeflect: true, unblockable: false, heavy: false, cue: 'bossSwing', trail: 'slash',
    },
    delayedHeavy: {
      id: 'delayedHeavy', windup: 0.82, active: 0.12, recovery: 0.5, damage: 21, postureDamage: 34,
      range: 2.15, depthTolerance: 0.95, yTolerance: 1.5, forwardImpulse: 0,
      comboWindow: 0, canDeflect: true, unblockable: false, heavy: true, cue: 'bossSwingHeavy', trail: 'heavy',
    },
    thrust: {
      id: 'thrust', windup: 0.62, active: 0.12, recovery: 0.48, damage: 22, postureDamage: 30,
      range: 2.6, depthTolerance: 0.9, yTolerance: 1.4, forwardImpulse: 1.6,
      comboWindow: 0, canDeflect: false, unblockable: true, heavy: false, cue: 'bossThrust', trail: 'thrust',
    },
    doubleCut: {
      id: 'doubleCut', windup: 0.46, active: 0.2, recovery: 0.44, damage: 15, postureDamage: 30,
      range: 2.0, depthTolerance: 0.9, yTolerance: 1.4, forwardImpulse: 0,
      comboWindow: 0, canDeflect: true, unblockable: false, heavy: false, cue: 'bossSwing', trail: 'slash',
    },
    bellWave: {
      id: 'bellWave', windup: 0.72, active: 0.5, recovery: 0.66, damage: 18, postureDamage: 26,
      range: 5.2, depthTolerance: 3.2, yTolerance: 1.8, forwardImpulse: 0,
      comboWindow: 0, canDeflect: true, unblockable: false, heavy: false, cue: 'bellWave', trail: 'bell',
    },
    leapingCut: {
      id: 'leapingCut', windup: 0.6, active: 0.14, recovery: 0.5, damage: 20, postureDamage: 28,
      range: 2.3, depthTolerance: 1.0, yTolerance: 2.0, forwardImpulse: 1.8,
      comboWindow: 0, canDeflect: true, unblockable: false, heavy: true, cue: 'bossSwingHeavy', trail: 'heavy',
    },
  } as Record<BossMoveId, AttackDef>,
};
