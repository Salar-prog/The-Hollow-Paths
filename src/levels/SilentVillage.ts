import type { LevelDef } from './types';
import { box } from '../world/Geometry';

const DEPTH = 1.1;

/**
 * Section 2 — The Silent Village.
 * Exploration, environmental storytelling, first Echo memory (taught in the road),
 * a stealth opportunity with a Lookout and a Wayfinder, and a bell charm distraction.
 */
export const SilentVillage: LevelDef = {
  id: 'village',
  index: 1,
  name: 'The Silent Village',
  kicker: 'Hollow Hearths',
  objective: 'Find the way through the village. Crouch past the lookout, or silence the bell.',
  minX: -6,
  maxX: 60,
  minZ: -DEPTH,
  maxZ: DEPTH,
  camera: { minX: -4, maxX: 58, minY: 0.5, maxY: 3.4 },
  spawn: { x: -3, z: 0 },
  exitX: 54,
  solids: [
    // Village houses / walls as low bump colliders for the lane
    box('house-1', 6, 10, -1, 2.1, -3.2, -0.55),
    box('house-2', 14, 19, -1, 2.2, 0.55, 3.2),
    box('house-3', 24, 28.5, -1, 2.0, -3.2, -0.45),
    // a cart to hide behind
    box('cart-1', 33, 35.6, -1, 1.1, -2.4, -0.45),
    box('well', 40, 42.2, -1, 1.05, 0.55, 2.6),
    // broken wall / cover near exit
    box('wall-exit', 46, 48, -1, 1.9, -3.2, -0.5),
    // low step to reach a shrine nook
    box('step-nook', 20.5, 22.2, -1, 0.5, 0.55, 2.2),
  ],
  blockers: [
    { minX: 6, maxX: 10, minZ: -3.2, maxZ: -0.55 },
    { minX: 14, maxX: 19, minZ: 0.55, maxZ: 3.2 },
    { minX: 24, maxX: 28.5, minZ: -3.2, maxZ: -0.45 },
    { minX: 33, maxX: 35.6, minZ: -2.4, maxZ: -0.45 },
    { minX: 40, maxX: 42.2, minZ: 0.55, maxZ: 2.6 },
    { minX: 46, maxX: 48, minZ: -3.2, maxZ: -0.5 },
  ],
  enemies: [
    {
      id: 'village-lookout',
      role: 'lookout',
      x: 26.5,
      z: 0.3,
      facing: -1,
      patrol: [
        { x: 25, z: 0.3, pause: 3 },
        { x: 29, z: -0.2, pause: 2.2 },
      ],
      seed: 201,
      taunt: 'Signal! There — by the well!',
    },
    {
      id: 'village-wayfinder',
      role: 'wayfinder',
      x: 44,
      z: -0.2,
      facing: -1,
      patrol: [
        { x: 43, z: -0.2, pause: 2 },
        { x: 50, z: 0, pause: 2.5 },
      ],
      seed: 202,
    },
  ],
  echoes: [
    {
      id: 'echo-village-1',
      x: 9.5,
      motif: 'refuge',
      title: 'Echo — The Hiding Place',
      text: 'They lived behind the false wall for a whole winter. Someone left rice at the door each dawn. Sada never gave his name, and the soldiers never learned the village was full.',
    },
    {
      id: 'echo-village-2',
      x: 40.8,
      motif: 'lantern',
      title: 'Echo — The Promise',
      text: 'A lantern set down in the well-hollow. “If the bells ever ring again, every survivor here will be found,” Sada said. “So they will not ring.” Ren remembers the words. Not the faith in them.',
    },
  ],
  bellSpots: [
    { id: 'village-bell-1', x: 21, radius: 2.4, targetX: 22, targetZ: -0.6, label: 'Echo bell — lure the lookout' },
    { id: 'village-bell-2', x: 37.6, radius: 2.4, targetX: 38.8, targetZ: 0.6, label: 'Echo bell — the well' },
  ],
  vaults: [],
  triggers: [
    { id: 'village-intro', x: -2, beat: 'village-intro' },
    { id: 'village-stealth', x: 21, beat: 'village-stealth' },
    { id: 'village-exit', x: 52, beat: 'village-exit' },
  ],
  props: [
    { kind: 'gate', x: 4.5, z: -0.3 },
    { kind: 'lantern', x: 8, z: 0.6, lit: true },
    { kind: 'lantern', x: 16, z: -0.6, lit: false },
    { kind: 'stone', x: 21.5, z: 1.0, scale: 1.8 },
    { kind: 'lantern', x: 28, z: 0.7, lit: true },
    { kind: 'cart', x: 34.4, z: -0.8 },
    { kind: 'lantern', x: 40.7, z: 0.6, lit: true },
    { kind: 'banner', x: 18, z: -0.1 },
    { kind: 'lantern', x: 49, z: 0.4, lit: true },
    { kind: 'gate', x: 53, z: -0.2 },
  ],
  checkpoint: 'village:entrance',
  music: 'village',
  ambience: 'wind',
  weather: 'leaves',
  surface: 'stone',
  hasExit: true,
};
