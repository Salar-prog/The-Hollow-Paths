import type { LevelDef } from './types';
import { box } from '../world/Geometry';

const DEPTH = 1.1;

/** Section 1 — The Abandoned Road. On a first pass: tutorial movement, an Echo memory, first guard, first successful deflection. */
export const AbandonedRoad: LevelDef = {
  id: 'road',
  index: 0,
  name: 'The Abandoned Road',
  kicker: 'Threshold',
  objective: 'Follow the old road east. Watch the lane: W / S moves through depth.',
  minX: -8,
  maxX: 56,
  minZ: -DEPTH,
  maxZ: DEPTH,
  camera: { minX: -6, maxX: 54, minY: 0.5, maxY: 3.4 },
  spawn: { x: -3, z: 0 },
  exitX: 50,
  solids: [
    // a low ruined ledge to jump onto
    box('ledge-a', 4.5, 7.5, -1, 0.55, -2.5, 2.5),
    // a heavier broken wall you vault over
    box('vault-wall', 18.5, 19.3, -1, 1.05, -2, 0.1),
    box('vault-wall-b', 18.5, 19.3, -1, 1.05, 0.7, 2),
    // player can slip through the middle gap (z -0.1 .. 0.7 open) — depth-lane lesson
    // a tall ruined gate pier you can't jump
    box('gate-pier', 30, 32, -1, 2.4, -3, 0.6),
    // low ledge before the guard
    box('pre-guard-ledge', 26, 28.5, -1, 0.55, -2.5, 2.5),
  ],
  blockers: [
    { minX: 30, maxX: 32, minZ: -3, maxZ: 0.6 },
  ],
  enemies: [
    {
      id: 'road-guard-1',
      role: 'wayfinder',
      x: 35,
      z: 0,
      facing: -1,
      patrol: [
        { x: 33, z: 0, pause: 2 },
        { x: 38, z: 0, pause: 2.5 },
      ],
      seed: 101,
      taunt: 'Hold there. The road is closed.',
    },
  ],
  echoes: [
    {
      id: 'echo-road-1',
      x: 8.5,
      motif: 'bell',
      title: 'Echo — Ashfall Night',
      text: 'The bell rang itself clear and bright, and the help that came found only empty smoke. “Ren — silence the bell!” Sada’s voice, still steady. But the rope was already in Ren’s hand.',
    },
  ],
  bellSpots: [
    { id: 'road-bell-spot', x: 12.5, radius: 2.4, targetX: 13.5, targetZ: -0.4, label: 'Echo bell — distract' },
  ],
  vaults: [{ x: 18.9, z: 0.3, w: 1.15, h: 1.05 }],
  triggers: [
    { id: 'road-intro', x: -3.5, beat: 'road-intro' },
    { id: 'road-depth', x: 3, beat: 'road-depth' },
    { id: 'road-echo', x: 6, beat: 'road-echo' },
    { id: 'road-first-guard', x: 31, beat: 'road-first-guard' },
  ],
  props: [
    { kind: 'bellpost', x: 2, z: -1.3 },
    { kind: 'lantern', x: 6, z: -1, lit: true },
    { kind: 'stone', x: 8.3, z: 0.2, scale: 2.2 },
    { kind: 'lantern', x: 12, z: -1.05, lit: true },
    { kind: 'gate', x: 31, z: -0.3 },
    { kind: 'lantern', x: 40, z: -1, lit: true },
    { kind: 'bellpost', x: 44, z: -1.3 },
    { kind: 'fence', x: 15, z: -1.1 },
    { kind: 'banner', x: 31, z: -0.1 },
  ],
  checkpoint: 'road:entrance',
  music: 'road',
  ambience: 'wind',
  weather: 'leaves',
  surface: 'earth',
  hasExit: true,
};
