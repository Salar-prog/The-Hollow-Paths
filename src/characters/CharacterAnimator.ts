/**
 * Procedural character animation. The animator holds target joint rotations
 * for each action/phase and blends toward them with smoothing, so poses
 * never snap — the "stop frame" game-feel comes from the timing of the
 * attack definitions, not from hard pose cuts.
 *
 * Coordinates: joints rotate around X (forward/back bend), Y (twist) and Z
 * (side swing). The character faces +X by default, so a forward punch
 * rotates the shoulder around Z.
 */

import * as THREE from 'three';
import type { CharacterRig, CharacterVariant } from './CharacterModel';

export type AnimAction =
  | 'idle'
  | 'walk'
  | 'run'
  | 'crouch'
  | 'jump'
  | 'fall'
  | 'land'
  | 'dodge'
  | 'quick1'
  | 'quick2'
  | 'quick3'
  | 'heavy'
  | 'thrust'
  | 'parry'
  | 'deflectPerfect'
  | 'hit'
  | 'stagger'
  | 'takedown'
  | 'finisher'
  | 'death'
  | 'sheathe'
  | 'victory'
  | 'guard'
  | 'alert'
  | 'watch'
  | 'swing';

export interface AnimPose {
  bodyY?: number;
  bodyX?: number;
  torsoX?: number;
  torsoY?: number;
  torsoZ?: number;
  headX?: number;
  headY?: number;
  armLX?: number;
  armLZ?: number;
  armRX?: number;
  armRZ?: number;
  foreLX?: number;
  foreLZ?: number;
  foreRX?: number;
  foreRZ?: number;
  legLX?: number;
  legLZ?: number;
  legRX?: number;
  legRZ?: number;
  shinLX?: number;
  shinLZ?: number;
  shinRX?: number;
  shinRZ?: number;
  pelvisYaw?: number;
}

// Pose helpers shared across actions.
export const POSES: Record<AnimAction, AnimPose> = {
  idle: {
    bodyY: 0, torsoX: -0.04, torsoY: 0.25,
    armLZ: 0.12, armLX: -0.1, armRZ: -0.08, armRX: -0.12,
    foreLZ: 0.25, foreLX: 0.15, foreRZ: -0.3, foreRX: 0.1,
    legLX: 0.06, legRX: -0.05, legLZ: 0.03, legRZ: -0.03,
    shinLX: 0.06, shinRX: -0.04,
  },
  walk: {
    torsoX: -0.06, torsoY: 0.18,
    armLZ: 0.16, armRZ: -0.14, foreLZ: 0.35, foreRZ: -0.38,
    legLX: 0.42, legRX: -0.42, legLZ: 0.05, legRZ: -0.05,
    shinLX: 0.5, shinRX: 0.18, shinLZ: -0.06, shinRZ: -0.1,
  },
  run: {
    torsoX: -0.22, torsoY: 0.3, bodyY: 0.06,
    armLZ: 0.35, armRZ: -0.35, foreLZ: 0.7, foreRZ: -0.8,
    legLX: 0.85, legRX: -0.8, legLZ: 0.08, legRZ: -0.08,
    shinLX: 0.95, shinRX: 0.4, shinLZ: -0.08, shinRZ: -0.16,
  },
  crouch: {
    bodyY: -0.3, torsoX: -0.34, torsoY: 0.3,
    armLZ: 0.3, armRZ: -0.2, foreLZ: 0.6, foreRZ: -0.5,
    legLX: -0.85, legRX: 0.35, shinLX: 1.55, shinRX: 0.85,
    legLZ: 0.08, legRZ: -0.12,
  },
  jump: {
    torsoX: -0.12, torsoY: 0.35,
    armLZ: 0.9, armRZ: -0.9, foreLZ: 0.4, foreRZ: -0.4,
    legLX: -0.3, legRX: 0.45, shinLX: 0.85, shinRX: 0.35,
  },
  fall: {
    torsoX: -0.08, torsoY: 0.2,
    armLZ: -0.3, armRZ: 0.3, foreLZ: -0.2, foreRZ: 0.2,
    legLX: 0.18, legRX: -0.15, shinLX: 0.35, shinRX: 0.2,
  },
  land: {
    bodyY: -0.18, torsoX: -0.28, torsoY: 0.28,
    armLZ: 0.5, armRZ: -0.5, foreLZ: 0.3, foreRZ: -0.3,
    legLX: -0.55, legRX: 0.3, shinLX: 1.15, shinRX: 0.75,
  },
  dodge: {
    bodyY: -0.22, torsoX: -0.42, torsoY: 0.5,
    armLX: -0.6, armLZ: 1.3, armRX: -0.4, armRZ: -1.2,
    foreLX: -0.4, foreLZ: 0.6, foreRX: -0.3, foreRZ: -0.5,
    legLX: 0.55, legRX: -0.5, shinLX: 0.9, shinRX: 0.6,
  },
  quick1: {
    torsoX: -0.1, torsoY: 0.75, bodyY: 0.02,
    armLX: -0.5, armLZ: 0.9, foreLX: -0.6, foreLZ: 0.5,
    armRX: -0.9, armRZ: -0.4, foreRX: -0.25, foreRZ: -1.1,
    legLX: 0.35, legRX: -0.28, shinLX: 0.4, shinRX: 0.25,
  },
  quick2: {
    torsoX: -0.06, torsoY: -0.55,
    armLX: -0.3, armLZ: -0.7, foreLX: 0.3, foreLZ: -0.4,
    armRX: -0.5, armRZ: 0.95, foreRX: 0.25, foreRZ: 0.95,
    legLX: -0.25, legRX: 0.4, shinLX: 0.3, shinRX: 0.5,
  },
  quick3: {
    torsoX: -0.16, torsoY: 0.95, bodyY: 0.03,
    armLX: -0.7, armLZ: 1.2, armRX: -1.1, armRZ: -0.8,
    foreRX: -0.3, foreRZ: -1.35,
    legLX: 0.45, legRX: -0.4, shinLX: 0.5, shinRX: 0.3,
  },
  heavy: {
    torsoX: -0.28, torsoY: 0.85, bodyY: 0.02,
    armLX: -0.6, armLZ: 1.6, armRX: -1.5, armRZ: -0.6,
    foreRX: -0.5, foreRZ: -1.6,
    legLX: 0.55, legRX: -0.4, shinLX: 0.6, shinRX: 0.4,
  },
  thrust: {
    torsoX: -0.2, torsoY: 0.55, bodyY: 0.01,
    armLX: -0.8, armLZ: 1.0, armRX: -0.9, armRZ: -0.2,
    foreRX: -0.08, foreRZ: -0.25,
    legLX: 0.6, legRX: -0.55, shinLX: 0.55, shinRX: 0.5,
  },
  parry: {
    torsoX: -0.08, torsoY: -0.6,
    armLX: -1.1, armLZ: 0.5, armRX: -1.15, armRZ: -0.55,
    foreLX: -0.5, foreLZ: -0.7, foreRX: -0.6, foreRZ: -0.7,
    legLX: 0.22, legRX: -0.2, shinLX: 0.25, shinRX: 0.2,
  },
  deflectPerfect: {
    torsoX: -0.05, torsoY: -0.78,
    armRX: -1.3, armRZ: -0.7, foreRX: -0.9, foreRZ: -0.9,
    armLX: -0.6, armLZ: 0.9,
    legLX: 0.28, legRX: -0.24, shinLX: 0.3, shinRX: 0.22,
  },
  hit: {
    torsoX: 0.25, torsoY: -0.4, bodyY: -0.03,
    armLX: -0.8, armLZ: -1.1, armRX: -0.9, armRZ: -1.15,
    foreLX: -0.3, foreLZ: -0.4, foreRX: -0.3, foreRZ: -0.3,
    legLX: -0.2, legRX: 0.15, shinLX: 0.3, shinRX: 0.35,
  },
  stagger: {
    bodyY: -0.34, torsoX: 0.3, torsoY: -0.3,
    armLX: -0.4, armLZ: 1.2, armRX: -0.5, armRZ: -1.1,
    foreLX: -0.5, foreLZ: 0.4, foreRX: -0.5, foreRZ: -0.4,
    legLX: -0.15, legRX: 0.55, shinLX: 0.7, shinRX: 0.9,
  },
  takedown: {
    torsoX: -0.3, torsoY: 0.8,
    armRX: -1.3, armRZ: -0.4, foreRX: -0.2, foreRZ: -0.6,
    armLX: -0.4, armLZ: -0.8,
    legLX: 0.7, legRX: -0.5, shinLX: 0.5, shinRX: 0.4,
  },
  finisher: {
    torsoX: -0.3, torsoY: 0.5, bodyY: 0.02,
    armLX: -0.8, armLZ: 1.1, armRX: -1.4, armRZ: -0.5,
    foreRX: -0.1, foreRZ: -1.2,
    legLX: 0.6, legRX: -0.3, shinLX: 0.4, shinRX: 0.5,
  },
  death: {
    bodyY: -0.55, torsoX: 0.15, torsoZ: 0.4,
    armLX: -0.4, armLZ: 1.4, armRX: -0.4, armRZ: -1.3,
    legLX: 0.2, legLZ: 0.3, legRX: -0.3, legRZ: -0.2,
    shinLX: 0.4, shinRX: 0.3,
  },
  sheathe: {
    torsoX: -0.04, torsoY: 0.2,
    armRX: -0.7, armRZ: -0.7, foreRX: -0.5, foreRZ: -0.5,
    armLX: -0.3, armLZ: 0.3,
    legLX: 0.06, legRX: -0.05,
  },
  victory: {
    torsoX: -0.1, torsoY: 0.1,
    armRX: -1.2, armRZ: -0.4, foreRX: -0.4, foreRZ: -0.3,
    armLX: 0.1, armLZ: 0.4,
    legLX: 0.1, legRX: -0.1, shinLX: 0.1, shinRX: 0.1,
  },
  guard: {
    torsoX: -0.08, torsoY: 0.35,
    armRX: -0.9, armRZ: -0.9, foreRX: -0.4, foreRZ: -0.9,
    armLX: -0.3, armLZ: 0.4,
    legLX: 0.18, legRX: -0.15, shinLX: 0.2, shinRX: 0.15,
  },
  alert: {
    torsoX: -0.14, torsoY: 0.45,
    armRX: -1.1, armRZ: -0.7, foreRX: -0.35, foreRZ: -1.0,
    armLX: 0.3, armLZ: -0.3,
    legLX: 0.25, legRX: -0.2, shinLX: 0.3, shinRX: 0.25,
  },
  watch: {
    torsoX: -0.05, torsoY: 0.15,
    armRX: -0.45, armRZ: -0.6, foreRX: -0.3, foreRZ: -0.7,
    armLX: -0.2, armLZ: 0.25,
    legLX: 0.08, legRX: -0.08, shinLX: 0.1, shinRX: 0.08,
  },
  swing: {
    torsoX: -0.12, torsoY: 0.6,
    armRX: -1.0, armRZ: -0.7, foreRX: -0.25, foreRZ: -1.1,
    legLX: 0.3, legRX: -0.25, shinLX: 0.35, shinRX: 0.25,
  },
};

export interface AnimatorState {
  action: AnimAction;
  phase: 'idle' | 'windup' | 'active' | 'recovery' | 'hold';
  /** Animation time within the current action. */
  time: number;
  /** Locomotion speed factor 0..1. */
  speed: number;
  /** Ground/coherence flags. */
  airborne: boolean;
  crouched: boolean;
  /** Which direction the sword is on screen (for look-through). */
  swingSide: 1 | -1;
  crouchWalk: boolean;
}

const WRAP_ACTIONS: AnimAction[] = ['quick1', 'quick2', 'quick3', 'heavy', 'thrust', 'swing'];

export class CharacterAnimator {
  private rig: CharacterRig;
  private action: AnimAction = 'idle';
  private phase: AnimatorState['phase'] = 'idle';
  private time = 0;
  private prevAction: AnimAction | null = null;
  private blend = 1;
  private readonly BLEND_TIME = 0.14;
  private smooth = 14;

  constructor(rig: CharacterRig) {
    this.rig = rig;
  }

  get currentAction(): AnimAction {
    return this.action;
  }

  setAction(action: AnimAction, phase: AnimatorState['phase'] = 'idle', resetBlend = false): void {
    if (action !== this.action || resetBlend) {
      this.prevAction = this.action;
      this.blend = 0;
      this.action = action;
      this.phase = phase;
      this.time = 0;
    } else {
      this.phase = phase;
    }
  }

  /** Snap to a pose instantly (used on death/finisher). */
  snapTo(action: AnimAction): void {
    this.prevAction = null;
    this.blend = 1;
    this.action = action;
    this.phase = 'idle';
    this.time = 0;
    this.apply({ crouched: false, airborne: false, speed: 0, crouchWalk: false, swingSide: 1, phase: 'idle', time: 0, action } as unknown as AnimatorState, 0.016);
  }

  update(dt: number, state: AnimatorState): void {
    this.time += dt;
    state.time = this.time;
    state.action = this.action;
    state.phase = this.phase;
    this.apply(state, dt);
  }

  private apply(state: AnimatorState, dt: number): void {
    this.blend = Math.min(1, this.blend + dt / this.BLEND_TIME);
    const rig = this.rig;

    // Compute the target pose for the current action + locomotion modifiers.
    const pose = this.computePose(state);
    const prevPose = this.prevAction ? this.computePose({ ...state, action: this.prevAction }) : pose;

    const lerp = (a: number | undefined, b: number | undefined, t: number) => {
      const va = a ?? 0;
      const vb = b ?? 0;
      return va + (vb - va) * (1 - (1 - t) * (1 - t));
    };

    const k = Math.min(1, dt * this.smooth);
    const blendT = this.blend;
    const blendPose = (key: keyof AnimPose) =>
      lerp(prevPose[key], pose[key], blendT);

    const applyJoint = (joint: THREE.Group, x: number | undefined, y: number | undefined, z: number | undefined) => {
      const tx = lerp(joint.rotation.x, x, k);
      const ty = lerp(joint.rotation.y, y, k);
      const tz = lerp(joint.rotation.z, z, k);
      joint.rotation.set(tx, ty, tz);
    };

    rig.body.position.y = lerp(rig.body.position.y, blendPose('bodyY') ?? 0, k);
    rig.body.rotation.x = lerp(rig.body.rotation.x, blendPose('bodyX') ?? 0, k);

    applyJoint(rig.torso, blendPose('torsoX'), blendPose('torsoY'), blendPose('torsoZ'));
    applyJoint(rig.head, blendPose('headX'), blendPose('headY'), blendPose('headY') !== undefined ? blendPose('headY') : undefined);

    applyJoint(rig.armL, blendPose('armLX'), undefined, blendPose('armLZ'));
    applyJoint(rig.armR, blendPose('armRX'), undefined, blendPose('armRZ'));
    applyJoint(rig.foreL, blendPose('foreLX'), undefined, blendPose('foreLZ'));
    applyJoint(rig.foreR, blendPose('foreRX'), undefined, blendPose('foreRZ'));

    applyJoint(rig.legL, blendPose('legLX'), undefined, blendPose('legLZ'));
    applyJoint(rig.legR, blendPose('legRX'), undefined, blendPose('legRZ'));
    applyJoint(rig.shinL, blendPose('shinLX'), undefined, blendPose('shinLZ'));
    applyJoint(rig.shinR, blendPose('shinRX'), undefined, blendPose('shinRZ'));
  }

  private computePose(state: AnimatorState): AnimPose {
    const base = { ...(POSES[state.action] ?? POSES.idle) };
    const t = this.time;
    const breath = Math.sin(t * 1.8) * 0.012;

    // Idle / watch breathing and subtle sway.
    if (state.action === 'idle' || state.action === 'watch') {
      base.torsoX = (base.torsoX ?? 0) + breath;
      base.armLX = (base.armLX ?? 0) + breath * 0.6;
      base.armRX = (base.armRX ?? 0) + breath * 0.6;
      base.bodyY = (base.bodyY ?? 0) + breath * 0.4;
    }

    // Locomotion overlays: walk cycle driven by speed, blended over idle/watch.
    if (state.action === 'walk' || state.action === 'run' || state.crouchWalk) {
      const cycle = state.action === 'run' ? 7.5 : 5.2;
      const phase = t * cycle;
      const amp = state.action === 'run' ? 0.75 : 0.42;
      const s = Math.sin(phase);
      const c = Math.cos(phase);
      const bob = Math.abs(Math.sin(phase)) * (state.action === 'run' ? 0.07 : 0.035);
      base.bodyY = (base.bodyY ?? 0) + bob + (state.action === 'run' ? 0.04 : 0);
      base.legLX = (state.action === 'run' ? 0.65 : 0.42) * s;
      base.legRX = (state.action === 'run' ? -0.65 : -0.42) * s;
      base.legLZ = 0.05;
      base.legRZ = -0.05;
      base.shinLX = Math.max(0, c * amp + 0.25 * s);
      base.shinRX = Math.max(0, -c * amp + 0.25 * -s);
      base.shinLZ = -0.04;
      base.shinRZ = -0.04;
      base.armLX = -0.05 * s * amp * 2;
      base.armRX = 0.08 * s * amp * 2;
      base.armLZ = 0.15;
      base.armRZ = -0.15;
      base.foreLZ = 0.35 + 0.1 * c;
      base.foreRZ = -0.38 + 0.1 * c;
      base.torsoX = state.action === 'run' ? -0.2 : -0.08;
      base.torsoY = (base.torsoY ?? 0) + 0.1 * c;
      if (state.crouchWalk) {
        base.legLX = (base.legLX ?? 0) * 0.55 - 0.4;
        base.legRX = -(base.legRX ?? 0) * 0.55 + 0.25;
        base.shinLX = (base.shinLX ?? 0) * 0.6 + 1.0;
        base.shinRX = (base.shinRX ?? 0) * 0.6 + 0.7;
        base.bodyY = (base.bodyY ?? 0) - 0.3;
        base.torsoX = (base.torsoX ?? 0) - 0.25;
      }
    }

    // Crouch idle (still).
    if (state.crouched && state.action !== 'walk' && state.action !== 'run') {
      const c = POSES.crouch;
      for (const k of Object.keys(c) as Array<keyof AnimPose>) {
        base[k] = c[k];
      }
    }

    // Airborne legs trail.
    if (state.airborne && state.action !== 'jump' && state.action !== 'fall') {
      base.legLX = 0.25;
      base.legRX = -0.2;
      base.shinLX = 0.45;
      base.shinRX = 0.3;
    }

    // Attack windup: coil further; active: snap; recovery: return toward idle.
    if (WRAP_ACTIONS.includes(state.action)) {
      if (state.phase === 'windup') {
        const w = Math.min(1, t * 6);
        base.torsoY = (base.torsoY ?? 0) + w * 0.3;
        base.armRZ = (base.armRZ ?? 0) - w * 0.4;
      } else if (state.phase === 'active') {
        base.torsoY = (base.torsoY ?? 0) * 0.4;
        base.armRZ = (base.armRZ ?? 0) * 0.5;
      } else if (state.phase === 'recovery') {
        base.torsoY = (base.torsoY ?? 0) * 0.45;
      }
    }

    // Death / stagger collapse the pelvis and slacken limbs.
    if (state.action === 'death') {
      base.bodyY = -0.55;
      base.torsoX = 0.12;
    }
    if (state.action === 'stagger') {
      base.bodyY = -0.32 + Math.sin(t * 5) * 0.015;
    }

    return base;
  }

  /** Called every frame to animate trailing cloth (scarf/sash) with simple sine wave + speed sway. */
  animateCloth(motionSpeed: number, worldTime: number, facing: 1 | -1): void {
    const rig = this.rig;
    const sway = Math.sin(worldTime * 2.1) * (0.06 + motionSpeed * 0.04);
    const lift = motionSpeed * 0.35;
    for (const seg of rig.scarf) {
      seg.rotation.z = -facing * (0.35 + lift) + sway;
      seg.rotation.x = Math.sin(worldTime * 3.1 + seg.position.y * 4) * 0.1;
    }
    for (const panel of rig.sash) {
      panel.rotation.x = Math.sin(worldTime * 2.7 + panel.position.x * 3) * 0.08 + motionSpeed * 0.12 * -facing;
      panel.rotation.z = Math.cos(worldTime * 2.2) * 0.05;
    }
  }
}

export function animActionForAttack(id: string): AnimAction {
  switch (id) {
    case 'quick1': return 'quick1';
    case 'quick2': return 'quick2';
    case 'quick3': return 'quick3';
    case 'heavy': return 'heavy';
    case 'thrust': return 'thrust';
    case 'slash': return 'swing';
    case 'doubleCut': return 'quick2';
    case 'delayedHeavy': return 'heavy';
    case 'leapingCut': return 'heavy';
    case 'bellWave': return 'swing';
    case 'wfSlash': return 'swing';
    case 'wfSlash2': return 'quick2';
    case 'igChop': return 'heavy';
    case 'igGuardBreak': return 'heavy';
    case 'lkSignal': return 'thrust';
    case 'lkStab': return 'thrust';
    default: return 'quick1';
  }
}

export function animForVariant(variant: CharacterVariant, action: AnimAction): AnimAction {
  // Sada's heavier stance: soften combat poses with less body lift.
  if (variant === 'sada' && action === 'run') return 'walk';
  return action;
}
