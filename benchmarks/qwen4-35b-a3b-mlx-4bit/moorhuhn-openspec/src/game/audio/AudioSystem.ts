import {
  MUSIC_ARPEGGIO_THRESHOLD,
  MUSIC_PERCUSSION_THRESHOLD,
  SFX_CATALOG,
  channelGain,
  musicIntensity,
  pitchMultiplier,
  type MusicIntensityInput,
} from '../../core/audio';
import type { MapId } from '../../core/maps/map-definitions';
import { createRng, type Rng } from '../../core/rng/seeded-rng';
import type { SettingsStore } from '../../core/save/settings-store';

/** Beat length of the music scheduler (ms); ~120 BPM in eighth notes. */
const BEAT_MS = 250;

/** Pad chord (Hz) the music loops over; arpeggio walks these tones. */
const CHORD = [110, 164.81, 220, 277.18];

interface AmbienceSpec {
  /** Looping noise bed: lowpass cutoff and LFO depth/rate. */
  cutoff: number;
  lfoRate: number;
  lfoDepth: number;
  bedGain: number;
  /** Sparse animal/vegetation blips. */
  blipIntervalMs: number;
  blip: (ctx: AudioContext, out: GainNode) => void;
}

const AMBIENCES: Record<MapId, AmbienceSpec> = {
  nebelmoor: {
    cutoff: 420,
    lfoRate: 0.07,
    lfoDepth: 180,
    bedGain: 0.5,
    blipIntervalMs: 5200,
    blip: (ctx, out) => {
      // Distant bird trill: two short high sine chirps.
      for (const [offset, freq] of [
        [0, 2300],
        [0.12, 1900],
      ] as const) {
        tone(ctx, out, freq, 0.09, 'sine', 0.12, offset);
      }
    },
  },
  sturmklippen: {
    cutoff: 900,
    lfoRate: 0.23,
    lfoDepth: 500,
    bedGain: 0.8,
    blipIntervalMs: 3800,
    blip: (ctx, out) => {
      // Sea gust: swelling filtered noise.
      noiseBurst(ctx, out, 0.9, 600, 0.8, 0.1, 240);
    },
  },
  mondbruch: {
    cutoff: 300,
    lfoRate: 0.05,
    lfoDepth: 90,
    bedGain: 0.4,
    blipIntervalMs: 2600,
    blip: (ctx, out) => {
      // Cricket pulse train + a water drop.
      for (let i = 0; i < 3; i++) tone(ctx, out, 4200, 0.03, 'square', 0.05, i * 0.06);
      tone(ctx, out, 1500, 0.12, 'sine', 0.08, 0.3);
    },
  },
};

/** Creates an oscillator tone with a quick attack/decay envelope. */
function tone(
  ctx: AudioContext,
  out: AudioNode,
  freq: number,
  durationS: number,
  type: OscillatorType,
  peak: number,
  delayS = 0,
): void {
  const t0 = ctx.currentTime + delayS;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(peak, t0 + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationS);
  osc.connect(gain).connect(out);
  osc.start(t0);
  osc.stop(t0 + durationS + 0.02);
}

let sharedNoise: AudioBuffer | null = null;

/** One second of white noise, cached per context. */
function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (sharedNoise === null || sharedNoise.sampleRate !== ctx.sampleRate) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    sharedNoise = buffer;
  }
  return sharedNoise;
}

/** Filtered noise burst; optionally sweeps the filter cutoff. */
function noiseBurst(
  ctx: AudioContext,
  out: AudioNode,
  durationS: number,
  cutoff: number,
  peak: number,
  q = 1,
  sweepTo?: number,
  delayS = 0,
): void {
  const t0 = ctx.currentTime + delayS;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = cutoff;
  filter.Q.value = q;
  if (sweepTo !== undefined) {
    filter.frequency.setValueAtTime(cutoff, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t0 + durationS);
  }
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(peak, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationS);
  src.connect(filter).connect(gain).connect(out);
  src.start(t0);
  src.stop(t0 + durationS + 0.02);
}

/**
 * Procedural Web Audio engine. Owns the AudioContext (created lazily-safe,
 * resumed on first user interaction), the master/music/sfx/ambient gain
 * graph, one-shot catalog synthesis, per-map ambience beds and the
 * intensity-driven music scheduler. Degrades to a no-op when Web Audio is
 * unavailable; never throws into gameplay.
 */
export class AudioSystem {
  /** Sounds dispatched per catalog id (verification/debug aid). */
  readonly debugCounts: Record<string, number> = {};

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private readonly rng: Rng;
  private readonly settings: SettingsStore;
  private readonly unsubscribeSettings: () => void;
  private readonly onUserGesture: () => void;
  private ambience: { source: AudioBufferSourceNode; lfo: OscillatorNode; blips: ReturnType<typeof setInterval> } | null = null;
  private music: { pad: OscillatorNode[]; beat: ReturnType<typeof setInterval>; arpIndex: number } | null = null;
  private musicState: MusicIntensityInput = {
    phase: null,
    combo: 0,
    bossActive: false,
    eventActive: false,
  };
  private disposed = false;

  constructor(settings: SettingsStore, seed = 20261217) {
    this.settings = settings;
    this.rng = createRng(seed);

    try {
      const Ctor = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) {
        this.ctx = new Ctor();
        this.masterGain = this.ctx.createGain();
        this.masterGain.connect(this.ctx.destination);
        this.musicGain = this.ctx.createGain();
        this.musicGain.connect(this.masterGain);
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.connect(this.masterGain);
        this.ambientGain = this.ctx.createGain();
        this.ambientGain.connect(this.masterGain);
      }
    } catch {
      this.ctx = null;
    }

    this.applyVolumes();
    this.unsubscribeSettings = settings.onChange(() => this.applyVolumes());

    this.onUserGesture = () => {
      if (this.ctx?.state === 'suspended') void this.ctx.resume();
    };
    window.addEventListener('pointerdown', this.onUserGesture);
    window.addEventListener('keydown', this.onUserGesture);
  }

  /** Current context state for verification ('none' when Web Audio failed). */
  get state(): 'none' | AudioContextState {
    return this.ctx?.state ?? 'none';
  }

  private get running(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain || !this.ambientGain) {
      return;
    }
    const { masterVolume, musicVolume, sfxVolume, ambientVolume } = this.settings.settings;
    this.masterGain.gain.value = channelGain(masterVolume, 1);
    this.musicGain.gain.value = channelGain(masterVolume, musicVolume);
    this.sfxGain.gain.value = channelGain(masterVolume, sfxVolume);
    this.ambientGain.gain.value = channelGain(masterVolume, ambientVolume);
  }

  /** Dispatches one catalog sound; unknown ids and stopped contexts no-op. */
  play(id: string): void {
    const spec = SFX_CATALOG[id];
    if (!spec) return;
    this.debugCounts[id] = (this.debugCounts[id] ?? 0) + 1;
    if (!this.running || !this.sfxGain) return;
    const ctx = this.ctx as AudioContext;
    const pitch = pitchMultiplier(this.rng, spec.pitchSpread);
    const out = this.sfxGain;
    switch (spec.family) {
      case 'shot':
        this.synthesizeShot(ctx, out, spec.id, pitch);
        break;
      case 'reload':
        this.synthesizeReload(ctx, out, spec.id, pitch);
        break;
      case 'hit':
        this.synthesizeHit(ctx, out, spec.baseFreq * pitch, spec.id === 'sfx:hit.boss');
        break;
      case 'perfect':
        tone(ctx, out, 1320 * pitch, 0.3, 'sine', 0.22);
        tone(ctx, out, 1980 * pitch, 0.24, 'sine', 0.12, 0.03);
        break;
      case 'combo':
        this.synthesizeCombo(ctx, out, pitch);
        break;
      case 'rare':
        tone(ctx, out, 1760 * pitch, 0.45, 'sine', 0.1);
        tone(ctx, out, 1767 * pitch, 0.45, 'sine', 0.1);
        break;
      case 'boss':
        this.synthesizeBoss(ctx, out, spec.id, pitch);
        break;
      case 'chain':
        noiseBurst(ctx, out, 0.6, 400 * pitch, 0.25, 2, 2400);
        break;
      case 'event':
        tone(ctx, out, 880 * pitch, 0.18, 'square', 0.1);
        tone(ctx, out, 660 * pitch, 0.18, 'square', 0.1, 0.2);
        break;
      case 'object':
        this.synthesizeHit(ctx, out, spec.baseFreq * pitch, false);
        break;
      case 'menu':
        tone(ctx, out, 1200 * pitch, 0.07, 'sine', 0.15);
        break;
      case 'results':
        this.synthesizeResultsSting(ctx, out);
        break;
      case 'ambient':
        // Beds are started via startAmbience, not play().
        break;
    }
  }

  private synthesizeShot(ctx: AudioContext, out: GainNode, id: string, pitch: number): void {
    if (id === 'sfx:empty') {
      // Dry mechanical click.
      noiseBurst(ctx, out, 0.04, 2600 * pitch, 0.2, 6);
      return;
    }
    const variant = this.rng.int(0, 2);
    noiseBurst(ctx, out, 0.12, 900 * pitch * (1 + variant * 0.15), 0.5, 1.2, 200);
    tone(ctx, out, 140 * pitch, 0.1, 'triangle', 0.4);
  }

  private synthesizeReload(ctx: AudioContext, out: GainNode, id: string, pitch: number): void {
    if (id === 'sfx:reload') {
      noiseBurst(ctx, out, 0.06, 1400 * pitch, 0.25, 4);
      noiseBurst(ctx, out, 0.06, 900 * pitch, 0.25, 4, undefined, 0.18);
      noiseBurst(ctx, out, 0.08, 2000 * pitch, 0.3, 5, undefined, 0.34);
    } else {
      noiseBurst(ctx, out, 0.07, 1800 * pitch, 0.35, 5);
      tone(ctx, out, 500 * pitch, 0.06, 'square', 0.12);
    }
  }

  private synthesizeHit(ctx: AudioContext, out: GainNode, freq: number, heavy: boolean): void {
    // Thud: pitch-dropping sine + impact tick.
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.6, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(50, freq * 0.5), t0 + 0.12);
    gain.gain.setValueAtTime(heavy ? 0.5 : 0.35, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + (heavy ? 0.24 : 0.14));
    osc.connect(gain).connect(out);
    osc.start(t0);
    osc.stop(t0 + 0.3);
    noiseBurst(ctx, out, 0.05, freq * 6, heavy ? 0.3 : 0.18, 3);
  }

  private synthesizeCombo(ctx: AudioContext, out: GainNode, pitch: number): void {
    // Rising three-note arpeggio; the tier shifts the whole figure up.
    const tier = Math.min(Math.floor((this.musicState.combo / 20) * 3), 3);
    const root = 660 * pitch * Math.pow(2, tier / 12);
    tone(ctx, out, root, 0.1, 'triangle', 0.2);
    tone(ctx, out, root * 1.25, 0.1, 'triangle', 0.2, 0.09);
    tone(ctx, out, root * 1.5, 0.14, 'triangle', 0.22, 0.18);
  }

  private synthesizeBoss(ctx: AudioContext, out: GainNode, id: string, pitch: number): void {
    switch (id) {
      case 'sfx:boss-announce':
        tone(ctx, out, 90 * pitch, 0.8, 'sawtooth', 0.3);
        tone(ctx, out, 45 * pitch, 0.8, 'sine', 0.35);
        break;
      case 'sfx:boss-phase':
        tone(ctx, out, 110 * pitch, 0.4, 'sawtooth', 0.25);
        noiseBurst(ctx, out, 0.3, 300, 0.2, 2, 900);
        break;
      case 'sfx:boss-defeat':
        tone(ctx, out, 160 * pitch, 0.5, 'triangle', 0.3);
        tone(ctx, out, 240 * pitch, 0.5, 'triangle', 0.22, 0.12);
        noiseBurst(ctx, out, 0.4, 800, 0.2, 1.5, 200);
        break;
      case 'sfx:boss-escape':
        tone(ctx, out, 220 * pitch, 0.4, 'sawtooth', 0.2);
        noiseBurst(ctx, out, 0.5, 1200, 0.18, 1.5, 300);
        break;
    }
  }

  private synthesizeResultsSting(ctx: AudioContext, out: GainNode): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, index) => tone(ctx, out, freq, 0.5, 'triangle', 0.2, index * 0.12));
  }

  /** Starts the looping ambience bed of one map (replaces any previous). */
  startAmbience(mapId: MapId): void {
    this.stopAmbience();
    if (!this.running || !this.ambientGain || !this.ctx) return;
    const ctx = this.ctx;
    const spec = AMBIENCES[mapId];

    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(ctx);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = spec.cutoff;
    const bed = ctx.createGain();
    bed.gain.value = spec.bedGain;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = spec.lfoRate;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = spec.lfoDepth;
    lfo.connect(lfoGain).connect(filter.frequency);
    source.connect(filter).connect(bed).connect(this.ambientGain);
    source.start();
    lfo.start();

    const blips = setInterval(() => {
      if (this.running && !this.disposed && Math.random() < 0.7) {
        spec.blip(ctx, this.ambientGain as GainNode);
      }
    }, spec.blipIntervalMs);

    this.ambience = { source, lfo, blips };
  }

  stopAmbience(): void {
    if (!this.ambience) return;
    clearInterval(this.ambience.blips);
    try {
      this.ambience.source.stop();
      this.ambience.lfo.stop();
    } catch {
      // Already stopped.
    }
    this.ambience = null;
  }

  /** Updates the music inputs; layers cross only on threshold changes. */
  setMusicState(patch: Partial<MusicIntensityInput>): void {
    this.musicState = { ...this.musicState, ...patch };
    if (!this.music) return;
    const intensity = musicIntensity(this.musicState);
    // Layers are re-evaluated every beat in the scheduler; nothing else to do.
    void intensity;
  }

  /** Starts the persistent music pad + beat scheduler. */
  startMusic(): void {
    if (this.music || !this.running || !this.musicGain || !this.ctx) return;
    const ctx = this.ctx;
    const pad = CHORD.slice(0, 2).map((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = this.rng.range(-6, 6);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 500;
      const gain = ctx.createGain();
      gain.gain.value = 0.05;
      osc.connect(filter).connect(gain).connect(this.musicGain as GainNode);
      osc.start();
      return osc;
    });
    const beat = setInterval(() => this.runBeat(), BEAT_MS);
    this.music = { pad, beat, arpIndex: 0 };
  }

  stopMusic(): void {
    if (!this.music) return;
    clearInterval(this.music.beat);
    for (const osc of this.music.pad) {
      try {
        osc.stop();
      } catch {
        // Already stopped.
      }
    }
    this.music = null;
  }

  private runBeat(): void {
    if (!this.music || !this.running || !this.musicGain || !this.ctx) return;
    const intensity = musicIntensity(this.musicState);
    const ctx = this.ctx;
    const out = this.musicGain;
    if (intensity >= MUSIC_ARPEGGIO_THRESHOLD) {
      const note = CHORD[this.music.arpIndex % CHORD.length];
      if (note !== undefined) {
        tone(ctx, out, note * 2, 0.18, 'triangle', 0.06 + intensity * 0.06);
      }
      this.music.arpIndex += 1;
    }
    if (intensity >= MUSIC_PERCUSSION_THRESHOLD) {
      noiseBurst(ctx, out, 0.05, 3000, 0.05 + intensity * 0.05, 2);
    }
  }

  /** Pauses all audio (round pause). */
  suspend(): void {
    if (this.ctx?.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  dispose(): void {
    this.disposed = true;
    this.stopAmbience();
    this.stopMusic();
    this.unsubscribeSettings();
    window.removeEventListener('pointerdown', this.onUserGesture);
    window.removeEventListener('keydown', this.onUserGesture);
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}