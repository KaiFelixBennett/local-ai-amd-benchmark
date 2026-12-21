/** Round flow and boss accents. */
import type { SfxId } from '../ids';
import type { Synth } from '../core/synth';
import { rand } from '../core/util';
import type { SfxRecipe } from './kit';
import {
  BELL_PARTIALS,
  TIN_PARTIALS,
  bellTone,
  brass,
  chime,
  click,
  noiseHit,
  thump,
  tone,
  woodTick,
} from './kit';

function eventAnnounce(s: Synth): void {
  brass(s, { midis: [67], dur: 0.1, peak: 0.25, attack: 0.012 });
  brass(s, { midis: [72], at: 0.11, dur: 0.1, peak: 0.25, attack: 0.012 });
  brass(s, { midis: [76, 72, 79], at: 0.22, dur: 0.45, peak: 0.3, bright: 3200 });
  thump(s, 0.22, 180, 90, 0.2, 0.4);
  noiseHit(s, { color: 'white', at: 0.22, dur: 0.2, peak: 0.25, type: 'bandpass', hz: 2500, q: 0.8 });
  noiseHit(s, { color: 'white', at: 0.22, dur: 0.8, peak: 0.1, attack: 0.005, type: 'highpass', hz: 6000 });
  s.send(s.out, 'hall', 0.25);
}

function eventEnd(s: Synth): void {
  brass(s, { midis: [76], dur: 0.12, peak: 0.2, attack: 0.015 });
  brass(s, { midis: [72, 67], at: 0.14, dur: 0.4, peak: 0.22, bright: 1800 });
  chime(s, [84], { at: 0.15, peak: 0.1 });
  s.send(s.out, 'hall', 0.2);
}

function roundStart(s: Synth): void {
  const p = s.p;
  const o = s.osc('sine', 2900 * p, 0, 0.36);
  s.lfo('sine', 32, 90 * p, o.frequency, 0, 0.36);
  const am = s.gain(0.6);
  s.lfo('sine', 32, 0.4, am.gain, 0, 0.36);
  const g = s.gain(0);
  s.set(g.gain, 0, 0);
  s.lin(g.gain, 0.015, 0.2);
  s.set(g.gain, 0.28, 0.2);
  s.lin(g.gain, 0.34, 0);
  s.wire(o, am, g, s.out);
  noiseHit(s, { color: 'white', dur: 0.34, peak: 0.08, attack: 0.015, type: 'bandpass', hz: 2900, q: 3 });
  const hit = 0.42;
  thump(s, hit, 130, 50, 0.35, 0.8);
  noiseHit(s, { color: 'pink', at: hit, dur: 0.18, peak: 0.4, type: 'lowpass', hz: 1500 });
  noiseHit(s, { color: 'white', at: hit, dur: 0.15, peak: 0.25, type: 'bandpass', hz: 2200 });
  s.send(s.out, 'slap', 0.35);
}

function roundEnd(s: Synth): void {
  bellTone(s, { hz: 660, dur: 1.8, peak: 0.28, partials: BELL_PARTIALS });
  brass(s, { midis: [60, 64, 67, 72], at: 0.08, dur: 0.9, peak: 0.26, attack: 0.08, bright: 2200 });
  chime(s, [84, 88, 91], { at: 0.1, step: 0.06, peak: 0.1 });
  s.send(s.out, 'hall', 0.3);
}

function timeWarning(s: Synth): void {
  woodTick(s, 0, 2600, 0.35);
  tone(s, { type: 'triangle', hz: 1300, dur: 0.05, peak: 0.12 });
}

function slowmoIn(s: Synth): void {
  const src = s.noise('pink', 0, 0.55);
  const f = s.filter('bandpass', 3200, 1.2);
  s.sweep(f.frequency, 0, 3200, 500, 0.5);
  const g = s.gain(0);
  s.set(g.gain, 0, 0.001);
  s.exp(g.gain, 0.42, 0.5);
  s.lin(g.gain, 0.5, 0);
  s.wire(src, f, g, s.out);
  tone(s, { type: 'triangle', hz: 520, to: 90, glide: 0.55, dur: 0.6, peak: 0.12, attack: 0.02 });
  thump(s, 0.48, 120, 40, 0.3, 0.3);
  s.send(s.out, 'hall', 0.2);
}

function slowmoOut(s: Synth): void {
  noiseHit(s, {
    color: 'pink',
    dur: 0.4,
    peak: 0.4,
    attack: 0.05,
    type: 'bandpass',
    hz: 400,
    to: 3500,
    glide: 0.35,
    q: 1.2,
  });
  tone(s, { type: 'triangle', hz: 90, to: 520, glide: 0.35, dur: 0.4, peak: 0.12, attack: 0.02 });
}

function whoosh(s: Synth): void {
  const src = s.noise('pink', 0, 0.46);
  const f = s.filter('bandpass', 500, 2.2);
  s.set(f.frequency, 0, 500);
  s.exp(f.frequency, 0.18, 2600);
  s.exp(f.frequency, 0.42, 700);
  const g = s.gain(0);
  s.set(g.gain, 0, 0);
  s.lin(g.gain, 0.16, 0.55);
  s.exp(g.gain, 0.44, 0.001);
  s.wire(src, f, g, s.out);
  noiseHit(s, { color: 'white', at: 0.08, dur: 0.25, peak: 0.05, attack: 0.08, type: 'highpass', hz: 5000 });
}

function bossIntro(s: Synth): void {
  const src = s.noise('white', 0, 0.96);
  const f = s.filter('bandpass', 300, 1.5);
  s.sweep(f.frequency, 0, 300, 4500, 0.9);
  const g = s.gain(0);
  s.set(g.gain, 0, 0.001);
  s.exp(g.gain, 0.9, 0.32);
  s.lin(g.gain, 0.95, 0);
  s.wire(src, f, g, s.out);
  tone(s, { type: 'sawtooth', hz: 55, to: 110, glide: 0.9, dur: 0.95, peak: 0.07, attack: 0.8 });
  const hit = 0.92;
  brass(s, { midis: [38, 45, 50, 53], at: hit, dur: 1.1, peak: 0.34, attack: 0.02, bright: 1600 });
  thump(s, hit, 95, 32, 1.0, 0.65);
  noiseHit(s, { color: 'brown', at: hit, dur: 1.0, peak: 0.38, type: 'lowpass', hz: 400 });
  noiseHit(s, { color: 'white', at: hit, dur: 1.2, peak: 0.1, type: 'highpass', hz: 5000 });
  thump(s, hit + 0.25, 180, 90, 0.4, 0.4);
  thump(s, hit + 0.4, 150, 70, 0.45, 0.45);
  s.send(s.out, 'hall', 0.4);
}

function bossHit(s: Synth): void {
  thump(s, 0, 190, 60, 0.2, 0.7);
  noiseHit(s, { color: 'pink', dur: 0.2, peak: 0.5, type: 'lowpass', hz: 3000, to: 500 });
  bellTone(s, { hz: 520, dur: 0.3, peak: 0.14, partials: TIN_PARTIALS });
  click(s, 0, 3000, 0.35);
  s.send(s.out, 'slap', 0.3);
}

function bossPhase(s: Synth): void {
  noiseHit(s, {
    color: 'white',
    dur: 0.5,
    peak: 0.3,
    attack: 0.45,
    type: 'bandpass',
    hz: 600,
    to: 3000,
    q: 1.2,
  });
  brass(s, { midis: [50, 53, 56], at: 0.5, dur: 0.6, peak: 0.35, attack: 0.01, bright: 2500 });
  thump(s, 0.5, 110, 40, 0.5, 0.7);
  noiseHit(s, { color: 'brown', at: 0.5, dur: 1.0, peak: 0.4, attack: 0.05, type: 'lowpass', hz: 200 });
  s.send(s.out, 'hall', 0.35);
}

function bossDefeat(s: Synth): void {
  const body = s.gain(1);
  const sh = s.shaper(1.8);
  const post = s.gain(0.7);
  s.wire(body, sh, post, s.out);
  thump(s, 0, 90, 28, 1.6, 0.9, body);
  noiseHit(s, { color: 'brown', dur: 1.4, peak: 0.7, type: 'lowpass', hz: 600, to: 150, dest: body });
  noiseHit(s, { color: 'white', dur: 0.5, peak: 0.45, type: 'lowpass', hz: 5000, to: 600, dest: body });
  for (let i = 0; i < 6; i++) {
    noiseHit(s, {
      color: 'pink',
      at: 0.05 + i * 0.07,
      dur: 0.3,
      peak: 0.16,
      attack: 0.01,
      type: 'bandpass',
      hz: rand(800, 1600),
    });
  }
  brass(s, { midis: [72], at: 0.5, dur: 0.12, peak: 0.26, attack: 0.012 });
  brass(s, { midis: [72], at: 0.64, dur: 0.1, peak: 0.26, attack: 0.012 });
  brass(s, { midis: [76], at: 0.76, dur: 0.12, peak: 0.26, attack: 0.012 });
  brass(s, { midis: [79, 76, 72, 84], at: 0.9, dur: 0.9, peak: 0.32, bright: 3000 });
  chime(s, [96, 100, 103, 108], { at: 0.95, step: 0.05, peak: 0.1 });
  noiseHit(s, { color: 'white', at: 0.9, dur: 1.3, peak: 0.12, type: 'highpass', hz: 6000 });
  s.send(s.out, 'hall', 0.35);
}

function bossEscape(s: Synth): void {
  const p = s.p;
  const notes: readonly (readonly [number, number, number])[] = [
    [0, 0.28, 55],
    [0.3, 0.28, 54],
    [0.6, 0.28, 53],
    [0.9, 0.9, 52],
  ];
  const saw = s.osc('sawtooth', 196 * p, 0, 1.85);
  const low = s.osc('triangle', 98 * p, 0, 1.85);
  const lowG = s.gain(0.5);
  const f = s.filter('lowpass', 350, 4);
  const g = s.gain(0);
  low.connect(lowG);
  lowG.connect(f);
  s.wire(saw, f, g, s.out);
  s.set(g.gain, 0, 0);
  for (const [at, len, m] of notes) {
    const hz = 440 * Math.pow(2, (m - 69) / 12) * p;
    s.set(saw.frequency, at, hz * 1.03);
    s.exp(saw.frequency, at + 0.04, hz);
    s.set(low.frequency, at, hz * 0.515);
    s.exp(low.frequency, at + 0.04, hz * 0.5);
    s.set(f.frequency, at, 350);
    s.exp(f.frequency, at + 0.1, 1600);
    s.exp(f.frequency, at + len, 600);
    s.set(g.gain, at, 0);
    s.lin(g.gain, at + 0.04, 0.24);
    s.set(g.gain, at + len - 0.05, 0.2);
    s.lin(g.gain, at + len, 0);
  }
  const vib = s.lfo('sine', 5.5, 0, saw.frequency, 0, 1.85);
  s.set(vib.gain, 1.0, 0);
  s.lin(vib.gain, 1.6, 10 * p);
  s.send(s.out, 'slap', 0.2);
}

export const flowSfx = {
  eventAnnounce,
  eventEnd,
  roundStart,
  roundEnd,
  timeWarning,
  slowmoIn,
  slowmoOut,
  whoosh,
  bossIntro,
  bossHit,
  bossPhase,
  bossDefeat,
  bossEscape,
} satisfies Partial<Record<SfxId, SfxRecipe>>;
