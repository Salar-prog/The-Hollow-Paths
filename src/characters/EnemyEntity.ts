/**
 * EnemyEntity: bridges EnemyBrain (decision) + CombatantCore (attack timing)
 * to the rendered character rig. The Game resolves hits; this class moves
 * the body and animates it.
 */

import * as THREE from 'three';
import { buildCharacter, type CharacterRig } from './CharacterModel';
import { CharacterAnimator, animActionForAttack, type AnimAction } from './CharacterAnimator';
import { EnemyBrain, type BrainIntent, type AIState, type PatrolPoint } from '../ai/EnemyBrain';
import { CombatantCore, makeCombatant } from '../combat/CombatCore';
import { ENEMY_PROFILES, BOSS, type EnemyRole, type AttackDef } from '../combat/CombatConfig';
import { createMover, stepMover, type MoverState, type MoveConfig, type Solid, type WorldBounds } from '../world/Motion';
import type { Rect2 } from '../ai/Perception';
import { audio } from '../audio/AudioManager';

export interface EnemyFrameEvents {
  alerted: boolean;
  signalRaised: boolean;
  attackStarted: AttackDef | null;
  justEnteredPhase2?: boolean;
}

export class EnemyEntity {
  /** Set by Game each frame from settings (1 = normal, 0.88 = Keen). */
  windupScale = 1;
  readonly id: string;
  readonly role: EnemyRole;
  readonly rig: CharacterRig;
  readonly animator: CharacterAnimator;
  readonly brain: EnemyBrain | null;
  readonly core: CombatantCore;
  readonly mover: MoverState;
  readonly moveCfg: MoveConfig;
  private sword3D: THREE.Group | null = null;
  private worldTime = 0;
  private deathTimer = 0;

  constructor(
    id: string,
    role: EnemyRole,
    x: number,
    z: number,
    facing: 1 | -1,
    patrol: PatrolPoint[],
    seed: number,
    opts?: { elite?: boolean; boss?: boolean },
  ) {
    this.id = id;
    this.role = role;
    this.rig = buildCharacter(opts?.boss ? 'sada' : role === 'iron' ? 'iron' : role === 'lookout' ? 'lookout' : 'wayfinder');
    this.rig.root.rotation.y = -0.2;
    this.animator = new CharacterAnimator(this.rig);

    if (opts?.boss) {
      this.core = makeCombatant(id, BOSS.maxHealth, BOSS.maxPosture, BOSS.postureDecayDelay, BOSS.postureDecayRate, BOSS.staggerWindow, {
        parryWindow: 0.2,
        perfectWindow: 0.1,
        postureTakenMultiplier: 1,
      });
      this.brain = null;
    } else {
      const profile = ENEMY_PROFILES[role];
      const eliteMul = opts?.elite ? 1.25 : 1;
      this.core = makeCombatant(
        id,
        Math.round(profile.maxHealth * eliteMul),
        Math.round(profile.maxPosture * eliteMul),
        profile.postureDecayDelay,
        profile.postureDecayRate,
        profile.staggerWindow,
        { postureTakenMultiplier: role === 'iron' ? 0.88 : 1 },
      );
      this.brain = new EnemyBrain(role, patrol, seed);
    }

    this.moveCfg = {
      walkSpeed: ENEMY_PROFILES[role].walkSpeed,
      runSpeed: ENEMY_PROFILES[role].approachSpeed,
      crouchSpeed: ENEMY_PROFILES[role].walkSpeed * 0.6,
      acceleration: 24,
      airAcceleration: 14,
      jumpVelocity: 8.2,
      gravity: -24,
      radius: 0.42,
      height: 1.82,
      stepUp: 0.55,
    };
    if (opts?.boss) {
      this.moveCfg.walkSpeed = BOSS.walkSpeed;
      this.moveCfg.runSpeed = BOSS.approachSpeed;
    }
    this.mover = createMover(x, 0, z, facing);
    this.mover.grounded = false;

    // 3D weapon in hand (Ren's 2D sword is the deliberate exception).
    this.sword3D = this.buildEnemySword(role, opts?.boss ?? false);
    this.rig.handSocket.add(this.sword3D);
    this.rig.root.position.set(x, 0, z);
  }

  private buildEnemySword(role: EnemyRole, boss: boolean): THREE.Group {
    const g = new THREE.Group();
    const steel = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.95, 0.012),
      new THREE.MeshStandardMaterial({ color: boss ? 0xd8d3c0 : 0xb9c3cc, metalness: 0.65, roughness: 0.35, flatShading: true }),
    );
    steel.position.y = 0.55;
    g.add(steel);
    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.035, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x8a6a35, metalness: 0.5, roughness: 0.4, flatShading: true }),
    );
    guard.position.y = 0.08;
    g.add(guard);
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.024, 0.2, 5),
      new THREE.MeshStandardMaterial({ color: 0x2c2118, roughness: 0.9, flatShading: true }),
    );
    grip.position.y = -0.03;
    g.add(grip);
    if (role === 'lookout') {
      // Signal tool: a short pronged wand instead of a blade.
      steel.visible = false;
      const wand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.018, 0.5, 5),
        new THREE.MeshStandardMaterial({ color: 0x9a6a45, roughness: 0.8, flatShading: true }),
      );
      wand.position.y = 0.3;
      g.add(wand);
      const tip = new THREE.Mesh(
        new THREE.TorusGeometry(0.05, 0.014, 4, 8),
        new THREE.MeshStandardMaterial({ color: 0xc9903f, metalness: 0.5, roughness: 0.4, flatShading: true }),
      );
      tip.position.y = 0.58;
      g.add(tip);
    }
    if (boss) {
      // Sada's blade: longer, with a weathered gold guard.
      steel.scale.set(1.15, 1.3, 1.2);
    }
    g.rotation.x = Math.PI / 2 + 0.25;
    return g;
  }

  get x(): number { return this.mover.x; }
  get y(): number { return this.mover.y; }
  get z(): number { return this.mover.z; }
  get dead(): boolean { return this.core.dead; }
  get isAware(): boolean { return this.brain?.isAware ?? this.core.isAttacking; }
  get awarenessMeter(): number { return this.brain?.awarenessMeter ?? 1; }
  get aiState(): AIState { return this.brain?.state ?? (this.core.dead ? 'DEFEATED' : 'STRAFE'); }
  get facing(): 1 | -1 { return this.mover.facing; }
  get postureBroken(): boolean { return this.core.posture.isBroken; }
  get isBoss(): boolean { return this.brain === null; }

  get snapshot() {
    return {
      id: this.id,
      pos: { x: this.mover.x, y: this.mover.y, z: this.mover.z },
      facing: this.mover.facing,
      radius: this.moveCfg.radius,
      height: this.moveCfg.height,
    };
  }

  distract(x: number, z: number): boolean {
    if (!this.brain) return false;
    return this.brain.distract(x, z);
  }

  hearSignal(x: number, z: number): void {
    this.brain?.hearSignal(x, z);
  }

  onPostureBroken(): void {
    this.brain?.onPostureBroken();
  }

  /**
   * One simulation step: brain decision -> movement -> combat core -> pose.
   * Combat resolution is done by the Game; this returns events for audio/VFX.
   */
  update(
    dt: number,
    player: { x: number; z: number; crouched: boolean; noisy: boolean; dead: boolean },
    bounds: WorldBounds,
    solids: readonly Solid[],
    obstacles: readonly Rect2[],
  ): { intent: BrainIntent | null; events: EnemyFrameEvents } {
    this.worldTime += dt;
    const core = this.core;
    core.update(dt);
    const profile = ENEMY_PROFILES[this.role];

    let intent: BrainIntent | null = null;
    const events: EnemyFrameEvents = {
      alerted: false,
      signalRaised: false,
      attackStarted: null,
    };

    if (this.brain && !core.dead) {
      intent = this.brain.update({
        dt,
        self: { x: this.mover.x, z: this.mover.z, facing: this.mover.facing },
        player,
        obstacles,
        attackPhase: core.attack.phase,
        postureBroken: core.posture.isBroken,
        postureFraction: core.posture.fraction,
        inHitstun: core.hitstun > 0,
        dead: core.dead,
        canAttack: !core.isAttacking && core.hitstun <= 0 && !core.posture.isBroken,
      });
      events.alerted = intent.justAlerted;
      events.signalRaised = intent.raisedSignal;

      // Apply intent.
      if (intent.facing && intent.state !== 'PATROL') {
        this.mover.facing = intent.facing;
      }
      const speeds: Record<string, number> = {
        idle: 0,
        walk: profile.walkSpeed,
        approach: profile.approachSpeed,
        strafe: profile.strafeSpeed,
      };
      const spd = speeds[intent.speed] ?? 0;
      const attacking = core.isAttacking;
      const moveInput = {
        x: attacking ? 0 : intent.moveX,
        z: attacking ? 0 : intent.moveZ,
        run: intent.speed === 'approach',
        crouch: false,
        jump: false,
      };
      // Scale toward the intended movement by clamping input via config speeds:
      stepMover(this.mover, {
        x: moveInput.x,
        z: moveInput.z,
        run: intent.speed === 'approach',
        crouch: false,
        jump: false,
      }, { ...this.moveCfg, walkSpeed: attacking ? 0 : spd, runSpeed: attacking ? 0 : spd }, bounds, solids, dt);
    } else if (!core.dead) {
      // Boss handled by the Game (BossBrain); keep timers alive.
      core.update(0);
    }

    // Apply facing overrides from brain intent (ALERT turning etc.)
    if (intent?.facing) this.mover.facing = intent.facing;

    // Start attack if the brain asked and core is free.
    if (intent?.attack && !core.isAttacking && core.hitstun <= 0 && !core.posture.isBroken) {
      const def = this.windupScale === 1 ? intent.attack : { ...intent.attack, windup: intent.attack.windup * this.windupScale };
      if (core.tryStartAttack(def)) {
        events.attackStarted = def;
      }
    }

    // ---- Animation ----
    if (core.dead) {
      this.deathTimer += dt;
      this.animator.setAction('death', 'idle');
      if (this.deathTimer > 0.05 && this.rig.root.position.y > -0.4) {
        // gentle settle
      }
    } else if (core.posture.isBroken) {
      this.animator.setAction('stagger', 'idle');
    } else if (core.hitstun > 0) {
      this.animator.setAction('hit', 'idle');
    } else if (core.isAttacking && core.attack.def) {
      const action = animActionForAttack(core.attack.def.id);
      const phase = core.attack.phase === 'windup' ? 'windup' : core.attack.phase === 'active' ? 'active' : 'recovery';
      this.animator.setAction(action, phase);
    } else {
      const brainState = this.brain?.state ?? 'STRAFE';
      if (brainState === 'PATROL') {
        const moving = Math.abs(this.mover.vx) > 0.3;
        this.animator.setAction(moving ? 'walk' : 'watch', 'idle');
      } else if (brainState === 'ALERT') {
        this.animator.setAction('alert', 'idle');
      } else if (brainState === 'APPROACH') {
        this.animator.setAction('run', 'idle');
      } else if (brainState === 'STRAFE') {
        const moving = Math.hypot(this.mover.vx, this.mover.vz) > 0.4;
        this.animator.setAction(moving ? 'walk' : 'guard', 'idle');
      } else if (brainState === 'INVESTIGATE') {
        const moving = Math.abs(this.mover.vx) > 0.3;
        this.animator.setAction(moving ? 'walk' : 'watch', 'idle');
      } else if (brainState === 'SEARCH' || brainState === 'RETURN') {
        const moving = Math.abs(this.mover.vx) > 0.3;
        this.animator.setAction(moving ? 'walk' : 'watch', 'idle');
      } else {
        this.animator.setAction('watch', 'idle');
      }
    }
    this.animator.update(dt, {
      action: this.animator.currentAction as AnimAction,
      phase: core.attack.phase === 'windup' ? 'windup' : core.attack.phase === 'active' ? 'active' : core.attack.phase === 'recovery' ? 'recovery' : 'idle',
      time: 0,
      speed: Math.min(1, Math.hypot(this.mover.vx, this.mover.vz) / 6),
      airborne: !this.mover.grounded,
      crouched: false,
      swingSide: this.mover.facing,
      crouchWalk: false,
    });
    this.animator.animateCloth(Math.min(1, Math.hypot(this.mover.vx, this.mover.vz) / 6), this.worldTime, this.mover.facing);

    // Sync rig transform (facing via Y rotation).
    const faceTarget = this.mover.facing === 1 ? -0.2 : Math.PI + 0.2;
    const current = this.rig.root.rotation.y;
    const delta = faceTarget - current;
    const wrapped = Math.atan2(Math.sin(delta), Math.cos(delta));
    this.rig.root.rotation.y = current + wrapped * Math.min(1, dt * 10);
    this.rig.root.position.set(this.mover.x, this.mover.y, this.mover.z);

    return { intent, events };
  }

  /** Boss movement is driven by the Game through the BossEntity helper below. */
  moveBoss(dt: number, moveX: number, moveZ: number, runSpeed: number, bounds: WorldBounds, solids: readonly Solid[]): void {
    stepMover(this.mover, { x: moveX, z: moveZ, run: true, crouch: false, jump: false }, { ...this.moveCfg, walkSpeed: runSpeed, runSpeed }, bounds, solids, dt);
    const faceTarget = this.mover.facing === 1 ? -0.2 : Math.PI + 0.2;
    const current = this.rig.root.rotation.y;
    const delta = faceTarget - current;
    const wrapped = Math.atan2(Math.sin(delta), Math.cos(delta));
    this.rig.root.rotation.y = current + wrapped * Math.min(1, dt * 9);
    this.rig.root.position.set(this.mover.x, this.mover.y, this.mover.z);
  }

  setBossFacing(dir: 1 | -1): void {
    this.mover.facing = dir;
    const faceTarget = dir === 1 ? -0.2 : Math.PI + 0.2;
    const current = this.rig.root.rotation.y;
    const delta = faceTarget - current;
    const wrapped = Math.atan2(Math.sin(delta), Math.cos(delta));
    this.rig.root.rotation.y = current + wrapped * 0.4;
  }

  /** Pose the boss for the current core state (called by Game for boss). */
  animateBoss(dt: number, grounded: boolean): void {
    const core = this.core;
    this.worldTime += dt;
    core.update(dt);
    if (core.dead) {
      this.animator.setAction('death', 'idle');
    } else if (core.posture.isBroken) {
      this.animator.setAction('stagger', 'idle');
    } else if (core.hitstun > 0) {
      this.animator.setAction('hit', 'idle');
    } else if (core.isAttacking && core.attack.def) {
      const action = animActionForAttack(core.attack.def.id);
      const phase = core.attack.phase === 'windup' ? 'windup' : core.attack.phase === 'active' ? 'active' : 'recovery';
      this.animator.setAction(action, phase);
    } else {
      const moving = Math.hypot(this.mover.vx, this.mover.vz) > 0.4;
      this.animator.setAction(moving ? 'walk' : 'guard', 'idle');
    }
    this.animator.update(dt, {
      action: this.animator.currentAction as AnimAction,
      phase: core.attack.phase === 'windup' ? 'windup' : core.attack.phase === 'active' ? 'active' : core.attack.phase === 'recovery' ? 'recovery' : 'idle',
      time: 0,
      speed: Math.min(1, Math.hypot(this.mover.vx, this.mover.vz) / 6),
      airborne: !grounded,
      crouched: false,
      swingSide: this.mover.facing,
      crouchWalk: false,
    });
    this.animator.animateCloth(Math.min(1, Math.hypot(this.mover.vx, this.mover.vz) / 6), this.worldTime, this.mover.facing);
  }

  knockback(dir: 1 | -1, strength: number): void {
    this.mover.vx += dir * strength;
  }

  dispose(): void {
    this.rig.dispose();
  }
}

export { audio };
