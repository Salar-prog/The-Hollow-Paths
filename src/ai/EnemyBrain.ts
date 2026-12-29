import type { AttackDef } from '../combat/CombatConfig';
import { ENEMY_PROFILES, type EnemyRole } from '../combat/CombatConfig';
import { perceive, DEFAULT_HALF_FOV, type Rect2 } from './Perception';

export type AIState =
  | 'PATROL'
  | 'INVESTIGATE'
  | 'ALERT'
  | 'APPROACH'
  | 'STRAFE'
  | 'WINDUP'
  | 'ATTACK'
  | 'RECOVER'
  | 'STAGGERED'
  | 'SEARCH'
  | 'RETURN'
  | 'DEFEATED';

export interface PatrolPoint {
  x: number;
  z: number;
  pause: number;
}

export interface BrainSelf {
  x: number;
  z: number;
  facing: 1 | -1;
}

export interface BrainPlayer {
  x: number;
  z: number;
  crouched: boolean;
  /** True when the player is making noise worth hearing (running / attacking). */
  noisy: boolean;
  dead: boolean;
}

export interface BrainContext {
  dt: number;
  self: BrainSelf;
  player: BrainPlayer;
  obstacles: readonly Rect2[];
  /** Combat core phase for this enemy. */
  attackPhase: 'idle' | 'windup' | 'active' | 'recovery';
  postureBroken: boolean;
  postureFraction: number;
  inHitstun: boolean;
  dead: boolean;
  /** True when the combat core is free to accept a new attack. */
  canAttack: boolean;
}

export interface BrainIntent {
  state: AIState;
  moveX: number;
  moveZ: number;
  speed: 'idle' | 'walk' | 'approach' | 'strafe';
  facing: 1 | -1 | null;
  attack: AttackDef | null;
  /** Fires once on the frame the brain first becomes alert (the "!" cue). */
  justAlerted: boolean;
  /** Fires once when a Lookout raises the alarm for its neighbours. */
  raisedSignal: boolean;
}

/** Tiny deterministic RNG (mulberry32) so AI decisions are testable. */
export class Rng {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0 || 1;
  }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
  pick<T>(arr: readonly T[]): T {
    const i = Math.floor(this.next() * arr.length);
    return arr[Math.min(arr.length - 1, i)];
  }
}

const ALERT_TIME = 0.45;
const LOSE_SIGHT_TIME = 2.4;
const INVESTIGATE_LOOK = 2.6;
const SEARCH_TIME = 4.5;
const NOTICE_FILL = 0.85;

export class EnemyBrain {
  readonly role: EnemyRole;
  state: AIState = 'PATROL';
  private readonly patrol: readonly PatrolPoint[];
  private patrolIndex = 0;
  private pauseTimer = 0;
  private scanTimer = 0;
  private scanDir: 1 | -1 = 1;
  private alertTimer = 0;
  private attackCooldown = 0.8;
  private loseTimer = 0;
  private notice = 0;
  private investigate: { x: number; z: number } | null = null;
  private investigateTimer = 0;
  private lastKnown: { x: number; z: number } | null = null;
  private searchTimer = 0;
  private strafeTimer = 0;
  private strafeDir: 1 | -1 = 1;
  private readonly home: { x: number; z: number };
  private readonly rng: Rng;
  private signalRaisedForAlert = false;
  private alertedFlagPending = false;

  constructor(role: EnemyRole, patrol: readonly PatrolPoint[], seed: number) {
    this.role = role;
    this.patrol = patrol.length > 0 ? patrol : [{ x: 0, z: 0, pause: 0 }];
    this.home = { x: this.patrol[0]!.x, z: this.patrol[0]!.z };
    this.rng = new Rng(seed);
    this.pauseTimer = this.patrol[0]!.pause;
  }

  /** Awareness as shown by the "!" / "?" cue above the guard's head (0..1). */
  get awarenessMeter(): number {
    return this.notice;
  }

  get isAware(): boolean {
    return (
      this.state === 'ALERT' ||
      this.state === 'APPROACH' ||
      this.state === 'STRAFE' ||
      this.state === 'WINDUP' ||
      this.state === 'ATTACK' ||
      this.state === 'RECOVER'
    );
  }

  /** Send the guard to investigate a sound point, unless already engaged. */
  distract(x: number, z: number): boolean {
    if (
      this.state === 'ALERT' ||
      this.state === 'APPROACH' ||
      this.state === 'STRAFE' ||
      this.state === 'WINDUP' ||
      this.state === 'ATTACK' ||
      this.state === 'RECOVER' ||
      this.state === 'STAGGERED' ||
      this.state === 'DEFEATED'
    ) {
      return false;
    }
    this.investigate = { x, z };
    this.investigateTimer = INVESTIGATE_LOOK;
    this.setState('INVESTIGATE');
    return true;
  }

  /** A nearby Lookout raised the alarm: move to investigate the point. */
  hearSignal(x: number, z: number): void {
    if (!this.isAware && this.state !== 'DEFEATED') {
      this.distract(x, z);
    }
  }

  /** Called when the guard takes a heavy hit / is posture-broken. */
  onPostureBroken(): void {
    if (this.state !== 'DEFEATED') this.setState('STAGGERED');
  }

  update(ctx: BrainContext): BrainIntent {
    const dt = ctx.dt;
    const intent: BrainIntent = {
      state: this.state,
      moveX: 0,
      moveZ: 0,
      speed: 'idle',
      facing: null,
      attack: null,
      justAlerted: false,
      raisedSignal: false,
    };

    if (ctx.dead) {
      this.setState('DEFEATED');
      intent.state = this.state;
      return intent;
    }
    if (ctx.postureBroken && this.state !== 'DEFEATED') {
      this.setState('STAGGERED');
      intent.state = this.state;
      return intent;
    }

    const profile = ENEMY_PROFILES[this.role];
    const obs = {
      x: ctx.self.x,
      z: ctx.self.z,
      facing: ctx.self.facing,
      viewDistance: profile.viewDistance,
      halfFov: DEFAULT_HALF_FOV,
      awareness: profile.awareness,
    };
    const seen = perceive(obs, ctx.player, ctx.obstacles);
    const playerVisible = seen.visible && !ctx.player.dead;

    // Notice meter rises while visible; decays when hidden.
    if (playerVisible) {
      this.notice = Math.min(1, this.notice + seen.fillRate * dt * NOTICE_FILL);
      this.lastKnown = { x: ctx.player.x, z: ctx.player.z };
      this.loseTimer = 0;
    } else {
      this.notice = Math.max(0, this.notice - dt * 0.35);
      if (this.isAware) this.loseTimer += dt;
    }

    const dx = ctx.player.x - ctx.self.x;
    const dz = ctx.player.z - ctx.self.z;
    const distX = Math.abs(dx);
    const dist = Math.hypot(dx, dz);
    const facePlayer: 1 | -1 = dx >= 0 ? 1 : -1;

    // Attack-phase synchronisation for combat states.
    if (this.state === 'WINDUP' || this.state === 'ATTACK' || this.state === 'RECOVER') {
      if (ctx.attackPhase === 'windup') this.state = 'WINDUP';
      else if (ctx.attackPhase === 'active') this.state = 'ATTACK';
      else if (ctx.attackPhase === 'recovery') this.state = 'RECOVER';
      else {
        this.state = 'STRAFE';
        this.attackCooldown = this.rng.range(profile.attackCooldown[0], profile.attackCooldown[1]);
        this.strafeTimer = this.rng.range(1.2, 2.4);
        this.strafeDir = this.rng.next() < 0.5 ? 1 : -1;
      }
      intent.state = this.state;
      if (this.state === 'WINDUP' || this.state === 'ATTACK') {
        intent.facing = facePlayer;
        // Small forward step during the strike keeps pressure readable.
        if (this.state === 'ATTACK') {
          intent.moveX = facePlayer * 0.45;
          intent.speed = 'approach';
        }
      }
      return intent;
    }

    if (this.state === 'STAGGERED') {
      // Posture recovered.
      if (!ctx.postureBroken) {
        this.setState(this.notice > 0.4 || playerVisible ? 'STRAFE' : 'RETURN');
      }
      intent.state = this.state;
      return intent;
    }

    if (ctx.inHitstun) {
      intent.state = this.state;
      return intent;
    }

    this.attackCooldown = Math.max(0, this.attackCooldown - dt);

    // Detection -> alert, from any non-combat state.
    if (this.notice >= 1 && !this.isAware && this.state !== 'ALERT') {
      this.setState('ALERT');
    }

    switch (this.state) {
      case 'ALERT': {
        intent.facing = facePlayer;
        if (this.role === 'lookout' && !this.signalRaisedForAlert) {
          intent.raisedSignal = true;
          this.signalRaisedForAlert = true;
        }
        this.alertTimer -= dt;
        if (this.alertTimer <= 0) {
          this.setState('APPROACH');
        }
        break;
      }
      case 'APPROACH': {
        const best = this.bestAttack(dist);
        const inRange = best && distX <= best.range * 0.82 + 0.3 && Math.abs(dz) <= best.depthTolerance + 0.35;
        if (inRange && this.attackCooldown <= 0 && ctx.canAttack) {
          intent.attack = best;
          this.setState('WINDUP');
          intent.facing = facePlayer;
          break;
        }
        if (this.loseTimer > LOSE_SIGHT_TIME && !playerVisible) {
          this.setState('SEARCH');
          this.searchTimer = SEARCH_TIME;
          break;
        }
        // Move toward the player, aligning depth first at close range.
        intent.moveX = clampMove(dx);
        intent.moveZ = clampMove(dz * 1.4);
        intent.speed = 'approach';
        intent.facing = facePlayer;
        break;
      }
      case 'STRAFE': {
        const best = this.bestAttack(dist);
        const preferred = best ? best.range * 0.78 : 2;
        const inRange = best && distX <= best.range * 0.9 && Math.abs(dz) <= best.depthTolerance + 0.35;
        if (inRange && this.attackCooldown <= 0 && ctx.canAttack) {
          intent.attack = best;
          this.setState('WINDUP');
          intent.facing = facePlayer;
          break;
        }
        if (this.loseTimer > LOSE_SIGHT_TIME && !playerVisible) {
          this.setState('SEARCH');
          this.searchTimer = SEARCH_TIME;
          break;
        }
        if (!inRange) {
          intent.moveX = clampMove(dx);
          intent.moveZ = clampMove(dz * 1.6);
          intent.speed = 'approach';
        } else {
          // Hold spacing: drift in depth and adjust X to preferred range.
          this.strafeTimer -= dt;
          if (this.strafeTimer <= 0) {
            this.strafeTimer = this.rng.range(0.9, 2.2);
            this.strafeDir = this.rng.next() < 0.5 ? 1 : -1;
          }
          const hold = distX > preferred + 0.25 ? clampMove(dx) : distX < preferred - 0.35 ? -clampMove(dx) : 0;
          intent.moveX = hold * 0.55;
          intent.moveZ = this.strafeDir * 0.7;
          intent.speed = 'strafe';
        }
        intent.facing = facePlayer;
        break;
      }
      case 'INVESTIGATE': {
        if (this.investigate) {
          const ix = this.investigate.x - ctx.self.x;
          const iz = this.investigate.z - ctx.self.z;
          const idist = Math.hypot(ix, iz);
          if (idist > 0.7) {
            intent.moveX = clampMove(ix);
            intent.moveZ = clampMove(iz * 1.3);
            intent.speed = 'approach';
            intent.facing = ix >= 0 ? 1 : -1;
          } else {
            // Arrived: look around for a moment, then give up to SEARCH/RETURN.
            this.investigateTimer -= dt;
            this.scanTimer -= dt;
            if (this.scanTimer <= 0) {
              this.scanTimer = 1.1;
              this.scanDir = this.scanDir === 1 ? -1 : 1;
            }
            intent.facing = this.scanDir;
            if (this.investigateTimer <= 0) {
              this.investigate = null;
              this.setState('SEARCH');
              this.searchTimer = SEARCH_TIME * 0.6;
            }
          }
        } else {
          this.setState('RETURN');
        }
        // Heard running nearby: walk closer.
        if (ctx.player.noisy && !playerVisible) {
          const hearDist = Math.hypot(ctx.player.x - ctx.self.x, ctx.player.z - ctx.self.z);
          if (hearDist < 5.5) {
            this.investigate = { x: ctx.player.x, z: ctx.player.z };
            this.investigateTimer = INVESTIGATE_LOOK;
          }
        }
        break;
      }
      case 'SEARCH': {
        this.searchTimer -= dt;
        const anchor = this.lastKnown ?? this.home;
        const sx = anchor.x - ctx.self.x;
        const sz = anchor.z - ctx.self.z;
        const sdist = Math.hypot(sx, sz);
        if (sdist > 0.8) {
          intent.moveX = clampMove(sx);
          intent.moveZ = clampMove(sz * 1.3);
          intent.speed = 'walk';
          intent.facing = sx >= 0 ? 1 : -1;
        } else {
          this.scanTimer -= dt;
          if (this.scanTimer <= 0) {
            this.scanTimer = 1.1;
            this.scanDir = this.scanDir === 1 ? -1 : 1;
          }
          intent.facing = this.scanDir;
        }
        if (this.searchTimer <= 0) {
          this.setState('RETURN');
        }
        break;
      }
      case 'RETURN': {
        const target = this.patrol[this.nearestPatrolIndex(ctx.self)]!;
        const rx = target.x - ctx.self.x;
        const rz = target.z - ctx.self.z;
        if (Math.hypot(rx, rz) < 0.5) {
          this.patrolIndex = this.nearestPatrolIndex(ctx.self);
          this.pauseTimer = target.pause;
          this.setState('PATROL');
        } else {
          intent.moveX = clampMove(rx);
          intent.moveZ = clampMove(rz * 1.3);
          intent.speed = 'walk';
          intent.facing = rx >= 0 ? 1 : -1;
        }
        break;
      }
      case 'PATROL':
      default: {
        const target = this.patrol[this.patrolIndex]!;
        const px = target.x - ctx.self.x;
        const pz = target.z - ctx.self.z;
        const pdist = Math.hypot(px, pz);
        if (this.pauseTimer > 0) {
          this.pauseTimer -= dt;
          this.scanTimer -= dt;
          if (this.scanTimer <= 0) {
            this.scanTimer = 1.4;
            this.scanDir = this.scanDir === 1 ? -1 : 1;
          }
          intent.facing = this.scanDir;
          if (this.pauseTimer <= 0) {
            // Face the next waypoint before moving off.
            const next = this.patrol[(this.patrolIndex + 1) % this.patrol.length]!;
            this.scanDir = next.x >= ctx.self.x ? 1 : -1;
          }
        } else if (pdist < 0.4) {
          this.pauseTimer = target.pause;
          this.patrolIndex = (this.patrolIndex + 1) % this.patrol.length;
          intent.facing = px >= 0 ? 1 : -1;
        } else {
          intent.moveX = clampMove(px);
          intent.moveZ = clampMove(pz * 1.3);
          intent.speed = 'walk';
          intent.facing = px >= 0 ? 1 : -1;
        }
        // Nearby noise draws a patrolling guard's attention.
        if (ctx.player.noisy && !playerVisible) {
          const hearDist = Math.hypot(ctx.player.x - ctx.self.x, ctx.player.z - ctx.self.z);
          if (hearDist < 5.5) this.distract(ctx.player.x, ctx.player.z);
        }
        break;
      }
    }

    intent.state = this.state;
    if (this.alertedFlagPending) {
      intent.justAlerted = true;
      this.alertedFlagPending = false;
    }
    return intent;
  }

  private setState(next: AIState): void {
    if (next === this.state) return;
    this.state = next;
    if (next === 'ALERT') {
      this.alertTimer = ALERT_TIME;
      this.alertedFlagPending = true;
      this.signalRaisedForAlert = false;
      this.notice = 1;
    }
    if (next === 'INVESTIGATE') {
      this.notice = Math.max(this.notice, 0.35);
    }
    if (next === 'RETURN' || next === 'SEARCH') {
      this.notice = Math.min(this.notice, 0.6);
    }
  }

  private nearestPatrolIndex(self: BrainSelf): number {
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < this.patrol.length; i++) {
      const p = this.patrol[i]!;
      const d = Math.hypot(p.x - self.x, p.z - self.z);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  }

  private bestAttack(dist: number): AttackDef | null {
    const profile = ENEMY_PROFILES[this.role];
    void dist;
    // Deterministic rotation through the role's attacks (tests rely on this).
    const idx = Math.floor(this.rng.next() * profile.attacks.length);
    return profile.attacks[Math.min(profile.attacks.length - 1, idx)] ?? null;
  }
}

function clampMove(v: number): number {
  if (Math.abs(v) < 0.08) return 0;
  return Math.max(-1, Math.min(1, v * 1.6));
}
