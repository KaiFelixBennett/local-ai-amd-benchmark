/**
 * Procedural audio: every sound is synthesised with the Web Audio API, so the
 * game ships no audio assets. Adaptive layers follow the round dramaturgy.
 */

export type SfxName =
  | 'shot'
  | 'shotEmpty'
  | 'reloadStart'
  | 'reloadEnd'
  | 'hit'
  | 'hitPerfect'
  | 'hitArmour'
  | 'hitDecoy'
  | 'kill'
  | 'gold'
  | 'ghost'
  | 'swarm'
  | 'miss'
  | 'splash'
  | 'explode'
  | 'chain'
  | 'chainStation'
  | 'combo'
  | 'bossRoar'
  | 'bossHit'
  | 'event'
  | 'secret'
  | 'achievement'
  | 'uiMove'
  | 'uiSelect'
  | 'uiBack'
  | 'timeWarn'
  | 'roundEnd';

export interface SfxOptions {
  pitch?: number;
  gain?: number;
  pan?: number;
}

export type MusicTrack = 'menu' | 'hunt' | 'boss' | 'results';

export interface AudioVolumes {
  master: number;
  music: number;
  sfx: number;
  ambient: number;
}

type NoiseKind = 'wind' | 'water' | 'rumble' | 'rain';

const SCALES: Record<string, number[]> = {
  dorian: [0, 2, 3, 5, 7, 9, 10],
  minorPenta: [0, 3, 5, 7, 10],
  majorPenta: [0, 2, 4, 7, 9],
  lydian: [0, 2, 4, 6, 7, 9, 11],
};

interface TrackSpec {
  bpm: number;
  root: number;
  scale: keyof typeof SCALES;
  bass: number[];
  melody: (number | null)[];
  arp: number[];
  percussion: boolean;
}

const TRACKS: Record<MusicTrack, TrackSpec> = {
  menu: {
    bpm: 84,
    root: 48,
    scale: 'dorian',
    bass: [0, 0, 5, 3],
    melody: [4, null, 6, 7, null, 4, null, 2, 4, null, 9, null, 7, 4, null, null],
    arp: [0, 2, 4],
    percussion: false,
  },
  hunt: {
    bpm: 118,
    root: 45,
    scale: 'dorian',
    bass: [0, 0, 7, 5],
    melody: [7, null, 9, 7, 5, null, 7, 9, 12, null, 9, 7, null, 5, null, null],
    arp: [0, 3, 4, 2],
    percussion: true,
  },
  boss: {
    bpm: 140,
    root: 41,
    scale: 'lydian',
    bass: [0, 0, 0, 8],
    melody: [12, 10, null, 12, 15, null, 12, 10, 8, null, 10, 12, null, 7, null, null],
    arp: [0, 2, 4, 5],
    percussion: true,
  },
  results: {
    bpm: 96,
    root: 50,
    scale: 'majorPenta',
    bass: [0, 4, 2, 5],
    melody: [7, 9, 12, null, 9, 7, null, 4, 7, null, 12, 14, null, null, null, null],
    arp: [0, 2, 4],
    percussion: false,
  },
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function scaleNote(spec: TrackSpec, degree: number): number {
  const scale = SCALES[spec.scale];
  const octave = Math.floor(degree / scale.length);
  const idx = ((degree % scale.length) + scale.length) % scale.length;
  return spec.root + octave * 12 + scale[idx];
}

export interface AudioStatus {
  ready: boolean;
  suspended: boolean;
  sampleRate: number;
  track: MusicTrack | null;
  intensity: number;
  beds: string[];
}

export class AudioDirector {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private beds = new Map<NoiseKind, { src: AudioBufferSourceNode; gain: GainNode }>();
  private ambientNodes: { stop: () => void }[] = [];
  private schedulerId: number | null = null;
  private nextNoteTime = 0;
  private step = 0;
  private trackValue: MusicTrack | null = null;
  private intensityValue = 0;
  private volumes: AudioVolumes = { master: 0.8, music: 0.6, sfx: 0.85, ambient: 0.5 };

  /** Must be called from a user gesture before any sound can play. */
  unlock(): void {
    this.ensure();
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor: typeof AudioContext | undefined =
      (globalThis as { AudioContext?: typeof AudioContext }).AudioContext ??
      (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    const ctx = new Ctor();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this.volumes.master;
    this.master.connect(ctx.destination);

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = this.volumes.music;
    this.musicGain.connect(this.master);

    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = this.volumes.sfx;
    this.sfxGain.connect(this.master);

    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = this.volumes.ambient;
    this.ambientGain.connect(this.master);

    const length = Math.floor(ctx.sampleRate * 2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    return ctx;
  }

  setVolumes(v: Partial<AudioVolumes>): void {
    this.volumes = { ...this.volumes, ...v };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const ramp = (param: AudioParam | undefined, value: number) => {
      if (!param) return;
      param.cancelScheduledValues(now);
      param.setTargetAtTime(Math.max(0, value), now, 0.08);
    };
    ramp(this.master?.gain, this.volumes.master);
    ramp(this.musicGain?.gain, this.volumes.music);
    ramp(this.sfxGain?.gain, this.volumes.sfx);
    ramp(this.ambientGain?.gain, this.volumes.ambient);
  }

  get status(): AudioStatus {
    return {
      ready: this.ctx !== null,
      suspended: this.ctx?.state === 'suspended',
      sampleRate: this.ctx?.sampleRate ?? 0,
      track: this.trackValue,
      intensity: this.intensityValue,
      beds: [...this.beds.keys()],
    };
  }

  // ---------------------------------------------------------------------------
  // SFX
  // ---------------------------------------------------------------------------

  play(name: SfxName, opts: SfxOptions = {}): void {
    const ctx = this.ensure();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    const pitch = opts.pitch ?? 1;
    const gain = opts.gain ?? 1;
    const out = this.panner(opts.pan ?? 0);

    switch (name) {
      case 'shot': {
        const noise = this.noise(t, 0.22);
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(1600 * pitch, t);
        hp.frequency.exponentialRampToValueAtTime(320, t + 0.18);
        hp.Q.value = 0.8;
        const g = this.env(t, 0.9 * gain, 0.001, 0.19, 'exp');
        noise.connect(hp).connect(g).connect(out);
        // body thump
        const osc = this.osc('sine', 170 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(52, t + 0.14);
        osc.connect(this.env(t, 0.55 * gain, 0.001, 0.16, 'exp')).connect(out);
        break;
      }
      case 'shotEmpty': {
        this.click(t, 0.35 * gain, out, 1900);
        break;
      }
      case 'reloadStart': {
        this.click(t, 0.3 * gain, out, 900);
        this.click(t + 0.12, 0.24 * gain, out, 1300);
        break;
      }
      case 'reloadEnd': {
        this.click(t, 0.32 * gain, out, 700);
        this.tone(t + 0.03, 520, 0.12, 0.22 * gain, 'triangle', out);
        break;
      }
      case 'hit': {
        const noise = this.noise(t, 0.1);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2600 * pitch, t);
        lp.frequency.exponentialRampToValueAtTime(700, t + 0.09);
        noise.connect(lp).connect(this.env(t, 0.5 * gain, 0.001, 0.1, 'exp')).connect(out);
        this.tone(t, 380 * pitch, 0.09, 0.2 * gain, 'square', out);
        break;
      }
      case 'hitPerfect': {
        for (const [i, mult] of [1, 1.5, 2.02].entries()) {
          this.tone(t + i * 0.012, 880 * mult * pitch, 0.34, (0.22 / (i + 1)) * gain, 'sine', out);
        }
        this.tone(t, 1320 * pitch, 0.22, 0.12 * gain, 'triangle', out);
        break;
      }
      case 'hitArmour': {
        this.tone(t, 2100 * pitch, 0.28, 0.2 * gain, 'square', out);
        this.tone(t + 0.01, 2760 * pitch, 0.2, 0.12 * gain, 'sawtooth', out);
        const noise = this.noise(t, 0.06);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 4200;
        bp.Q.value = 6;
        noise.connect(bp).connect(this.env(t, 0.3 * gain, 0.001, 0.08, 'exp')).connect(out);
        break;
      }
      case 'hitDecoy': {
        this.tone(t, 300, 0.22, 0.24 * gain, 'sawtooth', out, (o) => {
          o.frequency.exponentialRampToValueAtTime(120, t + 0.25);
        });
        this.click(t + 0.02, 0.2 * gain, out, 500);
        break;
      }
      case 'kill': {
        const noise = this.noise(t, 0.16);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1800, t);
        lp.frequency.exponentialRampToValueAtTime(320, t + 0.15);
        noise.connect(lp).connect(this.env(t, 0.42 * gain, 0.001, 0.16, 'exp')).connect(out);
        this.tone(t, 260 * pitch, 0.2, 0.18 * gain, 'triangle', out, (o) =>
          o.frequency.exponentialRampToValueAtTime(90, t + 0.2),
        );
        break;
      }
      case 'gold': {
        const notes = [0, 4, 7, 12];
        notes.forEach((n, i) => this.tone(t + i * 0.055, midiToFreq(72 + n), 0.4, 0.2 * gain, 'sine', out));
        break;
      }
      case 'ghost': {
        this.tone(t, 520, 0.6, 0.16 * gain, 'sine', out, (o) => {
          o.frequency.exponentialRampToValueAtTime(880, t + 0.5);
        });
        const noise = this.noise(t, 0.5);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(600, t);
        bp.frequency.linearRampToValueAtTime(2400, t + 0.5);
        bp.Q.value = 8;
        noise.connect(bp).connect(this.env(t, 0.2 * gain, 0.05, 0.5, 'exp')).connect(out);
        break;
      }
      case 'swarm': {
        for (let i = 0; i < 4; i++) {
          this.tone(t + i * 0.035, midiToFreq(74 + (i % 3) * 3), 0.16, 0.12 * gain, 'square', out);
        }
        break;
      }
      case 'miss': {
        const noise = this.noise(t, 0.24);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(420, t);
        bp.frequency.exponentialRampToValueAtTime(2400, t + 0.22);
        bp.Q.value = 2.2;
        noise.connect(bp).connect(this.env(t, 0.3 * gain, 0.02, 0.24, 'exp')).connect(out);
        break;
      }
      case 'splash': {
        const noise = this.noise(t, 0.3);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1400, t);
        bp.frequency.exponentialRampToValueAtTime(320, t + 0.28);
        bp.Q.value = 1.1;
        noise.connect(bp).connect(this.env(t, 0.42 * gain, 0.005, 0.3, 'exp')).connect(out);
        break;
      }
      case 'explode': {
        const noise = this.noise(t, 0.65);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1200, t);
        lp.frequency.exponentialRampToValueAtTime(120, t + 0.6);
        noise.connect(lp).connect(this.env(t, 0.75 * gain, 0.004, 0.62, 'exp')).connect(out);
        this.tone(t, 90, 0.5, 0.4 * gain, 'sine', out, (o) => o.frequency.exponentialRampToValueAtTime(38, t + 0.45));
        break;
      }
      case 'chain':
      case 'secret': {
        const notes = name === 'chain' ? [0, 3, 7, 10, 12] : [0, 5, 7, 12, 17];
        notes.forEach((n, i) => this.tone(t + i * 0.07, midiToFreq(64 + n), 0.5, 0.2 * gain, 'triangle', out));
        break;
      }
      case 'chainStation': {
        this.tone(t, midiToFreq(69 + Math.round(7 * pitch)), 0.22, 0.18 * gain, 'square', out);
        break;
      }
      case 'combo': {
        this.tone(t, midiToFreq(67 + Math.round(2 * pitch)), 0.18, 0.16 * gain, 'triangle', out);
        this.tone(t + 0.05, midiToFreq(74 + Math.round(2 * pitch)), 0.2, 0.12 * gain, 'sine', out);
        break;
      }
      case 'bossRoar': {
        this.tone(t, 78, 0.9, 0.5 * gain, 'sawtooth', out, (o) => {
          o.frequency.setValueAtTime(78, t);
          o.frequency.linearRampToValueAtTime(52, t + 0.5);
          o.frequency.linearRampToValueAtTime(96, t + 0.9);
        });
        const noise = this.noise(t, 0.9);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 480;
        noise.connect(lp).connect(this.env(t, 0.35 * gain, 0.1, 0.9, 'exp')).connect(out);
        break;
      }
      case 'bossHit': {
        this.tone(t, 150, 0.2, 0.3 * gain, 'square', out, (o) => o.frequency.exponentialRampToValueAtTime(70, t + 0.2));
        this.click(t, 0.25 * gain, out, 2600);
        break;
      }
      case 'event': {
        const noise = this.noise(t, 0.7);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(240, t);
        bp.frequency.exponentialRampToValueAtTime(1800, t + 0.6);
        bp.Q.value = 1.4;
        noise.connect(bp).connect(this.env(t, 0.4 * gain, 0.15, 0.7, 'exp')).connect(out);
        this.tone(t, midiToFreq(57), 0.5, 0.18 * gain, 'sine', out, (o) =>
          o.frequency.exponentialRampToValueAtTime(midiToFreq(69), t + 0.5),
        );
        break;
      }
      case 'achievement': {
        [0, 4, 7, 12, 16].forEach((n, i) => this.tone(t + i * 0.09, midiToFreq(72 + n), 0.55, 0.2 * gain, 'sine', out));
        break;
      }
      case 'uiMove': {
        this.tone(t, 660, 0.07, 0.12 * gain, 'triangle', out);
        break;
      }
      case 'uiSelect': {
        this.tone(t, 880, 0.1, 0.16 * gain, 'triangle', out);
        this.tone(t + 0.05, 1174, 0.12, 0.12 * gain, 'sine', out);
        break;
      }
      case 'uiBack': {
        this.tone(t, 520, 0.1, 0.14 * gain, 'triangle', out);
        this.tone(t + 0.05, 392, 0.12, 0.1 * gain, 'sine', out);
        break;
      }
      case 'timeWarn': {
        this.tone(t, 988, 0.14, 0.2 * gain, 'square', out);
        this.tone(t + 0.18, 988, 0.14, 0.2 * gain, 'square', out);
        break;
      }
      case 'roundEnd': {
        [12, 7, 4, 0].forEach((n, i) => this.tone(t + i * 0.16, midiToFreq(60 + n), 0.7, 0.22 * gain, 'triangle', out));
        break;
      }
    }
  }

  private panner(pan: number): AudioNode {
    const ctx = this.ctx as AudioContext;
    const out = this.sfxGain as GainNode;
    const clamped = Math.max(-1, Math.min(1, pan));
    if (clamped === 0 || !('createStereoPanner' in ctx)) return out;
    const panner = ctx.createStereoPanner();
    panner.pan.value = clamped;
    panner.connect(out);
    return panner;
  }

  private noise(t: number, duration: number): AudioBufferSourceNode {
    const ctx = this.ctx as AudioContext;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    src.start(t, Math.random() * 1.5);
    src.stop(t + duration + 0.05);
    return src;
  }

  private tone(
    t: number,
    freq: number,
    duration: number,
    peak: number,
    type: OscillatorType,
    dest: AudioNode,
    shape?: (osc: OscillatorNode) => void,
  ): void {
    const ctx = this.ctx as AudioContext;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    shape?.(osc);
    const gain = this.env(t, peak, 0.001, duration, 'exp');
    osc.connect(gain).connect(dest);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  private osc(type: OscillatorType, freq: number, t: number): OscillatorNode {
    const ctx = this.ctx as AudioContext;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.start(t);
    osc.stop(t + 0.5);
    return osc;
  }

  private click(t: number, peak: number, dest: AudioNode, freq: number): void {
    const ctx = this.ctx as AudioContext;
    const src = this.noise(t, 0.05);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = 3;
    src.connect(bp).connect(this.env(t, peak, 0.001, 0.05, 'exp')).connect(dest);
  }

  private env(t: number, peak: number, floor: number, duration: number, curve: 'exp' | 'lin'): GainNode {
    const ctx = this.ctx as AudioContext;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.006);
    if (curve === 'exp') gain.gain.exponentialRampToValueAtTime(Math.max(floor, 0.0001), t + duration);
    else gain.gain.linearRampToValueAtTime(floor, t + duration);
    return gain;
  }

  // ---------------------------------------------------------------------------
  // Adaptive music
  // ---------------------------------------------------------------------------

  startMusic(track: MusicTrack): void {
    const ctx = this.ensure();
    if (!ctx || !this.musicGain) return;
    if (this.trackValue === track && this.schedulerId !== null) return;
    this.trackValue = track;
    this.stopScheduler();
    this.step = 0;
    this.nextNoteTime = ctx.currentTime + 0.08;
    this.schedulerId = window.setInterval(() => this.schedule(), 60);
  }

  stopMusic(): void {
    this.trackValue = null;
    this.stopScheduler();
  }

  setIntensity(value: number): void {
    this.intensityValue = Math.max(0, Math.min(1, value));
  }

  private stopScheduler(): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.trackValue) return;
    const spec = TRACKS[this.trackValue];
    const stepDur = 60 / spec.bpm / 4; // 16th notes
    while (this.nextNoteTime < ctx.currentTime + 0.25) {
      this.playStep(spec, this.step, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.step = (this.step + 1) % 64;
    }
  }

  private playStep(spec: TrackSpec, step: number, t: number, stepDur: number): void {
    const ctx = this.ctx as AudioContext;
    const dest = this.musicGain as GainNode;
    const bar = Math.floor(step / 16);
    const local = step % 16;
    const intensity = this.intensityValue;

    // bass on the beat
    if (local % 4 === 0) {
      const degree = spec.bass[bar % spec.bass.length] ?? 0;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = midiToFreq(scaleNote(spec, degree) - 12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.22 + 0.1 * intensity, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 3.4);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 520 + 700 * intensity;
      osc.connect(lp).connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + stepDur * 3.6);
    }

    // melody
    const mel = spec.melody[local];
    if (mel !== null && mel !== undefined && (intensity > 0.15 || local % 4 === 0)) {
      const osc = ctx.createOscillator();
      osc.type = intensity > 0.6 ? 'square' : 'triangle';
      osc.frequency.value = midiToFreq(scaleNote(spec, mel) + 12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.1 + 0.08 * intensity, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 2.2);
      osc.connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + stepDur * 2.4);
    }

    // arpeggio layer appears as intensity rises
    if (intensity > 0.45 && local % 2 === 0) {
      const degree = spec.arp[(step / 2) % spec.arp.length] ?? 0;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = midiToFreq(scaleNote(spec, degree + 2) + 12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.06 * intensity, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 1.4);
      osc.connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + stepDur * 1.6);
    }

    // percussion
    if (spec.percussion && (local % 4 === 2 || (intensity > 0.7 && local % 2 === 0))) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2600;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05 + 0.05 * intensity, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      src.connect(hp).connect(g).connect(dest);
      src.start(t, Math.random());
      src.stop(t + 0.1);
    }
  }

  // ---------------------------------------------------------------------------
  // Ambient beds
  // ---------------------------------------------------------------------------

  /** Map config names -> the noise beds the engine can actually synthesise. */
  setAmbientForMap(beds: string[], rain = false): void {
    const map: Record<string, NoiseKind> = {
      wind: 'wind',
      water: 'water',
      sea: 'water',
      rain: 'rain',
      storm: 'rain',
      rumble: 'rumble',
    };
    const kinds = new Set<NoiseKind>();
    for (const name of beds) {
      const kind = map[name];
      if (kind) kinds.add(kind);
    }
    this.setAmbientBeds([...kinds], { rain });
  }

  setAmbientBeds(beds: NoiseKind[], extra: { fireflies?: number; rain?: boolean } = {}): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const wanted = new Set(beds);
    if (extra.rain) wanted.add('rain');
    for (const [kind, node] of [...this.beds.entries()]) {
      if (!wanted.has(kind)) {
        node.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.6);
        node.src.stop(ctx.currentTime + 1.6);
        this.beds.delete(kind);
      }
    }
    for (const kind of wanted) {
      if (!this.beds.has(kind)) this.beds.set(kind, this.startBed(kind));
    }
  }

  private startBed(kind: NoiseKind): { src: AudioBufferSourceNode; gain: GainNode } {
    const ctx = this.ctx as AudioContext;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const config: Record<NoiseKind, { type: BiquadFilterType; freq: number; q: number; level: number; rate: number }> = {
      wind: { type: 'bandpass', freq: 420, q: 0.7, level: 0.16, rate: 0.7 },
      water: { type: 'lowpass', freq: 900, q: 0.6, level: 0.14, rate: 0.9 },
      rumble: { type: 'lowpass', freq: 120, q: 0.5, level: 0.22, rate: 1 },
      rain: { type: 'highpass', freq: 1800, q: 0.5, level: 0.13, rate: 1.2 },
    };
    const c = config[kind];
    filter.type = c.type;
    filter.frequency.value = c.freq;
    filter.Q.value = c.q;
    gain.gain.value = 0.0001;
    src.playbackRate.value = c.rate;
    src.connect(filter).connect(gain).connect(this.ambientGain as GainNode);
    src.start(ctx.currentTime, Math.random());
    gain.gain.setTargetAtTime(c.level, ctx.currentTime, 1.2);

    // slow LFO so the bed breathes instead of hissing flatly
    const lfo = ctx.createOscillator();
    lfo.frequency.value = kind === 'wind' ? 0.11 : 0.23;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = c.freq * 0.35;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();
    this.ambientNodes.push({
      stop: () => {
        try {
          lfo.stop();
        } catch {
          /* already stopped */
        }
      },
    });
    return { src, gain };
  }

  stopAmbient(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    for (const [, node] of this.beds.entries()) {
      node.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
      node.src.stop(ctx.currentTime + 1);
    }
    this.beds.clear();
    for (const node of this.ambientNodes) node.stop();
    this.ambientNodes = [];
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  dispose(): void {
    this.stopMusic();
    this.stopAmbient();
    this.stopScheduler();
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.ambientGain = null;
  }
}
