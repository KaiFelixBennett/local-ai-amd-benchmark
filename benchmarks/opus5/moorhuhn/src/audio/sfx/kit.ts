/**
 * Reusable synthesis building blocks for sfx recipes. All frequencies passed in
 * are "natural" and get multiplied by the synth pitch (s.p) here.
 */
import type { NoiseColor } from '../core/resources';
import type { Synth } from '../core/synth';
import { midiToHz, rand } from '../core/util';

export type SfxRecipe = (s: Synth) => void;

export interface ToneSpec {
  type?: OscillatorType;
  hz: number;
  to?: number;
  glide?: number;
  at?: number;
  dur: number;
  peak: number;
  attack?: number;
  detune?: number;
  dest?: AudioNode;
}

export function tone(s: Synth, o: ToneSpec): { osc: OscillatorNode; amp: GainNode } {
  const at = o.at ?? 0;
  const attack = o.attack ?? 0.003;
  const osc = s.osc(o.type ?? 'sine', o.hz * s.p, at, o.dur + 0.02, o.detune ?? 0);
  if (o.to !== undefined) s.sweep(osc.frequency, at, o.hz * s.p, o.to * s.p, o.glide ?? o.dur);
  const amp = s.gain(0);
  s.perc(amp.gain, at, o.peak, attack, Math.max(0.01, o.dur - attack));
  s.wire(osc, amp, o.dest ?? s.out);
  return { osc, amp };
}

export interface NoiseSpec {
  color?: NoiseColor;
  at?: number;
  dur: number;
  peak: number;
  attack?: number;
  type?: BiquadFilterType;
  hz: number;
  to?: number;
  glide?: number;
  q?: number;
  rate?: number;
  dest?: AudioNode;
}

export function noiseHit(
  s: Synth,
  o: NoiseSpec,
): { src: AudioBufferSourceNode; filt: BiquadFilterNode; amp: GainNode } {
  const at = o.at ?? 0;
  const attack = o.attack ?? 0.002;
  const src = s.noise(o.color ?? 'white', at, o.dur + 0.02, o.rate ?? 1);
  const filt = s.filter(o.type ?? 'bandpass', o.hz * s.p, o.q ?? 0.9);
  if (o.to !== undefined)
    s.sweep(filt.frequency, at, o.hz * s.p, Math.min(20000, o.to * s.p), o.glide ?? o.dur);
  const amp = s.gain(0);
  s.perc(amp.gain, at, o.peak, attack, Math.max(0.005, o.dur - attack));
  s.wire(src, filt, amp, o.dest ?? s.out);
  return { src, filt, amp };
}

export function click(s: Synth, at: number, hz: number, peak: number, dest?: AudioNode): void {
  noiseHit(s, {
    color: 'white',
    at,
    dur: 0.012,
    peak,
    attack: 0.0005,
    type: 'bandpass',
    hz,
    q: 1.2,
    dest: dest ?? s.out,
  });
}

export function thump(
  s: Synth,
  at: number,
  from: number,
  to: number,
  dur: number,
  peak: number,
  dest?: AudioNode,
): void {
  tone(s, {
    hz: from,
    to,
    glide: Math.min(dur, Math.max(0.03, dur * 0.4)),
    at,
    dur,
    peak,
    attack: 0.001,
    dest: dest ?? s.out,
  });
}

export function woodTick(s: Synth, at: number, hz: number, peak: number, dest?: AudioNode): void {
  tone(s, { hz, at, dur: 0.04, peak, attack: 0.0008, dest: dest ?? s.out });
  click(s, at, hz * 1.6, peak * 0.7, dest);
}

export interface FmSpec {
  hz: number;
  ratio: number;
  index: number;
  indexEnd?: number;
  at?: number;
  dur: number;
  peak: number;
  attack?: number;
  type?: OscillatorType;
  dest?: AudioNode;
}

/** Two-operator FM tone; index is modulation depth relative to carrier frequency. */
export function fm(s: Synth, o: FmSpec): void {
  const at = o.at ?? 0;
  const hz = o.hz * s.p;
  const car = s.osc(o.type ?? 'sine', hz, at, o.dur + 0.02);
  const mod = s.osc('sine', hz * o.ratio, at, o.dur + 0.02);
  const depth = s.gain(0);
  s.set(depth.gain, at, o.index * hz);
  s.exp(depth.gain, at + o.dur, Math.max(0.001, (o.indexEnd ?? o.index * 0.1) * hz));
  mod.connect(depth);
  depth.connect(car.frequency);
  const amp = s.gain(0);
  s.perc(amp.gain, at, o.peak, o.attack ?? 0.002, Math.max(0.01, o.dur - (o.attack ?? 0.002)));
  s.wire(car, amp, o.dest ?? s.out);
}

/** [frequency ratio, amplitude, decay multiplier] */
export type Partial3 = readonly [number, number, number];

export const BELL_PARTIALS: readonly Partial3[] = [
  [0.5, 0.45, 1.0],
  [1, 1, 0.8],
  [1.183, 0.55, 0.6],
  [1.506, 0.4, 0.45],
  [2.0, 0.45, 0.4],
  [2.514, 0.28, 0.3],
  [3.011, 0.2, 0.22],
  [4.166, 0.12, 0.14],
];

export const TIN_PARTIALS: readonly Partial3[] = [
  [1, 1, 1],
  [1.47, 0.7, 0.75],
  [2.09, 0.55, 0.55],
  [2.56, 0.45, 0.45],
  [3.37, 0.3, 0.3],
  [4.53, 0.2, 0.2],
];

export const BUOY_PARTIALS: readonly Partial3[] = [
  [0.5, 0.2, 0.9],
  [1, 1, 1],
  [2.0, 0.35, 0.6],
  [2.76, 0.35, 0.45],
  [5.4, 0.12, 0.2],
];

export interface BellSpec {
  hz: number;
  at?: number;
  dur: number;
  peak: number;
  partials: readonly Partial3[];
  dest?: AudioNode;
}

export function bellTone(s: Synth, o: BellSpec): void {
  const at = o.at ?? 0;
  let sum = 0;
  for (const [, a] of o.partials) sum += a;
  const norm = o.peak / Math.max(1, sum * 0.55);
  for (const [ratio, amp, decay] of o.partials) {
    const hz = o.hz * ratio * s.p;
    if (hz > 18000) continue;
    const osc = s.osc('sine', hz, at, o.dur * decay + 0.02);
    const g = s.gain(0);
    s.perc(g.gain, at, amp * norm, 0.0015, o.dur * decay);
    s.wire(osc, g, o.dest ?? s.out);
  }
}

export interface ChimeSpec {
  at?: number;
  step?: number;
  peak: number;
  dur?: number;
  dest?: AudioNode;
}

/** Glockenspiel-like sparkle notes (sine + inharmonic overtone). */
export function chime(s: Synth, midis: readonly number[], o: ChimeSpec): void {
  const at0 = o.at ?? 0;
  const step = o.step ?? 0.06;
  const dur = o.dur ?? 0.5;
  midis.forEach((m, i) => {
    const at = at0 + i * step;
    const hz = midiToHz(m);
    tone(s, { hz, at, dur, peak: o.peak, attack: 0.002, dest: o.dest ?? s.out });
    if (hz * 2.76 < 16000)
      tone(s, {
        hz: hz * 2.76,
        at,
        dur: dur * 0.3,
        peak: o.peak * 0.28,
        attack: 0.001,
        dest: o.dest ?? s.out,
      });
  });
}

export function pluckTone(
  s: Synth,
  midi: number,
  at: number,
  dur: number,
  peak: number,
  dest?: AudioNode,
): void {
  const hz = midiToHz(midi);
  tone(s, { type: 'triangle', hz, at, dur, peak, attack: 0.002, dest: dest ?? s.out });
  tone(s, {
    type: 'sine',
    hz: hz * 2,
    at,
    dur: dur * 0.5,
    peak: peak * 0.3,
    attack: 0.001,
    dest: dest ?? s.out,
  });
}

export interface ClickSpec {
  color?: NoiseColor;
  type?: BiquadFilterType;
  hz: number;
  q?: number;
  peak: number | readonly number[];
  attack?: number;
  decay: number;
  dest?: AudioNode;
}

/** Many short noise impulses through one filter + one gain (cheap rattles, flaps, crackles). */
export function clicks(
  s: Synth,
  times: readonly number[],
  o: ClickSpec,
): { filt: BiquadFilterNode; amp: GainNode } | null {
  if (times.length === 0) return null;
  const sorted = [...times].sort((a, b) => a - b);
  const first = sorted[0] as number;
  const last = sorted[sorted.length - 1] as number;
  const attack = o.attack ?? 0.001;
  const src = s.noise(o.color ?? 'white', first, last - first + attack + o.decay + 0.03);
  const filt = s.filter(o.type ?? 'bandpass', o.hz * s.p, o.q ?? 1);
  const amp = s.gain(0);
  sorted.forEach((t, i) => {
    const next = sorted[i + 1];
    const room = next === undefined ? o.decay : Math.max(0.004, (next - t) * 0.95 - attack);
    const pk = typeof o.peak === 'number' ? o.peak : (o.peak[i] ?? o.peak[o.peak.length - 1] ?? 0.2);
    s.perc(amp.gain, t, pk, attack, Math.min(o.decay, room));
  });
  s.wire(src, filt, amp, o.dest ?? s.out);
  return { filt, amp };
}

export function randomTimes(count: number, from: number, to: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push(rand(from, to));
  return out.sort((a, b) => a - b);
}

export interface BrassSpec {
  midis: readonly number[];
  at?: number;
  dur: number;
  peak: number;
  attack?: number;
  bright?: number;
  dest?: AudioNode;
}

/** Warm brass section stab: detuned saws through an opening lowpass. */
export function brass(s: Synth, o: BrassSpec): void {
  const at = o.at ?? 0;
  const attack = o.attack ?? 0.025;
  const bright = o.bright ?? 2400;
  const filt = s.filter('lowpass', 300, 1.2);
  const amp = s.gain(0);
  const perNote = 1 / Math.sqrt(o.midis.length);
  for (const m of o.midis) {
    const hz = midiToHz(m) * s.p;
    const a = s.osc('sawtooth', hz, at, o.dur + 0.25, -7);
    const b = s.osc('sawtooth', hz, at, o.dur + 0.25, 7);
    const g = s.gain(perNote * 0.5);
    a.connect(g);
    b.connect(g);
    g.connect(filt);
  }
  s.set(filt.frequency, at, 250);
  s.exp(filt.frequency, at + attack * 2, bright);
  s.exp(filt.frequency, at + o.dur + 0.2, Math.max(300, bright * 0.35));
  s.swell(amp.gain, at, o.peak, attack, Math.max(0, o.dur - attack), 0.16);
  s.wire(filt, amp, o.dest ?? s.out);
}

export interface WhistleSpec {
  at?: number;
  points: readonly (readonly [number, number])[];
  dur: number;
  peak: number;
  breath?: number;
  dest?: AudioNode;
}

export function whistle(s: Synth, o: WhistleSpec): void {
  const at = o.at ?? 0;
  const first = o.points[0];
  if (!first) return;
  const osc = s.osc('sine', first[1] * s.p, at, o.dur + 0.02);
  const bp = o.breath ? s.filter('bandpass', first[1] * s.p, 6) : null;
  for (const [t, hz] of o.points) {
    s.lin(osc.frequency, at + t, hz * s.p);
    if (bp) s.lin(bp.frequency, at + t, hz * s.p);
  }
  const amp = s.gain(0);
  s.swell(amp.gain, at, o.peak, 0.03, Math.max(0, o.dur - 0.1), 0.08);
  s.wire(osc, amp, o.dest ?? s.out);
  if (bp && o.breath) {
    const n = s.noise('white', at, o.dur + 0.02);
    const bg = s.gain(o.breath / Math.max(0.001, o.peak));
    s.wire(n, bp, bg, amp);
  }
}

export interface SqueakSpec {
  at?: number;
  from: number;
  mid: number;
  to: number;
  dur: number;
  peak: number;
  dest?: AudioNode;
}

/** Rubbery squeak: sine with fast wobble and a rise-fall contour. */
export function squeak(s: Synth, o: SqueakSpec): void {
  const at = o.at ?? 0;
  const osc = s.osc('sine', o.from * s.p, at, o.dur + 0.02);
  s.lin(osc.frequency, at + o.dur * 0.4, o.mid * s.p);
  s.lin(osc.frequency, at + o.dur, o.to * s.p);
  s.lfo('sine', 31, 70 * s.p, osc.frequency, at, o.dur + 0.02);
  const amp = s.gain(0);
  s.perc(amp.gain, at, o.peak, 0.012, o.dur);
  s.wire(osc, amp, o.dest ?? s.out);
}

/** Feedback echo from `input` into s.out; keeps the group alive for the tail. */
export function echo(
  s: Synth,
  input: AudioNode,
  time: number,
  feedback: number,
  wet: number,
  tail: number,
): void {
  const d = s.delay(time);
  const lp = s.filter('lowpass', 2500, 0.5);
  const fb = s.gain(feedback);
  const w = s.gain(wet);
  s.wire(input, d, lp, fb, d);
  s.wire(lp, w, s.out);
  s.hold(tail);
}
