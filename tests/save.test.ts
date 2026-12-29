import { describe, expect, it } from 'vitest';
import { SaveManager, sanitizeSave, sanitizeSettings, DEFAULT_SETTINGS } from '../src/app/SaveManager';

class MemStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }
  key(i: number): string | null {
    return [...this.map.keys()][i] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

describe('SaveManager', () => {
  it('starts with defaults when storage is empty', () => {
    const s = new SaveManager(new MemStorage());
    expect(s.hasContinue()).toBe(false);
    expect(s.settings).toEqual(DEFAULT_SETTINGS);
    expect(s.save.ending).toBeNull();
  });

  it('persists checkpoint, settings and ending', () => {
    const store = new MemStorage();
    const a = new SaveManager(store);
    a.updateSettings({ parryAssist: true, masterVolume: 0.5 });
    a.writeCheckpoint('village:bamboo_gate', 2);
    a.setEnding('hidden');

    const b = new SaveManager(store);
    expect(b.hasContinue()).toBe(true);
    expect(b.save.checkpoint).toBe('village:bamboo_gate');
    expect(b.save.section).toBe(2);
    expect(b.save.ending).toBe('hidden');
    expect(b.settings.parryAssist).toBe(true);
    expect(b.settings.masterVolume).toBe(0.5);
  });

  it('survives corrupted storage JSON', () => {
    const store = new MemStorage();
    store.setItem('the-hollow-path.save.v1', '{not valid json');
    store.setItem('the-hollow-path.settings.v1', '][]');
    const s = new SaveManager(store);
    expect(s.settings).toEqual(DEFAULT_SETTINGS);
    expect(s.hasContinue()).toBe(false);
    // Still writable afterwards.
    s.writeCheckpoint('road:start', 0);
    expect(s.hasContinue()).toBe(true);
  });

  it('survives storage being unavailable', () => {
    const throwing: Storage = {
      length: 0,
      clear() { throw new Error('denied'); },
      getItem() { throw new Error('denied'); },
      key() { return null; },
      removeItem() { throw new Error('denied'); },
      setItem() { throw new Error('denied'); },
    };
    const s = new SaveManager(throwing);
    expect(s.settings).toEqual(DEFAULT_SETTINGS);
    expect(() => s.writeCheckpoint('x', 1)).not.toThrow();
    expect(s.hasContinue()).toBe(true);
  });

  it('sanitizes out-of-range and malformed fields', () => {
    const s = sanitizeSave({ checkpoint: 42, section: 99, ending: 'evil', seenEchoes: ['a', 5, null], playTime: -3, settings: { masterVolume: 9 } });
    expect(s.checkpoint).toBeNull();
    expect(s.section).toBe(4);
    expect(s.ending).toBeNull();
    expect(s.seenEchoes).toEqual(['a']);
    expect(s.playTime).toBe(0);
    expect(s.settings.masterVolume).toBe(1);
  });

  it('settings clamp and fall back to defaults', () => {
    const st = sanitizeSettings({ sfxVolume: -1, parryAssist: 'yes', difficulty: 'nightmare', renderScale: 1e6 });
    expect(st.sfxVolume).toBe(0);
    expect(st.parryAssist).toBe(false);
    expect(st.difficulty).toBe('steady');
    expect(st.renderScale).toBe(1.5);
  });

  it('resetProgress clears checkpoint and ending but keeps settings', () => {
    const store = new MemStorage();
    const s = new SaveManager(store);
    s.updateSettings({ sfxVolume: 0.2 });
    s.writeCheckpoint('road:start', 0);
    s.setEnding('open');
    s.resetProgress();
    expect(s.hasContinue()).toBe(false);
    expect(s.save.ending).toBeNull();
    expect(s.settings.sfxVolume).toBe(0.2);
  });

  it('echo and defeated-enemy markers dedupe', () => {
    const s = new SaveManager(new MemStorage());
    s.markEcho('e1');
    s.markEcho('e1');
    s.markEnemyDefeated('g1');
    s.markEnemyDefeated('g1');
    expect(s.save.seenEchoes).toEqual(['e1']);
    expect(s.save.defeatedEnemies).toEqual(['g1']);
  });
});
