/** Environment sounds made of wood, water, straw, weather and critters. */
import type { SfxId } from '../ids';
import type { Synth } from '../core/synth';
import { rand } from '../core/util';
import type { SfxRecipe } from './kit';
import { click, clicks, noiseHit, randomTimes, squeak, thump, tone } from './kit';

function woodCrack(s: Synth): void {
  clicks(s, [0, 0.012, 0.03, 0.055], {
    type: 'bandpass',
    hz: 1800,
    q: 1.1,
    peak: [0.75, 0.5, 0.4, 0.22],
    attack: 0.0008,
    decay: 0.03,
  });
  noiseHit(s, { color: 'pink', dur: 0.12, peak: 0.28, type: 'bandpass', hz: 600, q: 1.5 });
  tone(s, { hz: 210, to: 140, dur: 0.09, peak: 0.3, attack: 0.001 });
  const o = s.osc('sawtooth', 95 * s.p, 0.06, 0.26);
  const bp = s.filter('bandpass', 1100, 9);
  const g = s.gain(0);
  s.perc(g.gain, 0.06, 0.2, 0.05, 0.2);
  s.wire(o, bp, g, s.out);
  s.send(s.out, 'slap', 0.3);
}

function woodFall(s: Synth): void {
  const o = s.osc('sawtooth', 120 * s.p, 0, 0.5);
  s.lin(o.frequency, 0.45, 85 * s.p);
  const bp = s.filter('bandpass', 1200, 8);
  s.sweep(bp.frequency, 0, 1200, 700, 0.45);
  const am = s.gain(0.5);
  s.lfo('square', 24, 0.5, am.gain, 0, 0.5);
  const g = s.gain(0);
  s.swell(g.gain, 0, 0.4, 0.1, 0.25, 0.1);
  s.wire(o, bp, am, g, s.out);
  thump(s, 0.5, 140, 45, 0.35, 0.8);
  noiseHit(s, { color: 'pink', at: 0.5, dur: 0.25, peak: 0.45, type: 'lowpass', hz: 700 });
  clicks(s, [0.56, 0.63, 0.7, 0.74], {
    type: 'bandpass',
    hz: 1500,
    q: 2,
    peak: [0.3, 0.2, 0.15, 0.1],
    decay: 0.03,
  });
  s.send(s.out, 'slap', 0.35);
}

function splash(s: Synth): void {
  noiseHit(s, {
    color: 'white',
    dur: 0.55,
    peak: 0.6,
    attack: 0.008,
    type: 'bandpass',
    hz: 2600,
    to: 700,
    q: 0.8,
  });
  noiseHit(s, { color: 'pink', dur: 0.3, peak: 0.35, attack: 0.004, type: 'lowpass', hz: 1200 });
  thump(s, 0, 160, 60, 0.12, 0.3);
  for (const at of randomTimes(6, 0.08, 0.5)) {
    const hz = rand(900, 2200);
    tone(s, { hz, to: hz * 1.8, glide: 0.04, at, dur: 0.05, peak: rand(0.04, 0.1) });
  }
  s.send(s.out, 'slap', 0.25);
}

function pumpkinSplat(s: Synth): void {
  noiseHit(s, {
    color: 'pink',
    dur: 0.28,
    peak: 0.85,
    attack: 0.002,
    type: 'lowpass',
    hz: 2200,
    to: 250,
    q: 2,
  });
  noiseHit(s, { color: 'white', dur: 0.15, peak: 0.35, type: 'bandpass', hz: 1400, to: 500, q: 3 });
  thump(s, 0, 240, 70, 0.12, 0.5);
  const o = s.osc('sawtooth', 110 * s.p, 0.03, 0.2);
  const lp = s.filter('lowpass', 700, 2);
  const am = s.gain(0.5);
  s.lfo('square', 35, 0.5, am.gain, 0.03, 0.2);
  const g = s.gain(0);
  s.perc(g.gain, 0.03, 0.15, 0.01, 0.17);
  s.wire(o, lp, am, g, s.out);
  clicks(s, [0.12, 0.18, 0.25, 0.31], {
    color: 'pink',
    type: 'lowpass',
    hz: 900,
    peak: [0.2, 0.15, 0.12, 0.08],
    decay: 0.04,
  });
  s.send(s.out, 'slap', 0.2);
}

function sporePuff(s: Synth): void {
  noiseHit(s, {
    color: 'pink',
    dur: 0.45,
    peak: 0.55,
    attack: 0.035,
    type: 'bandpass',
    hz: 900,
    to: 600,
    q: 1,
  });
  noiseHit(s, { color: 'white', dur: 0.5, peak: 0.06, attack: 0.08, type: 'highpass', hz: 5000 });
  tone(s, { hz: 2093, at: 0.08, dur: 0.3, peak: 0.04 });
  tone(s, { hz: 2637, at: 0.17, dur: 0.3, peak: 0.035 });
  tone(s, { hz: 300, to: 180, dur: 0.15, peak: 0.12, attack: 0.01 });
  s.send(s.out, 'hall', 0.2);
}

/** One ribbit: pulsed sawtooth through a nasal bandpass. Exported for ambience frogs. */
export function croak(s: Synth, at: number, tune: number, peak: number, dest?: AudioNode): void {
  const o = s.osc('sawtooth', 115 * tune * s.p, at, 0.2);
  s.lin(o.frequency, at + 0.16, 135 * tune * s.p);
  const bp = s.filter('bandpass', 650 * tune, 2.5);
  const lp = s.filter('lowpass', 1400);
  const am = s.gain(0.5);
  s.lfo('square', 38 * tune, 0.5, am.gain, at, 0.2);
  const g = s.gain(0);
  s.perc(g.gain, at, peak, 0.015, 0.17);
  s.wire(o, bp, lp, am, g, dest ?? s.out);
}

function frogCroak(s: Synth): void {
  croak(s, 0, 1, 0.9);
  croak(s, 0.24, 1.05, 0.8);
  s.send(s.out, 'slap', 0.15);
}

function scarecrowRustle(s: Synth): void {
  const times = randomTimes(22, 0, 0.55);
  clicks(s, times, {
    type: 'bandpass',
    hz: 3800,
    q: 0.9,
    peak: times.map(() => rand(0.12, 0.35)),
    attack: 0.002,
    decay: 0.02,
  });
  noiseHit(s, { color: 'pink', dur: 0.6, peak: 0.2, attack: 0.15, type: 'lowpass', hz: 1500 });
}

function thunder(s: Synth): void {
  const body = s.gain(1);
  const sh = s.shaper(1.5);
  const post = s.gain(0.8);
  s.wire(body, sh, post, s.out);
  noiseHit(s, {
    color: 'white',
    at: 0.02,
    dur: 0.5,
    peak: 0.5,
    attack: 0.004,
    type: 'lowpass',
    hz: 4000,
    to: 600,
    q: 0.7,
    dest: body,
  });
  const g = s.gain(0);
  const b = s.noise('brown', 0, 3.6);
  const lp = s.filter('lowpass', 260, 0.8);
  s.sweep(lp.frequency, 0, 260, 90, 3.4);
  const pnk = s.noise('pink', 0, 3.6);
  const lp2 = s.filter('lowpass', 500, 0.7);
  const pg = s.gain(0.35);
  s.wire(b, lp, g);
  s.wire(pnk, lp2, pg, g);
  s.set(g.gain, 0, 0);
  s.lin(g.gain, 0.08, 0.9);
  s.exp(g.gain, 0.5, 0.35);
  s.lin(g.gain, 0.75, 0.8);
  s.exp(g.gain, 1.3, 0.3);
  s.lin(g.gain, 1.55, 0.6);
  s.exp(g.gain, 3.5, 0.001);
  g.connect(body);
  s.send(post, 'hall', 0.4);
}

function crabPinch(s: Synth): void {
  for (const at of [0, 0.16]) {
    click(s, at, 4500, 0.45);
    tone(s, { hz: 3200, to: 2400, at, dur: 0.04, peak: 0.1 });
    noiseHit(s, { color: 'white', at, dur: 0.03, peak: 0.3, type: 'bandpass', hz: 6500, q: 3 });
    tone(s, { type: 'triangle', hz: 900, at: at + 0.005, dur: 0.03, peak: 0.12 });
  }
  squeak(s, { at: 0.3, from: 1400, mid: 1900, to: 1600, dur: 0.1, peak: 0.08 });
}

function flagFlap(s: Synth): void {
  const times = [0, 0.11, 0.19, 0.33, 0.42, 0.55, 0.66];
  clicks(s, times, {
    color: 'pink',
    type: 'lowpass',
    hz: 1600,
    q: 0.8,
    peak: times.map(() => rand(0.3, 0.5)),
    attack: 0.015,
    decay: 0.07,
  });
  clicks(s, [0.19, 0.42], { type: 'highpass', hz: 2000, peak: [0.25, 0.2], decay: 0.012 });
  noiseHit(s, { color: 'pink', dur: 0.8, peak: 0.08, attack: 0.1, type: 'bandpass', hz: 500 });
}

function crateBreak(s: Synth): void {
  clicks(s, [0, 0.018, 0.04, 0.07, 0.1, 0.13], {
    type: 'bandpass',
    hz: 1600,
    q: 1,
    peak: [0.8, 0.5, 0.55, 0.35, 0.3, 0.2],
    decay: 0.035,
  });
  thump(s, 0, 170, 80, 0.12, 0.5);
  noiseHit(s, { color: 'pink', dur: 0.2, peak: 0.35, type: 'lowpass', hz: 1000 });
  clicks(s, [0.02, 0.05, 0.09, 0.15, 0.22], {
    type: 'bandpass',
    hz: 4000,
    q: 2,
    peak: [0.25, 0.2, 0.18, 0.12, 0.08],
    decay: 0.015,
  });
  clicks(s, [0.26, 0.33, 0.4, 0.46, 0.55], {
    color: 'pink',
    type: 'bandpass',
    hz: 900,
    q: 2,
    peak: [0.3, 0.22, 0.18, 0.12, 0.09],
    decay: 0.04,
  });
  s.send(s.out, 'slap', 0.3);
}

export const natureSfx = {
  woodCrack,
  woodFall,
  splash,
  pumpkinSplat,
  sporePuff,
  frogCroak,
  scarecrowRustle,
  thunder,
  crabPinch,
  flagFlap,
  crateBreak,
} satisfies Partial<Record<SfxId, SfxRecipe>>;
