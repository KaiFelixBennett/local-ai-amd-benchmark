/** Environment sounds made of metal, glass and mechanisms. */
import type { SfxId } from '../ids';
import type { Synth } from '../core/synth';
import { rand } from '../core/util';
import type { SfxRecipe } from './kit';
import {
  BELL_PARTIALS,
  BUOY_PARTIALS,
  TIN_PARTIALS,
  bellTone,
  chime,
  click,
  clicks,
  noiseHit,
  randomTimes,
  thump,
  tone,
  whistle,
} from './kit';

function bell(s: Synth): void {
  bellTone(s, { hz: 392, dur: 3.2, peak: 0.34, partials: BELL_PARTIALS });
  click(s, 0, 2000, 0.25);
  s.send(s.out, 'hall', 0.35);
}

function clank(s: Synth): void {
  bellTone(s, { hz: 980, dur: 0.22, peak: 0.24, partials: TIN_PARTIALS });
  click(s, 0, 4000, 0.4);
  noiseHit(s, { color: 'white', dur: 0.05, peak: 0.2, type: 'bandpass', hz: 3000, q: 4 });
  bellTone(s, { hz: 1010, at: 0.14, dur: 0.12, peak: 0.1, partials: TIN_PARTIALS });
  click(s, 0.14, 3800, 0.18);
  click(s, 0.23, 3600, 0.09);
  s.send(s.out, 'slap', 0.25);
}

function windmillSpin(s: Synth): void {
  const o = s.osc('sawtooth', 180 * s.p, 0, 1.3);
  s.lfo('sine', 3, 25 * s.p, o.frequency, 0, 1.3);
  const bp = s.filter('bandpass', 1200, 10);
  const am = s.gain(0.5);
  s.lfo('square', 22, 0.5, am.gain, 0, 1.3);
  const g = s.gain(0);
  s.swell(g.gain, 0, 0.3, 0.15, 0.9, 0.2);
  s.wire(o, bp, am, g, s.out);
  const times: number[] = [];
  for (let t = 0.02; t < 1.2; t += 0.12) times.push(t + rand(-0.01, 0.01));
  clicks(s, times, { color: 'pink', type: 'bandpass', hz: 800, q: 2.5, peak: 0.3, decay: 0.035 });
  s.send(s.out, 'slap', 0.2);
}

function lanternOn(s: Synth): void {
  click(s, 0, 2500, 0.3);
  tone(s, { hz: 2400, at: 0.02, dur: 0.6, peak: 0.12 });
  tone(s, { hz: 3620, at: 0.02, dur: 0.35, peak: 0.07 });
  noiseHit(s, {
    color: 'pink',
    at: 0.05,
    dur: 0.35,
    peak: 0.35,
    attack: 0.12,
    type: 'bandpass',
    hz: 400,
    to: 1200,
    q: 0.9,
  });
  s.send(s.out, 'hall', 0.2);
}

function ropeSnap(s: Synth): void {
  noiseHit(s, { color: 'white', dur: 0.02, peak: 0.7, attack: 0.0005, type: 'highpass', hz: 1800 });
  noiseHit(s, {
    color: 'white',
    dur: 0.14,
    peak: 0.3,
    attack: 0.002,
    type: 'bandpass',
    hz: 4000,
    to: 800,
    q: 1.5,
  });
  const o = s.osc('triangle', 110 * s.p, 0.01, 0.45);
  const vib = s.lfo('sine', 9, 12 * s.p, o.frequency, 0.01, 0.45);
  s.exp(vib.gain, 0.4, 0.5);
  const g = s.gain(0);
  s.perc(g.gain, 0.01, 0.35, 0.002, 0.4);
  s.wire(o, g, s.out);
  s.send(s.out, 'slap', 0.25);
}

function bucketFall(s: Synth): void {
  whistle(s, {
    points: [
      [0, 1800],
      [0.7, 420],
    ],
    dur: 0.72,
    peak: 0.12,
    breath: 0.04,
  });
  bellTone(s, { hz: 500, at: 0.75, dur: 0.45, peak: 0.3, partials: TIN_PARTIALS });
  click(s, 0.75, 3000, 0.45);
  thump(s, 0.75, 200, 90, 0.1, 0.35);
  bellTone(s, { hz: 520, at: 0.9, dur: 0.25, peak: 0.12, partials: TIN_PARTIALS });
  click(s, 0.98, 3200, 0.12);
  s.send(s.out, 'slap', 0.3);
}

function glassBreak(s: Synth): void {
  noiseHit(s, { color: 'white', dur: 0.03, peak: 0.65, attack: 0.0005, type: 'highpass', hz: 2500 });
  noiseHit(s, { color: 'white', dur: 0.45, peak: 0.22, attack: 0.002, type: 'highpass', hz: 4500 });
  for (const at of randomTimes(12, 0.01, 0.5)) {
    tone(s, { hz: rand(2800, 7500), at, dur: rand(0.05, 0.15), peak: rand(0.05, 0.11), attack: 0.001 });
  }
  clicks(s, [0.08, 0.15, 0.21, 0.3, 0.38, 0.45], {
    type: 'bandpass',
    hz: 5000,
    q: 3,
    peak: [0.25, 0.2, 0.18, 0.14, 0.1, 0.08],
    decay: 0.02,
  });
  s.send(s.out, 'slap', 0.3);
}

function cartRoll(s: Synth): void {
  const dur = 1.55;
  const b = s.noise('brown', 0, dur);
  const lp = s.filter('lowpass', 220, 0.9);
  const am = s.gain(0.7);
  s.lfo('sine', 6.5, 0.3, am.gain, 0, dur);
  const g = s.gain(0);
  s.swell(g.gain, 0, 0.75, 0.25, 0.9, 0.35);
  s.wire(b, lp, am, g, s.out);
  const pk = s.noise('pink', 0, dur);
  const bp = s.filter('bandpass', 1800, 0.7);
  const g2 = s.gain(0);
  s.swell(g2.gain, 0, 0.08, 0.25, 0.9, 0.35);
  s.wire(pk, bp, g2, s.out);
  const times: number[] = [];
  const peaks: number[] = [];
  for (let t = 0.1; t < 1.4; t += 0.26) {
    times.push(t + rand(-0.02, 0.02));
    peaks.push(0.3 * Math.min(1, t / 0.3) * Math.min(1, (1.5 - t) / 0.4));
  }
  clicks(s, times, { type: 'bandpass', hz: 700, q: 3, peak: peaks, decay: 0.05 });
  tone(s, { type: 'triangle', hz: 620, to: 560, at: 0.36, dur: 0.1, peak: 0.05, attack: 0.02 });
  tone(s, { type: 'triangle', hz: 640, to: 570, at: 0.88, dur: 0.1, peak: 0.05, attack: 0.02 });
}

function crash(s: Synth): void {
  const body = s.gain(1);
  const sh = s.shaper(1.5);
  const post = s.gain(0.8);
  s.wire(body, sh, post, s.out);
  noiseHit(s, { color: 'white', dur: 0.8, peak: 0.6, type: 'lowpass', hz: 7000, to: 700, dest: body });
  thump(s, 0, 110, 40, 0.3, 0.7, body);
  bellTone(s, { hz: 740, dur: 0.4, peak: 0.14, partials: TIN_PARTIALS });
  const times = randomTimes(10, 0.05, 0.6);
  clicks(s, times, {
    type: 'bandpass',
    hz: 2800,
    q: 2.5,
    peak: times.map((_, i) => 0.35 * Math.pow(0.85, i)),
    decay: 0.03,
  });
  s.send(post, 'slap', 0.35);
}

function lighthouseOn(s: Synth): void {
  click(s, 0, 1500, 0.4);
  thump(s, 0, 300, 200, 0.05, 0.2);
  const o = s.osc('sawtooth', 50 * s.p, 0.05, 1.4);
  s.sweep(o.frequency, 0.05, 50 * s.p, 120 * s.p, 1.0);
  const o2 = s.osc('square', 100 * s.p, 0.05, 1.4);
  s.sweep(o2.frequency, 0.05, 100 * s.p, 240 * s.p, 1.0);
  const o2g = s.gain(0.25);
  const lp = s.filter('lowpass', 900, 1.5);
  const g = s.gain(0);
  s.set(g.gain, 0.05, 0);
  s.lin(g.gain, 0.3, 0.18);
  s.lin(g.gain, 1.0, 0.24);
  s.lin(g.gain, 1.42, 0);
  s.wire(o, lp, g, s.out);
  s.wire(o2, o2g, lp);
  tone(s, { hz: 1760, at: 0.85, dur: 0.6, peak: 0.08, attack: 0.2 });
  chime(s, [96], { at: 0.95, peak: 0.08 });
  clicks(s, randomTimes(6, 0.1, 0.8), { type: 'highpass', hz: 3000, peak: 0.06, decay: 0.01 });
  s.send(s.out, 'hall', 0.2);
}

function weathervaneSpin(s: Synth): void {
  const o = s.osc('triangle', 1300 * s.p, 0, 0.85);
  s.lfo('sine', 40, 60 * s.p, o.frequency, 0, 0.85);
  const bp = s.filter('bandpass', 1500, 3);
  const g = s.gain(0);
  [0, 0.28, 0.56].forEach((at, i) => {
    const hz = 1300 * (1 + i * 0.05) * s.p;
    s.set(o.frequency, at, hz);
    s.lin(o.frequency, at + 0.1, hz * 1.35);
    s.lin(o.frequency, at + 0.2, hz * 0.95);
    s.set(g.gain, at, 0);
    s.lin(g.gain, at + 0.03, 0.3);
    s.set(g.gain, at + 0.16, 0.3);
    s.lin(g.gain, at + 0.23, 0);
  });
  s.wire(o, bp, g, s.out);
  const times: number[] = [];
  for (let t = 0; t < 0.8; t += 0.07) times.push(t);
  clicks(s, times, { type: 'bandpass', hz: 3500, q: 4, peak: 0.1, decay: 0.015 });
  s.send(s.out, 'slap', 0.2);
}

function buoyBell(s: Synth): void {
  bellTone(s, { hz: 880, dur: 2.2, peak: 0.28, partials: BUOY_PARTIALS });
  click(s, 0, 2500, 0.2);
  bellTone(s, { hz: 875, at: 0.55, dur: 1.8, peak: 0.15, partials: BUOY_PARTIALS });
  noiseHit(s, { color: 'pink', dur: 0.8, peak: 0.1, attack: 0.3, type: 'lowpass', hz: 700 });
  s.send(s.out, 'hall', 0.3);
}

export const machinerySfx = {
  bell,
  clank,
  windmillSpin,
  lanternOn,
  ropeSnap,
  bucketFall,
  glassBreak,
  cartRoll,
  crash,
  lighthouseOn,
  weathervaneSpin,
  buoyBell,
} satisfies Partial<Record<SfxId, SfxRecipe>>;
