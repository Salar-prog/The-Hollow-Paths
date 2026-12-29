export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface ActorSnapshot {
  id: string;
  pos: Vec3Like;
  facing: 1 | -1;
  radius: number;
  height: number;
}

/**
 * One swing's worth of hit state. A swing can hit any given target at most
 * once, even though the active window lasts several frames.
 */
export class SwingHitTracker {
  private hitIds = new Set<string>();

  begin(): void {
    this.hitIds.clear();
  }

  tryHit(targetId: string): boolean {
    if (this.hitIds.has(targetId)) return false;
    this.hitIds.add(targetId);
    return true;
  }

  hasHit(targetId: string): boolean {
    return this.hitIds.has(targetId);
  }
}

/**
 * Geometric hit test for a melee swing.
 *
 * The hit volume is independent of the (purely visual) 2D sword sprite: a
 * forward capsule from the attacker's position, stretched `range` ahead of
 * the facing direction, with a depth tolerance for the narrow lane and a
 * vertical tolerance so a jump over a low sweep can avoid it.
 */
export function isWithinSwing(
  attacker: ActorSnapshot,
  defender: ActorSnapshot,
  range: number,
  depthTolerance: number,
  yTolerance: number,
): boolean {
  const dx = defender.pos.x - attacker.pos.x;
  const dz = defender.pos.z - attacker.pos.z;
  const dy = (defender.pos.y + defender.height * 0.5) - (attacker.pos.y + attacker.height * 0.5);

  const forwardDist = dx * attacker.facing;
  const bodyReach = defender.radius + 0.25;
  if (forwardDist < -bodyReach) return false;
  if (forwardDist > range + bodyReach) return false;
  if (Math.abs(dz) > depthTolerance + defender.radius * 0.4) return false;
  if (Math.abs(dy) > yTolerance) return false;
  return true;
}

/** Distance along X between two actors (ignoring depth), for spacing AI. */
export function xDistance(a: Vec3Like, b: Vec3Like): number {
  return Math.abs(a.x - b.x);
}
