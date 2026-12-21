/** Mystic / magical environment sounds. */
import type { SfxId } from '../ids';
import type { Synth } from '../core/synth';
import { midiToHz, pick, rand } from '../core/util';
import type { SfxRecipe } from './kit';
import { chime, fm, noiseHit, pluckTone, randomTimes, tone } from './kit';

function wispPop(s: Synth): void {
  tone(s, { hz: 1300, to: 320, glide: 0.1, dur: 0.16, peak: 0.35 });
  fm(s, { hz: 1568, ratio: 2.01, index: 1.2, indexEnd: 0.1, at: 0.02, dur: 0.7, peak: 0.12, attack: 0.01 });
  fm(s, { hz: 2349, ratio: 1.5, index: 0.8, at: 0.05, dur: 0.5, peak: 0.06 });
  noiseHit(s, { color: 'white', dur: 0.3, peak: 0.06, attack: 0.02, type: 'highpass', hz: 6000 });
  s.send(s.out, 'hall', 0.45);
}

const TWINKLE = [88, 91, 93, 95, 98, 100, 103] as const;

function fireflyBurst(s: Synth): void {
  for (const at of randomTimes(14, 0, 0.8)) {
    const hz = midiToHz(pick(TWINKLE));
    const dur = rand(0.1, 0.25);
    const peak = rand(0.05, 0.1);
    tone(s, { hz, at, dur, peak, attack: 0.005 });
    tone(s, { hz: hz * 2, at, dur: dur * 0.5, peak: peak * 0.2 });
  }
  noiseHit(s, { color: 'white', dur: 0.9, peak: 0.04, attack: 0.2, type: 'highpass', hz: 7000 });
  s.send(s.out, 'hall', 0.4);
}

/** Soft detuned pad chord used by several magical sounds. */
function padChord(
  s: Synth,
  midis: readonly number[],
  at: number,
  attack: number,
  hold: number,
  release: number,
  peak: number,
): void {
  const lp = s.filter('lowpass', 1800, 0.7);
  const g = s.gain(0);
  const per = 1 / Math.sqrt(midis.length);
  for (const m of midis) {
    const hz = midiToHz(m) * s.p;
    const a = s.osc('triangle', hz, at, attack + hold + release + 0.1, -7);
    const b = s.osc('sine', hz, at, attack + hold + release + 0.1, 7);
    const ng = s.gain(per * 0.5);
    a.connect(ng);
    b.connect(ng);
    ng.connect(lp);
  }
  s.swell(g.gain, at, peak, attack, hold, release);
  s.wire(lp, g, s.out);
}

function runeGlow(s: Synth): void {
  padChord(s, [52, 59, 64, 67, 71, 78], 0, 0.35, 0.4, 1.0, 0.28);
  chime(s, [88, 95], { at: 0.25, step: 0.2, peak: 0.06, dur: 1 });
  s.send(s.out, 'hall', 0.5);
}

function eclipse(s: Synth): void {
  const o = s.osc('sine', 55 * s.p, 0, 3.3);
  const o2 = s.osc('sawtooth', 55.4 * s.p, 0, 3.3);
  const lp = s.filter('lowpass', 180, 1);
  const g = s.gain(0);
  s.swell(g.gain, 0, 0.45, 1.4, 0.3, 1.4);
  o.connect(g);
  s.wire(o2, lp, g, s.out);
  padChord(s, [76, 77, 83], 0.2, 1.2, 0.5, 1.2, 0.08);
  const n = s.noise('brown', 0, 3.3);
  const nl = s.filter('lowpass', 150, 0.8);
  const ng = s.gain(0);
  s.swell(ng.gain, 0, 0.3, 1.2, 0.5, 1.4);
  s.wire(n, nl, ng, s.out);
  const w = s.noise('white', 0, 1.6);
  const wh = s.filter('highpass', 4000);
  const wg = s.gain(0);
  s.set(wg.gain, 0, 0.0001);
  s.exp(wg.gain, 1.5, 0.06);
  s.lin(wg.gain, 1.58, 0);
  s.wire(w, wh, wg, s.out);
  s.send(s.out, 'hall', 0.45);
}

function chainStation(s: Synth): void {
  tone(s, { hz: 700, to: 1047, glide: 0.04, dur: 0.05, peak: 0.1 });
  fm(s, { hz: 1047, ratio: 3.01, index: 1.1, indexEnd: 0.05, at: 0.03, dur: 0.7, peak: 0.26, attack: 0.003 });
  tone(s, { hz: 2094, at: 0.03, dur: 0.3, peak: 0.06 });
  s.send(s.out, 'hall', 0.25);
}

function secretFound(s: Synth): void {
  [84, 79, 88, 86, 91].forEach((m, i) => pluckTone(s, m, i * 0.09, 0.3, 0.2));
  chime(s, [84, 88, 91, 95], { at: 0.5, step: 0.02, peak: 0.1, dur: 1.2 });
  padChord(s, [60, 64, 67, 71], 0.48, 0.1, 0.5, 0.8, 0.16);
  noiseHit(s, { color: 'white', at: 0.45, dur: 0.8, peak: 0.04, attack: 0.2, type: 'highpass', hz: 7000 });
  s.send(s.out, 'hall', 0.35);
}

export const magicSfx = {
  wispPop,
  fireflyBurst,
  runeGlow,
  eclipse,
  chainStation,
  secretFound,
} satisfies Partial<Record<SfxId, SfxRecipe>>;
