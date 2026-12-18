/**
 * Generative music engine — no assets, CPU-friendly lookahead scheduling on
 * the audio clock (setInterval ~100 ms with 300 ms lookahead).
 *
 *  - 'menu':  calm ambient pad chords + sparse bell melody, slow tempo.
 *  - 'round': intensity-driven layers over a moorish minor progression:
 *      L0 deep pulse/bass, L1 pad chords, L2 arpeggio,
 *      L3 percussion (soft kick/hat), L4 lead motif.
 *
 * `setIntensity(v)` crossfades the layer gains (~0.5 s ramps) and raises the
 * master filter cutoff / tempo slightly.
 */

import { clamp, makeSynth, midiToFreq, playNoise, playTone, setParam } from './synth';

export type MusicKind = 'menu' | 'round';

interface ProgEntry {
  bass: number;
  chord: number[];
}

/** Am - F - C - G (moorish minor progression). */
const ROUND_PROG: readonly ProgEntry[] = [
  { bass: 45, chord: [57, 60, 64] },
  { bass: 41, chord: [53, 57, 60] },
  { bass: 48, chord: [55, 60, 64] },
  { bass: 43, chord: [55, 59, 62] },
];

const FALLBACK_PROG: ProgEntry = { bass: 45, chord: [57, 60, 64] };

/** Calm menu chords: C - Am - F - G (low voicings). */
const MENU_PROG: readonly (readonly number[])[] = [
  [130.81, 164.81, 196.0],
  [110.0, 130.81, 164.81],
  [87.31, 110.0, 130.81],
  [98.0, 123.47, 146.83],
];

const FALLBACK_MENU_CHORD: readonly number[] = [130.81, 164.81, 196.0];

/** Sparse bell melody notes (C pentatonic-ish, high). */
const MENU_BELT: readonly number[] = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

/** A minor pentatonic for the round lead motif. */
const LEAD_SCALE: readonly number[] = [69, 72, 74, 76, 79, 81];

/** Base gain per round layer (0 = bass ... 4 = lead). */
const LAYER_BASE: readonly number[] = [0.5, 0.4, 0.28, 0.34, 0.22];

function progAt(i: number): ProgEntry {
  return ROUND_PROG[i % ROUND_PROG.length] ?? FALLBACK_PROG;
}

function menuChordAt(i: number): readonly number[] {
  return MENU_PROG[i % MENU_PROG.length] ?? FALLBACK_MENU_CHORD;
}

export class MusicEngine {
  private kind: MusicKind | null = null;
  private timer: number | null = null;
  private nextTime = 0;
  private step = 0;
  private intensity = 0.4;
  private layers: GainNode[] = [];
  private targets: number[] = [0, 0, 0, 0, 0];
  private filter: BiquadFilterNode | null = null;
  private ctx: AudioContext | null = null;
  private bus: AudioNode | null = null;
  private paused = false;

  /** Start (or replace) the current music. Safe to call repeatedly. */
  start(kind: MusicKind, ctx: AudioContext, bus: AudioNode): void {
    this.stop();
    this.kind = kind;
    this.ctx = ctx;
    this.bus = bus;
    this.ensureGraph();
  }

  /** Stop music and tear down its graph. Idempotent. */
  stop(): void {
    this.kind = null;
    this.clearTimer();
    this.teardownGraph();
    this.ctx = null;
    this.bus = null;
  }

  /** 0..1 — crossfades round layers and nudges filter/tempo. */
  setIntensity(v: number): void {
    this.intensity = clamp(v, 0, 1);
    if (this.kind === 'round' && this.ctx) {
      this.updateLayerGains(0.5);
    }
  }

  getIntensity(): number {
    return this.intensity;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.clearTimer();
    } else if (this.kind && this.ctx && this.timer === null) {
      this.startTimer();
    }
  }

  dispose(): void {
    this.stop();
  }

  // -- graph ----------------------------------------------------------------

  private ensureGraph(): void {
    const { ctx, bus, kind } = this;
    if (!ctx || !bus || !kind) return;
    if (!this.filter || this.layers.length === 0) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2500 + 6500 * this.intensity;
      filter.Q.value = 0.5;
      filter.connect(bus);
      this.filter = filter;
      this.layers = [];
      for (let i = 0; i < 5; i += 1) {
        const g = ctx.createGain();
        g.gain.value = 0;
        g.connect(filter);
        this.layers.push(g);
      }
    }
    this.updateLayerGains(0.4);
    this.startTimer();
  }

  private teardownGraph(): void {
    for (const g of this.layers) {
      try {
        g.disconnect();
      } catch {
        // Already gone.
      }
    }
    this.layers = [];
    if (this.filter) {
      try {
        this.filter.disconnect();
      } catch {
        // Already gone.
      }
      this.filter = null;
    }
  }

  private updateLayerGains(ramp: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    for (let i = 0; i < this.layers.length; i += 1) {
      const g = this.layers[i];
      if (!g) continue;
      let target: number;
      if (this.kind === 'menu') {
        // Menu: layer 1 = pad, layer 2 = bells.
        target = i === 1 ? 0.5 : i === 2 ? 0.35 : 0;
      } else {
        target = clamp(this.intensity * 5 - i, 0, 1) * (LAYER_BASE[i] ?? 0.3);
      }
      this.targets[i] = target;
      setParam(g.gain, target, t, ramp);
    }
    if (this.filter) {
      setParam(this.filter.frequency, 2500 + 6500 * this.intensity, t, 0.5);
    }
  }

  private layerOn(i: number): boolean {
    return (this.targets[i] ?? 0) > 0.01;
  }

  // -- scheduling -----------------------------------------------------------

  private startTimer(): void {
    const ctx = this.ctx;
    if (!ctx || !this.kind || this.paused || this.timer !== null) return;
    this.nextTime = ctx.currentTime + 0.15;
    this.step = 0;
    this.timer = window.setInterval(() => this.schedule(), 100);
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private bpm(): number {
    return this.kind === 'menu' ? 56 : 92 + 20 * this.intensity;
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.kind || this.paused) return;
    const eighth = 60 / this.bpm() / 2;
    const horizon = ctx.currentTime + 0.3;
    let guard = 0;
    while (this.nextTime < horizon && guard < 24) {
      if (this.kind === 'menu') {
        this.scheduleMenuStep(this.step, this.nextTime, eighth);
      } else {
        this.scheduleRoundStep(this.step, this.nextTime, eighth);
      }
      this.nextTime += eighth;
      this.step = (this.step + 1) % 64;
      guard += 1;
    }
  }

  private scheduleMenuStep(step: number, when: number, eighth: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    // Pad chord every 2 bars (16 eighth-steps), slow attack, long release.
    if (step % 16 === 0) {
      const g = this.layers[1];
      if (!g) return;
      const s = makeSynth(ctx, g, when);
      const chord = menuChordAt(Math.floor(step / 16));
      const dur = eighth * 14;
      for (const f of chord) {
        playTone(s, {
          type: 'triangle',
          freq: f,
          when,
          dur,
          peak: 0.1,
          attack: dur * 0.3,
          filter: { type: 'lowpass', freq: 850 },
        });
        playTone(s, {
          type: 'triangle',
          freq: f,
          when,
          dur,
          peak: 0.08,
          attack: dur * 0.35,
          detune: 8,
          filter: { type: 'lowpass', freq: 850 },
        });
      }
    }
    // Sparse bell melody mid-span.
    if (step % 16 === 8 && Math.random() < 0.45) {
      const g = this.layers[2];
      if (!g) return;
      const s = makeSynth(ctx, g, when);
      const note = MENU_BELT[Math.floor(Math.random() * MENU_BELT.length)] ?? 523.25;
      playTone(s, { type: 'sine', freq: note, when, dur: 1.6, peak: 0.09, attack: 0.01 });
      playTone(s, { type: 'sine', freq: note * 2.76, when, dur: 0.6, peak: 0.03 });
    }
  }

  private scheduleRoundStep(step: number, when: number, eighth: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const pos = step % 8; // position within the bar (eighth notes)
    const prog = progAt(Math.floor(step / 8));

    // L0: deep pulse / bass on every beat.
    if (this.layerOn(0) && pos % 2 === 0) {
      const g = this.layers[0];
      if (g) {
        const s = makeSynth(ctx, g, when);
        const f = midiToFreq(prog.bass);
        playTone(s, {
          type: 'sine',
          freq: f,
          when,
          dur: eighth * 1.7,
          peak: pos === 0 ? 0.55 : 0.4,
          attack: 0.01,
        });
        playTone(s, {
          type: 'triangle',
          freq: f * 2,
          when,
          dur: eighth * 0.8,
          peak: 0.12,
          attack: 0.01,
        });
      }
    }

    // L1: pad chord at the top of each bar.
    if (this.layerOn(1) && pos === 0) {
      const g = this.layers[1];
      if (g) {
        const s = makeSynth(ctx, g, when);
        const barDur = eighth * 8;
        for (const note of prog.chord) {
          playTone(s, {
            type: 'triangle',
            freq: midiToFreq(note),
            when,
            dur: barDur * 0.95,
            peak: 0.09,
            attack: barDur * 0.25,
            filter: { type: 'lowpass', freq: 1100 },
          });
          playTone(s, {
            type: 'triangle',
            freq: midiToFreq(note),
            when,
            dur: barDur * 0.95,
            peak: 0.07,
            attack: barDur * 0.3,
            detune: 9,
            filter: { type: 'lowpass', freq: 1100 },
          });
        }
      }
    }

    // L2: arpeggio on every eighth.
    if (this.layerOn(2)) {
      const g = this.layers[2];
      if (g) {
        const s = makeSynth(ctx, g, when);
        const note = prog.chord[pos % prog.chord.length] ?? prog.chord[0] ?? 57;
        const oct = pos % 4 === 3 ? 12 : 0;
        playTone(s, {
          type: 'triangle',
          freq: midiToFreq(note + oct),
          when,
          dur: eighth * 0.85,
          peak: 0.14,
          attack: 0.005,
        });
      }
    }

    // L3: soft percussion — kick on beats 1 & 3, hat on the off-beats.
    if (this.layerOn(3)) {
      const g = this.layers[3];
      if (g) {
        const s = makeSynth(ctx, g, when);
        if (pos === 0 || pos === 4) {
          playTone(s, {
            type: 'sine',
            freq: 130,
            freqTo: 44,
            glide: 0.09,
            when,
            dur: 0.14,
            peak: 0.5,
            attack: 0.003,
          });
          playNoise(s, { when, dur: 0.03, peak: 0.15, filter: { type: 'lowpass', freq: 800 } });
        }
        if (pos % 2 === 1) {
          playNoise(s, {
            when,
            dur: 0.035,
            peak: 0.1,
            attack: 0.002,
            filter: { type: 'highpass', freq: 6500 },
          });
        }
      }
    }

    // L4: lead motif on the 2nd and 4th beats of the bar.
    if (this.layerOn(4) && (pos === 2 || pos === 6)) {
      const g = this.layers[4];
      if (g) {
        const s = makeSynth(ctx, g, when);
        const note = LEAD_SCALE[Math.floor(Math.random() * LEAD_SCALE.length)] ?? 69;
        const dur = pos === 6 ? eighth * 1.8 : eighth * 0.9;
        playTone(s, {
          type: 'sawtooth',
          freq: midiToFreq(note),
          when,
          dur,
          peak: 0.1,
          attack: 0.02,
          filter: { type: 'lowpass', freq: 2400 },
        });
      }
    }
  }
}
