import type { LevelDef } from './types';
import { box } from '../world/Geometry';

const DEPTH = 1.1;

/**
 * Section 5 — The Last Guardian.
 * The bell tower courtyard: Sada's duel in two phases, the defeat, the
 * choice and both endings. No stealth here — the whole space is a single
 * readable arena with flanking pillars.
 */
export const BellTower: LevelDef = {
  id: 'tower',
  index: 4,
  name: 'The Last Guardian',
  kicker: 'Bell Tower',
  objective: 'Climb to the bell tower. Face Sada. Decide what the valley’s silence is worth.',
  minX: -6,
  maxX: 42,
  minZ: -DEPTH,
  maxZ: DEPTH,
  camera: { minX: -4, maxX: 40, minY: 0.5, maxY: 3.5 },
  spawn: { x: -3, z: 0 },
  exitX: 99,
  solids: [
    // arena pillars (flank, out of the centre lane)
    box('pillar-1', 14, 15.2, -1, 3.0, -3.2, -1.6),
    box('pillar-2', 14, 15.2, -1, 3.0, 1.6, 3.2),
    box('pillar-3', 28, 29.2, -1, 3.0, -3.2, -1.6),
    box('pillar-4', 28, 29.2, -1, 3.0, 1.6, 3.2),
    // a low step on each side of the arena
    box('arena-step-a', 10, 11.2, -1, 0.4, -2.6, -1.4),
    box('arena-step-b', 32, 33.2, -1, 0.4, 1.4, 2.6),
  ],
  blockers: [
    { minX: 14, maxX: 15.2, minZ: -3.2, maxZ: -1.6 },
    { minX: 14, maxX: 15.2, minZ: 1.6, maxZ: 3.2 },
    { minX: 28, maxX: 29.2, minZ: -3.2, maxZ: -1.6 },
    { minX: 28, maxX: 29.2, minZ: 1.6, maxZ: 3.2 },
  ],
  enemies: [],
  echoes: [
    {
      id: 'echo-tower-1',
      x: 4,
      motif: 'bell',
      title: 'Echo — The Tower’s Heart',
      text: 'The great bell of Amahara. Its voice used to carry from the shrine to the farthest pass. Ren’s clapper fits its throat as if it never left his hands. It was always meant to ring again. The question is only who it calls.',
    },
  ],
  bellSpots: [],
  vaults: [],
  triggers: [
    { id: 'tower-intro', x: -2, beat: 'tower-intro' },
    { id: 'boss-start', x: 7, beat: 'boss-start' },
  ],
  props: [
    { kind: 'gate', x: 3, z: -0.2 },
    { kind: 'brazier', x: 9, z: -0.9, lit: true },
    { kind: 'brazier', x: 9, z: 0.9, lit: true },
    { kind: 'bellpost', x: 12, z: -1.2 },
    { kind: 'brazier', x: 21, z: -0.9, lit: true },
    { kind: 'brazier', x: 21, z: 0.9, lit: true },
    { kind: 'bellpost', x: 31, z: -1.2 },
    { kind: 'towerbell', x: 36.5, z: -0.6 },
    { kind: 'brazier', x: 34, z: 0.9, lit: true },
  ],
  checkpoint: 'tower:courtyard',
  music: 'tower',
  ambience: 'shrine',
  weather: 'embers',
  surface: 'stone',
  hasExit: false,
  bossArena: { x: 6.2, width: 30 },
};
