/**
 * Save-backed settings + runtime access used across the app.
 * Thin facade over SaveManager so Game code reads naturally.
 */

import { SaveManager, type EndingId, type Settings } from './SaveManager';
import { audio } from '../audio/AudioManager';

export class GameState {
  readonly saves: SaveManager;
  playing = false;
  paused = false;
  private sectionIndex = 0;
  private playTime = 0;
  private clock = 0;

  constructor() {
    this.saves = new SaveManager();
    this.applySettingsToAudio();
  }

  get settings(): Settings {
    return this.saves.settings;
  }

  get hasContinue(): boolean {
    return this.saves.hasContinue();
  }

  get checkpoint(): string | null {
    return this.saves.save.checkpoint;
  }

  get section(): number {
    return this.sectionIndex;
  }

  get playTimeSeconds(): number {
    return this.playTime;
  }

  update(dt: number): void {
    if (!this.playing || this.paused) return;
    this.playTime += dt;
    this.clock += dt;
    if (this.clock > 5) {
      this.clock = 0;
      this.saves.setPlayTime(this.playTime);
    }
  }

  onSettingsChange(patch: Partial<Settings>): void {
    this.saves.updateSettings(patch);
    this.applySettingsToAudio();
    if (patch.debugCollisions !== undefined) {
      // Scene reacts via settings read each frame.
    }
  }

  private applySettingsToAudio(): void {
    const s = this.settings;
    audio.setVolumes({ master: s.masterVolume, music: s.musicVolume, sfx: s.sfxVolume });
  }

  enterSection(index: number, checkpoint: string): void {
    this.sectionIndex = index;
    this.saves.writeCheckpoint(checkpoint, index, { playTime: this.playTime });
  }

  setCheckpoint(checkpoint: string, section: number): void {
    this.sectionIndex = section;
    this.saves.writeCheckpoint(checkpoint, section, { playTime: this.playTime });
  }

  saveEndingEnding(ending: EndingId): void {
    this.saves.setEnding(ending);
  }

  get ending(): EndingId | null {
    return this.saves.save.ending;
  }

  resetProgress(): void {
    this.saves.resetProgress();
    this.playTime = 0;
    this.sectionIndex = 0;
  }
}
