import type { Settings } from './settings';

/**
 * Prozedualer Audio-Manager (Web Audio API, keine Audiodateien).
 * Initialisiert erst nach erster Nutzerinteraktion (Autoplay-Regeln!).
 * Getrennte Busse: Master / Musik / SFX / Ambiente; begrenzte SFX-Stimmen.
 */

export type SfxName =
  | 'shot'
  | 'dry'
  | 'reloadStart'
  | 'reloadDone'
  | 'hit'
  | 'perfect'
  | 'comboMilestone'
  | 'gold'
  | 'decoy'
  | 'armoredHit'
  | 'shatter'
  | 'chain'
  | 'swarmBonus'
  | 'bossIntro'
  | 'bossHit'
  | 'bossDie'
  | 'eventHorn'
  | 'uiClick'
  | 'uiBack'
  | 'achievement'
  | 'roundEnd'
  | 'countdown'
  | 'timeBonus'
  | 'splash';

export type MusicMood = 'calm' | 'menu' | 'zen' | 'boss';

interface VoiceBudget {
  sfx: number;
}

const MAP_SCALES: Record<string, number[]> = {
  // pentatonische Moll-/Dur-Tonleitern (Hz-Basis), pro Mapaftung
  moor: [220, 246.9, 293.7, 329.6, 369.9, 440],
  cliffs: [196, 233.1, 261.6, 293.7, 349.2, 392],
  moonmire: [174.6, 207.7, 233.1, 277.2, 311.1, 349.2],
};

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private budget: VoiceBudget = { sfx: 0 };
  private maxSfx = 12;

  // Musik-sequenzer
  private musicTimer: number | null = null;
  private nextNoteAt = 0;
  private step = 0;
  private intensity = 0;
  private mood: MusicMood = 'calm';
  private scale = MAP_SCALES.moor;
  private tempoBpm = 112;

  // Ambiente
  private ambientNodes: { src: AudioBufferSourceNode; gain: GainNode; lfo?: OscillatorNode } | null = null;
  private ambientTimer: number | null = null;
  private ambientKind: string = 'none';

  private settings: Pick<Settings, 'master' | 'music' | 'sfx' | 'ambient'> = {
    master: 0.8,
    music: 0.7,
    sfx: 0.9,
    ambient: 0.6,
  };

  get ready(): boolean {
    return this.ctx !== null;
  }

  /** Nach erster Nutzerinteraktion aufrufen; mehrmaliger Aufruf ist unkritisch. */
  ensureContext(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    this.masterGain = ctx.createGain();
    this.musicGain = ctx.createGain();
    this.sfxGain = ctx.createGain();
    this.ambientGain = ctx.createGain();
    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.ambientGain.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);
    // 2s Rausch-Buffer für Noise-Layer
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
    this.applyVolumes();
  }

  setSettings(s: Pick<Settings, 'master' | 'music' | 'sfx' | 'ambient'> & { maxConcurrentSfx?: number }): void {
    this.settings = s;
    if (typeof s.maxConcurrentSfx === 'number') this.maxSfx = s.maxConcurrentSfx;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const m = this.settings.master;
    this.masterGain?.gain.setTargetAtTime(m, this.ctx.currentTime, 0.03);
    this.musicGain?.gain.setTargetAtTime(this.settings.music * 0.5, this.ctx.currentTime, 0.05);
    this.sfxGain?.gain.setTargetAtTime(this.settings.sfx, this.ctx.currentTime, 0.03);
    this.ambientGain?.gain.setTargetAtTime(this.settings.ambient * 0.7, this.ctx.currentTime, 0.08);
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  // ---------------------------------------------------------------- Grundlagen

  private tone(
    dest: GainNode,
    freq: number,
    type: OscillatorType,
    durSec: number,
    gain: number,
    opts: { slideTo?: number; attack?: number; detune?: number } = {},
  ): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), t0 + durSec);
    if (opts.detune) osc.detune.setValueAtTime(opts.detune, t0);
    const atk = opts.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + durSec + 0.05);
  }

  private noise(
    dest: GainNode,
    durSec: number,
    gain: number,
    filter: { type: BiquadFilterType; freq: number; q?: number },
    opts: { sweepTo?: number } = {},
  ): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = filter.type;
    f.frequency.setValueAtTime(filter.freq, t0);
    if (opts.sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, opts.sweepTo), t0 + durSec);
    f.Q.value = filter.q ?? 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    src.start(t0, Math.random());
    src.stop(t0 + durSec + 0.05);
  }

  // ---------------------------------------------------------------- SFX

  playSfx(name: SfxName, variation = 1): void {
    if (!this.ctx || !this.sfxGain) return;
    if (this.budget.sfx >= this.maxSfx && name !== 'roundEnd' && name !== 'bossDie') return;
    this.budget.sfx++;
    window.setTimeout(() => this.budget.sfx--, 120);
    const out = this.sfxGain;
    const v = variation;
    switch (name) {
      case 'shot': {
        // Layer: Knall (Noise-Tiefpass), Knall-Kern, mechanischer Klick, Raumhall-Andeutung
        this.noise(out, 0.16, 0.5 * v, { type: 'lowpass', freq: 1600 }, { sweepTo: 240 });
        this.tone(out, 150 * v, 'triangle', 0.12, 0.5, { slideTo: 55 });
        this.noise(out, 0.03, 0.18, { type: 'highpass', freq: 3000 });
        break;
      }
      case 'dry':
        this.tone(out, 1400, 'square', 0.04, 0.12, { slideTo: 900 });
        break;
      case 'reloadStart':
        this.noise(out, 0.05, 0.2, { type: 'bandpass', freq: 1800, q: 4 });
        this.tone(out, 320, 'square', 0.05, 0.1, { slideTo: 220 });
        break;
      case 'reloadDone':
        this.tone(out, 520, 'square', 0.05, 0.12);
        this.tone(out, 780, 'square', 0.06, 0.12);
        break;
      case 'hit':
        this.tone(out, 660 * v, 'triangle', 0.09, 0.3, { slideTo: 990 * v });
        this.noise(out, 0.04, 0.1, { type: 'bandpass', freq: 2400 });
        break;
      case 'perfect':
        this.tone(out, 880, 'sine', 0.14, 0.3);
        this.tone(out, 1320, 'sine', 0.18, 0.22);
        this.tone(out, 1760, 'sine', 0.22, 0.15);
        break;
      case 'comboMilestone': {
        const base = 440;
        [1, 1.25, 1.5, 2].forEach((m, i) => {
          window.setTimeout(() => this.tone(out, base * m, 'square', 0.1, 0.16), i * 60);
        });
        break;
      }
      case 'gold': {
        [1568, 2093, 2637, 3136].forEach((f, i) => {
          window.setTimeout(() => this.tone(out, f, 'sine', 0.3, 0.14), i * 70);
        });
        this.noise(out, 0.4, 0.05, { type: 'highpass', freq: 6000 });
        break;
      }
      case 'decoy':
        // komischer Gummiboot-Seufzer
        this.tone(out, 500, 'sawtooth', 0.5, 0.2, { slideTo: 90 });
        this.tone(out, 250, 'square', 0.3, 0.1, { slideTo: 60 });
        break;
      case 'armoredHit':
        this.noise(out, 0.06, 0.3, { type: 'bandpass', freq: 3200, q: 8 });
        this.tone(out, 220, 'square', 0.06, 0.2, { slideTo: 160 });
        break;
      case 'shatter':
        this.noise(out, 0.3, 0.35, { type: 'highpass', freq: 1500 }, { sweepTo: 6000 });
        this.tone(out, 180, 'square', 0.2, 0.15, { slideTo: 60 });
        break;
      case 'chain':
        this.tone(out, 440 + this.chainPitch * 90, 'triangle', 0.14, 0.22);
        this.chainPitch++;
        break;
      case 'swarmBonus':
        [523, 659, 784, 1047, 1319].forEach((f, i) =>
          window.setTimeout(() => this.tone(out, f, 'triangle', 0.12, 0.18), i * 50),
        );
        break;
      case 'bossIntro':
        this.tone(out, 110, 'sawtooth', 1.2, 0.3, { slideTo: 55 });
        this.tone(out, 165, 'square', 1.0, 0.12, { detune: -20 });
        this.noise(out, 1.0, 0.12, { type: 'lowpass', freq: 500 }, { sweepTo: 120 });
        break;
      case 'bossHit':
        this.tone(out, 300 * v, 'square', 0.08, 0.22, { slideTo: 180 });
        this.noise(out, 0.05, 0.15, { type: 'bandpass', freq: 1200 });
        break;
      case 'bossDie': {
        [400, 300, 220, 150, 90].forEach((f, i) =>
          window.setTimeout(() => {
            this.tone(out, f, 'sawtooth', 0.25, 0.2, { slideTo: f * 0.5 });
            this.noise(out, 0.2, 0.2, { type: 'lowpass', freq: 1800 });
          }, i * 90),
        );
        break;
      }
      case 'eventHorn':
        this.tone(out, 130, 'sawtooth', 0.5, 0.22, { slideTo: 196 });
        this.tone(out, 196, 'triangle', 0.6, 0.18);
        break;
      case 'uiClick':
        this.tone(out, 700, 'triangle', 0.05, 0.15, { slideTo: 900 });
        break;
      case 'uiBack':
        this.tone(out, 500, 'triangle', 0.06, 0.13, { slideTo: 350 });
        break;
      case 'achievement':
        [523, 659, 784, 1047].forEach((f, i) => window.setTimeout(() => this.tone(out, f, 'square', 0.18, 0.14), i * 90));
        break;
      case 'roundEnd':
        [392, 330, 294, 262, 330, 392, 523].forEach((f, i) =>
          window.setTimeout(() => this.tone(out, f, 'triangle', 0.3, 0.18), i * 160),
        );
        break;
      case 'countdown':
        this.tone(out, 880, 'sine', 0.09, 0.2);
        break;
      case 'timeBonus':
        [660, 880, 1100].forEach((f, i) => window.setTimeout(() => this.tone(out, f, 'sine', 0.12, 0.16), i * 60));
        break;
      case 'splash':
        this.noise(out, 0.18, 0.25, { type: 'bandpass', freq: 900, q: 2 }, { sweepTo: 2400 });
        break;
    }
  }

  private chainPitch = 0;
  resetChainPitch(): void {
    this.chainPitch = 0;
  }

  // ---------------------------------------------------------------- Musik

  startMusic(mapKey: keyof typeof MAP_SCALES, mood: MusicMood = 'calm'): void {
    this.ensureContext();
    if (!this.ctx) return;
    this.stopMusic();
    this.scale = MAP_SCALES[mapKey] ?? MAP_SCALES.moor;
    this.mood = mood;
    this.intensity = mood === 'zen' ? 0 : 1;
    this.tempoBpm = mood === 'menu' ? 92 : mood === 'zen' ? 78 : mood === 'boss' ? 140 : 112;
    this.nextNoteAt = this.ctx.currentTime + 0.1;
    this.step = 0;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 90);
  }

  setMusicIntensity(level: number): void {
    this.intensity = Math.max(0, Math.min(4, level));
  }

  setMusicMood(mood: MusicMood): void {
    this.mood = mood;
  }

  stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleMusic(): void {
    if (!this.ctx || !this.musicGain) return;
    const stepDur = 60 / this.tempoBpm / 2; // Achtel
    while (this.nextNoteAt < this.ctx.currentTime + 0.25) {
      const t0 = this.nextNoteAt;
      const s = this.step % 16;
      const g = this.musicGain;
      const root = this.scale[0];
      // Stimmungsabhängige Skala: Menü/Zen dur-pentatonisch, Rest moll-pentatonisch.
      const semis = this.mood === 'menu' || this.mood === 'zen' ? [0, 2, 4, 7, 9] : [0, 3, 5, 7, 10];
      const noteAt = (deg: number, oct = 1): number => root * oct * Math.pow(2, semis[deg % 5] / 12);

      // Bass: jede halbe Takt (Intensität >= 1)
      if (s % 4 === 0 && this.intensity >= 1) {
        this.tone(g, noteAt(0, 0.5), 'triangle', stepDur * 3.4, 0.2);
      }
      // Pad-Akkord (Intensität >= 1): Terz + Quinte lang
      if (s === 0) {
        this.tone(g, noteAt(2, 1), 'sine', stepDur * 8, 0.06, { attack: 0.4 });
        this.tone(g, noteAt(4, 0.5), 'sine', stepDur * 8, 0.08, { attack: 0.4 });
      }
      // Arpeggio ab Intensität 2
      if (this.intensity >= 2 && s % 2 === 0) {
        const deg = [0, 2, 4, 2, 3, 4, 2, 1][(s / 2) % 8];
        this.tone(g, noteAt(deg, s % 8 >= 4 ? 2 : 1), 'square', stepDur * 0.9, 0.045);
      }
      // HiHat + Kick ab Intensität 3
      if (this.intensity >= 3 && this.noiseBuffer) {
        if (s % 2 === 1) this.noiseAt(g, t0, 0.03, 0.05, 'highpass', 7000);
        if (s % 4 === 2) this.kickAt(g, t0);
      }
      // Lead-Melodie bei Boss-Intensität 4
      if (this.intensity >= 4 && s % 4 === 0) {
        const deg = (Math.floor(this.step / 4) * 3 + s) % 5;
        this.tone(g, noteAt(deg, 2), 'sawtooth', stepDur * 1.6, 0.04);
      }
      this.nextNoteAt += stepDur;
      this.step++;
    }
  }

  private noiseAt(dest: GainNode, t0: number, dur: number, gain: number, type: BiquadFilterType, freq: number): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    src.start(t0, Math.random());
    src.stop(t0 + dur + 0.02);
  }

  private kickAt(dest: GainNode, t0: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, t0);
    osc.frequency.exponentialRampToValueAtTime(40, t0 + 0.12);
    g.gain.setValueAtTime(0.25, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.2);
  }

  // ---------------------------------------------------------------- Ambiente

  setAmbient(kind: 'wind' | 'water' | 'waves' | 'frogs' | 'crickets' | 'nightbirds' | 'none', rain = false, thunder = false): void {
    this.ensureContext();
    if (!this.ctx || !this.ambientGain) return;
    const combo = kind + (rain ? '+rain' : '') + (thunder ? '+thunder' : '');
    if (combo === this.ambientKind) return;
    this.stopAmbient();
    this.ambientKind = combo;
    const g = this.ambientGain;
    if (kind === 'wind' || rain || thunder || kind === 'waves') {
      // Dauer-Rauschschleife mit Formung
      if (!this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = kind === 'waves' ? 500 : rain ? 2600 : 700;
      if (rain) {
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 1200;
        src.connect(hp);
        hp.connect(f);
      } else src.connect(f);
      const eg = this.ctx.createGain();
      eg.gain.value = kind === 'waves' ? 0.5 : rain ? 0.4 : 0.22;
      const lfo = this.ctx.createOscillator();
      const lg = this.ctx.createGain();
      lfo.frequency.value = kind === 'waves' ? 0.12 : 0.25;
      lg.gain.value = 0.12;
      lfo.connect(lg);
      lg.connect(eg.gain);
      lfo.start();
      f.connect(eg);
      eg.connect(g);
      src.start();
      this.ambientNodes = { src, gain: eg, lfo };
    }
    // Punktuelle Ambiente-Events (Tropfen, Frösche, Grillen, Donner …)
    const intervalMs = kind === 'frogs' ? 1400 : kind === 'crickets' ? 240 : kind === 'nightbirds' ? 2600 : kind === 'water' ? 900 : 0;
    if (intervalMs > 0 || thunder) {
      this.ambientTimer = window.setInterval(() => {
        if (!this.ctx) return;
        const r = Math.random();
        if (thunder && r < 0.06) {
          this.noise(g, 1.6, 0.3, { type: 'lowpass', freq: 240 }, { sweepTo: 60 });
          this.tone(g, 45, 'sine', 1.4, 0.2, { slideTo: 30, attack: 0.2 });
        }
        if (kind === 'frogs' && r < 0.5) this.tone(g, 160 + r * 60, 'square', 0.09, 0.06, { slideTo: 110 });
        if (kind === 'crickets' && r < 0.7) this.noise(g, 0.05, 0.03, { type: 'bandpass', freq: 5200, q: 12 });
        if (kind === 'nightbirds' && r < 0.25) this.tone(g, 2100, 'sine', 0.12, 0.05, { slideTo: 1500 });
        if (kind === 'water' && r < 0.4) this.tone(g, 1200 + r * 800, 'sine', 0.06, 0.05, { slideTo: 700 });
      }, intervalMs > 0 ? intervalMs : 1500);
    }
  }

  stopAmbient(): void {
    if (this.ambientNodes) {
      try {
        this.ambientNodes.src.stop();
        this.ambientNodes.lfo?.stop();
      } catch {
        /* bereits beendet */
      }
      this.ambientNodes = null;
    }
    if (this.ambientTimer !== null) {
      window.clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
    this.ambientKind = 'none';
  }

  dispose(): void {
    this.stopMusic();
    this.stopAmbient();
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
  }
}
