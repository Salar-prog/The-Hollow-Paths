import { isWithinSwing, type ActorSnapshot } from './AttackModel';
import type { AttackDef } from './CombatConfig';
import { PostureSystem } from './PostureSystem';

export type CombatOutcome =
  | 'none'
  | 'hit'
  | 'deflected'
  | 'perfectDeflect'
  | 'blocked'
  | 'dodged'
  | 'invulnerable'
  | 'dead';

export interface CombatEvent {
  kind: 'playerAttack' | 'enemyAttack' | 'parried' | 'blocked' | 'hit' | 'perfect' | 'postureBroken' | 'death' | 'dodged';
  attackerId: string;
  defenderId: string;
  attackId: string;
  outcome: CombatOutcome;
  damage: number;
  postureDamage: number;
  heavy: boolean;
}

export type AttackPhase = 'idle' | 'windup' | 'active' | 'recovery';

export interface AttackState {
  def: AttackDef | null;
  phase: AttackPhase;
  time: number;
  swingId: number;
  /** Targets already hit by the current swing (one hit per swing). */
  hitSet: Set<string>;
}

/**
 * A single combatant's health / posture / attack-timing core. Used by the
 * player, common enemies and the boss so every actor obeys the same rules:
 * data-driven attack windows, one hit per swing, parry timing, hit-stun and
 * i-frames after damage.
 */
export class CombatantCore {
  readonly id: string;
  health: number;
  readonly maxHealth: number;
  /** Posture multiplier for hits taken (e.g. boss resets slower). */
  postureTakenMultiplier: number;
  readonly posture: PostureSystem;
  attack: AttackState = { def: null, phase: 'idle', time: 0, swingId: 0, hitSet: new Set() };
  parryTimer = 0;
  guardTimer = 0;
  hitstun = 0;
  invuln = 0;
  dodgeTimer = 0;
  dead = false;
  private nextSwing = 1;

  parryWindow: number;
  perfectWindow: number;

  constructor(
    id: string,
    maxHealth: number,
    posture: PostureSystem,
    opts?: { parryWindow?: number; perfectWindow?: number; postureTakenMultiplier?: number },
  ) {
    this.id = id;
    this.maxHealth = maxHealth;
    this.health = maxHealth;
    this.posture = posture;
    this.parryWindow = opts?.parryWindow ?? 0.22;
    this.perfectWindow = opts?.perfectWindow ?? 0.1;
    this.postureTakenMultiplier = opts?.postureTakenMultiplier ?? 1;
  }

  get isAttacking(): boolean {
    return this.attack.phase !== 'idle';
  }

  get isStunned(): boolean {
    return this.hitstun > 0;
  }

  get isInvulnerable(): boolean {
    return this.invuln > 0 || this.dodgeTimer > 0;
  }

  get isGuarding(): boolean {
    return this.guardTimer > 0;
  }

  /** Start an attack if free to act. Returns true if it started. */
  tryStartAttack(def: AttackDef): boolean {
    if (this.dead || this.isAttacking || this.hitstun > 0 || this.posture.isBroken) return false;
    this.attack.def = def;
    this.attack.phase = def.windup > 0 ? 'windup' : 'active';
    this.attack.time = 0;
    this.attack.swingId = this.nextSwing++;
    this.attack.hitSet.clear();
    return true;
  }

  cancelAttack(): void {
    this.attack.phase = 'idle';
    this.attack.def = null;
    this.attack.time = 0;
  }

  beginParry(duration: number): void {
    if (this.dead) return;
    this.parryTimer = Math.max(this.parryTimer, duration);
    this.guardTimer = Math.max(this.guardTimer, duration + 0.12);
  }

  beginGuard(duration: number): void {
    if (this.dead) return;
    this.guardTimer = Math.max(this.guardTimer, duration);
  }

  beginDodge(duration: number): void {
    if (this.dead) return;
    this.dodgeTimer = Math.max(this.dodgeTimer, duration);
    this.cancelAttack();
  }

  /** Advance timers; returns true on the frame the active phase begins. */
  update(dt: number): { justActivated: boolean } {
    if (this.dead) return { justActivated: false };
    this.parryTimer = Math.max(0, this.parryTimer - dt);
    this.guardTimer = Math.max(0, this.guardTimer - dt);
    this.hitstun = Math.max(0, this.hitstun - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
    const broke = this.posture.update(dt);
    void broke;

    let justActivated = false;
    const def = this.attack.def;
    if (def && this.attack.phase !== 'idle') {
      this.attack.time += dt;
      if (this.attack.phase === 'windup' && this.attack.time >= def.windup) {
        this.attack.phase = 'active';
        this.attack.time -= def.windup;
        justActivated = true;
        this.attack.hitSet.clear();
      } else if (this.attack.phase === 'active' && this.attack.time >= def.active) {
        this.attack.phase = 'recovery';
        this.attack.time -= def.active;
      } else if (this.attack.phase === 'recovery' && this.attack.time >= def.recovery) {
        this.attack.phase = 'idle';
        this.attack.def = null;
        this.attack.time = 0;
      }
    }
    return { justActivated };
  }

  /**
   * Resolve `attacker`'s current swing against this defender.
   * The caller must invoke this only while the attacker's phase is `active`.
   * Returns 'none' if out of range, already hit this swing, or no active def.
   */
  resolveIncoming(
    attacker: CombatantCore,
    attackerSnap: ActorSnapshot,
    defenderSnap: ActorSnapshot,
  ): { outcome: CombatOutcome; damage: number; postureDamage: number; heavy: boolean; event?: CombatEvent } {
    const def = attacker.attack.def;
    if (!def || attacker.attack.phase !== 'active') return { outcome: 'none', damage: 0, postureDamage: 0, heavy: false };
    if (attacker.attack.hitSet.has(this.id)) return { outcome: 'none', damage: 0, postureDamage: 0, heavy: false };
    if (!isWithinSwing(attackerSnap, defenderSnap, def.range, def.depthTolerance, def.yTolerance)) {
      return { outcome: 'none', damage: 0, postureDamage: 0, heavy: false };
    }
    attacker.attack.hitSet.add(this.id);

    if (this.dead) return { outcome: 'none', damage: 0, postureDamage: 0, heavy: false };

    const heavy = def.heavy;
    const isParryActive = this.parryTimer > 0;
    const isPerfect = isParryActive && this.parryTimer > this.parryWindow - this.perfectWindow;

    // Dodge / i-frames: the attack whiffs.
    if (this.isInvulnerable) {
      return { outcome: 'dodged', damage: 0, postureDamage: 0, heavy, event: this.makeEvent(attacker, def, 'dodged', 0, 0, heavy) };
    }

    if (def.canDeflect && isParryActive) {
      const outcome: CombatOutcome = isPerfect ? 'perfectDeflect' : 'deflected';
      // Attacker takes strong posture damage; defender takes none.
      const postureDmg = isPerfect ? def.postureDamage * 1.9 : def.postureDamage * 1.45;
      const broke = attacker.posture.add(postureDmg);
      attacker.hitstun = Math.max(attacker.hitstun, isPerfect ? 0.1 : 0.06);
      if (broke) attacker.cancelAttack();
      return {
        outcome,
        damage: 0,
        postureDamage: postureDmg,
        heavy,
        event: this.makeEvent(attacker, def, outcome, 0, Math.round(postureDmg), heavy),
      };
    }

    if (!def.unblockable && this.isGuarding && !heavy) {
      // Normal block: small damage, large posture pressure, no hitstun chain.
      const dmg = Math.round(def.damage * 0.15);
      const postureDmg = def.postureDamage * 1.35 * this.postureTakenMultiplier;
      const broke = this.posture.add(postureDmg);
      this.health = Math.max(0, this.health - dmg);
      this.invuln = Math.max(this.invuln, 0.18);
      if (this.health <= 0) {
        this.dead = true;
        return { outcome: 'dead', damage: dmg, postureDamage: Math.round(postureDmg), heavy, event: this.makeEvent(attacker, def, 'dead', dmg, Math.round(postureDmg), heavy) };
      }
      return {
        outcome: 'blocked',
        damage: dmg,
        postureDamage: Math.round(postureDmg),
        heavy,
        event: this.makeEvent(attacker, def, broke ? 'blocked' : 'blocked', dmg, Math.round(postureDmg), heavy),
      };
    }

    if (!def.unblockable && this.isGuarding && heavy) {
      // Heavy guard-break: blocked but posture spiking.
      const dmg = Math.round(def.damage * 0.3);
      const postureDmg = def.postureDamage * 1.8 * this.postureTakenMultiplier;
      const broke = this.posture.add(postureDmg);
      this.health = Math.max(0, this.health - dmg);
      this.invuln = Math.max(this.invuln, 0.22);
      if (this.health <= 0) {
        this.dead = true;
        return { outcome: 'dead', damage: dmg, postureDamage: Math.round(postureDmg), heavy, event: this.makeEvent(attacker, def, 'dead', dmg, Math.round(postureDmg), heavy) };
      }
      void broke;
      return {
        outcome: 'blocked',
        damage: dmg,
        postureDamage: Math.round(postureDmg),
        heavy,
        event: this.makeEvent(attacker, def, 'blocked', dmg, Math.round(postureDmg), heavy),
      };
    }

    // Clean hit.
    const dmg = Math.round(def.damage);
    const postureDmg = def.postureDamage * this.postureTakenMultiplier;
    this.health = Math.max(0, this.health - dmg);
    const broke = this.posture.add(postureDmg);
    this.hitstun = Math.max(this.hitstun, broke ? 0 : 0.32);
    this.invuln = Math.max(this.invuln, 0.5);
    this.cancelAttack();
    // Parry ends on a clean hit.
    this.parryTimer = 0;
    this.guardTimer = 0;
    if (this.health <= 0) {
      this.dead = true;
      return { outcome: 'dead', damage: dmg, postureDamage: Math.round(postureDmg), heavy, event: this.makeEvent(attacker, def, 'dead', dmg, Math.round(postureDmg), heavy) };
    }
    return {
      outcome: 'hit',
      damage: dmg,
      postureDamage: Math.round(postureDmg),
      heavy,
      event: this.makeEvent(attacker, def, broke ? 'hit' : 'hit', dmg, Math.round(postureDmg), heavy),
    };
  }

  /** Apply a direct hit (used for finishers / takedowns that bypass swings). */
  applyDirectDamage(amount: number, postureAmount = 0): boolean {
    if (this.dead) return false;
    this.health = Math.max(0, this.health - amount);
    if (postureAmount > 0) this.posture.add(postureAmount * this.postureTakenMultiplier);
    if (this.health <= 0) this.dead = true;
    return true;
  }

  /** Silent hit that ignores invulnerability — for stealth takedowns and finishers. */
  applyLethalHit(postureAmount = 0): void {
    if (this.dead) return;
    this.health = 0;
    this.dead = true;
    if (postureAmount > 0) this.posture.add(postureAmount);
  }

  kill(): void {
    this.health = 0;
    this.dead = true;
    this.cancelAttack();
  }

  healFull(): void {
    this.health = this.maxHealth;
    this.posture.reset();
    this.dead = false;
    this.parryTimer = 0;
    this.guardTimer = 0;
    this.hitstun = 0;
    this.invuln = 0;
    this.dodgeTimer = 0;
    this.cancelAttack();
  }

  private makeEvent(
    attacker: CombatantCore,
    def: AttackDef,
    outcome: string,
    damage: number,
    postureDamage: number,
    heavy: boolean,
  ): CombatEvent {
    const kind: CombatEvent['kind'] =
      outcome === 'deflected' || outcome === 'perfectDeflect'
        ? outcome === 'perfectDeflect'
          ? 'perfect'
          : 'parried'
        : outcome === 'blocked'
          ? 'blocked'
          : outcome === 'dead'
            ? 'death'
            : outcome === 'dodged'
              ? 'dodged'
              : outcome === 'hit'
                ? 'hit'
                : 'hit';
    return {
      kind,
      attackerId: attacker.id,
      defenderId: this.id,
      attackId: def.id,
      outcome: outcome as CombatOutcome,
      damage,
      postureDamage,
      heavy,
    };
  }
}

export function makeCombatant(
  id: string,
  maxHealth: number,
  maxPosture: number,
  decayDelay: number,
  decayRate: number,
  staggerWindow: number,
  opts?: { parryWindow?: number; perfectWindow?: number; postureTakenMultiplier?: number },
): CombatantCore {
  return new CombatantCore(
    id,
    maxHealth,
    new PostureSystem(maxPosture, decayDelay, decayRate, staggerWindow),
    opts,
  );
}
