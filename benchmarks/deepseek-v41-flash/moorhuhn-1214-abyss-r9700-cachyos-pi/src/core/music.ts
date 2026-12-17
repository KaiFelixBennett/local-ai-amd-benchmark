/** Procedural dynamic music: short Web Audio sequencer reacting to intensity/mood. */

export interface MusicMood {
  intensity: number; // 0..1.6
  eventBoost: number; // 0..0.6
  zen: boolean;
  featherstorm: boolean;
  combo: number;
}

interface NoteOptions {
  freq: number;
  time: number;
  duration: number;
  type: OscillatorType;
  volume: number;
  attack?: number;
  filterFreq?: number;
}

const DORIAN = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 17, 19];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class MusicEngine {
  private ctx: AudioContext | null = null;
  private output: GainNode | null = null;
  private timer: number | null = null;
  private nextTime = 0;
  private step = 0;
  private rootMidi = 62;
  private mood: MusicMood = {
    intensity: 0.5,
    eventBoost: 0,
    zen: false,
    featherstorm: false,
    combo: 0,
  };
  private active = true;

  attach(ctx: AudioContext, output: GainNode): void {
    this.ctx = ctx;
    this.output = output;
  }

  start(rootMidi: number): void {
    this.stopScheduler();
    if (!this.ctx || !this.output) return;
    this.rootMidi = rootMidi;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.12;
    this.active = true;
    this.timer = window.setInterval(() => this.scheduler(), 110);
    this.output.gain.cancelScheduledValues(this.ctx.currentTime);
    this.output.gain.setTargetAtTime(0.55, this.ctx.currentTime, 0.15);
  }

  setMood(mood: MusicMood): void {
    this.mood = { ...mood };
  }

  setPaused(paused: boolean): void {
    if (!this.ctx || !this.output) return;
    this.active = !paused;
    if (paused) {
      this.output.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
      this.stopScheduler();
    } else if (this.timer === null) {
      this.nextTime = this.ctx.currentTime + 0.1;
      this.timer = window.setInterval(() => this.scheduler(), 110);
      this.output.gain.setTargetAtTime(0.55, this.ctx.currentTime, 0.2);
    }
  }

  stop(): void {
    this.stopScheduler();
    if (this.ctx && this.output) {
      this.output.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
    }
    this.timer = null;
  }

  private stopScheduler(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private scheduler(): void {
    if (!this.ctx || !this.output || !this.active) return;
    const bpm = this.mood.zen ? 68 : this.mood.featherstorm ? 116 : 94;
    const stepSeconds = 60 / bpm / 2; // 8th-note grid
    while (this.nextTime < this.ctx.currentTime + 0.28) {
      this.scheduleStep(this.step, this.nextTime);
      this.nextTime += stepSeconds;
      this.step = (this.step + 1) % 32; // 4 bars of 8 steps
    }
  }

  private scheduleStep(step: number, time: number): void {
    const bar = Math.floor(step / 8);
    const beat = step % 8;
    const rootShift = [0, 0, -2, 3][bar] ?? 0;
    const root = this.rootMidi + rootShift;
    const intensity = Math.max(
      0.1,
      Math.min(1.6, this.mood.intensity + this.mood.eventBoost * 0.5)
    );

    // Bass anchor on beats 1 and 5.
    if (beat === 0 || beat === 4) {
      const bassFreq = midiToFreq(root - 24);
      this.note({
        freq: bassFreq,
        time,
        duration: this.mood.zen ? 1.1 : 0.45,
        type: 'triangle',
        volume: 0.16 * Math.min(1.1, intensity),
        attack: 0.02,
        filterFreq: 420,
      });
    }

    // Arpeggio pattern: always present in zen, otherwise scales with intensity.
    if (this.mood.zen || intensity > 0.25) {
      const idx = [0, 2, 1, 3, 2, 4, 3, 5][beat] ?? 0;
      const shift = Math.floor(intensity * 2) % 2;
      const noteMidi = root + (DORIAN[(idx + shift) % DORIAN.length] ?? 0) + 12;
      this.note({
        freq: midiToFreq(noteMidi),
        time: time + 0.01,
        duration: this.mood.zen ? 0.75 : 0.22,
        type: this.mood.zen ? 'sine' : 'triangle',
        volume: this.mood.zen ? 0.08 : 0.07 + intensity * 0.04,
        attack: 0.015,
        filterFreq: 1400 + intensity * 800,
      });
    }

    // Pad chord every bar start (soft, gives the moor atmosphere).
    if (beat === 0) {
      const chord = [0, 3, 7];
      for (const interval of chord) {
        this.note({
          freq: midiToFreq(root + interval + 12),
          time,
          duration: this.mood.zen ? 2.4 : 1.7,
          type: 'sine',
          volume: this.mood.zen ? 0.055 : 0.032,
          attack: 0.08,
          filterFreq: 900,
        });
      }
    }

    // Percussion layers unlock with intensity.
    if (!this.mood.zen) {
      if (intensity > 0.48 && (beat === 2 || beat === 6 || beat === 7)) {
        this.noise(time, 0.05 + intensity * 0.02, 4200, 0.04);
      }
      if (intensity > 0.72 && (beat === 0 || beat === 4)) {
        this.note({
          freq: 95,
          time,
          duration: 0.12,
          type: 'sine',
          volume: 0.15 * Math.min(1, intensity),
          attack: 0.005,
        });
      }
      if (this.mood.featherstorm && beat % 2 === 1) {
        this.noise(time, 0.045, 6200, 0.03);
      }
    }

    // Event shimmer: a bright high counter-note when an event is active.
    if (this.mood.eventBoost > 0.1 && beat % 4 === 3) {
      this.note({
        freq: midiToFreq(root + 24 + (DORIAN[(beat * 3) % DORIAN.length] ?? 0)),
        time,
        duration: 0.35,
        type: 'sine',
        volume: 0.045 * this.mood.eventBoost,
        attack: 0.01,
      });
    }
  }

  private note(opts: NoteOptions): void {
    if (!this.ctx || !this.output) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = opts.type;
    osc.frequency.setValueAtTime(opts.freq, opts.time);
    const attack = opts.attack ?? 0.01;
    gain.gain.setValueAtTime(0.0001, opts.time);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, opts.volume), opts.time + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, opts.time + opts.duration);
    if (opts.filterFreq) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(opts.filterFreq, opts.time);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(this.output);
    osc.start(opts.time);
    osc.stop(opts.time + opts.duration + 0.02);
    osc.onended = () => {
      try {
        gain.disconnect();
        osc.disconnect();
      } catch {
        /* already disconnected */
      }
    };
  }

  private noise(time: number, volume: number, freq: number, duration: number): void {
    if (!this.ctx || !this.output) return;
    const buffer = this.ctx.createBuffer(
      1,
      Math.max(1, Math.floor(this.ctx.sampleRate * duration)),
      this.ctx.sampleRate
    );
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(freq, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.output);
    src.start(time);
    src.stop(time + duration + 0.01);
    src.onended = () => {
      try {
        gain.disconnect();
        src.disconnect();
      } catch {
        /* already disconnected */
      }
    };
  }
}
