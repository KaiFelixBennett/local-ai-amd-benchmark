/** Shotgun sounds: shot, dry fire and the reload cycle. */
import type { SfxId } from '../ids';
import type { Synth } from '../core/synth';
import type { SfxRecipe } from './kit';
import { click, clicks, noiseHit, thump, tone } from './kit';

const SHOT_THUMP = [150, 126, 168] as const;
const SHOT_SWEEP = [5200, 3800, 6800] as const;
const SHOT_RATTLE = [0.068, 0.078, 0.088] as const;

function shot(s: Synth): void {
  const v = ((Math.floor(s.variant) % 3) + 3) % 3;
  const body = s.gain(1);
  const shaper = s.shaper(2.0);
  const post = s.gain(0.6);
  s.wire(body, shaper, post, s.out);
  s.send(post, 'slap', 0.6);
  s.send(post, 'hall', 0.1);

  // transient click
  noiseHit(s, {
    color: 'white',
    dur: 0.009,
    peak: 0.45,
    attack: 0.0004,
    type: 'highpass',
    hz: 2500,
    dest: body,
  });
  // blast through a resonant lowpass sweep
  noiseHit(s, {
    color: 'white',
    dur: 0.22,
    peak: 0.75,
    attack: 0.001,
    type: 'lowpass',
    hz: SHOT_SWEEP[v],
    to: 260,
    glide: 0.17,
    q: 3.2,
    dest: body,
  });
  // mid crunch
  noiseHit(s, {
    color: 'pink',
    dur: 0.12,
    peak: 0.45,
    attack: 0.001,
    type: 'bandpass',
    hz: 950,
    to: 380,
    q: 1.1,
    dest: body,
  });
  // low thump with fast pitch drop
  tone(s, { hz: SHOT_THUMP[v], to: 40, glide: 0.11, dur: 0.3, peak: 0.85, attack: 0.001, dest: body });
  tone(s, {
    type: 'triangle',
    hz: SHOT_THUMP[v] * 0.66,
    to: 36,
    glide: 0.08,
    dur: 0.18,
    peak: 0.25,
    attack: 0.001,
    dest: body,
  });

  // mechanical rattle
  const r = SHOT_RATTLE[v];
  clicks(s, [r, r + 0.017, r + 0.035], {
    type: 'bandpass',
    hz: 2700,
    q: 4,
    peak: [0.3, 0.18, 0.22],
    decay: 0.02,
  });
  clicks(s, [r + 0.006], { color: 'pink', type: 'bandpass', hz: 900, q: 2, peak: 0.2, decay: 0.03 });
}

function shotEmpty(s: Synth): void {
  click(s, 0, 3300, 0.6);
  tone(s, { type: 'square', hz: 1900, dur: 0.014, peak: 0.05 });
  noiseHit(s, { color: 'pink', at: 0.002, dur: 0.02, peak: 0.25, type: 'bandpass', hz: 1200, q: 2 });
  click(s, 0.075, 1900, 0.5);
  noiseHit(s, { color: 'white', at: 0.075, dur: 0.03, peak: 0.2, type: 'bandpass', hz: 850, q: 2 });
}

function reloadStart(s: Synth): void {
  thump(s, 0, 240, 150, 0.06, 0.35);
  noiseHit(s, { color: 'pink', dur: 0.05, peak: 0.35, type: 'lowpass', hz: 900 });
  noiseHit(s, {
    color: 'white',
    at: 0.03,
    dur: 0.14,
    peak: 0.12,
    attack: 0.05,
    type: 'bandpass',
    hz: 1400,
    to: 2400,
    q: 1.5,
  });
  clicks(s, [0.06, 0.082, 0.102, 0.12, 0.137, 0.152], {
    type: 'bandpass',
    hz: 2300,
    q: 5,
    peak: [0.45, 0.4, 0.36, 0.32, 0.28, 0.4],
    decay: 0.012,
  });
  s.send(s.out, 'slap', 0.2);
}

function shellInsert(s: Synth): void {
  noiseHit(s, {
    color: 'white',
    dur: 0.045,
    peak: 0.16,
    attack: 0.012,
    type: 'bandpass',
    hz: 2600,
    to: 1700,
    q: 2,
  });
  click(s, 0.045, 4200, 0.4);
  tone(s, { type: 'triangle', hz: 1850, at: 0.045, dur: 0.03, peak: 0.08 });
  noiseHit(s, {
    color: 'pink',
    at: 0.047,
    dur: 0.035,
    peak: 0.35,
    attack: 0.001,
    type: 'bandpass',
    hz: 850,
    q: 2.5,
  });
}

function reloadEnd(s: Synth): void {
  [0, 0.14].forEach((at, i) => {
    const k = i === 0 ? 0.75 : 1;
    noiseHit(s, {
      color: 'white',
      at,
      dur: 0.06,
      peak: 0.16 * k,
      attack: 0.02,
      type: 'bandpass',
      hz: 1200,
      to: 1900,
      q: 1.4,
    });
    click(s, at + 0.045, 2800, 0.55 * k);
    thump(s, at + 0.045, 210, 115, 0.07, 0.45 * k);
    noiseHit(s, { color: 'pink', at: at + 0.045, dur: 0.05, peak: 0.4 * k, type: 'lowpass', hz: 750 });
  });
  s.send(s.out, 'slap', 0.25);
}

export const weaponSfx = { shot, shotEmpty, reloadStart, shellInsert, reloadEnd } satisfies Partial<
  Record<SfxId, SfxRecipe>
>;
