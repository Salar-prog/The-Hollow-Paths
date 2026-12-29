/**
 * Original procedural audio: Web Audio synthesis for all sound effects,
 * ambience and short music motifs. No external audio assets, no autoplay:
 * the AudioContext is created only after a user gesture (title "Begin").
 */

interface MusicMood {
  root: number; // Hz
  scale: number[]; // semitone offsets
  tempo: number; // seconds per pluck
  drone: number[]; // chord frequencies
  pluckGain: number;
  droneGain: number;
  shimmer: boolean;
}

const MOODS: Record<string, MusicMood> = {
  title: {
    root: 146.83,
    scale: [0, 3, 5, 7, 10, 12, 15],
    tempo: 0.9,
    drone: [73.42, 110, 146.83],
    pluckGain: 0.22,
    droneGain: 0.12,
    shimmer: true,
  },
  road: {
    root: 130.81,
    scale: [0, 3, 5, 7, 10, 12],
    tempo: 1.1,
    drone: [65.41, 98, 130.81],
    pluckGain: 0.16,
    droneGain: 0.14,
    shimmer: false,
  },
  village: {
    root: 110,
    scale: [0, 2, 3, 7, 8, 10, 12],
    tempo: 1.4,
    drone: [55, 82.41, 110],
    pluckGain: 0.12,
    droneGain: 0.16,
    shimmer: true,
  },
  bamboo: {
    root: 123.47,
    scale: [0, 3, 5, 7, 10],
    tempo: 0.8,
    drone: [61.74, 92.5, 123.47],
    pluckGain: 0.14,
    droneGain: 0.12,
    shimmer: true,
  },
  shrine: {
    root: 98,
    scale: [0, 2, 5, 7, 9, 12],
    tempo: 1.6,
    drone: [49, 73.42, 98],
    pluckGain: 0.1,
    droneGain: 0.18,
    shimmer: true,
  },
  boss: {
    root: 110,
    scale: [0, 1, 3, 5, 7, 8, 10],
    tempo: 0.42,
    drone: [55, 82.41, 110, 164.81],
    pluckGain: 0.16,
    droneGain: 0.2,
    shimmer: false,
  },
  ending: {
    root: 146.83,
    scale: [0, 2, 4, 7, 9, 12],
    tempo: 1.3,
    drone: [73.42, 110, 146.83, 185],
    pluckGain: 0.18,
    droneGain: 0.14,
    shimmer: true,
  },
  silent: {
    root: 110,
    scale: [0, 3, 7],
    tempo: 3,
    drone: [55, 82.41],
    pluckGain: 0.0,
    droneGain: 0.06,
    shimmer: false,
  },
};

export interface SfxOptions {
  /** -1 (left) .. 1 (right) panning. */
  pan?: number;
  volume?: number;
  rate?: number;
}

export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private mood: string = 'silent';
  private moodTimer: number | null = null;
  private pluckStep = 0;
  private droneNodes: AudioNode[] = [];
  private ambienceNode: AudioNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceKind = 'none';
  private volumes = { master: 0.75, music: 0.45, sfx: 0.8 };
  private started = false;
  private musicTimer: number | null = null;

  get isStarted(): boolean {
    return this.started;
  }

  /** Must be called from a user gesture. Safe to call repeatedly. */
  start(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      this.ctx = new Ctor();
    } catch {
      return;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.volumes.master;
    this.master.connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.volumes.music;
    this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = this.volumes.sfx;
    this.sfxBus.connect(this.master);

    // Pre-render a 2s white-noise buffer once (reused for all noise sounds).
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let seed = 12345;
    for (let i = 0; i < len; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = (seed / 4294967296) * 2 - 1;
    }
    this.noiseBuffer = buf;
    this.started = true;
    this.applyMood(this.mood);
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setVolumes(v: { master: number; music: number; sfx: number }): void {
    this.volumes = { ...v };
    if (this.master) this.master.gain.value = v.master;
    if (this.musicBus) this.musicBus.gain.value = v.music;
    if (this.sfxBus) this.sfxBus.gain.value = v.sfx;
  }

  // ------------------------------------------------------------------ music

  applyMood(mood: string): void {
    if (!this.ctx || !this.musicBus) {
      this.mood = mood;
      return;
    }
    if (mood === this.mood && this.musicTimer !== null) return;
    this.mood = mood;
    this.stopMusic();
    const m = MOODS[mood] ?? MOODS.silent!;
    this.buildDrone(m);
    if (m.pluckGain > 0) {
      const tick = () => {
        if (!this.ctx || this.mood !== mood) return;
        this.playPluck(m);
        this.pluckStep++;
        this.musicTimer = window.setTimeout(tick, m.tempo * 1000 * (0.85 + 0.3 * ((this.pluckStep * 37) % 7) / 7));
      };
      tick();
    }
  }

  stopMusic(): void {
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    for (const n of this.droneNodes) {
      try {
        if (n instanceof OscillatorNode) n.stop();
        n.disconnect();
      } catch {
        /* already stopped */
      }
    }
    this.droneNodes = [];
  }

  private buildDrone(m: MusicMood): void {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    for (let i = 0; i < m.drone.length; i++) {
      const f = m.drone[i]!;
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(m.droneGain / (i + 1.2), now + 2.5);
      // Slow breath so the drone never sits static.
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07 + i * 0.029;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = m.droneGain * 0.18;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);
      osc.connect(g);
      g.connect(this.musicBus);
      osc.start(now);
      lfo.start(now);
      this.droneNodes.push(osc, lfo, g);
    }
    if (m.shimmer) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = m.root * 4;
      const g = ctx.createGain();
      g.gain.value = 0;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.12;
      const lg = ctx.createGain();
      lg.gain.value = 0.018;
      lfo.connect(lg);
      lg.connect(g.gain);
      osc.connect(g);
      g.connect(this.musicBus);
      osc.start(now);
      lfo.start(now);
      this.droneNodes.push(osc, lfo, g);
    }
  }

  private playPluck(m: MusicMood): void {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Deterministic wandering melody: a slow phrase pattern over the scale.
    const phrase = [0, 2, 1, 3, 2, 5, 3, 1, 0, 4, 2, 1];
    const note = phrase[this.pluckStep % phrase.length]!;
    const offset = m.scale[note % m.scale.length]!;
    const octave = note >= 5 ? 12 : 0;
    const freq = m.root * Math.pow(2, (offset + octave) / 12) * (this.pluckStep % 16 === 15 ? 0.5 : 1);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 2.002;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(m.pluckGain, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 1.1);
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2200;
    osc.connect(g);
    osc2.connect(g2);
    g2.connect(g);
    g.connect(lp);
    lp.connect(this.musicBus);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 1.2);
    osc2.stop(now + 1.2);
  }

  // --------------------------------------------------------------- ambience

  setAmbience(kind: 'wind' | 'rain' | 'bamboo' | 'shrine' | 'fire' | 'none'): void {
    if (!this.ctx || !this.sfxBus) {
      this.ambienceKind = kind;
      return;
    }
    if (kind === this.ambienceKind) return;
    this.ambienceKind = kind;
    if (this.ambienceNode) {
      try {
        this.ambienceNode.disconnect();
      } catch {
        /* ignore */
      }
    }
    if (this.ambienceGain) {
      this.ambienceGain.disconnect();
      this.ambienceGain = null;
    }
    this.ambienceNode = null;
    if (kind === 'none' || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const g = ctx.createGain();
    switch (kind) {
      case 'wind':
        filter.frequency.value = 380;
        filter.Q.value = 0.6;
        g.gain.value = 0.05;
        break;
      case 'rain':
        filter.type = 'bandpass';
        filter.frequency.value = 1800;
        filter.Q.value = 0.4;
        g.gain.value = 0.045;
        break;
      case 'bamboo':
        filter.type = 'bandpass';
        filter.frequency.value = 950;
        filter.Q.value = 0.8;
        g.gain.value = 0.035;
        break;
      case 'shrine':
        filter.frequency.value = 260;
        g.gain.value = 0.04;
        break;
      case 'fire':
        filter.frequency.value = 700;
        filter.Q.value = 1.5;
        g.gain.value = 0.03;
        break;
      default:
        return;
    }
    // Slow swell on the ambience.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lg = ctx.createGain();
    lg.gain.value = g.gain.value * 0.45;
    lfo.connect(lg);
    lg.connect(g.gain);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxBus);
    src.start();
    lfo.start();
    this.ambienceNode = src;
    this.ambienceGain = g;
    // keep lfo referenced via source list so it is stopped on switch
    (this.ambienceNode as unknown as { _lfo?: OscillatorNode })._lfo = lfo;
  }

  // -------------------------------------------------------------------- sfx

  private panner(pan: number): AudioNode {
    if (!this.ctx) throw new Error('no ctx');
    if (typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      return p;
    }
    return this.ctx.createGain();
  }

  /** Noise burst with a bandpass sweep. */
  private noiseBurst(opts: { dur: number; from: number; to: number; q?: number; peak: number; pan?: number; t?: number }): void {
    if (!this.ctx || !this.sfxBus || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + (opts.t ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = opts.q ?? 1.4;
    filter.frequency.setValueAtTime(opts.from, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.to), now + opts.dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(opts.peak, now + Math.min(0.02, opts.dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, now + opts.dur);
    const pan = this.panner(opts.pan ?? 0);
    src.connect(filter);
    filter.connect(g);
    g.connect(pan);
    pan.connect(this.sfxBus);
    src.start(now, Math.random() * 1.5);
    src.stop(now + opts.dur + 0.05);
  }

  /** A pitched tone blip with envelope. */
  private tone(opts: { freq: number; to?: number; type?: OscillatorType; dur: number; peak: number; pan?: number; t?: number; attack?: number }): void {
    if (!this.ctx || !this.sfxBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + (opts.t ?? 0);
    const osc = ctx.createOscillator();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, now);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), now + opts.dur);
    const g = ctx.createGain();
    const attack = opts.attack ?? 0.006;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(opts.peak, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(attack + 0.02, opts.dur));
    const pan = this.panner(opts.pan ?? 0);
    osc.connect(g);
    g.connect(pan);
    pan.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + opts.dur + 0.05);
  }

  /** Inharmonic metal partials — the signature "bell / deflection" sound. */
  private metal(base: number, dur: number, peak: number, pan = 0, t = 0): void {
    const partials = [1, 2.76, 5.4, 8.93, 11.34];
    for (let i = 0; i < partials.length; i++) {
      this.tone({
        freq: base * partials[i]!,
        dur: dur * (1 - i * 0.14),
        peak: peak / (1 + i * 1.4),
        type: 'sine',
        pan,
        t,
      });
    }
  }

  play(name: string, opts: SfxOptions = {}): void {
    if (!this.started && this.ctx === null) return;
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') return;
    const pan = opts.pan ?? 0;
    const vol = opts.volume ?? 1;
    switch (name) {
      case 'swingLight':
        this.noiseBurst({ dur: 0.16, from: 900, to: 2400, peak: 0.16 * vol, pan });
        break;
      case 'swingHeavy':
        this.noiseBurst({ dur: 0.26, from: 500, to: 1500, peak: 0.24 * vol, pan });
        this.tone({ freq: 140, to: 70, dur: 0.22, peak: 0.1 * vol, pan });
        break;
      case 'enemySwing':
        this.noiseBurst({ dur: 0.18, from: 700, to: 1800, peak: 0.16 * vol, pan });
        break;
      case 'enemySwingHeavy':
        this.noiseBurst({ dur: 0.28, from: 420, to: 1200, peak: 0.24 * vol, pan });
        this.tone({ freq: 110, to: 60, dur: 0.24, peak: 0.12 * vol, pan });
        break;
      case 'bossSwing':
        this.noiseBurst({ dur: 0.2, from: 650, to: 1700, peak: 0.2 * vol, pan });
        break;
      case 'bossSwingHeavy':
        this.noiseBurst({ dur: 0.32, from: 380, to: 1100, peak: 0.3 * vol, pan });
        this.tone({ freq: 95, to: 50, dur: 0.28, peak: 0.15 * vol, pan });
        break;
      case 'bossThrust':
        this.noiseBurst({ dur: 0.2, from: 1800, to: 3000, peak: 0.2 * vol, pan });
        break;
      case 'signalThrow':
        this.noiseBurst({ dur: 0.14, from: 1200, to: 2800, peak: 0.14 * vol, pan });
        this.tone({ freq: 660, to: 920, dur: 0.16, peak: 0.08 * vol, pan });
        break;
      case 'parry':
        this.metal(820, 0.5, 0.32 * vol, pan);
        this.noiseBurst({ dur: 0.08, from: 3000, to: 5000, peak: 0.16 * vol, pan });
        break;
      case 'perfectParry':
        this.metal(1050, 0.9, 0.4 * vol, pan);
        this.tone({ freq: 1320, dur: 0.5, peak: 0.12 * vol, pan, t: 0.01 });
        this.noiseBurst({ dur: 0.1, from: 3600, to: 6000, peak: 0.2 * vol, pan });
        break;
      case 'block':
        this.metal(340, 0.18, 0.22 * vol, pan);
        this.noiseBurst({ dur: 0.08, from: 900, to: 500, peak: 0.14 * vol, pan });
        break;
      case 'hitBody':
        this.tone({ freq: 120, to: 55, dur: 0.18, peak: 0.3 * vol, pan });
        this.noiseBurst({ dur: 0.12, from: 600, to: 300, peak: 0.18 * vol, pan });
        break;
      case 'hitArmor':
        this.metal(260, 0.26, 0.24 * vol, pan);
        this.tone({ freq: 95, to: 48, dur: 0.2, peak: 0.24 * vol, pan });
        break;
      case 'stepStone':
        this.noiseBurst({ dur: 0.05, from: 420, to: 300, peak: 0.06 * vol, pan, q: 2.2 });
        break;
      case 'stepEarth':
        this.noiseBurst({ dur: 0.06, from: 260, to: 160, peak: 0.07 * vol, pan, q: 1.6 });
        break;
      case 'stepWood':
        this.tone({ freq: 170, to: 120, dur: 0.07, peak: 0.08 * vol, pan, type: 'triangle' });
        break;
      case 'jump':
        this.tone({ freq: 180, to: 260, dur: 0.12, peak: 0.06 * vol, pan, type: 'triangle' });
        this.noiseBurst({ dur: 0.1, from: 500, to: 300, peak: 0.05 * vol, pan });
        break;
      case 'land':
        this.tone({ freq: 90, to: 60, dur: 0.08, peak: 0.12 * vol, pan });
        this.noiseBurst({ dur: 0.08, from: 400, to: 250, peak: 0.08 * vol, pan });
        break;
      case 'dodge':
        this.noiseBurst({ dur: 0.18, from: 1400, to: 500, peak: 0.09 * vol, pan });
        break;
      case 'takedown':
        this.noiseBurst({ dur: 0.1, from: 2200, to: 700, peak: 0.14 * vol, pan });
        this.tone({ freq: 110, to: 60, dur: 0.22, peak: 0.16 * vol, pan, t: 0.05 });
        break;
      case 'finisher':
        this.noiseBurst({ dur: 0.3, from: 800, to: 200, peak: 0.22 * vol, pan });
        this.tone({ freq: 80, to: 40, dur: 0.35, peak: 0.2 * vol, pan });
        this.metal(520, 0.4, 0.14 * vol, pan, 0.05);
        break;
      case 'alert':
        this.tone({ freq: 520, to: 740, dur: 0.16, peak: 0.15 * vol, pan, type: 'sawtooth' });
        break;
      case 'alertRecall':
        this.tone({ freq: 300, to: 220, dur: 0.14, peak: 0.08 * vol, pan, type: 'triangle' });
        break;
      case 'bell':
        this.metal(392, 2.6, 0.34 * vol, pan);
        this.noiseBurst({ dur: 0.06, from: 1400, to: 800, peak: 0.08 * vol, pan });
        break;
      case 'bellSoft':
        this.metal(523, 1.4, 0.18 * vol, pan);
        break;
      case 'bellWrong':
        this.tone({ freq: 196, to: 150, dur: 0.4, peak: 0.16 * vol, pan, type: 'triangle' });
        break;
      case 'echoOpen':
        this.metal(880, 1.8, 0.14 * vol, pan);
        this.tone({ freq: 440, dur: 1.2, peak: 0.06 * vol, pan, attack: 0.3 });
        break;
      case 'echoClose':
        this.tone({ freq: 330, to: 220, dur: 0.5, peak: 0.06 * vol, pan });
        break;
      case 'distractCast':
        this.metal(700, 0.9, 0.2 * vol, pan);
        this.noiseBurst({ dur: 0.2, from: 1600, to: 600, peak: 0.08 * vol, pan });
        break;
      case 'interact':
        this.tone({ freq: 440, dur: 0.1, peak: 0.08 * vol, pan, type: 'triangle' });
        break;
      case 'uiMove':
        this.tone({ freq: 380, dur: 0.05, peak: 0.05 * vol, pan, type: 'triangle' });
        break;
      case 'uiConfirm':
        this.tone({ freq: 520, to: 660, dur: 0.12, peak: 0.08 * vol, pan, type: 'triangle' });
        this.metal(780, 0.35, 0.06 * vol, pan);
        break;
      case 'uiBack':
        this.tone({ freq: 320, to: 240, dur: 0.1, peak: 0.06 * vol, pan, type: 'triangle' });
        break;
      case 'checkpoint':
        this.metal(587, 1.1, 0.14 * vol, pan);
        break;
      case 'death':
        this.tone({ freq: 196, to: 98, dur: 1.4, peak: 0.16 * vol, pan, type: 'triangle' });
        this.noiseBurst({ dur: 0.6, from: 500, to: 120, peak: 0.12 * vol, pan });
        break;
      case 'phaseChange':
        this.metal(196, 3.0, 0.32 * vol, pan);
        this.tone({ freq: 98, to: 98, dur: 2.4, peak: 0.12 * vol, pan, attack: 0.5 });
        this.noiseBurst({ dur: 0.6, from: 300, to: 900, peak: 0.12 * vol, pan });
        break;
      case 'bellWave':
        this.metal(262, 2.2, 0.3 * vol, pan);
        this.noiseBurst({ dur: 0.5, from: 900, to: 300, peak: 0.14 * vol, pan });
        break;
      case 'victory':
        this.metal(392, 2.4, 0.2 * vol, pan);
        this.metal(523, 2.4, 0.16 * vol, pan, 0.22);
        break;
      default:
        break;
    }
  }

  /** Frame-based update: handles fallback mood if started before settings set. */
  dispose(): void {
    this.stopMusic();
    if (this.musicTimer !== null) clearTimeout(this.musicTimer);
    if (this.moodTimer !== null) {
      clearInterval(this.moodTimer);
      this.moodTimer = null;
    }
    if (this.ambienceNode instanceof AudioBufferSourceNode) {
      try {
        this.ambienceNode.stop();
      } catch {
        /* ignore */
      }
    }
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
    this.started = false;
  }
}

export const audio = new AudioManager();
