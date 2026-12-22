import type { EventId } from '../config/events';
import type { EnvObjectKind, MapId } from '../config/maps';
import type { TargetTypeId } from '../config/targets';
import { TARGET_CONFIGS } from '../config/targets';
import type { VolumeSettings } from '../core/types';

const MUSIC_PROFILES: Record<MapId | 'menu', { root: number[]; scale: number[]; pad: number[]; bass: number[] }> = {
  menu: {
    root: [48, 55, 60, 64],
    scale: [60, 62, 64, 67, 69, 72, 74, 76],
    pad: [48, 55, 60, 64],
    bass: [48, 55, 60],
  },
  nebelmoor: {
    root: [50, 57, 62, 65],
    scale: [62, 65, 67, 69, 72, 74, 77, 79],
    pad: [50, 57, 62, 65],
    bass: [50, 57, 62],
  },
  sturmklippen: {
    root: [52, 59, 64, 67],
    scale: [64, 67, 69, 71, 74, 76, 79, 81],
    pad: [52, 59, 64, 67],
    bass: [52, 59, 64],
  },
  mondbruch: {
    root: [49, 56, 61, 64],
    scale: [61, 64, 66, 68, 71, 73, 76, 78],
    pad: [49, 56, 61, 64],
    bass: [49, 56, 61],
  },
};

const ARP_PATTERN = [0, 2, 3, 5, 6, 8, 9, 11, 12, 14];

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export type UiSound = 'click' | 'hover' | 'back' | 'start' | 'buy' | 'error' | 'toggle';
export type AudioScene = 'menu' | 'game' | 'result';

/**
 * Vollständig prozedurale Audio-Engine auf Basis von Web Audio.
 * Erzeugt Musik, Umgebung, Waffen- und Trefferfeedback ohne geladene Audiodateien.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private echoDelay: DelayNode | null = null;
  private echoFilter: BiquadFilterNode | null = null;
  private echoWet: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private ambientBedSource: AudioBufferSourceNode | null = null;
  private ambientBedFilter: BiquadFilterNode | null = null;
  private ambientBedGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;

  private volumes: VolumeSettings = { master: 0.8, music: 0.55, sfx: 0.85, ambient: 0.55 };
  private scene: AudioScene = 'menu';
  private mapId: MapId = 'nebelmoor';
  private intensity = 0.32;
  private eventId: EventId | null = null;
  private paused = false;
  private rainActive = false;

  private timerId: number | null = null;
  private nextStepTime = 0;
  private nextAmbientTime = 0;
  private step = 0;
  private activeVoices = 0;
  private initialized = false;

  get isUnlocked(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  /** Muss aus einer Nutzer-Geste heraus aufgerufen werden (Autoplay-Regeln). */
  unlock(): void {
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return null;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    }
    try {
      const ctx = new AudioContext();
      this.ctx = ctx;
      this.buildGraph(ctx);
      this.startScheduler(ctx);
      return ctx;
    } catch {
      this.ctx = null;
      return null;
    }
  }

  private buildGraph(ctx: AudioContext): void {
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.18;

    this.master = ctx.createGain();
    this.master.gain.value = this.volumes.master;
    this.master.connect(compressor);
    compressor.connect(ctx.destination);

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = this.volumes.music * 0.62;
    this.musicGain.connect(this.master);

    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = this.volumes.sfx * 0.92;
    this.sfxGain.connect(this.master);

    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = this.volumes.ambient * 0.85;
    this.ambientGain.connect(this.master);

    // Raumhall für Schuss, Treffer und Boss-Ereignisse.
    this.echoDelay = ctx.createDelay(0.8);
    this.echoDelay.delayTime.value = 0.16;
    this.echoFilter = ctx.createBiquadFilter();
    this.echoFilter.type = 'lowpass';
    this.echoFilter.frequency.value = 1700;
    this.echoFilter.Q.value = 0.7;
    this.echoWet = ctx.createGain();
    this.echoWet.gain.value = 0.22;
    this.echoDelay.connect(this.echoFilter);
    this.echoFilter.connect(this.echoWet);
    this.echoWet.connect(this.sfxGain);

    this.noiseBuffer = this.createNoiseBuffer(ctx);
    this.buildAmbientBed(ctx);
    this.initialized = true;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const seconds = 2;
    const buffer = ctx.createBuffer(2, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const data = buffer.getChannelData(channel);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        // Leicht gefärbtes Rauschen (sanftes Tiefpass).
        last = last * 0.42 + white * 0.58;
        data[i] = last;
      }
    }
    return buffer;
  }

  private buildAmbientBed(ctx: AudioContext): void {
    if (!this.noiseBuffer || !this.ambientGain) return;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.value = 0.24;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambientGain);
    source.start();
    this.ambientBedSource = source;
    this.ambientBedFilter = filter;
    this.ambientBedGain = gain;

    const rain = ctx.createBufferSource();
    rain.buffer = this.noiseBuffer;
    rain.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 1150;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rain.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(this.ambientGain);
    rain.start();
    this.rainSource = rain;
    this.rainGain = rainGain;
    this.applyAmbientTheme(ctx);
    this.applyRain(ctx);
  }

  private applyAmbientTheme(ctx: AudioContext): void {
    if (!this.ambientBedFilter) return;
    const now = ctx.currentTime;
    const profile =
      this.mapId === 'sturmklippen'
        ? { type: 'bandpass' as BiquadFilterType, freq: 520, q: 0.9, gain: 0.3 }
        : this.mapId === 'mondbruch'
          ? { type: 'lowpass' as BiquadFilterType, freq: 230, q: 0.5, gain: 0.28 }
          : { type: 'lowpass' as BiquadFilterType, freq: 400, q: 0.7, gain: 0.24 };
    this.ambientBedFilter.type = profile.type;
    this.ambientBedFilter.frequency.setTargetAtTime(profile.freq, now, 0.4);
    this.ambientBedFilter.Q.setTargetAtTime(profile.q, now, 0.4);
    this.ambientBedGain?.gain.setTargetAtTime(profile.gain, now, 0.5);
  }

  private applyRain(ctx: AudioContext): void {
    if (!this.rainGain) return;
    const target = this.rainActive ? 0.58 : 0;
    this.rainGain.gain.setTargetAtTime(target, ctx.currentTime, 0.35);
  }

  /** Setzt alle Lautstärken (0..1) weich an den Audio-Graphen. */
  setVolumes(volumes: VolumeSettings): void {
    this.volumes = { ...volumes };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.master?.gain.setTargetAtTime(clamp01(volumes.master), now, 0.05);
    this.musicGain?.gain.setTargetAtTime(clamp01(volumes.music) * 0.62, now, 0.08);
    this.sfxGain?.gain.setTargetAtTime(clamp01(volumes.sfx) * 0.92, now, 0.06);
    this.ambientGain?.gain.setTargetAtTime(clamp01(volumes.ambient) * 0.85, now, 0.08);
  }

  setScene(scene: AudioScene): void {
    this.scene = scene;
    this.eventId = null;
    if (scene === 'menu') {
      this.mapId = 'nebelmoor';
      this.intensity = 0.3;
    } else if (scene === 'result') {
      this.intensity = 0.24;
    } else if (scene === 'game') {
      this.intensity = 0.42;
    }
    if (this.ctx) {
      this.applyAmbientTheme(this.ctx);
      this.applyRain(this.ctx);
    }
  }

  setMap(mapId: MapId | null): void {
    this.mapId = mapId ?? 'nebelmoor';
    if (this.ctx) this.applyAmbientTheme(this.ctx);
  }

  setWeather(rain: boolean): void {
    if (this.rainActive === rain) return;
    this.rainActive = rain;
    if (this.ctx) this.applyRain(this.ctx);
  }

  /** Adaptive Spielmusik: Phase, Combo, Boss und Events verändern Dichte und Tempo. */
  setGameMusic(intensity: number, eventId: EventId | null): void {
    this.intensity = clamp01(intensity);
    this.eventId = eventId;
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (this.ctx) this.nextStepTime = this.ctx.currentTime + 0.1;
  }

  private startScheduler(ctx: AudioContext): void {
    this.nextStepTime = ctx.currentTime + 0.16;
    this.nextAmbientTime = ctx.currentTime + 2.2;
    if (this.timerId !== null) window.clearInterval(this.timerId);
    this.timerId = window.setInterval(() => this.tick(), 38);
  }

  private tick(): void {
    const ctx = this.ctx;
    if (!ctx || !this.initialized) return;
    if (ctx.state !== 'running' || this.paused || document.hidden) {
      this.nextStepTime = ctx.currentTime + 0.08;
      return;
    }
    const now = ctx.currentTime;
    const bpm = 108 + this.intensity * 20;
    const stepDur = 60 / bpm / 2;
    if (this.nextStepTime < now - 0.6) this.nextStepTime = now + 0.05;
    while (this.nextStepTime < now + 0.14) {
      this.scheduleMusicStep(this.step, this.nextStepTime);
      this.step = (this.step + 1) % 64;
      this.nextStepTime += stepDur;
    }
    if (now >= this.nextAmbientTime) {
      this.playAmbientAccent();
      this.nextAmbientTime = now + 1.8 + Math.random() * 3.2;
    }
  }

  private scheduleMusicStep(step: number, time: number): number {
    const ctx = this.ctx;
    const dest = this.musicGain;
    if (!ctx || !dest) return time;
    const profile = MUSIC_PROFILES[this.scene === 'game' ? this.mapId : this.scene === 'menu' ? 'menu' : this.mapId];
    const int = this.intensity;
    const inBar = step % 16;
    const bar = Math.floor(step / 16);
    const eventBoost = this.eventId ? 0.06 : 0;

    // Weicher Pad-Akkord zu Beginn jedes Taktes.
    if (inBar === 0 && int > 0.18) {
      const chord = profile.pad;
      const gain = 0.032 + int * 0.03;
      for (let i = 0; i < chord.length; i++) {
        const note = chord[i] ?? chord[0]!;
        const freq = midiToHz(note + 12 + (bar % 2 === 1 && i === 2 ? 0 : 0));
        this.scheduleTone(ctx, dest, freq, 4.2, 'triangle', gain * (i === 0 ? 0.9 : 0.6), {
          attack: 0.65,
          release: 1.1,
          detune: i === 1 ? 6 : i === 2 ? -7 : 0,
          filterFreq: this.scene === 'game' && this.mapId === 'mondbruch' ? 720 : 980,
          echo: false,
        });
      }
    }

    // Bass.
    const bassPattern = int > 0.52 ? [0, 3, 6, 8, 11, 14] : [0, 8];
    if (bassPattern.includes(inBar)) {
      const idx = bassPattern.indexOf(inBar);
      const note = profile.bass[(bar + idx) % profile.bass.length] ?? profile.bass[0]!;
      const gain = 0.032 + int * 0.036;
      this.scheduleTone(ctx, dest, midiToHz(note), 0.42, 'sine', gain, {
        attack: 0.012,
        release: 0.2,
        slideTo: midiToHz(note - 12),
        filterFreq: 360,
        echo: false,
      });
      if (int > 0.7) {
        this.scheduleTone(ctx, dest, midiToHz(note) * 2, 0.16, 'triangle', gain * 0.32, {
          attack: 0.006,
          release: 0.12,
          echo: false,
        });
      }
    }

    // Arpeggio / Melodie.
    if (int > 0.46 && ARP_PATTERN.includes(inBar)) {
      const seq = ARP_PATTERN.indexOf(inBar);
      const scaleIdx = (seq + bar * 3) % profile.scale.length;
      const note = profile.scale[scaleIdx] ?? profile.scale[0]!;
      const gain = (0.024 + (int - 0.46) * 0.09) * (0.85 + eventBoost);
      this.scheduleTone(ctx, dest, midiToHz(note + 12), 0.2, int > 0.8 ? 'square' : 'triangle', gain, {
        attack: 0.008,
        release: 0.14,
        filterFreq: 1600 + int * 1800,
        echo: int > 0.66,
      });
    }

    // Leitthema in der Finale.
    if (int > 0.82 && (inBar === 1 || inBar === 5 || inBar === 9 || inBar === 13)) {
      const note = profile.scale[(bar * 2 + inBar) % profile.scale.length] ?? profile.scale[0]!;
      this.scheduleTone(ctx, dest, midiToHz(note + 12), 0.48, 'sine', 0.05, {
        attack: 0.03,
        release: 0.28,
        echo: true,
      });
    }

    // Perkussion: Hi-Hat, Kick und Snare erst bei höherer Intensität.
    if (int > 0.58) {
      if (inBar % 2 === 0 || int > 0.82) {
        this.scheduleNoise(ctx, dest, 0.045, 'highpass', 6200, 0.8, 0.012 + (int - 0.58) * 0.035);
      }
    }
    if (int > 0.64) {
      if (inBar === 0 || inBar === 6 || inBar === 8 || inBar === 12) {
        this.scheduleTone(ctx, dest, 112, 0.18, 'sine', 0.075 + int * 0.04, {
          slideTo: 43,
          attack: 0.005,
          release: 0.1,
          echo: false,
        });
      }
      if (int > 0.74 && (inBar === 4 || inBar === 12)) {
        this.scheduleNoise(ctx, dest, 0.11, 'bandpass', 1750, 0.8, 0.054);
      }
    }

    // Bei Boss-/Sturm-Event: dunkler Drone-Unterton.
    if (this.eventId === 'boss' && (inBar === 0 || inBar === 8)) {
      this.scheduleTone(ctx, dest, 55, 0.9, 'sawtooth', 0.036, {
        attack: 0.12,
        release: 0.5,
        filterFreq: 220,
        echo: false,
      });
    }
    return time;
  }

  private scheduleTone(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    duration: number,
    type: OscillatorType,
    gainValue: number,
    opts: {
      start?: number;
      attack?: number;
      release?: number;
      slideTo?: number;
      filterFreq?: number;
      detune?: number;
      echo?: boolean;
      pan?: number;
    } = {},
  ): void {
    if (this.activeVoices > 58) return;
    const t = ctx.currentTime + (opts.start ?? 0);
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (opts.detune) osc.detune.setValueAtTime(opts.detune, t);
    if (opts.slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), t + duration);
    }
    const env = ctx.createGain();
    const attack = opts.attack ?? 0.006;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(Math.max(0.0002, gainValue), t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    let node: AudioNode = osc;
    if (opts.filterFreq !== undefined) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = opts.filterFreq;
      filter.Q.value = 0.7;
      osc.connect(filter);
      node = filter;
    }
    node.connect(env);
    if (opts.pan !== undefined && Math.abs(opts.pan) > 0.01 && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, opts.pan));
      env.connect(panner);
      panner.connect(dest);
      if (opts.echo && this.echoDelay) panner.connect(this.echoDelay);
    } else {
      env.connect(dest);
      if (opts.echo && this.echoDelay) env.connect(this.echoDelay);
    }
    this.trackVoice(osc);
    osc.start(t);
    osc.stop(t + duration + 0.08);
  }

  private scheduleNoise(
    ctx: AudioContext,
    dest: AudioNode,
    duration: number,
    filterType: BiquadFilterType,
    freq: number,
    q: number,
    gainValue: number,
    opts: {
      start?: number;
      attack?: number;
      sweepTo?: number;
      echo?: boolean;
      pan?: number;
    } = {},
  ): void {
    if (this.activeVoices > 58 || !this.noiseBuffer) return;
    const t = ctx.currentTime + (opts.start ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const offset = Math.random() * 1.5;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(30, freq), t);
    filter.Q.value = q;
    if (opts.sweepTo !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(30, opts.sweepTo), t + duration);
    }
    const env = ctx.createGain();
    const attack = opts.attack ?? 0.004;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(Math.max(0.0002, gainValue), t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter);
    filter.connect(env);
    if (opts.pan !== undefined && Math.abs(opts.pan) > 0.01 && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, opts.pan));
      env.connect(panner);
      panner.connect(dest);
      if (opts.echo && this.echoDelay) panner.connect(this.echoDelay);
    } else {
      env.connect(dest);
      if (opts.echo && this.echoDelay) env.connect(this.echoDelay);
    }
    this.trackVoice(src);
    src.start(t, offset);
    src.stop(t + duration + 0.08);
  }

  private trackVoice(source: AudioScheduledSourceNode): void {
    this.activeVoices += 1;
    source.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };
  }

  private playAmbientAccent(): void {
    const ctx = this.ctx;
    const dest = this.ambientGain;
    if (!ctx || !dest || this.scene === 'game') return;
    if (!this.sceneAmbientAllowed()) return;
    if (this.mapId === 'sturmklippen') {
      const roll = Math.random();
      if (roll < 0.36) {
        // Möwenschrei.
        this.scheduleTone(ctx, dest, 1180, 0.24, 'sine', 0.045, { slideTo: 1560, attack: 0.03, release: 0.14 });
        this.scheduleTone(ctx, dest, 1400, 0.2, 'sine', 0.032, { start: 0.22, slideTo: 1040, attack: 0.02, release: 0.12 });
      } else if (roll < 0.72) {
        this.scheduleNoise(ctx, dest, 1.1, 'bandpass', 420, 0.6, 0.07, { attack: 0.3, sweepTo: 240 });
      } else {
        this.scheduleTone(ctx, dest, 392, 0.5, 'sine', 0.035, { slideTo: 330, attack: 0.08, release: 0.3 });
      }
    } else if (this.mapId === 'mondbruch') {
      const roll = Math.random();
      if (roll < 0.3) {
        // Eulenruf.
        this.scheduleTone(ctx, dest, 372, 0.3, 'sine', 0.05, { slideTo: 328, attack: 0.05, release: 0.2 });
        this.scheduleTone(ctx, dest, 350, 0.42, 'sine', 0.045, { start: 0.42, slideTo: 300, attack: 0.08, release: 0.26 });
      } else if (roll < 0.64) {
        // Grillen.
        for (let i = 0; i < 4; i++) {
          this.scheduleTone(ctx, dest, 2350 + (i % 2) * 140, 0.05, 'sine', 0.02, { start: i * 0.11, attack: 0.008, release: 0.03 });
        }
      } else if (roll < 0.85) {
        this.scheduleTone(ctx, dest, 196, 0.24, 'square', 0.035, { slideTo: 142, attack: 0.02, release: 0.14, filterFreq: 620 });
      } else {
        this.scheduleTone(ctx, dest, 880, 0.6, 'sine', 0.026, { slideTo: 784, attack: 0.1, release: 0.4, echo: false });
      }
    } else {
      const roll = Math.random();
      if (roll < 0.34) {
        // Frosch.
        this.scheduleTone(ctx, dest, 168, 0.16, 'square', 0.04, { slideTo: 112, attack: 0.02, release: 0.08, filterFreq: 540 });
        this.scheduleTone(ctx, dest, 206, 0.15, 'square', 0.034, { start: 0.19, slideTo: 132, attack: 0.02, release: 0.08, filterFreq: 540 });
      } else if (roll < 0.66) {
        for (let i = 0; i < 3; i++) {
          this.scheduleTone(ctx, dest, 2050 + i * 90, 0.06, 'sine', 0.02, { start: i * 0.14, attack: 0.01, release: 0.04 });
        }
      } else if (roll < 0.88) {
        this.scheduleNoise(ctx, dest, 0.65, 'lowpass', 430, 0.6, 0.065, { attack: 0.2, sweepTo: 300 });
      } else {
        this.scheduleTone(ctx, dest, 784, 0.34, 'sine', 0.03, { slideTo: 659, attack: 0.05, release: 0.22 });
      }
    }
  }

  private sceneAmbientAllowed(): boolean {
    return this.volumes.ambient > 0.01 && !this.paused;
  }

  private sfx(): GainNode | null {
    if (!this.ctx) return null;
    return this.sfxGain;
  }

  private t(
    freq: number,
    duration: number,
    type: OscillatorType,
    gainValue: number,
    opts: { start?: number; attack?: number; slideTo?: number; filterFreq?: number; detune?: number; echo?: boolean; pan?: number } = {},
  ): void {
    const ctx = this.ctx;
    const dest = this.sfx();
    if (ctx && dest) this.scheduleTone(ctx, dest, freq, duration, type, gainValue, opts);
  }

  private n(
    duration: number,
    filterType: BiquadFilterType,
    freq: number,
    q: number,
    gainValue: number,
    opts: { start?: number; attack?: number; sweepTo?: number; echo?: boolean; pan?: number } = {},
  ): void {
    const ctx = this.ctx;
    const dest = this.sfx();
    if (ctx && dest) this.scheduleNoise(ctx, dest, duration, filterType, freq, q, gainValue, opts);
  }

  playUi(sound: UiSound): void {
    if (!this.ensureContext()) return;
    switch (sound) {
      case 'click':
        this.t(720, 0.07, 'triangle', 0.1, { slideTo: 520, attack: 0.004 });
        this.n(0.035, 'highpass', 3200, 0.7, 0.05);
        break;
      case 'hover':
        this.t(880, 0.055, 'sine', 0.05, { slideTo: 1040, attack: 0.01 });
        break;
      case 'back':
        this.t(460, 0.11, 'triangle', 0.09, { slideTo: 300, attack: 0.008 });
        break;
      case 'start':
        this.t(523.25, 0.16, 'triangle', 0.12, { attack: 0.006 });
        this.t(659.25, 0.16, 'triangle', 0.12, { start: 0.085 });
        this.t(783.99, 0.24, 'triangle', 0.14, { start: 0.17 });
        this.t(1046.5, 0.34, 'sine', 0.12, { start: 0.26, echo: true });
        this.n(0.22, 'lowpass', 420, 0.6, 0.08, { sweepTo: 160 });
        break;
      case 'buy':
        this.t(1046.5, 0.12, 'sine', 0.11);
        this.t(1318.5, 0.14, 'sine', 0.11, { start: 0.08 });
        this.t(1568, 0.22, 'sine', 0.12, { start: 0.16, echo: true });
        this.n(0.09, 'bandpass', 2100, 0.8, 0.07, { start: 0.03 });
        break;
      case 'error':
        this.t(196, 0.16, 'square', 0.1, { slideTo: 146, filterFreq: 520 });
        this.t(146, 0.2, 'sawtooth', 0.07, { start: 0.1, slideTo: 110, filterFreq: 420 });
        break;
      case 'toggle':
        this.t(520, 0.06, 'square', 0.05, { slideTo: 700, filterFreq: 1200 });
        break;
      default:
        break;
    }
  }

  playShot(variant = 0): void {
    if (!this.ensureContext()) return;
    const shift = [1, 0.93, 1.07, 0.98][variant % 4] ?? 1;
    const pan = ((variant % 3) - 1) * 0.12;
    this.n(0.15, 'bandpass', 1420 * shift, 0.72, 0.33, { sweepTo: 520 * shift, echo: true, pan });
    this.t(172 * shift, 0.2, 'sine', 0.36, { slideTo: 48 * shift, attack: 0.003, echo: true, pan });
    this.t(660 * shift, 0.07, 'triangle', 0.13, { slideTo: 190 * shift, attack: 0.003 });
    this.n(0.045, 'highpass', 3600, 0.7, 0.1, { start: 0.004 });
  }

  playReloadStart(): void {
    if (!this.ensureContext()) return;
    this.n(0.065, 'bandpass', 2200, 0.9, 0.15, { sweepTo: 900 });
    this.t(480, 0.08, 'square', 0.07, { slideTo: 320, filterFreq: 1400 });
    this.n(0.05, 'highpass', 3100, 0.8, 0.08, { start: 0.13 });
    this.t(300, 0.12, 'triangle', 0.065, { start: 0.14, slideTo: 230 });
  }

  playReloadEnd(): void {
    if (!this.ensureContext()) return;
    this.n(0.045, 'bandpass', 2600, 1.1, 0.16);
    this.t(880, 0.08, 'triangle', 0.11, { start: 0.05, slideTo: 1220 });
    this.n(0.055, 'bandpass', 1900, 1, 0.15, { start: 0.14 });
    this.t(1180, 0.09, 'sine', 0.12, { start: 0.17, slideTo: 1540, echo: true });
  }

  playMiss(): void {
    if (!this.ensureContext()) return;
    this.n(0.16, 'bandpass', 1250, 0.6, 0.08, { sweepTo: 420 });
    this.t(320, 0.09, 'sine', 0.03, { slideTo: 210 });
  }

  playReloadCancel(): void {
    if (!this.ensureContext()) return;
    this.t(420, 0.09, 'triangle', 0.07, { slideTo: 540 });
    this.n(0.04, 'highpass', 2500, 0.8, 0.07, { start: 0.02 });
  }

  playEmpty(): void {
    if (!this.ensureContext()) return;
    this.n(0.035, 'highpass', 3600, 1.2, 0.16);
    this.t(142, 0.09, 'square', 0.12, { slideTo: 96, filterFreq: 680 });
  }

  playTargetHit(type: TargetTypeId, perfect: boolean): void {
    if (!this.ensureContext()) return;
    const cfg = TARGET_CONFIGS[type];
    const rare = type === 'goldschnabel' || type === 'sturmvogel';
    switch (cfg.sound) {
      case 'flap':
        this.n(0.1, 'lowpass', 900, 0.6, 0.22, { sweepTo: 300 });
        this.t(214, 0.085, 'sawtooth', 0.12, { slideTo: 132, filterFreq: 900 });
        break;
      case 'zip':
        this.t(1340, 0.1, 'sawtooth', 0.11, { slideTo: 460, filterFreq: 2400 });
        this.n(0.09, 'highpass', 2100, 0.8, 0.15, { sweepTo: 4200 });
        break;
      case 'squeak':
        this.t(930, 0.11, 'triangle', 0.14, { slideTo: 1420 });
        this.t(1180, 0.09, 'triangle', 0.11, { start: 0.08, slideTo: 760 });
        break;
      case 'clank':
        this.n(0.11, 'bandpass', 2050, 1.8, 0.28, { sweepTo: 1450 });
        this.t(260, 0.13, 'square', 0.12, { slideTo: 176, filterFreq: 1100 });
        this.t(1040, 0.06, 'triangle', 0.08);
        break;
      case 'shimmer':
        this.t(1320, 0.16, 'sine', 0.11);
        this.t(1760, 0.18, 'sine', 0.1, { start: 0.055 });
        this.t(2217.5, 0.24, 'sine', 0.09, { start: 0.11, echo: true });
        break;
      case 'whisper':
        this.n(0.22, 'bandpass', 760, 1.2, 0.16, { sweepTo: 480 });
        this.t(320, 0.18, 'sine', 0.08, { slideTo: 236 });
        break;
      case 'honk':
        this.t(236, 0.18, 'square', 0.15, { slideTo: 178, filterFreq: 1100 });
        this.t(118, 0.2, 'sawtooth', 0.09, { slideTo: 92, filterFreq: 600 });
        break;
      case 'tweet':
        this.t(1820, 0.065, 'sine', 0.12, { slideTo: 2380 });
        this.t(2200, 0.07, 'sine', 0.11, { start: 0.075, slideTo: 1680 });
        break;
      case 'whoosh':
        this.n(0.22, 'bandpass', 420, 0.8, 0.24, { sweepTo: 1600 });
        this.t(520, 0.16, 'triangle', 0.08, { slideTo: 840 });
        break;
      case 'thunder':
        this.n(0.26, 'bandpass', 110, 0.7, 0.34, { sweepTo: 70, echo: true });
        this.t(72, 0.24, 'sine', 0.22, { slideTo: 46, echo: true });
        this.n(0.06, 'highpass', 2800, 0.8, 0.12, { start: 0.02 });
        break;
      default:
        this.t(520, 0.1, 'triangle', 0.12, { slideTo: 760 });
        break;
    }
    if (perfect) {
      this.t(1320, 0.1, 'sine', 0.15, { echo: true });
      this.t(1760, 0.14, 'sine', 0.12, { start: 0.055 });
      this.t(2640, 0.2, 'sine', 0.09, { start: 0.1 });
    }
    if (rare) {
      for (let i = 0; i < 4; i++) {
        this.t(1174.7 * Math.pow(1.26, i), 0.2, 'sine', 0.08, { start: i * 0.06, echo: true });
      }
    }
  }

  playTrickster(): void {
    if (!this.ensureContext()) return;
    this.t(330, 0.15, 'sawtooth', 0.12, { slideTo: 250, filterFreq: 1200 });
    this.t(250, 0.2, 'sawtooth', 0.1, { start: 0.13, slideTo: 140, filterFreq: 900 });
    this.t(820, 0.07, 'triangle', 0.08, { start: 0.32, slideTo: 620 });
  }

  playComboMilestone(streak: number): void {
    if (!this.ensureContext()) return;
    const base = 659.25 + Math.min(5, Math.floor(streak / 5)) * 42;
    this.t(base, 0.16, 'triangle', 0.13, { echo: true });
    this.t(base * 1.25, 0.17, 'triangle', 0.12, { start: 0.075 });
    this.t(base * 1.5, 0.24, 'sine', 0.13, { start: 0.15 });
    this.t(base * 2, 0.3, 'sine', 0.1, { start: 0.23, echo: true });
  }

  playChainStep(station: number): void {
    if (!this.ensureContext()) return;
    const base = 620 * Math.pow(1.14, Math.max(0, station));
    this.t(base, 0.12, 'triangle', 0.13, { echo: true });
    this.t(base * 1.5, 0.1, 'sine', 0.09, { start: 0.05 });
    this.n(0.05, 'bandpass', 2400, 0.9, 0.08);
  }

  playChainReward(): void {
    if (!this.ensureContext()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, i) => {
      this.t(freq, 0.22, i % 2 === 0 ? 'triangle' : 'sine', 0.12, { start: i * 0.085, echo: true });
    });
    this.n(0.3, 'highpass', 5200, 0.7, 0.08, { start: 0.03 });
  }

  playBonus(perfectStreak = 0): void {
    if (!this.ensureContext()) return;
    const shift = Math.pow(1.06, Math.min(6, perfectStreak));
    this.t(1046.5 * shift, 0.16, 'sine', 0.13, { echo: true });
    this.t(1568 * shift, 0.2, 'sine', 0.11, { start: 0.06, echo: true });
  }

  playEventCue(eventId: EventId): void {
    if (!this.ensureContext()) return;
    switch (eventId) {
      case 'thunderstorm':
        this.n(0.4, 'bandpass', 90, 0.5, 0.26, { sweepTo: 60, echo: true });
        this.t(62, 0.42, 'sine', 0.18, { slideTo: 38, echo: true });
        this.n(0.08, 'highpass', 2600, 0.7, 0.14, { start: 0.03 });
        break;
      case 'goldenSwarm':
        [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => {
          this.t(f, 0.22, 'sine', 0.09, { start: i * 0.055, echo: true });
        });
        break;
      case 'fog':
      case 'crosswind':
      case 'featherstorm':
      case 'reedRush':
      case 'rainFront':
        this.n(0.9, 'bandpass', 320, 0.6, 0.2, { attack: 0.25, sweepTo: 1100 });
        this.t(196, 0.55, 'sine', 0.08, { slideTo: 262, attack: 0.2 });
        break;
      case 'fireflyNight':
        for (let i = 0; i < 6; i++) {
          this.t(1400 + i * 190, 0.13, 'sine', 0.063, { start: i * 0.07, echo: true });
        }
        break;
      case 'frogChoir':
        this.t(172, 0.16, 'square', 0.09, { slideTo: 116, filterFreq: 520 });
        this.t(204, 0.18, 'square', 0.08, { start: 0.2, slideTo: 126, filterFreq: 520 });
        this.t(148, 0.2, 'square', 0.085, { start: 0.42, slideTo: 102, filterFreq: 480 });
        break;
      case 'fullMoon':
        this.t(196, 0.9, 'sine', 0.12, { slideTo: 174, attack: 0.08, echo: true });
        this.t(392, 0.7, 'sine', 0.07, { start: 0.12, echo: true });
        break;
      case 'balloonBonus':
        this.n(0.06, 'bandpass', 1800, 1, 0.2, { sweepTo: 600 });
        this.t(820, 0.08, 'triangle', 0.1, { slideTo: 420 });
        break;
      case 'timeRift':
        this.t(1250, 0.5, 'sine', 0.08, { slideTo: 320, echo: true });
        this.t(625, 0.45, 'triangle', 0.07, { start: 0.12, slideTo: 160 });
        break;
      case 'boss':
        break;
      default:
        break;
    }
  }

  playEnv(kind: EnvObjectKind): void {
    if (!this.ensureContext()) return;
    switch (kind) {
      case 'windmill':
        this.t(180, 0.22, 'sawtooth', 0.07, { slideTo: 132, filterFreq: 600 });
        this.n(0.24, 'bandpass', 460, 0.8, 0.09, { sweepTo: 280 });
        break;
      case 'lantern':
        this.t(1046.5, 0.3, 'sine', 0.1, { echo: true });
        this.t(1568, 0.24, 'sine', 0.07, { start: 0.04 });
        break;
      case 'cans':
        this.n(0.1, 'bandpass', 1800, 1.6, 0.24, { sweepTo: 1300 });
        this.t(960, 0.1, 'triangle', 0.12, { slideTo: 720 });
        break;
      case 'sign':
        this.t(240, 0.16, 'sawtooth', 0.07, { slideTo: 180, filterFreq: 800 });
        this.n(0.09, 'bandpass', 900, 0.8, 0.07);
        break;
      case 'bell':
        this.t(880, 0.5, 'sine', 0.15, { echo: true });
        this.t(1320, 0.55, 'sine', 0.1, { echo: true });
        this.t(1760, 0.36, 'triangle', 0.07, { start: 0.02 });
        break;
      case 'scarecrow':
        this.n(0.16, 'bandpass', 700, 0.7, 0.14, { sweepTo: 1100 });
        this.t(320, 0.11, 'sawtooth', 0.055, { slideTo: 220, filterFreq: 900 });
        break;
      case 'pumpkin':
        this.t(96, 0.16, 'sine', 0.2, { slideTo: 58 });
        this.n(0.12, 'lowpass', 700, 0.7, 0.16, { sweepTo: 280 });
        break;
      case 'mushroom':
        this.t(280, 0.14, 'sine', 0.13, { slideTo: 480 });
        this.n(0.12, 'bandpass', 1400, 0.8, 0.08);
        break;
      case 'water':
        this.n(0.24, 'bandpass', 920, 0.7, 0.18, { sweepTo: 420 });
        this.t(560, 0.12, 'sine', 0.09, { slideTo: 880 });
        break;
      case 'bucket':
        this.n(0.09, 'bandpass', 2300, 1.7, 0.21);
        this.t(520, 0.11, 'triangle', 0.1, { slideTo: 430 });
        break;
      case 'treehollow':
        this.t(360, 0.28, 'sine', 0.1, { slideTo: 300, attack: 0.05, echo: true });
        this.t(320, 0.4, 'sine', 0.085, { start: 0.34, slideTo: 274, attack: 0.06, echo: true });
        break;
      case 'reeds':
        this.n(0.2, 'highpass', 1500, 0.7, 0.09, { sweepTo: 3600 });
        break;
      case 'wagon':
        this.t(170, 0.25, 'sawtooth', 0.07, { slideTo: 132, filterFreq: 720 });
        this.n(0.14, 'bandpass', 520, 0.8, 0.08);
        break;
      case 'weathervane':
        this.t(1500, 0.18, 'sine', 0.08, { slideTo: 1080 });
        this.n(0.2, 'bandpass', 1950, 0.8, 0.08, { sweepTo: 1200 });
        break;
      case 'bottle':
        this.t(1720, 0.2, 'sine', 0.11, { echo: true });
        this.t(2296, 0.24, 'sine', 0.08, { start: 0.05 });
        break;
      case 'firefly':
        this.t(1568, 0.16, 'sine', 0.08, { echo: true });
        this.t(2093, 0.18, 'sine', 0.07, { start: 0.06 });
        break;
      case 'ghostlight':
        this.t(420, 0.36, 'sine', 0.09, { slideTo: 260, attack: 0.08, echo: true });
        this.t(520, 0.28, 'sine', 0.06, { start: 0.11, slideTo: 340, attack: 0.09 });
        break;
      case 'rope':
        this.t(210, 0.2, 'sawtooth', 0.065, { slideTo: 170, filterFreq: 620 });
        break;
      case 'lighthouse':
        this.t(196, 0.75, 'sine', 0.13, { slideTo: 174, attack: 0.12, echo: true });
        this.t(261.6, 0.6, 'triangle', 0.08, { start: 0.04, attack: 0.12, echo: true });
        break;
      case 'net':
        this.n(0.18, 'bandpass', 1300, 0.7, 0.13, { sweepTo: 520 });
        break;
      case 'balloon':
        this.n(0.055, 'bandpass', 1900, 1.1, 0.24, { sweepTo: 500 });
        this.t(760, 0.09, 'triangle', 0.1, { slideTo: 380 });
        break;
      default:
        this.t(640, 0.12, 'triangle', 0.09);
        break;
    }
  }

  playBossIntro(bossId: 'panzerkoloss' | 'windschnitter' | 'schattenruf'): void {
    if (!this.ensureContext()) return;
    const base = bossId === 'panzerkoloss' ? 98 : bossId === 'windschnitter' ? 123.5 : 110;
    // Schwere Bläserfanfare.
    this.t(base, 0.55, 'sawtooth', 0.16, { attack: 0.03, filterFreq: 520, echo: true });
    this.t(base * 1.5, 0.5, 'square', 0.08, { start: 0.36, filterFreq: 680, echo: true });
    this.t(base * 2, 0.62, 'sawtooth', 0.11, { start: 0.7, filterFreq: 760, echo: true });
    this.t(base * 2.38, 0.75, 'triangle', 0.1, { start: 1.02, echo: true });
    this.n(0.5, 'highpass', 4800, 0.6, 0.12, { start: 0.9, attack: 0.08 });
    this.t(base * 0.5, 1.4, 'sine', 0.15, { attack: 0.15, slideTo: base * 0.42, echo: true });
  }

  playBossHit(phase: number): void {
    if (!this.ensureContext()) return;
    this.t(150 + phase * 8, 0.16, 'sine', 0.24, { slideTo: 64, echo: true });
    this.n(0.12, 'bandpass', 1900, 1.4, 0.24, { sweepTo: 900, echo: true });
    this.t(390, 0.09, 'square', 0.08, { slideTo: 250, filterFreq: 1100 });
  }

  playBossPhase(): void {
    if (!this.ensureContext()) return;
    this.n(0.4, 'bandpass', 260, 0.7, 0.2, { sweepTo: 1800, echo: true });
    this.t(196, 0.35, 'sawtooth', 0.13, { slideTo: 294, filterFreq: 1200, echo: true });
    this.t(294, 0.4, 'sawtooth', 0.12, { start: 0.28, slideTo: 392, filterFreq: 1400, echo: true });
    this.t(784, 0.35, 'triangle', 0.09, { start: 0.54, echo: true });
  }

  playBossDown(): void {
    if (!this.ensureContext()) return;
    this.n(0.55, 'lowpass', 1200, 0.6, 0.3, { sweepTo: 140, echo: true });
    this.t(196, 0.65, 'sawtooth', 0.14, { slideTo: 62, filterFreq: 760, echo: true });
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.t(freq, 0.36, i % 2 === 0 ? 'triangle' : 'sine', 0.13, { start: 0.62 + i * 0.1, echo: true });
    });
    this.n(0.6, 'highpass', 4600, 0.7, 0.09, { start: 0.72, attack: 0.08 });
  }

  playThunder(): void {
    if (!this.ensureContext()) return;
    this.n(0.55, 'bandpass', 85, 0.55, 0.3, { sweepTo: 45, attack: 0.01, echo: true });
    this.t(58, 0.6, 'sine', 0.2, { slideTo: 34, attack: 0.02, echo: true });
    this.n(0.09, 'highpass', 2300, 0.8, 0.17, { start: 0.015 });
  }

  playTargetFlee(): void {
    if (!this.ensureContext()) return;
    this.t(300, 0.13, 'triangle', 0.06, { slideTo: 420 });
    this.n(0.12, 'highpass', 1400, 0.7, 0.045, { sweepTo: 2600 });
  }

  playComboBreak(): void {
    if (!this.ensureContext()) return;
    this.t(330, 0.16, 'triangle', 0.08, { slideTo: 210 });
    this.t(210, 0.22, 'triangle', 0.07, { start: 0.14, slideTo: 150 });
  }

  playTimerTick(urgent: boolean): void {
    if (!this.ensureContext()) return;
    this.t(urgent ? 1080 : 880, 0.07, 'sine', urgent ? 0.1 : 0.055, { echo: urgent });
  }

  playCountdown(go: boolean): void {
    if (!this.ensureContext()) return;
    if (go) {
      this.t(880, 0.16, 'triangle', 0.14, { echo: true });
      this.t(1320, 0.24, 'sine', 0.12, { start: 0.06, echo: true });
    } else {
      this.t(660, 0.13, 'triangle', 0.11);
    }
  }

  playTimeBonus(): void {
    if (!this.ensureContext()) return;
    for (let i = 0; i < 4; i++) {
      this.t(880 * Math.pow(1.12, i), 0.16, 'triangle', 0.09, { start: i * 0.055, echo: true });
    }
  }

  playNewRecord(): void {
    if (!this.ensureContext()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
    notes.forEach((freq, i) => {
      this.t(freq, 0.3, i % 2 === 0 ? 'triangle' : 'sine', 0.12, { start: i * 0.09, echo: true });
    });
  }

  /** Stoppt alle Quellen und gibt den Audio-Graphen frei (z. B. beim Verlassen der Seite). */
  dispose(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    try {
      this.ambientBedSource?.stop();
      this.rainSource?.stop();
    } catch {
      // Quellen wurden eventuell bereits gestoppt.
    }
    this.ambientBedSource = null;
    this.rainSource = null;
    this.ambientBedFilter = null;
    this.ambientBedGain = null;
    this.rainGain = null;
    const ctx = this.ctx;
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.ambientGain = null;
    this.echoDelay = null;
    this.echoFilter = null;
    this.echoWet = null;
    this.noiseBuffer = null;
    this.initialized = false;
    if (ctx) void ctx.close().catch(() => undefined);
  }
}
