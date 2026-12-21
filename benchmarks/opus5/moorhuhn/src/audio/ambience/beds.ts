/**
 * Continuous ambience beds built from looping noise buffers / oscillators, modulated
 * by randomly timed gain & filter ramps (no periodic LFO pumping, no loop seams).
 */
import type { NoiseColor } from '../core/resources';
import type { SynthEnv } from '../core/synth';
import { Synth } from '../core/synth';
import { rand } from '../core/util';

export interface Bed {
  readonly synth: Synth;
  update(now: number): void;
}

export type BedFactory = (env: SynthEnv, dest: AudioNode, t0: number) => Bed;

export interface GustSpec {
  readonly min: number;
  readonly max: number;
  readonly gap: readonly [number, number];
  readonly tau: readonly [number, number];
  /** Frequency range of the first filter, following the gust strength. */
  readonly sweep?: readonly [number, number];
}

export interface NoiseBedSpec {
  readonly color: NoiseColor;
  readonly filters: readonly (readonly [BiquadFilterType, number, number])[];
  readonly level: number;
  readonly stereo?: boolean;
  readonly rate?: number;
  readonly gust?: GustSpec;
}

export function noiseBed(spec: NoiseBedSpec): BedFactory {
  return (env, dest, t0) => {
    const s = new Synth(env, dest, { t0 });
    const gust = spec.gust;
    const amp = s.gain(gust ? spec.level * (gust.min + gust.max) * 0.5 : spec.level);
    const pans = spec.stereo === false ? [0] : [-0.65, 0.65];
    const sweepFilters: BiquadFilterNode[] = [];
    for (const pan of pans) {
      const src = s.noise(spec.color, 0, Number.POSITIVE_INFINITY, spec.rate ?? 1);
      const fs = spec.filters.map(([type, hz, q]) => s.filter(type, hz * rand(0.95, 1.05), q));
      if (fs[0]) sweepFilters.push(fs[0]);
      const chain: AudioNode[] = [src, ...fs];
      if (pans.length > 1) chain.push(s.panner(pan));
      chain.push(amp);
      s.wire(...chain);
    }
    amp.connect(s.out);
    s.finish();
    let next = t0;
    return {
      synth: s,
      update(now: number): void {
        if (!gust || now < next - 0.5) return;
        const at = Math.max(now, next);
        const k = rand(gust.min, gust.max);
        const tau = rand(gust.tau[0], gust.tau[1]);
        amp.gain.setTargetAtTime(spec.level * k, at, tau);
        if (gust.sweep) {
          const rel = (k - gust.min) / Math.max(0.001, gust.max - gust.min);
          const hz = gust.sweep[0] + (gust.sweep[1] - gust.sweep[0]) * rel;
          for (const f of sweepFilters) f.frequency.setTargetAtTime(hz * rand(0.9, 1.1), at, tau * 1.2);
        }
        next = at + rand(gust.gap[0], gust.gap[1]);
      },
    };
  };
}

/** Sea waves: slow swells with a noisy crash at the peak and a receding wash. */
export function wavesBed(level: number): BedFactory {
  return (env, dest, t0) => {
    const s = new Synth(env, dest, { t0 });
    const swell = s.gain(level * 0.2);
    const lps: BiquadFilterNode[] = [];
    for (const pan of [-0.6, 0.6]) {
      const b = s.noise('brown', 0, Number.POSITIVE_INFINITY);
      const p = s.noise('pink', 0, Number.POSITIVE_INFINITY);
      const pg = s.gain(0.35);
      const lp = s.filter('lowpass', 400, 0.6);
      lps.push(lp);
      const pn = s.panner(pan);
      b.connect(lp);
      s.wire(p, pg, lp);
      s.wire(lp, pn, swell);
    }
    const w = s.noise('white', 0, Number.POSITIVE_INFINITY);
    const hp = s.filter('highpass', 1200, 0.5);
    const lp2 = s.filter('lowpass', 6000, 0.5);
    const crash = s.gain(0);
    s.wire(w, hp, lp2, crash, s.out);
    swell.connect(s.out);
    s.finish();
    let next = t0 + rand(0.2, 1.5);
    return {
      synth: s,
      update(now: number): void {
        if (now < next - 0.6) return;
        const at = Math.max(now, next);
        const rise = rand(1.4, 2.4);
        const peak = rand(0.7, 1);
        swell.gain.setTargetAtTime(level * peak, at, rise / 2.5);
        for (const lp of lps) lp.frequency.setTargetAtTime(1800 * peak, at + rise * 0.5, 0.4);
        const c = at + rise;
        crash.gain.setTargetAtTime(level * 0.3 * peak, c, 0.08);
        crash.gain.setTargetAtTime(0, c + 0.25, 0.7);
        swell.gain.setTargetAtTime(level * 0.22, c + 0.4, 1.3);
        for (const lp of lps) lp.frequency.setTargetAtTime(380, c + 0.4, 1.2);
        next = c + rand(2.8, 5.5);
      },
    };
  };
}

/** Crickets: high carriers gated by a fast pulse and a slower chirp rhythm. */
export function cricketsBed(level: number, count = 2): BedFactory {
  return (env, dest, t0) => {
    const s = new Synth(env, dest, { t0 });
    const master = s.gain(level);
    for (let i = 0; i < count; i++) {
      const carrier = s.osc('sine', rand(4100, 4900), 0, Number.POSITIVE_INFINITY);
      const am = s.gain(0.5);
      s.lfo('square', rand(26, 34), 0.5, am.gain, 0, Number.POSITIVE_INFINITY);
      const chirp = s.gain(0.5);
      const rhythm = s.osc('square', rand(1.6, 2.6), 0, Number.POSITIVE_INFINITY);
      const smooth = s.filter('lowpass', 30, 0.7);
      const depth = s.gain(0.5);
      s.wire(rhythm, smooth, depth);
      depth.connect(chirp.gain);
      const pan = s.panner(rand(-0.7, 0.7));
      const vol = s.gain(1 / count);
      s.wire(carrier, am, chirp, pan, vol, master);
    }
    master.connect(s.out);
    s.finish();
    let next = t0 + rand(3, 8);
    return {
      synth: s,
      update(now: number): void {
        if (now < next - 0.5) return;
        const at = Math.max(now, next);
        master.gain.setTargetAtTime(level * rand(0.45, 1), at, 1.5);
        next = at + rand(3, 8);
      },
    };
  };
}
