import type { LevelDef } from './types';
import { box } from '../world/Geometry';

const DEPTH = 1.1;

/**
 * Section 4 — The Forgotten Shrine.
 * A short Echo-based three-bell puzzle, story revelation, and the approach
 * to the bell tower. Solving the puzzle opens the shrine's inner gate.
 */
export const ForgottenShrine: LevelDef = {
  id: 'shrine',
  index: 3,
  name: 'The Forgotten Shrine',
  kicker: 'What Was Kept',
  objective: 'Listen to the shrine’s memories. Ring the three bells in the order they teach.',
  minX: -6,
  maxX: 58,
  minZ: -DEPTH,
  maxZ: DEPTH,
  camera: { minX: -4, maxX: 56, minY: 0.5, maxY: 3.6 },
  spawn: { x: -3, z: 0 },
  exitX: 53,
  solids: [
    // shrine courtyard walls framing the puzzle clearing
    box('shrine-wall-1', 8, 10, -1, 2.2, -3.2, -0.65),
    box('shrine-wall-2', 14, 16, -1, 2.2, 0.65, 3.2),
    // the shrine platform (low, walkable step)
    box('shrine-platform', 24, 42, -1, 0.35, -2.8, 2.8),
    // pillar either side of the bell gate (closes until puzzle solved)
    box('bell-gate-pier-a', 43, 44.2, -1, 2.6, -3.2, 0.4),
    box('bell-gate-pier-b', 43, 44.2, -1, 2.6, 1.0, 3.2),
    // low stone at the tower approach
    box('approach-step', 49.5, 51.5, -1, 0.5, -2.2, 2.2),
  ],
  blockers: [
    { minX: 8, maxX: 10, minZ: -3.2, maxZ: -0.65 },
    { minX: 14, maxX: 16, minZ: 0.65, maxZ: 3.2 },
    { minX: 43, maxX: 44.2, minZ: -3.2, maxZ: 0.4 },
    { minX: 43, maxX: 44.2, minZ: 1.0, maxZ: 3.2 },
  ],
  enemies: [],
  echoes: [
    {
      id: 'echo-shrine-1',
      x: 11.8,
      motif: 'shrine',
      title: 'Echo — The Keeper’s Lesson',
      text: '“Three bells keep the valley’s measure,” Sada taught the apprentices. “First the Reed, thin and near. Then the Deep, that remembers the mountain’s weight. Last the Crane, so help knows where to land.”',
      puzzle: true,
    },
    {
      id: 'echo-shrine-2',
      x: 18.5,
      motif: 'clapper',
      title: 'Echo — The Clapper Kept',
      text: 'He kept the clapper. Ren’s hand closes on it. On the night the bells fell silent, Sada did not curse him — he hid him. “A boy who rings the wrong bell is not a crime,” he said. “A valley that forgets is.”',
      puzzle: true,
    },
    {
      id: 'echo-shrine-3',
      x: 29,
      motif: 'fire',
      title: 'Echo — The Survivors’ Names',
      text: 'Chalk marks on the shrine’s back wall: forty-one names, some scratched out, some still wet. Sada writes them every spring so the valley cannot pretend it was always empty. He will not let them be forgotten. He will not let them be found.',
    },
  ],
  shrineBells: [
    { id: 'reed', name: 'Reed Bell', x: 27.5, z: 0.2 },
    { id: 'deep', name: 'Deep Bell', x: 32.5, z: -0.2 },
    { id: 'crane', name: 'Crane Bell', x: 37.5, z: 0.2 },
  ],
  bellSpots: [
    { id: 'shrine-bell-1', x: 12, radius: 2.4, targetX: 12.5, targetZ: 0, label: 'Echo bell' },
    { id: 'shrine-bell-2', x: 20, radius: 2.4, targetX: 20.5, targetZ: 0, label: 'Echo bell' },
  ],
  vaults: [],
  triggers: [
    { id: 'shrine-intro', x: -2, beat: 'shrine-intro' },
    { id: 'shrine-solved', x: 42, beat: 'shrine-solved' },
    { id: 'shrine-exit', x: 52, beat: 'shrine-exit' },
  ],
  props: [
    { kind: 'gate', x: 5, z: -0.3 },
    { kind: 'stone', x: 12, z: 0.3, scale: 2.0 },
    { kind: 'brazier', x: 11, z: -0.9, lit: true },
    { kind: 'stone', x: 19.5, z: -0.2, scale: 1.7 },
    { kind: 'brazier', x: 22.5, z: 0.8, lit: true },
    { kind: 'shrine', x: 34, z: -1.5 },
    { kind: 'brazier', x: 26, z: -0.9, lit: true },
    { kind: 'brazier', x: 39, z: -0.9, lit: true },
    { kind: 'statue', x: 34, z: 1.0 },
    { kind: 'gate', x: 43.6, z: 0 },
    { kind: 'bellpost', x: 47, z: -1.2 },
    { kind: 'lantern', x: 50.5, z: 0.7, lit: true },
  ],
  checkpoint: 'shrine:entrance',
  music: 'shrine',
  ambience: 'shrine',
  weather: 'petals',
  surface: 'stone',
  hasExit: true,
  puzzleGate: { x: 43.6, opensAt: 43.6 },
};
