import type { Settings } from '../config/types';
import { MusicEngine } from './music';

type AmbientProfile = 'fog' | 'wind' | 'night' | 'dusk';

interface ToneOptions {
  freq: number;
  dur: number;
  type?: OscillatorType;
  vol?: number;
  slideTo?: number;
  delay?: number;
  filterFreq?: number;
  ambient?: boolean;
}

interface NoiseOptions {
  dur: number;
  vol?: number;
  freq?: number;
  q?: number;
  type?: BiquadFilterType;
  delay?: number;
  slideTo?: number;
}

const MAX_VOICES = 26;

/**
 * Fully procedural Web Audio layer. No asset files, no network requests.
 * Audio is only created after a user gesture (unlock) to respect autoplay rules.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private music = new MusicEngine();
  private activeVoices = 0;
  private ambientStops: Array<() => void> = [];
  private weatherStops: Array<() => void> = [];
  private settings: Settings | null = null;
  private paused = false;

  get isUnlocked(): boolean {
    return this.ctx !== null && this.ctx.state !== 'closed';
  }

  get isReady(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  /** Call from the first pointer/key interaction. Safe to call repeatedly. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
      return;
    }
    try {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.musicGain = ctx.createGain();
      this.sfxGain = ctx.createGain();
      this.ambientGain = ctx.createGain();
      this.master.connect(ctx.destination);
      this.musicGain.connect(this.master);
      this.sfxGain.connect(this.master);
      this.ambientGain.connect(this.master);
      this.music.attach(ctx, this.musicGain);
      this.noiseBuffer = this.buildNoise(ctx);
      if (this.settings) this.applyVolumes(this.settings);
      if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    } catch {
      this.ctx = null;
    }
  }

  applySettings(settings: Settings): void {
    this.settings = settings;
    if (this.ctx && this.master && this.musicGain && this.sfxGain && this.ambientGain) {
      this.applyVolumes(settings);
    }
  }

  private applyVolumes(s: Settings): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master?.gain.setTargetAtTime(Math.max(0.0001, s.masterVolume), t, 0.03);
    this.musicGain?.gain.setTargetAtTime(Math.max(0.0001, s.musicVolume), t, 0.03);
    this.sfxGain?.gain.setTargetAtTime(Math.max(0.0001, s.sfxVolume), t, 0.03);
    this.ambientGain?.gain.setTargetAtTime(
      this.paused ? 0.0001 : Math.max(0.0001, s.ambientVolume),
      t,
      0.05
    );
  }

  private buildNoise(ctx: AudioContext): AudioBuffer {
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private tone(opts: ToneOptions): void {
    const destination = opts.ambient ? this.ambientGain : this.sfxGain;
    if (!this.ctx || !destination || !this.canVoice()) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    const vol = opts.vol ?? 0.15;
    osc.frequency.setValueAtTime(opts.freq, start);
    if (opts.slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), start + opts.dur);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + opts.dur);
    if (opts.filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(opts.filterFreq, start);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(destination);
    osc.start(start);
    osc.stop(start + opts.dur + 0.03);
    this.activeVoices += 1;
    osc.onended = () => {
      this.activeVoices -= 1;
      try {
        gain.disconnect();
        osc.disconnect();
      } catch {
        /* noop */
      }
    };
  }

  private noise(opts: NoiseOptions): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || !this.canVoice()) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = opts.type ?? 'bandpass';
    filter.frequency.setValueAtTime(opts.freq ?? 1800, start);
    if (opts.slideTo !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, opts.slideTo), start + opts.dur);
    }
    filter.Q.setValueAtTime(opts.q ?? 0.8, start);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(opts.vol ?? 0.15, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + opts.dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(start, 0, Math.min(opts.dur + 0.02, 1.9));
    this.activeVoices += 1;
    src.onended = () => {
      this.activeVoices -= 1;
      try {
        gain.disconnect();
        src.disconnect();
      } catch {
        /* noop */
      }
    };
  }

  private canVoice(): boolean {
    return this.activeVoices < MAX_VOICES;
  }

  private rnd(min: number, max: number): number {
    return min + Math.random() * (max - min);
  }

  // ---------- Weapon ----------
  playShot(variant = Math.floor(Math.random() * 3)): void {
    const pitch = 1 + (variant - 1) * 0.06 + this.rnd(-0.03, 0.03);
    this.noise({ dur: 0.11, vol: 0.34, freq: 900 + variant * 260, q: 0.7, slideTo: 240 });
    this.tone({ freq: 165 * pitch, slideTo: 48, dur: 0.16, type: 'sine', vol: 0.34 });
    this.tone({
      freq: 210 * pitch,
      slideTo: 90,
      dur: 0.055,
      type: 'square',
      vol: 0.08,
      filterFreq: 1100,
    });
    this.noise({ dur: 0.025, vol: 0.11, freq: 4200, type: 'highpass' });
  }

  playDry(): void {
    this.tone({ freq: 190, slideTo: 90, dur: 0.045, type: 'square', vol: 0.12 });
    this.noise({ dur: 0.02, vol: 0.08, freq: 3200, type: 'highpass' });
  }

  playReloadStart(): void {
    this.tone({ freq: 120, slideTo: 70, dur: 0.05, type: 'square', vol: 0.11 });
    this.noise({ dur: 0.035, vol: 0.12, freq: 2200, q: 1.4 });
    this.noise({ dur: 0.03, vol: 0.09, freq: 2800, q: 1.2, delay: 0.12 });
    this.tone({ freq: 240, slideTo: 180, dur: 0.04, type: 'triangle', vol: 0.08, delay: 0.12 });
  }

  playReloadComplete(): void {
    this.noise({ dur: 0.045, vol: 0.16, freq: 1900, q: 1.6 });
    this.tone({ freq: 320, slideTo: 180, dur: 0.06, type: 'triangle', vol: 0.13 });
    this.tone({ freq: 520, dur: 0.07, type: 'sine', vol: 0.08, delay: 0.03 });
  }

  playReloadCancel(): void {
    this.tone({ freq: 260, slideTo: 150, dur: 0.05, type: 'triangle', vol: 0.08 });
  }

  // ---------- Hits ----------
  playHit(perfect: boolean): void {
    this.tone({ freq: 430, slideTo: 190, dur: 0.12, type: 'sine', vol: 0.25 });
    this.noise({ dur: 0.05, vol: 0.13, freq: 2600, type: 'highpass' });
    if (perfect) {
      this.tone({ freq: 880, slideTo: 1320, dur: 0.16, type: 'triangle', vol: 0.14, delay: 0.02 });
      this.tone({ freq: 1320, slideTo: 1760, dur: 0.2, type: 'sine', vol: 0.1, delay: 0.07 });
    }
  }

  playMiss(): void {
    this.tone({ freq: 170, slideTo: 95, dur: 0.12, type: 'sine', vol: 0.12 });
    this.noise({ dur: 0.09, vol: 0.08, freq: 500, type: 'lowpass', slideTo: 180 });
  }

  playComboMilestone(tier: number): void {
    const base = 523 * Math.pow(1.06, Math.min(12, tier));
    const notes = [0, 4, 7, 12];
    notes.forEach((semi, i) => {
      this.tone({
        freq: base * Math.pow(2, semi / 12),
        dur: 0.13,
        type: 'triangle',
        vol: 0.12,
        delay: i * 0.055,
      });
    });
  }

  playRare(): void {
    const notes = [784, 988, 1175, 1568, 2093];
    notes.forEach((freq, i) => {
      this.tone({ freq, dur: 0.18, type: 'sine', vol: 0.1, delay: i * 0.06 });
    });
    this.noise({ dur: 0.25, vol: 0.05, freq: 5200, type: 'highpass' });
  }

  playTrick(): void {
    this.tone({ freq: 620, slideTo: 220, dur: 0.18, type: 'square', vol: 0.1, filterFreq: 1200 });
    this.tone({
      freq: 210,
      slideTo: 480,
      dur: 0.22,
      type: 'sawtooth',
      vol: 0.08,
      delay: 0.16,
      filterFreq: 900,
    });
  }

  playBalloonPop(): void {
    this.noise({ dur: 0.06, vol: 0.22, freq: 1800, q: 0.6 });
    this.tone({ freq: 240, slideTo: 80, dur: 0.08, type: 'triangle', vol: 0.16 });
  }

  // ---------- Boss ----------
  playBossIntro(): void {
    this.tone({ freq: 78, slideTo: 46, dur: 1.25, type: 'sawtooth', vol: 0.24, filterFreq: 320 });
    this.noise({ dur: 1.1, vol: 0.12, freq: 180, type: 'lowpass' });
    this.tone({ freq: 220, slideTo: 330, dur: 0.8, type: 'triangle', vol: 0.09, delay: 0.35 });
  }

  playBossHit(phase: number): void {
    this.noise({ dur: 0.08, vol: 0.16, freq: 900, q: 2.5 });
    this.tone({
      freq: 190 - phase * 15,
      slideTo: 100,
      dur: 0.14,
      type: 'square',
      vol: 0.13,
      filterFreq: 800,
    });
    this.tone({ freq: 82, dur: 0.2, type: 'sine', vol: 0.18 });
  }

  playBossPhase(): void {
    this.tone({ freq: 90, slideTo: 190, dur: 0.5, type: 'sawtooth', vol: 0.2, filterFreq: 600 });
    this.noise({ dur: 0.35, vol: 0.15, freq: 600, q: 1.2, slideTo: 2200 });
  }

  playBossDeath(): void {
    this.noise({ dur: 0.5, vol: 0.28, freq: 600, type: 'lowpass', slideTo: 120 });
    this.tone({ freq: 240, slideTo: 55, dur: 0.55, type: 'sawtooth', vol: 0.18, filterFreq: 500 });
    [523, 659, 784, 1047, 1319].forEach((freq, i) =>
      this.tone({ freq, dur: 0.22, type: 'triangle', vol: 0.12, delay: 0.3 + i * 0.07 })
    );
  }

  // ---------- Events / world ----------
  playEventStart(): void {
    this.noise({ dur: 0.45, vol: 0.14, freq: 500, q: 0.6, slideTo: 2200 });
    this.tone({ freq: 330, slideTo: 660, dur: 0.35, type: 'triangle', vol: 0.08 });
  }

  playThunder(): void {
    this.noise({ dur: 1.4, vol: 0.32, freq: 190, type: 'lowpass', slideTo: 70 });
    this.noise({ dur: 0.7, vol: 0.18, freq: 140, type: 'lowpass', delay: 0.25 });
  }

  playTutorialChime(): void {
    [660, 880].forEach((freq, i) =>
      this.tone({ freq, dur: 0.18, type: 'sine', vol: 0.12, delay: i * 0.09 })
    );
  }

  playRankFanfare(rank: string): void {
    const long = rank === 'S' || rank === 'SS' || rank === 'SSS';
    const notes = long ? [523, 659, 784, 1047, 1319] : [440, 554, 659];
    notes.forEach((freq, i) =>
      this.tone({ freq, dur: long ? 0.3 : 0.2, type: 'triangle', vol: 0.14, delay: i * 0.1 })
    );
  }

  playUI(kind: 'hover' | 'click' | 'confirm' | 'back' | 'error'): void {
    switch (kind) {
      case 'hover':
        this.tone({ freq: 900, dur: 0.025, type: 'sine', vol: 0.035 });
        break;
      case 'click':
        this.tone({ freq: 620, dur: 0.05, type: 'triangle', vol: 0.09 });
        break;
      case 'confirm':
        this.tone({ freq: 520, dur: 0.08, type: 'triangle', vol: 0.1 });
        this.tone({ freq: 780, dur: 0.1, type: 'sine', vol: 0.09, delay: 0.06 });
        break;
      case 'back':
        this.tone({ freq: 440, slideTo: 330, dur: 0.08, type: 'triangle', vol: 0.08 });
        break;
      case 'error':
        this.tone({ freq: 180, dur: 0.12, type: 'square', vol: 0.08, filterFreq: 700 });
        break;
    }
  }

  playProp(type: string): void {
    switch (type) {
      case 'prop_rope':
        this.noise({ dur: 0.16, vol: 0.14, freq: 1500, q: 0.5, slideTo: 500 });
        this.tone({ freq: 320, slideTo: 170, dur: 0.15, type: 'triangle', vol: 0.12 });
        break;
      case 'prop_bucket':
        this.noise({ dur: 0.08, vol: 0.16, freq: 1200, q: 2 });
        this.tone({
          freq: 240,
          slideTo: 150,
          dur: 0.2,
          type: 'square',
          vol: 0.12,
          filterFreq: 900,
        });
        break;
      case 'prop_bell':
        [523, 1047, 1570].forEach((freq, i) =>
          this.tone({ freq, dur: 0.9 - i * 0.2, type: 'sine', vol: 0.14 - i * 0.03 })
        );
        break;
      case 'prop_scarecrow':
        this.noise({ dur: 0.12, vol: 0.13, freq: 700, q: 0.6 });
        this.tone({
          freq: 300,
          slideTo: 520,
          dur: 0.22,
          type: 'sawtooth',
          vol: 0.08,
          filterFreq: 1000,
        });
        break;
      case 'prop_windmill':
        for (let i = 0; i < 4; i++)
          this.noise({ dur: 0.08, vol: 0.08, freq: 420, q: 0.6, delay: i * 0.09 });
        break;
      case 'prop_lantern':
        this.tone({ freq: 660, dur: 0.3, type: 'sine', vol: 0.1 });
        this.tone({ freq: 990, dur: 0.4, type: 'sine', vol: 0.06, delay: 0.05 });
        break;
      case 'prop_cans':
        for (let i = 0; i < 3; i++)
          this.tone({
            freq: 620 - i * 110,
            dur: 0.16,
            type: 'square',
            vol: 0.1,
            delay: i * 0.045,
            filterFreq: 2200,
          });
        break;
      case 'prop_sign':
        this.noise({ dur: 0.14, vol: 0.14, freq: 320, type: 'lowpass' });
        this.tone({
          freq: 140,
          slideTo: 90,
          dur: 0.18,
          type: 'square',
          vol: 0.08,
          filterFreq: 500,
        });
        break;
      case 'prop_pumpkin':
        this.tone({ freq: 180, slideTo: 70, dur: 0.16, type: 'sine', vol: 0.2 });
        this.noise({ dur: 0.1, vol: 0.13, freq: 500, q: 0.8 });
        break;
      case 'prop_spores':
        this.noise({ dur: 0.3, vol: 0.1, freq: 3600, type: 'highpass' });
        this.tone({ freq: 520, slideTo: 780, dur: 0.25, type: 'sine', vol: 0.05 });
        break;
      case 'prop_splash':
        this.noise({ dur: 0.25, vol: 0.16, freq: 1200, q: 0.7, slideTo: 400 });
        this.tone({ freq: 280, slideTo: 140, dur: 0.2, type: 'sine', vol: 0.1 });
        break;
      case 'prop_tree':
        this.tone({
          freq: 130,
          slideTo: 80,
          dur: 0.25,
          type: 'sawtooth',
          vol: 0.1,
          filterFreq: 450,
        });
        this.noise({ dur: 0.2, vol: 0.08, freq: 350, type: 'lowpass' });
        break;
      case 'prop_reeds':
        for (let i = 0; i < 3; i++)
          this.noise({ dur: 0.16, vol: 0.07, freq: 2600, q: 0.5, delay: i * 0.06 });
        break;
      case 'prop_wagon':
        this.tone({ freq: 110, slideTo: 70, dur: 0.3, type: 'square', vol: 0.1, filterFreq: 420 });
        this.noise({ dur: 0.22, vol: 0.12, freq: 260, type: 'lowpass' });
        break;
      case 'prop_vane':
        this.noise({ dur: 0.35, vol: 0.1, freq: 800, q: 0.6, slideTo: 1500 });
        this.tone({ freq: 440, dur: 0.15, type: 'triangle', vol: 0.08 });
        break;
      case 'prop_glass':
        this.tone({ freq: 1760, dur: 0.35, type: 'sine', vol: 0.1 });
        this.noise({ dur: 0.22, vol: 0.1, freq: 5200, type: 'highpass' });
        break;
      case 'prop_firefly':
        this.tone({ freq: 1320, dur: 0.22, type: 'sine', vol: 0.06 });
        this.tone({ freq: 1760, dur: 0.28, type: 'sine', vol: 0.05, delay: 0.08 });
        break;
      case 'prop_ghost':
        this.tone({ freq: 520, slideTo: 390, dur: 0.45, type: 'sine', vol: 0.09 });
        this.tone({ freq: 780, slideTo: 620, dur: 0.45, type: 'sine', vol: 0.05, delay: 0.1 });
        break;
      case 'prop_beacon':
        this.tone({ freq: 220, slideTo: 440, dur: 0.7, type: 'triangle', vol: 0.12 });
        this.noise({ dur: 0.6, vol: 0.06, freq: 2600, type: 'highpass' });
        break;
      case 'prop_moongate':
        [392, 523, 659, 784].forEach((freq, i) =>
          this.tone({ freq, dur: 0.5, type: 'sine', vol: 0.08, delay: i * 0.07 })
        );
        break;
      default:
        this.tone({ freq: 520, dur: 0.12, type: 'triangle', vol: 0.1 });
        this.noise({ dur: 0.06, vol: 0.1, freq: 1400, q: 0.8 });
    }
  }

  // ---------- Ambient beds ----------
  startAmbient(profile: AmbientProfile): void {
    this.stopAmbient();
    if (!this.ctx || !this.noiseBuffer || !this.ambientGain) return;
    const specs: Record<AmbientProfile, Array<[BiquadFilterType, number, number, number]>> = {
      fog: [
        ['lowpass', 320, 0.5, 0.12],
        ['bandpass', 900, 0.7, 0.025],
      ],
      wind: [
        ['bandpass', 420, 0.6, 0.17],
        ['lowpass', 650, 0.5, 0.06],
      ],
      night: [
        ['lowpass', 250, 0.5, 0.07],
        ['bandpass', 1400, 1.2, 0.012],
      ],
      dusk: [
        ['lowpass', 380, 0.5, 0.1],
        ['bandpass', 1200, 0.8, 0.02],
      ],
    };
    for (const [type, freq, q, gainVal] of specs[profile]) {
      this.addAmbientLoop(type, freq, q, gainVal, this.ambientStops);
    }
  }

  setWeather(rain: boolean, windLevel: number): void {
    for (const stop of this.weatherStops) stop();
    this.weatherStops = [];
    if (!this.ctx || !this.noiseBuffer || !this.ambientGain) return;
    if (rain) this.addAmbientLoop('highpass', 1600, 0.7, 0.11, this.weatherStops);
    if (windLevel > 0.05)
      this.addAmbientLoop('bandpass', 480, 0.5, 0.05 + windLevel * 0.12, this.weatherStops);
  }

  private addAmbientLoop(
    type: BiquadFilterType,
    freq: number,
    q: number,
    gainVal: number,
    bucket: Array<() => void>
  ): void {
    if (!this.ctx || !this.noiseBuffer || !this.ambientGain) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = gainVal;
    // Slow LFO to make loops breathe naturally.
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.12 + Math.random() * 0.08;
    lfoGain.gain.value = gainVal * 0.35;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambientGain);
    src.start();
    lfo.start();
    const stop = () => {
      try {
        src.stop();
        lfo.stop();
        gain.disconnect();
        filter.disconnect();
        src.disconnect();
        lfo.disconnect();
        lfoGain.disconnect();
      } catch {
        /* noop */
      }
    };
    bucket.push(stop);
  }

  stopAmbient(): void {
    for (const stop of this.ambientStops) stop();
    for (const stop of this.weatherStops) stop();
    this.ambientStops = [];
    this.weatherStops = [];
  }

  playAmbientOneShot(kind: 'frog' | 'owl' | 'bird' | 'cricket'): void {
    if (!this.ctx || !this.ambientGain) return;
    switch (kind) {
      case 'frog':
        for (let i = 0; i < 3; i++) {
          this.tone({
            freq: 120,
            slideTo: 78,
            dur: 0.14,
            type: 'square',
            vol: 0.07,
            delay: i * 0.22,
            filterFreq: 420,
            ambient: true,
          });
        }
        break;
      case 'owl':
        this.tone({ freq: 340, slideTo: 250, dur: 0.45, type: 'sine', vol: 0.06, ambient: true });
        this.tone({
          freq: 250,
          slideTo: 220,
          dur: 0.3,
          type: 'sine',
          vol: 0.04,
          delay: 0.45,
          ambient: true,
        });
        break;
      case 'bird':
        this.tone({
          freq: 1900,
          slideTo: 2500,
          dur: 0.12,
          type: 'sine',
          vol: 0.035,
          ambient: true,
        });
        this.tone({
          freq: 2200,
          slideTo: 1800,
          dur: 0.1,
          type: 'sine',
          vol: 0.03,
          delay: 0.15,
          ambient: true,
        });
        break;
      case 'cricket':
        for (let i = 0; i < 4; i++) {
          this.tone({
            freq: 4200,
            dur: 0.035,
            type: 'square',
            vol: 0.02,
            delay: i * 0.06,
            ambient: true,
          });
        }
        break;
    }
  }

  // ---------- Music ----------
  startMusic(rootMidi: number): void {
    if (!this.ctx) return;
    this.music.start(rootMidi);
  }

  updateMusic(
    intensity: number,
    eventBoost: number,
    zen: boolean,
    featherstorm: boolean,
    combo: number
  ): void {
    this.music.setMood({ intensity, eventBoost, zen, featherstorm, combo });
  }

  stopMusic(): void {
    this.music.stop();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.music.setPaused(paused);
    if (this.ctx && this.ambientGain) {
      const target = paused ? 0.0001 : Math.max(0.0001, this.settings?.ambientVolume ?? 0.55);
      this.ambientGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  dispose(): void {
    this.stopAmbient();
    this.music.stop();
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.ambientGain = null;
  }
}
