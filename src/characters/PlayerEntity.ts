/**
 * PlayerEntity: bridges the pure PlayerController (combat + FSM) and the
 * rendered character. Owns the rig, the 2D sword, the animator and the
 * world-space movement state.
 */

import * as THREE from 'three';
import { buildCharacter, type CharacterRig } from './CharacterModel';
import { CharacterAnimator, type AnimAction, type AnimatorState } from './CharacterAnimator';
import { SwordSprite } from './SwordSprite';
import { PlayerController } from './PlayerController';
import { createMover, type MoverState, type MoveConfig } from '../world/Motion';
import { PLAYER } from '../combat/CombatConfig';
import type { AttackDef } from '../combat/CombatConfig';

export interface PlayerEntityOptions {
  parryAssist: boolean;
}

export class PlayerEntity {
  readonly rig: CharacterRig;
  readonly animator: CharacterAnimator;
  readonly sword: SwordSprite;
  readonly controller: PlayerController;
  readonly mover: MoverState;
  readonly moveCfg: MoveConfig;
  private worldTime = 0;
  private swingAngle = 0;
  private swordIdleAngle = -0.62;
  private swordTargetAngle = 0;
  private swordScale = 1;
  private deathTimer = 0;

  constructor(moveCfg?: MoveConfig) {
    this.rig = buildCharacter('ren');
    this.animator = new CharacterAnimator(this.rig);
    this.sword = new SwordSprite();
    this.controller = new PlayerController();
    this.moveCfg = moveCfg ?? {
      walkSpeed: PLAYER.walkSpeed,
      runSpeed: PLAYER.runSpeed,
      crouchSpeed: PLAYER.crouchSpeed,
      acceleration: PLAYER.acceleration,
      airAcceleration: PLAYER.airAcceleration,
      jumpVelocity: PLAYER.jumpVelocity,
      gravity: PLAYER.gravity,
      radius: PLAYER.radius,
      height: PLAYER.height,
      stepUp: PLAYER.stepUp,
    } as MoveConfig;
    this.mover = createMover(0, 0, 0, 1);
    this.rig.handSocket.add(this.sword.group);
    this.rig.root.rotation.y = -0.2; // slight three-quarter stance toward camera
    this.root.rotation.y = -0.2;
  }

  get root(): THREE.Group {
    return this.rig.root;
  }

  get getFacing(): 1 | -1 {
    return this.controller.facing;
  }

  get speed(): number {
    return Math.hypot(this.mover.vx, this.mover.vz);
  }

  get isCrouched(): boolean {
    return this.controller.state.action === 'FREE' && this.mover.crouched;
  }

  get snapshot() {
    return {
      id: 'ren',
      pos: { x: this.mover.x, y: this.mover.y, z: this.mover.z },
      facing: this.controller.facing,
      radius: this.moveCfg.radius,
      height: this.moveCfg.height,
    };
  }

  get isDead(): boolean {
    return this.controller.state.core.dead || this.controller.state.action === 'DEAD';
  }

  /** Synchronize rig transform with mover state. */
  sync(): void {
    this.rig.root.position.set(this.mover.x, this.mover.y, this.mover.z);
    // Facing: rotate root Y so +X character faces player's direction.
    // Character model faces +X at Y=0; flipping to -1 mirrors.
    const faceTarget = this.controller.facing === 1 ? -0.2 : Math.PI + 0.2;
    // Mirror trick: scale.x negative flips all children — better to rotate.
    const current = this.rig.root.rotation.y;
    const delta = faceTarget - current;
    // shortest-path interpolation for turns
    const wrapped = Math.atan2(Math.sin(delta), Math.cos(delta));
    this.rig.root.rotation.y = current + wrapped * 0.35;
  }

  reset(x: number, y: number, z: number, facing: 1 | -1 = 1): void {
    this.mover.x = x;
    this.mover.y = y;
    this.mover.z = z;
    this.mover.vx = 0;
    this.mover.vy = 0;
    this.mover.vz = 0;
    this.mover.grounded = false;
    this.mover.facing = facing;
    this.controller.resetAt(x, facing);
    this.controller.state.facing = facing;
    this.animator.setAction('idle');
    this.deathTimer = 0;
    this.sync();
  }

  heal(): void {
    this.controller.heal();
  }

  onDeath(): void {
    this.controller.onDeath();
    this.animator.snapTo('death');
  }

  update(dt: number, opts: { moving: boolean; speed: number; airborne: boolean; crouched: boolean; actionOverride: AnimAction | null; attackDef: AttackDef | null; attackPhase: 'windup' | 'active' | 'recovery' | 'idle'; grounded: boolean }): void {
    this.worldTime += dt;
    const s = this.controller.state;
    const core = s.core;

    // Determine animation action
    let action: AnimAction = opts.actionOverride ?? 'idle';
    const airborne = opts.airborne;
    if (s.action === 'DEAD' || core.dead) {
      this.deathTimer += dt;
      action = 'death';
      this.animator.setAction('death', 'idle');
    } else if (s.action === 'STAGGERED') {
      this.animator.setAction('stagger', 'idle');
    } else if (s.action === 'HITSTUN') {
      this.animator.setAction('hit', 'idle');
    } else if (s.action === 'ATTACK' && core.isAttacking && core.attack.def) {
      const map: Record<string, AnimAction> = { quick1: 'quick1', quick2: 'quick2', quick3: 'quick3', heavy: 'heavy' };
      const a = map[core.attack.def.id] ?? 'quick1';
      const phase = core.attack.phase === 'windup' ? 'windup' : core.attack.phase === 'active' ? 'active' : 'recovery';
      this.animator.setAction(a, phase);
    } else if (s.action === 'PARRY') {
      this.animator.setAction(core.parryTimer > 0 ? 'parry' : 'guard', 'idle');
    } else if (s.action === 'GUARD') {
      this.animator.setAction('guard', 'idle');
    } else if (s.action === 'DODGE') {
      this.animator.setAction('dodge', 'idle');
    } else if (!opts.actionOverride) {
      if (airborne) {
        this.animator.setAction(this.mover.vy > 1 ? 'jump' : 'fall', 'idle');
      } else if (opts.crouched) {
        this.animator.setAction(opts.moving ? 'walk' : 'crouch', 'idle');
      } else if (opts.moving) {
        const running = opts.speed > PLAYER.walkSpeed + 1.1;
        this.animator.setAction(running ? 'run' : 'walk', 'idle');
      } else {
        this.animator.setAction('idle', 'idle');
      }
    } else {
      this.animator.setAction(action, 'idle');
    }

    const animatorState: AnimatorState = {
      action: this.animator.currentAction,
      phase: core.attack.phase === 'windup' ? 'windup' : core.attack.phase === 'active' ? 'active' : core.attack.phase === 'recovery' ? 'recovery' : 'idle',
      time: 0,
      speed: opts.speed / PLAYER.runSpeed,
      airborne,
      crouched: opts.crouched,
      swingSide: this.controller.facing,
      crouchWalk: opts.crouched && opts.moving && !airborne,
    };
    this.animator.update(dt, animatorState);
    this.animator.animateCloth(Math.min(1, opts.speed / 6), this.worldTime, this.controller.facing);

    this.updateSword(dt, core.attack.phase, core.attack.def);
    this.sync();
  }

  private updateSword(dt: number, phase: 'windup' | 'active' | 'recovery' | 'idle', def: AttackDef | null): void {
    const s = this.controller.state;
    let target = this.swordIdleAngle;
    let scaleTarget = 1;
    if (def) {
      const t = this.controller.state.attackTime;
      const total = def.windup + def.active + def.recovery;
      const p = total > 0 ? Math.min(1, t / total) : 1;
      if (def.id.startsWith('quick')) {
        const from = this.swordIdleAngle - 0.85;
        const sweep = s.comboIndex % 2 === 0 ? 1 : -1;
        if (phase === 'windup') target = from - 0.55 * sweep;
        else if (phase === 'active') target = from + 1.45 * sweep;
        else target = from + 1.25 * sweep - p * 1.2 * sweep;
        scaleTarget = 1.12;
      } else if (def.heavy) {
        if (phase === 'windup') target = this.swordIdleAngle - 1.1;
        else if (phase === 'active') target = this.swordIdleAngle + 1.5;
        else target = this.swordIdleAngle + 1.1;
        scaleTarget = 1.18;
      }
    } else if (s.action === 'PARRY' || s.action === 'GUARD') {
      target = this.swordIdleAngle - 0.35;
    } else if (s.action === 'DODGE') {
      target = this.swordIdleAngle + 0.7;
    }
    this.swordTargetAngle = target;
    const turnRate = def && phase === 'active' ? 22 : def && phase === 'windup' ? 10 : 8;
    this.swingAngle += (this.swordTargetAngle - this.swingAngle) * Math.min(1, dt * turnRate);
    this.swordScale += (scaleTarget - this.swordScale) * Math.min(1, dt * 9);
    // The swing angle is applied in camera space by billboardSword(); the
    // group only carries the scale and a small forward offset.
    this.sword.group.position.set(0.02, 0.02, 0.06);
    this.sword.group.scale.setScalar(this.swordScale);
  }

  /** Called after the rig transform is set: billboard the sword toward the camera. */
  billboardSword(cameraQuaternion: THREE.Quaternion): void {
    this.sword.faceCamera(cameraQuaternion, this.swingAngle);
  }

  dispose(): void {
    this.rig.dispose();
    this.sword.dispose();
  }
}
