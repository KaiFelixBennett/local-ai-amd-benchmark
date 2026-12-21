/** Target hit feedback: feather pops, armour clangs, poofs and flaps. */
import type { SfxId } from '../ids';
import type { Synth } from '../core/synth';
import { rand } from '../core/util';
import type { SfxRecipe } from './kit';
import { TIN_PARTIALS, bellTone, chime, click, clicks, noiseHit, thump, tone } from './kit';

const HIT_TUNE = [1, 1.09, 0.92] as const;

function hit(s: Synth): void {
  const k = HIT_TUNE[((Math.floor(s.variant) % 3) + 3) % 3];
  tone(s, { hz: 560 * k, to: 170 * k, glide: 0.08, dur: 0.14, peak: 0.55, attack: 0.002 });
  tone(s, { type: 'triangle', hz: 280 * k, to: 110 * k, glide: 0.06, dur: 0.1, peak: 0.22 });
  noiseHit(s, {
    color: 'pink',
    dur: 0.2,
    peak: 0.5,
    attack: 0.006,
    type: 'lowpass',
    hz: 2400,
    to: 500,
    glide: 0.18,
    q: 0.9,
  });
  click(s, 0, 5000, 0.18);
  s.send(s.out, 'slap', 0.15);
}

function hitPerfect(s: Synth): void {
  tone(s, { hz: 900, to: 260, glide: 0.07, dur: 0.13, peak: 0.5 });
  noiseHit(s, {
    color: 'pink',
    dur: 0.18,
    peak: 0.4,
    attack: 0.004,
    type: 'lowpass',
    hz: 4000,
    to: 700,
    q: 0.9,
  });
  click(s, 0, 6000, 0.2);
  chime(s, [88, 95, 100], { at: 0.04, step: 0.045, peak: 0.16, dur: 0.5 });
  noiseHit(s, { color: 'white', at: 0.04, dur: 0.35, peak: 0.05, attack: 0.05, type: 'highpass', hz: 7000 });
  s.send(s.out, 'hall', 0.18);
}

function hitArmor(s: Synth): void {
  bellTone(s, { hz: 640, dur: 0.45, peak: 0.32, partials: TIN_PARTIALS });
  click(s, 0, 3500, 0.5);
  thump(s, 0, 300, 180, 0.08, 0.35);
  noiseHit(s, { color: 'white', dur: 0.06, peak: 0.22, type: 'bandpass', hz: 2400, q: 3 });
  s.send(s.out, 'slap', 0.3);
}

function armorBreak(s: Synth): void {
  bellTone(s, { hz: 470, dur: 0.9, peak: 0.26, partials: TIN_PARTIALS });
  click(s, 0, 3000, 0.4);
  thump(s, 0, 220, 70, 0.15, 0.38);
  noiseHit(s, { color: 'white', dur: 0.35, peak: 0.26, type: 'lowpass', hz: 6000, to: 900, q: 1 });
  for (let i = 0; i < 9; i++) {
    const at = 0.06 + i * 0.045 + rand(0, 0.03);
    tone(s, { hz: rand(2500, 6000), at, dur: 0.08, peak: rand(0.04, 0.08), attack: 0.001 });
  }
  clicks(s, [0.18, 0.29, 0.37, 0.43, 0.48], {
    type: 'bandpass',
    hz: 3200,
    q: 6,
    peak: [0.35, 0.28, 0.2, 0.15, 0.1],
    decay: 0.03,
  });
  s.send(s.out, 'slap', 0.35);
}

function featherPoof(s: Synth): void {
  noiseHit(s, {
    color: 'pink',
    dur: 0.4,
    peak: 0.55,
    attack: 0.02,
    type: 'bandpass',
    hz: 1300,
    to: 450,
    q: 0.8,
  });
  noiseHit(s, { color: 'white', dur: 0.25, peak: 0.08, attack: 0.03, type: 'highpass', hz: 3500 });
  clicks(s, [0.05, 0.1, 0.16, 0.23], {
    color: 'pink',
    type: 'lowpass',
    hz: 1500,
    peak: [0.14, 0.11, 0.08, 0.05],
    attack: 0.006,
    decay: 0.04,
  });
  tone(s, { hz: 380, to: 220, dur: 0.12, peak: 0.12, attack: 0.005 });
}

function fleeFlap(s: Synth): void {
  const times: number[] = [];
  const peaks: number[] = [];
  let t = 0;
  let gap = 0.055;
  for (let i = 0; i < 9; i++) {
    times.push(t + rand(-0.006, 0.006));
    peaks.push(0.5 * Math.pow(0.84, i));
    t += gap;
    gap *= 1.07;
  }
  const res = clicks(s, times, {
    color: 'pink',
    type: 'lowpass',
    hz: 1400,
    q: 0.8,
    peak: peaks,
    attack: 0.009,
    decay: 0.045,
  });
  if (res) s.sweep(res.filt.frequency, 0, 1500 * s.p, 650 * s.p, t);
  noiseHit(s, {
    color: 'pink',
    dur: 0.6,
    peak: 0.12,
    attack: 0.05,
    type: 'bandpass',
    hz: 600,
    to: 300,
    q: 0.7,
  });
  noiseHit(s, { color: 'white', dur: 0.5, peak: 0.035, attack: 0.1, type: 'bandpass', hz: 2500, q: 1 });
}

export const hitSfx = { hit, hitPerfect, hitArmor, armorBreak, featherPoof, fleeFlap } satisfies Partial<
  Record<SfxId, SfxRecipe>
>;
