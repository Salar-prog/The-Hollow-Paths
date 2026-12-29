import type { Solid } from '../world/Motion';
import type { Rect2 } from '../ai/Perception';
import type { PatrolPoint } from '../ai/EnemyBrain';
import type { EnemyRole } from '../combat/CombatConfig';
import type { SectionId } from '../scene/Backdrops';

export type PropKind =
  | 'lantern'
  | 'bellpost'
  | 'gate'
  | 'shrinebell'
  | 'stone'
  | 'cart'
  | 'banner'
  | 'towerbell'
  | 'well'
  | 'statue'
  | 'fence'
  | 'crate'
  | 'brazier'
  | 'shrine';

export interface PropDef {
  kind: PropKind;
  x: number;
  y?: number;
  z?: number;
  scale?: number;
  lit?: boolean;
  color?: number;
  solid?: boolean;
  /** Size of the collision box if solid. */
  w?: number;
  h?: number;
  d?: number;
}

export interface EnemyDef {
  id: string;
  role: EnemyRole;
  x: number;
  z?: number;
  facing?: 1 | -1;
  patrol: PatrolPoint[];
  seed: number;
  /** Elite variant (tougher, for the Iron Guard encounter). */
  elite?: boolean;
  /** Optional dialogue shown the first time the player is spotted. */
  taunt?: string;
}

export interface EchoDef {
  id: string;
  x: number;
  z?: number;
  title: string;
  /** Lines of memory text. */
  text: string;
  /** Which illustrated echo motif to show. */
  motif: 'bell' | 'fire' | 'refuge' | 'shrine' | 'gate' | 'clapper' | 'lantern';
  /** Optional: 'puzzle' echoes teach the shrine order. */
  puzzle?: boolean;
}

export interface BellSpotDef {
  id: string;
  x: number;
  z?: number;
  /** Radius within which the charm can target this spot. */
  radius?: number;
  /** Where guards go to investigate (defaults to the spot position). */
  targetX?: number;
  targetZ?: number;
  label?: string;
}

export interface VaultDef {
  x: number;
  z?: number;
  /** Half-width of the vault zone. */
  w?: number;
  /** Height of the obstacle to clear. */
  h?: number;
}

export interface TriggerDef {
  id: string;
  x: number;
  /** Fire when player crosses x moving right (default) or entering radius. */
  once?: boolean;
  /** Story beat id handled by StoryDirector. */
  beat: string;
}

export interface ShrineBellDef {
  id: string;
  name: string;
  x: number;
  z?: number;
}

export interface LevelDef {
  id: SectionId;
  index: number;
  name: string;
  kicker: string;
  objective: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  camera: { minX: number; maxX: number; minY: number; maxY: number };
  spawn: { x: number; z: number };
  exitX: number;
  solids: Solid[];
  /** Line-of-sight blockers (XZ rectangles) — walls, carts, tall props. */
  blockers: Rect2[];
  enemies: EnemyDef[];
  echoes: EchoDef[];
  bellSpots: BellSpotDef[];
  vaults: VaultDef[];
  triggers: TriggerDef[];
  props: PropDef[];
  shrineBells?: ShrineBellDef[];
  /** Checkpoint id written when the player enters the section. */
  checkpoint: string;
  music: string;
  ambience: 'wind' | 'rain' | 'bamboo' | 'shrine' | 'fire' | 'none';
  weather: 'leaves' | 'rain' | 'fireflies' | 'embers' | 'petals' | 'dust';
  /** Ground surface for footstep sounds. */
  surface: 'stone' | 'earth' | 'wood';
  /** Boss arena gate closes at this X once the boss fight starts. */
  bossArena?: { x: number; width: number };
  /** Whether the level ends in a transition to the next section at exitX. */
  hasExit: boolean;
  /** Optional gate that opens once the shrine puzzle is solved. */
  puzzleGate?: { x: number; opensAt: number };
}

export interface LevelRuntimeHooks {
  onEchoUsed?: (id: string) => void;
}
