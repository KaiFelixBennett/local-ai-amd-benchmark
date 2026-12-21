/** Scoring / combo / bonus feedback. */
import type { SfxId } from '../ids';
import type { Synth } from '../core/synth';
import { pick, rand } from '../core/util';
import type { SfxRecipe } from './kit';
import { brass, chime, fm, noiseHit, pluckTone, squeak, thump, tone, whistle, woodTick } from './kit';

function comboUp(s: Synth): void {
  tone(s, { type: 'triangle', hz: 880, to: 1320, glide: 0.05, dur: 0.1, peak: 0.32, attack: 0.002 });
  tone(s, { hz: 1760, to: 2640, glide: 0.05, dur: 0.07, peak: 0.08 });
}

function comboMilestone(s: Synth): void {
  [84, 88, 91, 96].forEach((m, i) => pluckTone(s, m, i * 0.055, 0.22, 0.24));
  chime(s, [100, 103], { at: 0.22, step: 0.05, peak: 0.12, dur: 0.5 });
  s.send(s.out, 'hall', 0.2);
}

function comboLost(s: Synth): void {
  const p = s.p;
  const src = s.osc('sawtooth', 392 * p, 0, 0.78);
  const f = s.filter('lowpass', 450, 7);
  const g = s.gain(0);
  s.wire(src, f, g, s.out);
  s.set(src.frequency, 0, 392 * p);
  s.lin(src.frequency, 0.2, 370 * p);
  s.set(src.frequency, 0.25, 330 * p);
  s.exp(src.frequency, 0.72, 247 * p);
  s.set(f.frequency, 0, 400);
  s.exp(f.frequency, 0.08, 2200);
  s.exp(f.frequency, 0.22, 500);
  s.set(f.frequency, 0.25, 450);
  s.exp(f.frequency, 0.36, 1900);
  s.exp(f.frequency, 0.74, 300);
  s.set(g.gain, 0, 0);
  s.lin(g.gain, 0.03, 0.22);
  s.lin(g.gain, 0.2, 0.16);
  s.lin(g.gain, 0.24, 0.02);
  s.lin(g.gain, 0.28, 0.22);
  s.lin(g.gain, 0.6, 0.12);
  s.lin(g.gain, 0.76, 0);
  const vib = s.lfo('sine', 6, 0, src.frequency, 0, 0.78);
  s.set(vib.gain, 0.3, 0);
  s.lin(vib.gain, 0.7, 9 * p);
}

function streak(s: Synth): void {
  [79, 83, 86, 91].forEach((m, i) => pluckTone(s, m, i * 0.06, 0.2, 0.22));
  noiseHit(s, { color: 'white', dur: 0.3, peak: 0.08, attack: 0.02, type: 'highpass', hz: 6000 });
  tone(s, { hz: 600, to: 1800, dur: 0.25, peak: 0.06, attack: 0.05 });
  s.send(s.out, 'hall', 0.15);
}

function perfectStreak(s: Synth): void {
  chime(s, [84, 88, 91, 95, 98, 103], { step: 0.05, peak: 0.15, dur: 0.6 });
  tone(s, { type: 'triangle', hz: 523, dur: 0.8, peak: 0.1, attack: 0.1 });
  tone(s, { type: 'triangle', hz: 784, dur: 0.8, peak: 0.07, attack: 0.12 });
  noiseHit(s, { color: 'white', dur: 0.7, peak: 0.04, attack: 0.2, type: 'highpass', hz: 7000 });
  s.send(s.out, 'hall', 0.3);
}

function multikill(s: Synth): void {
  tone(s, { hz: 700, to: 250, glide: 0.06, dur: 0.1, peak: 0.4 });
  tone(s, { hz: 820, to: 280, glide: 0.06, at: 0.07, dur: 0.1, peak: 0.4 });
  brass(s, { midis: [67, 71, 74], at: 0.12, dur: 0.28, peak: 0.24, bright: 3000, attack: 0.015 });
  chime(s, [91, 96], { at: 0.14, step: 0.05, peak: 0.12 });
  s.send(s.out, 'slap', 0.2);
}

function swarmBonus(s: Synth): void {
  for (let i = 0; i < 8; i++) {
    const hz = rand(3000, 5000);
    tone(s, { hz, to: hz * 1.3, at: i * 0.04, dur: 0.05, peak: 0.07 });
  }
  [72, 76, 79, 84, 88].forEach((m, i) => pluckTone(s, m, 0.1 + i * 0.07, 0.25, 0.2));
  s.send(s.out, 'hall', 0.15);
}

function trickshot(s: Synth): void {
  const p = s.p;
  const o = s.osc('sine', 160 * p, 0, 0.5);
  s.sweep(o.frequency, 0, 160 * p, 420 * p, 0.35);
  const vib = s.lfo('sine', 15, 90 * p, o.frequency, 0, 0.5);
  s.set(vib.gain, 0, 90 * p);
  s.exp(vib.gain, 0.45, 3);
  const g = s.gain(0);
  s.perc(g.gain, 0, 0.45, 0.005, 0.45);
  s.wire(o, g, s.out);
  tone(s, { type: 'triangle', hz: 360, to: 840, dur: 0.3, peak: 0.08 });
  chime(s, [91, 98], { at: 0.22, step: 0.07, peak: 0.18, dur: 0.6 });
  s.send(s.out, 'hall', 0.15);
}

function longshot(s: Synth): void {
  whistle(s, {
    points: [
      [0, 1100],
      [0.3, 2300],
      [0.55, 1700],
    ],
    dur: 0.6,
    peak: 0.2,
    breath: 0.05,
  });
  chime(s, [96], { at: 0.55, peak: 0.15, dur: 0.5 });
  s.send(s.out, 'slap', 0.25);
}

const SPARKLE = [84, 86, 88, 91, 93, 96, 98, 100] as const;

function goldSpawn(s: Synth): void {
  for (let i = 0; i < 10; i++)
    chime(s, [pick(SPARKLE)], { at: i * 0.06 + rand(0, 0.02), peak: rand(0.07, 0.11), dur: 0.4 });
  tone(s, { hz: 600, to: 2400, dur: 0.6, peak: 0.05, attack: 0.3 });
  noiseHit(s, { color: 'white', dur: 0.7, peak: 0.05, attack: 0.3, type: 'highpass', hz: 6000 });
  s.send(s.out, 'hall', 0.35);
}

export function coin(s: Synth, at: number, hz: number, peak: number): void {
  fm(s, { hz, ratio: 1.41, index: 2.5, indexEnd: 0.2, at, dur: 0.18, peak });
  tone(s, { hz: hz * 2.02, at, dur: 0.09, peak: peak * 0.35 });
}

function goldHit(s: Synth): void {
  [0, 0.05, 0.11, 0.14, 0.2, 0.26, 0.29, 0.35].forEach((at) => coin(s, at, rand(2200, 3200), 0.12));
  chime(s, [76, 79, 84, 88, 91, 96], { at: 0.05, step: 0.045, peak: 0.14, dur: 0.4 });
  fm(s, { hz: 2093, ratio: 3.5, index: 1.5, at: 0.35, dur: 0.9, peak: 0.18 });
  s.send(s.out, 'hall', 0.25);
}

function prank(s: Synth): void {
  const p = s.p;
  const o = s.osc('sawtooth', 250 * p, 0, 0.45);
  s.lin(o.frequency, 0.06, 300 * p);
  s.lin(o.frequency, 0.38, 320 * p);
  s.lfo('sine', 7, 12 * p, o.frequency, 0, 0.45);
  const am = s.gain(0.7);
  s.lfo('square', 26, 0.3, am.gain, 0, 0.45);
  const hp = s.filter('highpass', 350);
  const f1 = s.filter('peaking', 1100, 3, 10);
  const lp = s.filter('lowpass', 2600, 1);
  const g = s.gain(0);
  s.set(g.gain, 0, 0);
  s.lin(g.gain, 0.03, 0.16);
  s.set(g.gain, 0.36, 0.16);
  s.lin(g.gain, 0.43, 0);
  s.wire(o, hp, f1, lp, am, g, s.out);
  squeak(s, { at: 0.46, from: 900, mid: 1500, to: 1100, dur: 0.14, peak: 0.22 });
}

function balloonPop(s: Synth): void {
  noiseHit(s, { color: 'white', dur: 0.09, peak: 0.7, attack: 0.0005, type: 'highpass', hz: 900 });
  noiseHit(s, { color: 'white', dur: 0.03, peak: 0.45, attack: 0.0005, type: 'bandpass', hz: 3000, q: 1 });
  thump(s, 0, 260, 70, 0.08, 0.4);
  s.send(s.out, 'slap', 0.4);
}

function timeBonus(s: Synth): void {
  woodTick(s, 0, 2200, 0.3);
  woodTick(s, 0.11, 1600, 0.3);
  chime(s, [91, 98], { at: 0.2, step: 0.08, peak: 0.18, dur: 0.6 });
  s.send(s.out, 'hall', 0.15);
}

function multiplierStart(s: Synth): void {
  const p = s.p;
  const o = s.osc('sawtooth', 180 * p, 0, 0.45);
  s.sweep(o.frequency, 0, 180 * p, 720 * p, 0.35);
  const f = s.filter('lowpass', 400, 6);
  s.sweep(f.frequency, 0, 400, 5000, 0.35);
  const g = s.gain(0);
  s.swell(g.gain, 0, 0.12, 0.3, 0.02, 0.1);
  s.wire(o, f, g, s.out);
  chime(s, [72, 76, 79, 84], { at: 0.32, step: 0.035, peak: 0.16, dur: 0.5 });
  s.send(s.out, 'hall', 0.2);
}

export const comboSfx = {
  comboUp,
  comboMilestone,
  comboLost,
  streak,
  perfectStreak,
  multikill,
  swarmBonus,
  trickshot,
  longshot,
  goldSpawn,
  goldHit,
  prank,
  balloonPop,
  timeBonus,
  multiplierStart,
} satisfies Partial<Record<SfxId, SfxRecipe>>;
