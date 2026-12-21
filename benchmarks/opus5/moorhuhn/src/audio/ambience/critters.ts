/** Randomly scheduled ambience one-shots (birds, frogs, gulls, owls, chimes, drops…). */
import type { SynthEnv } from '../core/synth';
import { Synth } from '../core/synth';
import { pick, rand } from '../core/util';
import { chime, click, clicks, noiseHit, randomTimes, tone } from '../sfx/kit';
import { machinerySfx } from '../sfx/machinery';
import { magicSfx } from '../sfx/magic';
import { croak, natureSfx } from '../sfx/nature';
import { voiceRecipe } from '../sfx/voices';

export type Critter = (env: SynthEnv, dest: AudioNode, when: number) => void;

/** Creates a positioned, distance-filtered one-shot and seals it after `build`. */
function spawn(
  env: SynthEnv,
  dest: AudioNode,
  when: number,
  level: number,
  lp: number,
  build: (s: Synth) => void,
): void {
  const s = new Synth(env, dest, { t0: when, gain: level * rand(0.7, 1) });
  s.insert(s.filter('lowpass', lp * rand(0.8, 1.1), 0.7), s.panner(rand(-0.85, 0.85)));
  try {
    build(s);
  } catch (err) {
    console.warn('[audio] ambience one-shot failed', err);
    s.abort();
    return;
  }
  s.finish();
}

export const songbird =
  (level: number, lp = 9000): Critter =>
  (env, dest, when) =>
    spawn(env, dest, when, level, lp, (s) => {
      const n = 3 + Math.floor(rand(0, 4));
      const base = rand(2000, 3200);
      const notes: { at: number; dur: number; f0: number; f1: number }[] = [];
      let t = 0;
      for (let i = 0; i < n; i++) {
        const dur = rand(0.05, 0.16);
        const f0 = base * rand(0.75, 1.3);
        notes.push({ at: t, dur, f0, f1: f0 * rand(0.7, 1.4) });
        t += dur + rand(0.03, 0.12);
      }
      const first = notes[0];
      if (!first) return;
      const o = s.osc('sine', first.f0, 0, t + 0.05);
      const g = s.gain(0);
      for (const x of notes) {
        s.set(o.frequency, x.at, x.f0);
        s.exp(o.frequency, x.at + x.dur, x.f1);
        s.set(g.gain, x.at, 0);
        s.lin(g.gain, x.at + 0.01, 0.5);
        s.lin(g.gain, x.at + x.dur * 0.8, 0.35);
        s.lin(g.gain, x.at + x.dur, 0);
      }
      if (Math.random() < 0.4) s.lfo('sine', rand(20, 30), base * 0.04, o.frequency, 0, t + 0.05);
      s.wire(o, g, s.out);
      s.send(s.out, 'hall', 0.15);
    });

export const titCall =
  (level: number): Critter =>
  (env, dest, when) =>
    spawn(env, dest, when, level, 9000, (s) => {
      const pairs = 2 + Math.floor(rand(0, 2));
      const hi = rand(4800, 5400);
      for (let i = 0; i < pairs; i++) {
        const at = i * 0.28;
        tone(s, { hz: hi, at, dur: 0.08, peak: 0.3, attack: 0.008 });
        tone(s, { hz: hi * 0.76, to: hi * 0.68, at: at + 0.1, dur: 0.09, peak: 0.26, attack: 0.008 });
      }
    });

export const curlew =
  (level: number): Critter =>
  (env, dest, when) =>
    spawn(env, dest, when, level, 3500, (s) => {
      const calls = 2 + Math.floor(rand(0, 2));
      for (let i = 0; i < calls; i++) {
        const at = i * 0.55;
        tone(s, { hz: 1400, to: 2400, glide: 0.34, at, dur: 0.38, peak: 0.3, attack: 0.08 });
      }
      s.send(s.out, 'hall', 0.3);
    });

export const frogCall =
  (level: number): Critter =>
  (env, dest, when) =>
    spawn(env, dest, when, level, 2500, (s) => {
      const tune = rand(0.85, 1.2);
      croak(s, 0, tune, 0.7);
      if (Math.random() < 0.5) croak(s, rand(0.2, 0.3), tune * 1.04, 0.6);
    });

export const gullCall =
  (level: number): Critter =>
  (env, dest, when) =>
    spawn(env, dest, when, level, 3500, (s) => {
      voiceRecipe('gull', Math.random() < 0.3 ? 'taunt' : 'call')(s);
    });

export const owlCall =
  (level: number): Critter =>
  (env, dest, when) =>
    spawn(env, dest, when, level, 1500, (s) => voiceRecipe('owl', 'call')(s));

const MAGIC_NOTES = [88, 91, 93, 95, 98, 100] as const;

export const magicChime =
  (level: number): Critter =>
  (env, dest, when) =>
    spawn(env, dest, when, level, 9000, (s) => {
      const n = 2 + Math.floor(rand(0, 2));
      chime(
        s,
        Array.from({ length: n }, () => pick(MAGIC_NOTES)),
        { step: rand(0.1, 0.2), peak: 0.1, dur: 1.2 },
      );
      s.send(s.out, 'hall', 0.6);
    });

export const waterPlop =
  (level: number): Critter =>
  (env, dest, when) =>
    spawn(env, dest, when, level, 5000, (s) => {
      const hz = rand(500, 900);
      tone(s, { hz, to: hz * 2.4, glide: 0.035, dur: 0.06, peak: 0.3 });
      noiseHit(s, { color: 'white', dur: 0.02, peak: 0.1, type: 'bandpass', hz: 2000 });
    });

export const rainDrip =
  (level: number): Critter =>
  (env, dest, when) =>
    spawn(env, dest, when, level, 8000, (s) => {
      click(s, 0, rand(2000, 5000), rand(0.2, 0.5));
      if (Math.random() < 0.4) click(s, rand(0.05, 0.2), rand(2000, 5000), rand(0.1, 0.3));
    });

export const distantThunder =
  (level: number): Critter =>
  (env, dest, when) =>
    spawn(env, dest, when, level, 450, (s) => natureSfx.thunder(s));

export const reedRustle =
  (level: number): Critter =>
  (env, dest, when) =>
    spawn(env, dest, when, level, 7000, (s) => {
      const t = randomTimes(10, 0, 0.6);
      clicks(s, t, {
        type: 'bandpass',
        hz: 3500,
        q: 0.8,
        peak: t.map(() => rand(0.05, 0.15)),
        attack: 0.003,
        decay: 0.03,
      });
      noiseHit(s, { color: 'pink', dur: 0.8, peak: 0.06, attack: 0.2, type: 'bandpass', hz: 2000 });
    });

export const buoyDistant =
  (level: number): Critter =>
  (env, dest, when) =>
    spawn(env, dest, when, level, 3000, (s) => machinerySfx.buoyBell(s));

export const wispTwinkle =
  (level: number): Critter =>
  (env, dest, when) =>
    spawn(env, dest, when, level, 9000, (s) => magicSfx.fireflyBurst(s));
