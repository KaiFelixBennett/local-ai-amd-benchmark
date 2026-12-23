/**
 * Musik-Sequencer: prozedurale, dynamische Musik, die auf Rundenphase, Combo
 * und Ereignisse reagiert. Vier Intensitätsstufen schichten Pad, Bass,
 * Arpeggio, Melodie und Percussion.
 */
import { midiToFreq, playHat, playKick, playPad, playSnare, playTone } from './synth';
import type { MapId } from '../core/types';

export type MusicTheme = {
  root: number;
  scale: number[];
  bpm: number;
  bassPattern: number[];
  melodyPattern: number[];
  arpPattern: number[];
};

const THEMES: Record<MapId | 'menu' | 'zen', MusicTheme> = {
  mistmoor: {
    root: 50,
    scale: [0, 2, 3, 5, 7, 8, 10],
    bpm: 104,
    bassPattern: [0, 0, 3, 0, 5, 0, 3, 4],
    melodyPattern: [0, 2, 4, 2, 5, 4, 2, 0, 3, 2, 0, -1, 2, 4, 5, 4],
    arpPattern: [0, 2, 4, 7, 4, 2],
  },
  stormcliffs: {
    root: 52,
    scale: [0, 2, 3, 5, 7, 9, 10],
    bpm: 118,
    bassPattern: [0, 0, 0, 4, 5, 5, 3, 4],
    melodyPattern: [4, 4, 2, 0, 2, 4, 5, 7, 4, 2, 0, 2, 4, 5, 4, 2],
    arpPattern: [0, 4, 2, 7, 4, 2],
  },
  moonmarsh: {
    root: 45,
    scale: [0, 2, 4, 6, 7, 9, 11],
    bpm: 92,
    bassPattern: [0, 0, 4, 0, 2, 0, 5, 0],
    melodyPattern: [0, 2, 4, 6, 7, 6, 4, 2, 0, -1, 2, 4, 6, 4, 2, 0],
    arpPattern: [0, 2, 4, 6, 7, 6, 4, 2],
  },
  frostmoor: {
    root: 55,
    scale: [0, 2, 3, 5, 7, 8, 10],
    bpm: 100,
    bassPattern: [0, 0, 5, 0, 3, 0, 4, 0],
    melodyPattern: [0, 4, 2, 4, 5, 7, 5, 4, 2, 0, 2, 4, 5, 4, 2, 0],
    arpPattern: [0, 4, 7, 4, 2, 4],
  },
  menu: {
    root: 50,
    scale: [0, 2, 3, 5, 7, 8, 10],
    bpm: 96,
    bassPattern: [0, 0, 3, 0, 5, 0, 3, 4],
    melodyPattern: [0, 2, 4, 2, 5, 4, 2, 0, 3, 2, 0, -1, 2, 4, 5, 4],
    arpPattern: [0, 2, 4, 7, 4, 2],
  },
  zen: {
    root: 48,
    scale: [0, 2, 4, 7, 9],
    bpm: 70,
    bassPattern: [0, 0, 2, 0, 3, 0, 2, 0],
    melodyPattern: [0, 2, 4, 2, 3, 2, 0, -1, 2, 4, 3, 2, 0, 2, 4, 2],
    arpPattern: [0, 2, 4, 7, 9, 7, 4, 2],
  },
};

export class MusicSequencer {
  private ctx: AudioContext;
  private dest: AudioNode;
  private theme: MusicTheme = THEMES.menu;
  private intensity = 0.4;
  private targetIntensity = 0.4;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextTime = 0;
  private chordIndex = 0;
  playing = false;

  constructor(ctx: AudioContext, dest: AudioNode) {
    this.ctx = ctx;
    this.dest = dest;
  }

  setTheme(id: MapId | 'menu' | 'zen'): void {
    this.theme = THEMES[id];
  }

  setIntensity(v: number): void {
    this.targetIntensity = Math.min(1, Math.max(0, v));
  }

  get currentIntensity(): number {
    return this.intensity;
  }

  start(): void {
    if (this.playing) return;
    this.playing = true;
    this.step = 0;
    this.chordIndex = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => {
      this.schedule();
    }, 90);
  }

  stop(): void {
    this.playing = false;
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  private schedule(): void {
    if (!this.playing) return;
    const lookahead = 0.25;
    const stepDur = 60 / this.theme.bpm / 2; // Achtelnoten
    while (this.nextTime < this.ctx.currentTime + lookahead) {
      this.playStep(this.step, this.nextTime - this.ctx.currentTime);
      this.nextTime += stepDur;
      this.step++;
      if (this.step % 32 === 0) this.chordIndex = (this.chordIndex + 1) % 4;
    }
  }

  private playStep(step: number, when: number): void {
    this.intensity += (this.targetIntensity - this.intensity) * 0.08;
    const I = this.intensity;
    const th = this.theme;
    const s16 = step % 16;
    const s8 = step % 8;
    const deg = (d: number, octave = 0): number => {
      const n = th.scale[((d % th.scale.length) + th.scale.length) % th.scale.length] ?? 0;
      return midiToFreq(th.root + n + octave * 12);
    };
    const chords = [0, 5, 3, 4];
    const chord = chords[this.chordIndex] ?? 0;

    // Pad: immer, lange Akkordtöne
    if (s16 === 0) {
      const dur = (60 / th.bpm) * 4;
      playPad(this.ctx, this.dest, deg(chord, 0), dur, when, 0.045 + I * 0.02);
      playPad(this.ctx, this.dest, deg(chord + 2, 0), dur, when, 0.03 + I * 0.015);
      playPad(this.ctx, this.dest, deg(chord + 4, 1), dur, when, 0.02 + I * 0.015);
    }
    // Bass
    const bassDeg = th.bassPattern[s8] ?? 0;
    if (s8 % 2 === 0 || I > 0.6) {
      playTone(
        this.ctx,
        this.dest,
        {
          freq: deg(bassDeg + chord, -1),
          type: 'triangle',
          duration: 0.35,
          gain: 0.14 + I * 0.06,
          decay: 0.2,
          filterFreq: 500,
        },
        when,
      );
    }
    // Arpeggio ab Intensität 0.35
    if (I > 0.35 && step % 2 === 0) {
      const a = th.arpPattern[(step / 2) % th.arpPattern.length] ?? 0;
      playTone(
        this.ctx,
        this.dest,
        {
          freq: deg(a + chord, 1),
          type: 'square',
          duration: 0.18,
          gain: 0.025 + (I - 0.35) * 0.05,
          decay: 0.1,
          filterFreq: 2200,
        },
        when,
      );
    }
    // Melodie ab 0.6
    if (I > 0.6 && s16 % 2 === 0) {
      const m = th.melodyPattern[(step / 2) % th.melodyPattern.length] ?? 0;
      if (m >= 0) {
        playTone(
          this.ctx,
          this.dest,
          {
            freq: deg(m + chord, 1),
            type: 'sawtooth',
            duration: 0.3,
            gain: 0.04 + (I - 0.6) * 0.06,
            decay: 0.18,
            filterFreq: 1800,
            filterQ: 2,
          },
          when,
        );
      }
    }
    // Percussion ab 0.5
    if (I > 0.5) {
      if (s16 % 4 === 0) playKick(this.ctx, this.dest, when, 0.25 + I * 0.2);
      if (s16 % 8 === 4) playSnare(this.ctx, this.dest, when, 0.08 + I * 0.1);
      if (I > 0.75 && s16 % 2 === 1) playHat(this.ctx, this.dest, when, 0.05, 0.04);
      if (I > 0.9 && s16 === 15) playHat(this.ctx, this.dest, when + 0.08, 0.07, 0.06);
    }
  }
}
