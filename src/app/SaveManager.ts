export type EndingId = 'open' | 'hidden';
export type Difficulty = 'steady' | 'keen';

export interface Settings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  screenShake: number;
  parryAssist: boolean;
  difficulty: Difficulty;
  renderScale: number;
  debugCollisions: boolean;
}

export interface SaveData {
  version: number;
  checkpoint: string | null;
  section: number;
  ending: EndingId | null;
  seenEchoes: string[];
  defeatedEnemies: string[];
  settings: Settings;
  playTime: number;
}

export const DEFAULT_SETTINGS: Settings = {
  masterVolume: 0.75,
  musicVolume: 0.45,
  sfxVolume: 0.8,
  screenShake: 0.7,
  parryAssist: false,
  difficulty: 'steady',
  renderScale: 1,
  debugCollisions: false,
};

export const DEFAULT_SAVE: SaveData = {
  version: 1,
  checkpoint: null,
  section: 0,
  ending: null,
  seenEchoes: [],
  defeatedEnemies: [],
  settings: { ...DEFAULT_SETTINGS },
  playTime: 0,
};

const SAVE_KEY = 'the-hollow-path.save.v1';
const SETTINGS_KEY = 'the-hollow-path.settings.v1';

function clamp(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

export function sanitizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Settings>;
  return {
    masterVolume: clamp(r.masterVolume, 0, 1, DEFAULT_SETTINGS.masterVolume),
    musicVolume: clamp(r.musicVolume, 0, 1, DEFAULT_SETTINGS.musicVolume),
    sfxVolume: clamp(r.sfxVolume, 0, 1, DEFAULT_SETTINGS.sfxVolume),
    screenShake: clamp(r.screenShake, 0, 1, DEFAULT_SETTINGS.screenShake),
    parryAssist: typeof r.parryAssist === 'boolean' ? r.parryAssist : DEFAULT_SETTINGS.parryAssist,
    difficulty: r.difficulty === 'keen' ? 'keen' : 'steady',
    renderScale: clamp(r.renderScale, 0.6, 1.5, DEFAULT_SETTINGS.renderScale),
    debugCollisions: typeof r.debugCollisions === 'boolean' ? r.debugCollisions : false,
  };
}

export function sanitizeSave(raw: unknown): SaveData {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<SaveData>;
  return {
    version: 1,
    checkpoint: typeof r.checkpoint === 'string' ? r.checkpoint : null,
    section: Math.floor(clamp(r.section, 0, 4, 0)),
    ending: r.ending === 'open' || r.ending === 'hidden' ? r.ending : null,
    seenEchoes: Array.isArray(r.seenEchoes) ? r.seenEchoes.filter((x): x is string => typeof x === 'string') : [],
    defeatedEnemies: Array.isArray(r.defeatedEnemies)
      ? r.defeatedEnemies.filter((x): x is string => typeof x === 'string')
      : [],
    settings: sanitizeSettings(r.settings),
    playTime: clamp(r.playTime, 0, 100000, 0),
  };
}

/**
 * Defensive localStorage access: all errors (disabled storage, quota, corruption)
 * fall back to in-memory defaults so the game always starts.
 */
export class SaveManager {
  private memorySave: SaveData = sanitizeSave(null);
  private memorySettings: Settings = { ...DEFAULT_SETTINGS };
  private storageOk: boolean;
  private store: Storage | null;

  constructor(storage?: Storage | null) {
    let store: Storage | null;
    try {
      store = storage === undefined ? (typeof localStorage !== 'undefined' ? localStorage : null) : storage;
    } catch {
      store = null;
    }
    this.store = store;
    this.storageOk = store !== null;
    if (store) {
      try {
        const s = store.getItem(SETTINGS_KEY);
        if (s) this.memorySettings = sanitizeSettings(JSON.parse(s));
        const d = store.getItem(SAVE_KEY);
        if (d) this.memorySave = sanitizeSave(JSON.parse(d));
      } catch {
        // Corrupted or unreadable data: keep defaults, do not crash.
      }
    }
  }

  get settings(): Settings {
    return { ...this.memorySettings };
  }

  get save(): SaveData {
    return { ...this.memorySave, settings: this.settings };
  }

  hasContinue(): boolean {
    return this.memorySave.checkpoint !== null;
  }

  updateSettings(patch: Partial<Settings>): Settings {
    this.memorySettings = sanitizeSettings({ ...this.memorySettings, ...patch });
    this.writeSettings();
    return this.settings;
  }

  writeCheckpoint(checkpoint: string, section: number, extra?: Partial<SaveData>): void {
    this.memorySave = sanitizeSave({
      ...this.memorySave,
      checkpoint,
      section,
      ...extra,
    });
    this.writeSave();
  }

  markEcho(id: string): void {
    if (!this.memorySave.seenEchoes.includes(id)) {
      this.memorySave.seenEchoes.push(id);
      this.writeSave();
    }
  }

  markEnemyDefeated(id: string): void {
    if (!this.memorySave.defeatedEnemies.includes(id)) {
      this.memorySave.defeatedEnemies.push(id);
      this.writeSave();
    }
  }

  setEnding(ending: EndingId): void {
    this.memorySave = sanitizeSave({ ...this.memorySave, ending });
    this.writeSave();
  }

  setPlayTime(seconds: number): void {
    this.memorySave.playTime = Math.max(0, seconds);
    // Save play time less often by only persisting on checkpoints/ending.
  }

  persist(): void {
    this.writeSave();
    this.writeSettings();
  }

  resetProgress(): void {
    const settings = this.settings;
    this.memorySave = { ...sanitizeSave(null), settings };
    this.writeSave();
  }

  private writeSettings(): void {
    if (!this.storageOk || !this.store) return;
    try {
      this.store.setItem(SETTINGS_KEY, JSON.stringify(this.memorySettings));
    } catch {
      this.storageOk = false;
    }
  }

  private writeSave(): void {
    if (!this.storageOk || !this.store) return;
    try {
      this.store.setItem(SAVE_KEY, JSON.stringify(this.memorySave));
    } catch {
      this.storageOk = false;
    }
  }
}
