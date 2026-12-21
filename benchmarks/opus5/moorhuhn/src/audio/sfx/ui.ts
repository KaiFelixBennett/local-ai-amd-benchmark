/** Meta progression and UI sounds. */
import type { SfxId } from '../ids';
import type { Synth } from '../core/synth';
import { rand } from '../core/util';
import type { SfxRecipe } from './kit';
import { brass, chime, click, clicks, fm, noiseHit, pluckTone, thump, tone } from './kit';
import { coin } from './combo';

function achievement(s: Synth): void {
  tone(s, { hz: 600, to: 900, dur: 0.06, peak: 0.15 });
  chime(s, [84, 88, 91, 93, 98], { step: 0.06, peak: 0.16, dur: 0.6 });
  brass(s, { midis: [72, 76, 79], at: 0.3, dur: 0.45, peak: 0.2, bright: 2600, attack: 0.03 });
  s.send(s.out, 'hall', 0.3);
}

function levelUp(s: Synth): void {
  [72, 74, 76, 79, 81, 84, 86, 88].forEach((m, i) => pluckTone(s, m, i * 0.045, 0.18, 0.16));
  brass(s, { midis: [72, 76, 79, 84], at: 0.38, dur: 0.6, peak: 0.24, bright: 3000 });
  chime(s, [96, 100], { at: 0.4, step: 0.05, peak: 0.1 });
  noiseHit(s, { color: 'white', at: 0.38, dur: 0.8, peak: 0.08, type: 'highpass', hz: 6000 });
  s.send(s.out, 'hall', 0.3);
}

function record(s: Synth): void {
  brass(s, { midis: [67], dur: 0.12, peak: 0.24, attack: 0.012 });
  brass(s, { midis: [72], at: 0.13, dur: 0.12, peak: 0.24, attack: 0.012 });
  brass(s, { midis: [76], at: 0.26, dur: 0.12, peak: 0.24, attack: 0.012 });
  brass(s, { midis: [79, 76, 72, 84], at: 0.39, dur: 0.9, peak: 0.3, bright: 3200 });
  thump(s, 0.39, 150, 60, 0.3, 0.5);
  noiseHit(s, { color: 'white', at: 0.39, dur: 1.2, peak: 0.1, type: 'highpass', hz: 6000 });
  chime(s, [96, 100, 103], { at: 0.45, step: 0.05, peak: 0.1 });
  s.send(s.out, 'hall', 0.3);
}

function countTick(s: Synth): void {
  tone(s, { hz: 2100, dur: 0.03, peak: 0.2, attack: 0.001 });
  click(s, 0, 5000, 0.1);
}

function rankStamp(s: Synth): void {
  const body = s.gain(1);
  const sh = s.shaper(1.6);
  const post = s.gain(0.85);
  s.wire(body, sh, post, s.out);
  thump(s, 0, 120, 38, 0.35, 0.9, body);
  noiseHit(s, { color: 'pink', dur: 0.16, peak: 0.6, type: 'lowpass', hz: 900, dest: body });
  noiseHit(s, { color: 'white', dur: 0.04, peak: 0.4, type: 'bandpass', hz: 2200, q: 1 });
  clicks(s, [0.09, 0.15], {
    color: 'pink',
    type: 'bandpass',
    hz: 1200,
    q: 2,
    peak: [0.15, 0.08],
    decay: 0.03,
  });
}

function uiHover(s: Synth): void {
  tone(s, { hz: 1250, dur: 0.025, peak: 0.08, attack: 0.001 });
  noiseHit(s, { color: 'white', dur: 0.012, peak: 0.08, attack: 0.0008, type: 'bandpass', hz: 2200, q: 2 });
}

function uiClick(s: Synth): void {
  tone(s, { hz: 950, to: 850, dur: 0.045, peak: 0.22, attack: 0.001 });
  noiseHit(s, { color: 'white', dur: 0.012, peak: 0.25, attack: 0.0005, type: 'bandpass', hz: 3000, q: 1.5 });
  tone(s, { type: 'triangle', hz: 320, dur: 0.04, peak: 0.1, attack: 0.001 });
}

function uiBack(s: Synth): void {
  tone(s, { hz: 900, to: 700, dur: 0.04, peak: 0.18, attack: 0.001 });
  tone(s, { hz: 650, to: 500, at: 0.06, dur: 0.05, peak: 0.16, attack: 0.001 });
  click(s, 0, 2500, 0.15);
}

function uiToggle(s: Synth): void {
  click(s, 0, 3500, 0.3);
  tone(s, { hz: 1500, dur: 0.03, peak: 0.12, attack: 0.001 });
  tone(s, { hz: 2000, at: 0.04, dur: 0.03, peak: 0.1, attack: 0.001 });
  click(s, 0.04, 4200, 0.15);
}

function uiDenied(s: Synth): void {
  const o = s.osc('square', 185 * s.p, 0, 0.2);
  const lp = s.filter('lowpass', 1400, 1);
  const g = s.gain(0);
  s.set(g.gain, 0, 0);
  s.lin(g.gain, 0.005, 0.12);
  s.set(g.gain, 0.075, 0.12);
  s.lin(g.gain, 0.08, 0);
  s.set(g.gain, 0.1, 0);
  s.set(o.frequency, 0.1, 165 * s.p);
  s.lin(g.gain, 0.105, 0.12);
  s.set(g.gain, 0.175, 0.12);
  s.lin(g.gain, 0.18, 0);
  s.wire(o, lp, g, s.out);
}

function purchase(s: Synth): void {
  clicks(s, [0, 0.035], { type: 'bandpass', hz: 2500, q: 3, peak: [0.4, 0.35], decay: 0.02 });
  thump(s, 0.035, 300, 150, 0.05, 0.2);
  fm(s, { hz: 2637, ratio: 1.5, index: 1.5, at: 0.08, dur: 0.9, peak: 0.2 });
  fm(s, { hz: 3951, ratio: 1.41, index: 1, at: 0.08, dur: 0.6, peak: 0.1 });
  for (let i = 0; i < 5; i++) coin(s, 0.12 + i * 0.05, rand(2300, 3100), 0.08);
  s.send(s.out, 'hall', 0.2);
}

export const uiSfx = {
  achievement,
  levelUp,
  record,
  countTick,
  rankStamp,
  uiHover,
  uiClick,
  uiBack,
  uiToggle,
  uiDenied,
  purchase,
} satisfies Partial<Record<SfxId, SfxRecipe>>;
