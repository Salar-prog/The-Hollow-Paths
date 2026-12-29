/**
 * Segmented world geometry helpers. Authored as axis-aligned solid boxes;
 * step-up ledges, vault obstacles and walls are all the same shape so
 * movement + LOS + debug drawing come free.
 */

import type { Solid } from '../world/Motion';
import type { Rect2 } from '../ai/Perception';

export function box(id: string, minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number): Solid {
  return { id, minX, maxX, minY, maxY, minZ, maxZ };
}

export function blockersFromSolids(solids: readonly Solid[], minHeight = 0.9): Rect2[] {
  const out: Rect2[] = [];
  for (const s of solids) {
    const h = s.maxY - s.minY;
    if (h < minHeight) continue;
    // A blocker is tall enough to hide the player behind in the lane.
    if (s.maxZ - s.minZ < 0.35) continue;
    out.push({ minX: s.minX, maxX: s.maxX, minZ: s.minZ, maxZ: s.maxZ });
  }
  return out;
}
