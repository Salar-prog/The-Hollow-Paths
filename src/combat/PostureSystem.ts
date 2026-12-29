/**
 * Posture simulation. Pure and testable, independent of rendering.
 *
 * Posture builds from being hit or blocked. After a quiet delay it decays.
 * When it reaches max, the actor is posture-broken (staggered): the caller
 * handles the state transition and the finite staggered window, then resets.
 */
export class PostureSystem {
  posture = 0;
  readonly maxPosture: number;
  readonly decayDelay: number;
  readonly decayRate: number;
  private sinceHit = 0;
  private broken = false;
  private staggerTimer = 0;
  private readonly staggerWindow: number;

  constructor(maxPosture: number, decayDelay: number, decayRate: number, staggerWindow: number) {
    this.maxPosture = maxPosture;
    this.decayDelay = decayDelay;
    this.decayRate = decayRate;
    this.staggerWindow = staggerWindow;
  }

  get fraction(): number {
    return this.maxPosture <= 0 ? 0 : Math.min(1, Math.max(0, this.posture / this.maxPosture));
  }

  get isBroken(): boolean {
    return this.broken;
  }

  get staggerRemaining(): number {
    return this.broken ? Math.max(0, this.staggerTimer) : 0;
  }

  /** Returns true on the exact call where posture breaks. */
  add(amount: number): boolean {
    if (this.broken || amount <= 0) return false;
    this.posture = Math.min(this.maxPosture, this.posture + amount);
    this.sinceHit = 0;
    if (this.posture >= this.maxPosture) {
      this.broken = true;
      this.staggerTimer = this.staggerWindow;
      return true;
    }
    return false;
  }

  /** Reset posture and clear broken state (used after a stagger window ends). */
  reset(): void {
    this.posture = 0;
    this.broken = false;
    this.staggerTimer = 0;
    this.sinceHit = 0;
  }

  update(dt: number): void {
    if (dt <= 0) return;
    if (this.broken) {
      this.staggerTimer -= dt;
      if (this.staggerTimer <= 0) this.reset();
      return;
    }
    this.sinceHit += dt;
    if (this.sinceHit >= this.decayDelay && this.posture > 0) {
      this.posture = Math.max(0, this.posture - this.decayRate * dt);
    }
  }
}
