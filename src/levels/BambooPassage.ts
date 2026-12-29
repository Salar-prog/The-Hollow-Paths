import type { LevelDef } from './types';
import { box } from '../world/Geometry';

const DEPTH = 1.1;

/**
 * Section 3 — The Bamboo Passage.
 * Patrol observation, bell distraction, an optional stealth bypass route,
 * an Iron Guard elite encounter, and a short traversal section.
 */
export const BambooPassage: LevelDef = {
  id: 'bamboo',
  index: 2,
  name: 'The Bamboo Passage',
  kicker: 'Green Silence',
  objective: 'Read the patrol. Use the bell to draw them off, then pass the tunnel unseen.',
  minX: -6,
  maxX: 66,
  minZ: -DEPTH,
  maxZ: DEPTH,
  camera: { minX: -4, maxX: 64, minY: 0.5, maxY: 3.4 },
  spawn: { x: -3, z: 0 },
  exitX: 60,
  solids: [
    box('bamboo-wall-1', 11, 13, -1, 2.2, -3.2, -0.6),
    box('bamboo-wall-2', 20, 22.5, -1, 2.2, 0.6, 3.2),
    // the vault ledge route (optional stealth bypass over low stone)
    box('bypass-ledge', 30, 32, -1, 0.55, 0.4, 2.4),
    box('bypass-wall', 32.4, 33.2, -1, 1.0, -3.2, -0.2),
    // the passage gate — must go through it, with the elite in the clearing
    box('passage-wall-a', 39, 41, -1, 2.3, -3.2, -0.75),
    box('passage-wall-b', 39, 41, -1, 2.3, 0.75, 3.2),
    // stone steps at the tunnel exit
    box('steps', 48, 50.5, -1, 0.55, -2.6, 2.6),
    box('tunnel-wall', 55, 57, -1, 2.4, -3.2, -0.55),
  ],
  blockers: [
    { minX: 11, maxX: 13, minZ: -3.2, maxZ: -0.6 },
    { minX: 20, maxX: 22.5, minZ: 0.6, maxZ: 3.2 },
    { minX: 30, maxX: 33.2, minZ: 0.4, maxZ: 2.4 },
    { minX: 39, maxX: 41, minZ: -3.2, maxZ: -0.75 },
    { minX: 39, maxX: 41, minZ: 0.75, maxZ: 3.2 },
    { minX: 55, maxX: 57, minZ: -3.2, maxZ: -0.55 },
  ],
  enemies: [
    {
      id: 'bamboo-instigator',
      role: 'wayfinder',
      x: 31,
      z: -0.3,
      facing: -1,
      patrol: [
        { x: 30, z: -0.3, pause: 1.5 },
        { x: 33.5, z: -0.3, pause: 1.5 },
      ],
      seed: 301,
    },
    {
      id: 'bamboo-elite',
      role: 'iron',
      x: 45,
      z: 0,
      facing: -1,
      patrol: [
        { x: 43, z: 0, pause: 1.8 },
        { x: 47, z: 0, pause: 1.8 },
      ],
      seed: 302,
      elite: true,
      taunt: 'None pass the Gate of Bamboo.',
    },
    {
      id: 'bamboo-lookout',
      role: 'lookout',
      x: 52,
      z: 0.4,
      facing: -1,
      patrol: [
        { x: 50, z: 0.4, pause: 2.4 },
        { x: 54, z: 0.2, pause: 2.4 },
      ],
      seed: 303,
    },
  ],
  echoes: [
    {
      id: 'echo-bamboo-1',
      x: 15.5,
      motif: 'gate',
      title: 'Echo — The Lookout’s Habit',
      text: 'The lookouts always watch the sound before the shadow. A bell, a dropped lantern, a snapped twig — they turn toward the story, not the person. Ren learned that in the evacuation. He learned it the hard way.',
    },
    {
      id: 'echo-bamboo-2',
      x: 36.5,
      motif: 'bell',
      title: 'Echo — A Bell Without a Clapper',
      text: 'The clapper in Ren’s pack has been silent for years. Yet each night the valley rings. Someone else has been pulling the rope — someone who knows the old paths as well as he does.',
    },
  ],
  bellSpots: [
    { id: 'bamboo-bell-1', x: 24, radius: 2.4, targetX: 26, targetZ: 0.3, label: 'Echo bell — pull the guard east' },
    { id: 'bamboo-bell-2', x: 37, radius: 2.4, targetX: 35, targetZ: 0.2, label: 'Echo bell — draw the guard away' },
  ],
  vaults: [
    { x: 32.0, z: 1.3, w: 1.3, h: 1.0 },
  ],
  triggers: [
    { id: 'bamboo-intro', x: -2, beat: 'bamboo-intro' },
    { id: 'bamboo-elite', x: 39.5, beat: 'bamboo-elite' },
    { id: 'bamboo-exit', x: 58, beat: 'bamboo-exit' },
  ],
  props: [
    { kind: 'lantern', x: 2, z: -0.9, lit: true },
    { kind: 'bellpost', x: 8, z: -1.3 },
    { kind: 'banner', x: 13, z: 0.1 },
    { kind: 'lantern', x: 21, z: 0.8, lit: true },
    { kind: 'stone', x: 29, z: 0.1, scale: 1.5 },
    { kind: 'banner', x: 40, z: 0 },
    { kind: 'lantern', x: 42, z: -0.9, lit: true },
    { kind: 'bellpost', x: 49, z: -1.2 },
    { kind: 'gate', x: 56, z: -0.2 },
    { kind: 'lantern', x: 58, z: 0.7, lit: true },
  ],
  checkpoint: 'bamboo:entrance',
  music: 'bamboo',
  ambience: 'bamboo',
  weather: 'fireflies',
  surface: 'earth',
  hasExit: true,
};
