/**
 * Pure player controller: takes input state + current world snapshot and
 * returns the player's next state. No rendering, so it is unit-testable.
 *
 * Movement is coupled to the combat core's stun / dodge / attack impulses;
 * the caller (Game) handles collisions via Motion.stepMover and feeds back
 * the resolved position.
 */

import { CombatantCore, makeCombatant, type CombatEvent } from '../combat/CombatCore';
import { PLAYER, PLAYER_ATTACKS, TIMINGS, type AttackDef } from '../combat/CombatConfig';

export type PlayerActionState =
  | 'FREE'
  | 'ATTACK'
  | 'PARRY'
  | 'GUARD'
  | 'DODGE'
  | 'HITSTUN'
  | 'STAGGERED'
  | 'DEAD'
  | 'INTERACT'
  | 'FINISHER';

export interface PlayerState {
  core: CombatantCore;
  action: PlayerActionState;
  /** Index in the quick combo 0..2 while ATTACK with a quick attack. */
  comboIndex: number;
  comboQueued: boolean;
  /** The pending next quick attack is allowed after current recovery ends. */
  comboTimer: number;
  /** Time since the last quick attack started, to gate combo chaining. */
  attackTime: number;
  /** Cooldowns. */
  dodgeCooldown: number;
  parryCooldown: number;
  /** Finisher / interaction lock timer. */
  lockTimer: number;
  /** Stealth-kill in progress timer. */
  finisherTarget: string | null;
  /** Direction marked by the dodge (x, z). */
  dodgeDirX: number;
  dodgeDirZ: number;
  /** Facing. */
  facing: 1 | -1;
  /** Stamina-like prevention of spamming: last action time. */
  actionLock: number;
  /** Whether the player is currently queued for a buffered quick attack. */
  bufferedNext: boolean;
  /** Time since parry was pressed — feeds "perfect" timing checks. */
  lastParryAge: number;
  /** Number of quick attacks landed in the current chain. */
  chainLength: number;
}

export function createPlayerState(): PlayerState {
  const core = makeCombatant(
    'ren',
    PLAYER.maxHealth,
    PLAYER.maxPosture,
    PLAYER.postureDecayDelay,
    PLAYER.postureDecayRate,
    TIMINGS.staggerPlayer,
    { parryWindow: TIMINGS.parryWindow, perfectWindow: 0.1 },
  );
  return {
    core,
    action: 'FREE',
    comboIndex: 0,
    comboQueued: false,
    comboTimer: 0,
    attackTime: 0,
    dodgeCooldown: 0,
    parryCooldown: 0,
    lockTimer: 0,
    finisherTarget: null,
    dodgeDirX: 0,
    dodgeDirZ: 0,
    facing: 1,
    actionLock: 0,
    bufferedNext: false,
    lastParryAge: 999,
    chainLength: 0,
  };
}

export interface PlayerInputs {
  moveX: number;
  moveZ: number;
  run: boolean;
  crouch: boolean;
  /** Buffered / just-pressed actions this frame. */
  quickAttack: boolean;
  heavyAttack: boolean;
  parryPress: boolean;
  parryHeld: boolean;
  dodge: boolean;
  jump: boolean;
  interact: boolean;
}

export interface PlayerFramePlan {
  /** Horizontal movement scale from the controller (0 during attacks/locks). */
  speedScale: number;
  /** Impulse to apply to velocity this frame (x, z). */
  impulseX: number;
  impulseZ: number;
  /** Forced facing override, if any. */
  facing: 1 | -1 | null;
  /** Start an attack with this def on the combat core now (if not already active). */
  startAttack: AttackDef | null;
  /** Begin parry window. */
  beginParry: boolean;
  /** Begin guard (held). */
  beginGuard: boolean;
  /** Begin dodge in the given direction. */
  beginDodge: { x: number; z: number } | null;
  /** Trigger the flashlight... (unused) */
  events: string[];
  /** Request the game to perform a finisher/takedown/interact on the target. */
  requestFinisher: boolean;
  requestInteract: boolean;
  /** Whether a jump was allowed this frame. */
  jumpAllowed: boolean;
}

const QUICK_SEQUENCE: AttackDef[] = [PLAYER_ATTACKS.quick1!, PLAYER_ATTACKS.quick2!, PLAYER_ATTACKS.quick3!];

export class PlayerController {
  state: PlayerState;

  constructor() {
    this.state = createPlayerState();
  }

  reset(): void {
    this.state = createPlayerState();
  }

  resetAt(x: number, facing: 1 | -1 = 1): void {
    this.state = createPlayerState();
    this.state.facing = facing;
    void x;
  }

  get isFree(): boolean {
    return this.state.action === 'FREE';
  }

  get facing(): 1 | -1 {
    return this.state.facing;
  }

  /**
   * Advance the controller by dt with the given input snapshot. Returns the
   * frame plan for the game layer to execute (motion, combat core, effects).
   */
  update(dt: number, input: PlayerInputs, parryAssist: boolean, combatLocked = false, airborne = false): PlayerFramePlan {
    const s = this.state;
    const core = s.core;
    const plan: PlayerFramePlan = {
      speedScale: 1,
      impulseX: 0,
      impulseZ: 0,
      facing: null,
      startAttack: null,
      beginParry: false,
      beginGuard: false,
      beginDodge: null,
      events: [],
      requestFinisher: false,
      requestInteract: false,
      jumpAllowed: false,
    };

    s.dodgeCooldown = Math.max(0, s.dodgeCooldown - dt);
    s.parryCooldown = Math.max(0, s.parryCooldown - dt);
    s.lockTimer = Math.max(0, s.lockTimer - dt);
    s.actionLock = Math.max(0, s.actionLock - dt);
    s.lastParryAge += dt;

    // Advance the combat core timers (attack phases, parry, guard, i-frames, posture).
    core.update(dt);
    if (core.dead) {
      s.action = 'DEAD';
      return plan;
    }
    if (core.posture.isBroken) {
      s.action = 'STAGGERED';
      core.cancelAttack();
    }
    if (core.parryWindow > 0) s.lastParryAge = 0;

    // --- Action state resolution ---
    const attacking = core.isAttacking;
    if (s.action === 'STAGGERED' && !core.posture.isBroken) {
      s.action = 'FREE';
    }
    if (core.hitstun > 0) {
      s.action = 'HITSTUN';
    } else if (s.action === 'HITSTUN') {
      s.action = 'FREE';
    }

    // An active attack keeps the ATTACK action until the core returns to idle.
    if (attacking) {
      s.action = 'ATTACK';
      s.attackTime += dt;
    } else if (s.action === 'ATTACK') {
      // Attack just ended.
      s.action = 'FREE';
      // Combo queue: if the player buffered the next quick attack, start it now.
      if (s.comboQueued && s.comboIndex < QUICK_SEQUENCE.length - 1 && s.comboTimer > 0) {
        // handled below by consuming the queued input
      } else {
        s.comboQueued = false;
        s.comboIndex = 0;
        s.comboTimer = 0;
      }
    }

    // --- Locks: finisher/interact/dead/stagger/hitstun ---
    if (s.action === 'DEAD' || s.action === 'STAGGERED' || s.action === 'HITSTUN' || s.action === 'FINISHER') {
      if (s.lockTimer <= 0 && s.action === 'FINISHER') s.action = 'FREE';
      return plan;
    }
    if (combatLocked) {
      // During dialogue / memories / finisher lock, movement input is ignored.
      plan.speedScale = 0;
      plan.facing = s.facing;
      return plan;
    }

    // --- Parry / guard ---
    if (s.action !== 'ATTACK' && s.action !== 'DODGE') {
      if (input.parryPress && s.parryCooldown <= 0) {
        const window = parryAssist ? TIMINGS.parryAssistWindow : TIMINGS.parryWindow;
        core.beginParry(window);
        s.parryCooldown = 0.3;
        s.lastParryAge = 0;
        s.action = 'PARRY';
        plan.beginParry = true;
        plan.events.push('parryStart');
      } else if (input.parryHeld && core.parryTimer <= 0) {
        core.beginGuard(0.07);
        s.action = 'GUARD';
        plan.beginGuard = true;
      } else if (s.action === 'PARRY' && core.parryTimer <= 0) {
        s.action = input.parryHeld ? 'GUARD' : 'FREE';
      }
    }

    // --- Dodge ---
    if (input.dodge && s.dodgeCooldown <= 0 && !attacking && core.hitstun <= 0) {
      const dirX = input.moveX;
      const dirZ = input.moveZ;
      let dx = dirX;
      let dz = dirZ;
      if (Math.abs(dx) < 0.1 && Math.abs(dz) < 0.1) dx = s.facing;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      core.beginDodge(TIMINGS.dodgeIFrames);
      s.dodgeDirX = dx;
      s.dodgeDirZ = dz;
      s.action = 'DODGE';
      s.dodgeCooldown = TIMINGS.dodgeDuration + 0.14;
      plan.beginDodge = { x: dx, z: dz };
      plan.events.push('dodge');
      return plan;
    }

    if (s.action === 'DODGE') {
      if (core.dodgeTimer > 0) {
        // Dash movement impulse applied every frame of the dodge.
        plan.impulseX = s.dodgeDirX * PLAYER.dodgeSpeed;
        plan.impulseZ = s.dodgeDirZ * PLAYER.dodgeSpeed * 0.55;
        plan.speedScale = 0;
        return plan;
      }
      s.action = 'FREE';
    }

    // --- Attacks ---
    if (input.heavyAttack && !attacking && core.hitstun <= 0) {
      const heavy = PLAYER_ATTACKS.heavy!;
      if (core.tryStartAttack(heavy)) {
        s.action = 'ATTACK';
        s.attackTime = 0;
        s.comboIndex = 0;
        s.comboQueued = false;
        s.comboTimer = 0;
        s.chainLength = 0;
        plan.startAttack = heavy;
        plan.events.push('heavyStart');
        plan.facing = s.facing;
        return plan;
      }
    }
    if (input.quickAttack) {
      if (!attacking) {
        const idx = s.comboTimer > 0 ? s.comboIndex : 0;
        const next = QUICK_SEQUENCE[Math.min(idx, QUICK_SEQUENCE.length - 1)]!;
        if (core.tryStartAttack(next)) {
          s.action = 'ATTACK';
          s.attackTime = 0;
          s.comboIndex = idx;
          s.chainLength = idx + 1;
          s.comboQueued = false;
          plan.startAttack = next;
          plan.events.push('quickStart');
          plan.facing = s.facing;
          return plan;
        }
      } else if (core.attack.phase === 'recovery' && core.attack.def?.comboWindow && core.attack.def.comboWindow > 0) {
        // Queue the next quick attack: starts as soon as the core goes idle.
        s.comboQueued = true;
        plan.events.push('comboQueued');
      } else if (core.attack.phase === 'windup' || core.attack.phase === 'active') {
        // Late input inside windup/active is buffered for the recovery window.
        if (core.attack.def?.comboWindow && core.attack.def.comboWindow > 0) s.comboQueued = true;
      }
    }

    // Chain: when a quick attack finishes, the queued next one starts.
    if (!attacking && s.comboQueued && s.comboTimer > 0 && s.comboIndex < QUICK_SEQUENCE.length - 1) {
      const nextIdx = s.comboIndex + 1;
      const nextDef = QUICK_SEQUENCE[nextIdx]!;
      if (core.tryStartAttack(nextDef)) {
        s.action = 'ATTACK';
        s.attackTime = 0;
        s.comboIndex = nextIdx;
        s.chainLength = nextIdx + 1;
        s.comboQueued = false;
        plan.startAttack = nextDef;
        plan.events.push('quickStart');
        plan.facing = s.facing;
        return plan;
      }
    }
    // Refresh / expire the combo window.
    if (attacking && core.attack.def?.comboWindow) {
      s.comboTimer = core.attack.def.comboWindow + (core.attack.phase === 'recovery' ? core.attack.time : 0);
    } else if (!attacking) {
      s.comboTimer = Math.max(0, s.comboTimer - dt);
      if (s.comboTimer <= 0) {
        s.comboIndex = 0;
        s.chainLength = 0;
        s.comboQueued = false;
      }
    }

    // During an attack, the character is committed: no movement, turn to facing.
    if (attacking) {
      plan.speedScale = 0;
      plan.facing = s.facing;
      if (core.attack.phase === 'windup') {
        plan.impulseX = s.facing * (core.attack.def?.forwardImpulse ?? 0) * 2.6;
      }
      return plan;
    }

    // --- Jump ---
    if (input.jump && !airborne) {
      plan.jumpAllowed = true;
    }

    // --- Interact / finisher ---
    if (input.interact) {
      if (s.action === 'FREE') {
        plan.requestInteract = true;
        plan.requestFinisher = true;
      }
    }

    // Face movement direction when free (classic action game feel).
    if (Math.abs(input.moveX) > 0.15) {
      const newFace: 1 | -1 = input.moveX > 0 ? 1 : -1;
      if (newFace !== s.facing) {
        s.facing = newFace;
        plan.events.push('turn');
      }
    }
    plan.facing = s.facing;

    // Crouching slows speed via Motion config; movement scale stays 1.
    plan.speedScale = 1;
    return plan;
  }

  /** Move the player's facing explicitly (e.g. toward an enemy when attacking). */
  face(dir: 1 | -1): void {
    this.state.facing = dir;
  }

  /** Called by the game when an enemy's swing connects (via CombatantCore). */
  onDamaged(event: CombatEvent): void {
    const s = this.state;
    if (event.kind === 'hit' || event.kind === 'blocked') {
      s.comboQueued = false;
      if (s.core.hitstun > 0) s.action = 'HITSTUN';
    }
  }

  onDeath(): void {
    this.state.action = 'DEAD';
  }

  heal(): void {
    this.state.core.healFull();
    this.state.action = 'FREE';
    this.state.comboIndex = 0;
    this.state.comboQueued = false;
    this.state.comboTimer = 0;
    this.state.attackTime = 0;
    this.state.dodgeCooldown = 0;
    this.state.parryCooldown = 0;
    this.state.lockTimer = 0;
  }
}
