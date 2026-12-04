/**
 * Fully procedural audio: no external files, no network requests.
 * Everything is synthesised with the Web Audio API and initialised after the first user
 * gesture so browser autoplay policies never break the game.
 */

export interface AudioVolumes {
  master: number;
  music: number;
  sfx: number;
  ambient: number;
}

export type AmbientKind = 'moor' | 'coast' | 'night';

const MAX_VOICES = 42;

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private volumes: AudioVolumes = { master: 0.8, music: 0.55, sfx: 0.85, ambient: 0.5 };
  private activeVoices = 0;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private ambientTimer: ReturnType<typeof setInterval> | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientKind: AmbientKind = 'moor';
  private musicRoot = 174;
  private musicIntensity = 0.5;
  private nextBeat = 0;
  private beatIndex = 0;
  private muted = false;
  private unlocked = false;

  get ready(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  /** Must be called from a pointer/key handler. Idempotent. */
  async unlock(): Promise<void> {
    if (this.unlocked) return;
    this.unlocked = true;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.volumes.master;
    this.masterGain.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.volumes.music;
    this.musicGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.volumes.sfx;
    this.sfxGain.connect(this.masterGain);

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = this.volumes.ambient;
    this.ambientGain.connect(this.masterGain);

    this.noise = this.createNoiseBuffer(2);
    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }

  setVolumes(volumes: Partial<AudioVolumes>): void {
    this.volumes = { ...this.volumes, ...volumes };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const set = (node: GainNode | null, value: number): void => {
      if (!node) return;
      node.gain.cancelScheduledValues(now);
      node.gain.setTargetAtTime(Math.max(0, Math.min(1, value)), now, 0.05);
    };
    set(this.masterGain, this.volumes.master);
    set(this.musicGain, this.volumes.music);
    set(this.sfxGain, this.volumes.sfx);
    set(this.ambientGain, this.volumes.ambient);
  }

  suspend(): void {
    if (this.ctx?.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volumes.master, this.ctx.currentTime, 0.03);
    }
  }

  private createNoiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private canPlay(): boolean {
    return !!this.ctx && this.ctx.state === 'running' && !this.muted && this.activeVoices < MAX_VOICES;
  }

  private track(node: AudioScheduledSourceNode): void {
    this.activeVoices += 1;
    node.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };
  }

  private tone(
    frequency: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainValue = 0.2,
    options: { slideTo?: number; delay?: number; filter?: number } = {},
  ): void {
    if (!this.canPlay()) return;
    const ctx = this.ctx!;
    const start = ctx.currentTime + (options.delay ?? 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, frequency), start);
    if (options.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.slideTo), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainValue), start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    if (options.filter) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = options.filter;
      osc.connect(filter).connect(gain).connect(this.sfxGain!);
    } else {
      osc.connect(gain).connect(this.sfxGain!);
    }
    osc.start(start);
    osc.stop(start + duration + 0.02);
    this.track(osc);
  }

  private noiseBurst(
    duration: number,
    gainValue: number,
    options: { type?: BiquadFilterType; frequency?: number; q?: number; slideTo?: number; delay?: number } = {},
  ): void {
    if (!this.canPlay() || !this.noise) return;
    const ctx = this.ctx!;
    const start = ctx.currentTime + (options.delay ?? 0);
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = options.type ?? 'bandpass';
    filter.frequency.setValueAtTime(options.frequency ?? 1200, start);
    if (options.slideTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, options.slideTo), start + duration);
    filter.Q.value = options.q ?? 1;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainValue), start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(gain).connect(this.sfxGain!);
    source.start(start);
    source.stop(start + duration + 0.02);
    this.track(source);
  }

  /** Fire a named sound effect. Unknown names are silently ignored. */
  play(name: string, options: { pitch?: number; gain?: number } = {}): void {
    if (!this.canPlay()) return;
    const pitch = options.pitch ?? 1;
    const gain = options.gain ?? 1;
    switch (name) {
      case 'shot':
        this.noiseBurst(0.16, 0.34 * gain, { type: 'lowpass', frequency: 2200 * pitch, slideTo: 300, q: 0.7 });
        this.tone(190 * pitch, 0.13, 'sine', 0.24 * gain, { slideTo: 60 });
        this.tone(420 * pitch, 0.06, 'square', 0.08 * gain, { slideTo: 120 });
        break;
      case 'shotAlt':
        this.noiseBurst(0.2, 0.36 * gain, { type: 'bandpass', frequency: 1800 * pitch, slideTo: 240, q: 0.8 });
        this.tone(160 * pitch, 0.16, 'sine', 0.26 * gain, { slideTo: 52 });
        break;
      case 'hit':
        this.tone(660 * pitch, 0.09, 'triangle', 0.2 * gain, { slideTo: 320 });
        this.noiseBurst(0.05, 0.12 * gain, { type: 'highpass', frequency: 2400 });
        break;
      case 'hitArmor':
        this.tone(880 * pitch, 0.08, 'square', 0.12 * gain, { slideTo: 700, filter: 3200 });
        this.noiseBurst(0.08, 0.18 * gain, { type: 'bandpass', frequency: 3200, q: 2 });
        break;
      case 'hitGolden':
        this.tone(880, 0.18, 'triangle', 0.18 * gain);
        this.tone(1320, 0.26, 'sine', 0.14 * gain, { delay: 0.06 });
        this.tone(1760, 0.3, 'sine', 0.1 * gain, { delay: 0.14 });
        break;
      case 'perfect':
        this.tone(1046, 0.12, 'triangle', 0.16 * gain);
        this.tone(1568, 0.2, 'sine', 0.12 * gain, { delay: 0.07 });
        this.noiseBurst(0.03, 0.08 * gain, { type: 'highpass', frequency: 5000 });
        break;
      case 'miss':
        this.noiseBurst(0.2, 0.16 * gain, { type: 'lowpass', frequency: 900 * pitch, slideTo: 180 });
        this.tone(140, 0.18, 'sine', 0.14 * gain, { slideTo: 90 });
        break;
      case 'reloadStart':
        this.noiseBurst(0.05, 0.18 * gain, { type: 'bandpass', frequency: 2800, q: 3 });
        this.tone(240, 0.04, 'square', 0.06 * gain, { delay: 0.02 });
        break;
      case 'reloadEnd':
        this.noiseBurst(0.04, 0.16 * gain, { type: 'bandpass', frequency: 1600, q: 2 });
        this.tone(320, 0.06, 'square', 0.1 * gain, { slideTo: 220, delay: 0.05 });
        break;
      case 'empty':
        this.noiseBurst(0.04, 0.12 * gain, { type: 'bandpass', frequency: 900, q: 4 });
        this.tone(180, 0.05, 'square', 0.07 * gain);
        break;
      case 'combo':
        this.tone(523.25 * Math.min(2, pitch), 0.1, 'triangle', 0.14 * gain);
        this.tone(659.25 * Math.min(2, pitch), 0.12, 'sine', 0.11 * gain, { delay: 0.08 });
        this.tone(783.99 * Math.min(2, pitch), 0.18, 'sine', 0.1 * gain, { delay: 0.16 });
        break;
      case 'rare':
        this.tone(440, 0.5, 'sine', 0.12 * gain, { slideTo: 1320 });
        this.tone(660, 0.5, 'triangle', 0.08 * gain, { slideTo: 1760, delay: 0.06 });
        break;
      case 'boss':
        this.tone(73, 1.1, 'sawtooth', 0.16 * gain, { slideTo: 55, filter: 420 });
        this.noiseBurst(0.9, 0.14 * gain, { type: 'lowpass', frequency: 220, slideTo: 90 });
        break;
      case 'bossHit':
        this.tone(160, 0.12, 'square', 0.14 * gain, { slideTo: 100, filter: 900 });
        this.noiseBurst(0.1, 0.2 * gain, { type: 'bandpass', frequency: 1400, q: 1.4 });
        break;
      case 'bossDown':
        this.tone(110, 0.9, 'sawtooth', 0.2 * gain, { slideTo: 45, filter: 500 });
        this.tone(523, 0.5, 'triangle', 0.16 * gain, { delay: 0.2 });
        this.tone(784, 0.7, 'sine', 0.12 * gain, { delay: 0.4 });
        break;
      case 'chain':
        this.tone(740, 0.12, 'triangle', 0.14 * gain);
        this.tone(988, 0.16, 'sine', 0.1 * gain, { delay: 0.06 });
        break;
      case 'bell':
        this.tone(880, 1.2, 'sine', 0.18 * gain, { slideTo: 870 });
        this.tone(1320, 1.0, 'sine', 0.1 * gain);
        this.tone(1760, 0.7, 'sine', 0.06 * gain);
        break;
      case 'splash':
        this.noiseBurst(0.35, 0.24 * gain, { type: 'lowpass', frequency: 1200, slideTo: 300 });
        break;
      case 'thunder':
        this.noiseBurst(1.4, 0.34 * gain, { type: 'lowpass', frequency: 180, slideTo: 60, delay: 0.04 });
        this.noiseBurst(0.4, 0.2 * gain, { type: 'bandpass', frequency: 2400, slideTo: 200 });
        break;
      case 'whoosh':
        this.noiseBurst(0.4, 0.1 * gain, { type: 'bandpass', frequency: 700 * pitch, slideTo: 1800, q: 1.2 });
        break;
      case 'click':
        this.tone(520, 0.05, 'square', 0.08 * gain, { slideTo: 380 });
        break;
      case 'hover':
        this.tone(760, 0.06, 'sine', 0.05 * gain, { slideTo: 900 });
        break;
      case 'levelUp':
        this.tone(523, 0.18, 'triangle', 0.14 * gain);
        this.tone(659, 0.18, 'triangle', 0.14 * gain, { delay: 0.1 });
        this.tone(784, 0.24, 'triangle', 0.14 * gain, { delay: 0.2 });
        this.tone(1046, 0.4, 'sine', 0.12 * gain, { delay: 0.3 });
        break;
      case 'achievement':
        this.tone(880, 0.3, 'sine', 0.12 * gain);
        this.tone(1174, 0.4, 'sine', 0.1 * gain, { delay: 0.1 });
        break;
      case 'balloon':
        this.tone(300, 0.12, 'sine', 0.12 * gain, { slideTo: 520 });
        break;
      default:
        break;
    }
  }

  // ----------------------------------------------------------------- music

  startMusic(rootHz: number, intensity = 0.4): void {
    if (!this.ctx) return;
    this.musicRoot = rootHz;
    this.musicIntensity = intensity;
    this.nextBeat = this.ctx.currentTime + 0.1;
    this.beatIndex = 0;
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = setInterval(() => this.scheduleMusic(), 60);
  }

  setMusicIntensity(intensity: number): void {
    this.musicIntensity = Math.max(0, Math.min(1, intensity));
  }

  stopMusic(): void {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleMusic(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted) return;
    if (this.volumes.music <= 0.001) return;
    const beatLength = 0.32;
    while (this.nextBeat < ctx.currentTime + 0.2) {
      const beat = this.beatIndex % 32;
      const bar = Math.floor(beat / 8);
      const step = beat % 8;
      const scale = [0, 2, 3, 5, 7, 10];
      const root = this.musicRoot;
      const note = (degree: number): number => root * Math.pow(2, scale[degree % scale.length]! / 12);
      // pad chord on bar start
      if (step === 0) {
        this.musicPad(note(bar % 4), 1.8, 0.055 * (0.5 + this.musicIntensity));
        this.musicPad(note((bar % 4) + 2), 1.8, 0.045 * (0.5 + this.musicIntensity));
      }
      // bass pulse
      if (step === 0 || step === 4) {
        this.musicBass(note(0) / 2, 0.4, 0.09 * (0.4 + this.musicIntensity));
      }
      // pluck melody, denser with intensity
      if ((step * 7 + bar * 3) % 8 < 2 + this.musicIntensity * 5) {
        this.musicPluck(note((step + bar * 2) % 6), 0.22, 0.04 * (0.3 + this.musicIntensity));
      }
      // percussion
      if (step === 2 || step === 6) this.musicHat(0.05, 0.03 * (0.4 + this.musicIntensity));
      this.nextBeat += beatLength;
      this.beatIndex += 1;
    }
  }

  private musicPad(frequency: number, duration: number, gainValue: number): void {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const start = this.nextBeat;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.value = frequency;
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainValue), start + 0.4);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(filter).connect(gain).connect(this.musicGain);
    osc.start(start);
    osc.stop(start + duration + 0.05);
    this.track(osc);
  }

  private musicBass(frequency: number, duration: number, gainValue: number): void {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const start = this.nextBeat;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = Math.max(40, frequency);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainValue), start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(this.musicGain);
    osc.start(start);
    osc.stop(start + duration + 0.05);
    this.track(osc);
  }

  private musicPluck(frequency: number, duration: number, gainValue: number): void {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const start = this.nextBeat;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainValue), start + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(this.musicGain);
    osc.start(start);
    osc.stop(start + duration + 0.05);
    this.track(osc);
  }

  private musicHat(duration: number, gainValue: number): void {
    if (!this.ctx || !this.musicGain || !this.noise) return;
    const ctx = this.ctx;
    const start = this.nextBeat;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6000;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(gain).connect(this.musicGain);
    source.start(start);
    source.stop(start + duration + 0.02);
    this.track(source);
  }

  // ----------------------------------------------------------------- ambient

  startAmbient(kind: AmbientKind): void {
    if (!this.ctx || !this.ambientGain) return;
    this.stopAmbient();
    this.ambientKind = kind;
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = kind === 'coast' ? 'lowpass' : 'bandpass';
    filter.frequency.value = kind === 'coast' ? 900 : kind === 'night' ? 1600 : 1200;
    filter.Q.value = kind === 'coast' ? 0.7 : 0.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(kind === 'coast' ? 0.16 : 0.1, ctx.currentTime + 1.5);
    // slow LFO for gusts
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = kind === 'coast' ? 0.18 : 0.11;
    lfoGain.gain.value = kind === 'coast' ? 300 : 140;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();
    source.connect(filter).connect(gain).connect(this.ambientGain);
    source.start();
    this.ambientSource = source;
    this.ambientFilter = filter;
    // random animal calls
    this.ambientTimer = setInterval(() => this.animalCall(), 4200);
  }

  private animalCall(): void {
    if (!this.ctx || this.muted || this.volumes.ambient <= 0.02) return;
    if (Math.random() > 0.62) return;
    if (this.ambientKind === 'night') {
      this.ambientChirp(1200 + Math.random() * 800, 0.4);
    } else if (this.ambientKind === 'coast') {
      this.ambientChirp(700 + Math.random() * 300, 0.5);
    } else {
      this.ambientChirp(300 + Math.random() * 240, 0.6);
    }
  }

  private ambientChirp(frequency: number, duration: number): void {
    if (!this.ctx || !this.ambientGain) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, start);
    osc.frequency.exponentialRampToValueAtTime(frequency * 1.25, start + duration * 0.4);
    osc.frequency.exponentialRampToValueAtTime(frequency * 0.8, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.03, start + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(this.ambientGain);
    osc.start(start);
    osc.stop(start + duration + 0.05);
    this.track(osc);
  }

  stopAmbient(): void {
    if (this.ambientTimer) {
      clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
    if (this.ambientSource) {
      try {
        this.ambientSource.stop();
      } catch {
        // already stopped
      }
      this.ambientSource = null;
    }
    this.ambientFilter = null;
  }

  dispose(): void {
    this.stopMusic();
    this.stopAmbient();
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
  }
}
