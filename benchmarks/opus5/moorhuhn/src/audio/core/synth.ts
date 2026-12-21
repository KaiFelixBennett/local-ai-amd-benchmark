/**
 * Synth: a tiny builder for one sound instance. Recipes create nodes through it,
 * schedule automation with times relative to the start time and connect to `out`.
 * All nodes are tracked and disconnected after the last source has ended.
 * Works with any BaseAudioContext so recipes can render offline.
 */
import type { NoiseBank, NoiseColor } from './resources';
import { softClipCurve } from './resources';
import { releaseWhenDone, safeStop } from './tracker';

export interface SynthEnv {
  readonly ctx: BaseAudioContext;
  readonly noise: NoiseBank;
  /** Send input of the short outdoor reverb (null = no reverb). */
  readonly slap: AudioNode | null;
  /** Send input of the long reverb (null = no reverb). */
  readonly hall: AudioNode | null;
}

export interface SynthOptions {
  /** Absolute context start time. */
  readonly t0: number;
  readonly pitch?: number;
  readonly variant?: number;
  readonly gain?: number;
}

const MIN = 0.0001;

export class Synth {
  readonly ctx: BaseAudioContext;
  readonly env: SynthEnv;
  readonly t0: number;
  /** Pitch multiplier – recipes multiply their frequencies by it. */
  readonly p: number;
  readonly variant: number;
  readonly out: GainNode;
  private readonly dest: AudioNode;
  private readonly nodes: AudioNode[] = [];
  private readonly sources: AudioScheduledSourceNode[] = [];
  private lastEnd: number;
  private forceRelease: (() => void) | null = null;
  private finished = false;

  constructor(env: SynthEnv, dest: AudioNode, opts: SynthOptions) {
    this.env = env;
    this.ctx = env.ctx;
    this.t0 = opts.t0;
    this.p = opts.pitch ?? 1;
    this.variant = opts.variant ?? 0;
    this.dest = dest;
    this.lastEnd = opts.t0;
    this.out = this.ctx.createGain();
    this.out.gain.value = opts.gain ?? 1;
    this.nodes.push(this.out);
    this.out.connect(dest);
  }

  /** Absolute end time of the latest scheduled source. */
  get endTime(): number {
    return this.lastEnd;
  }

  T(at: number): number {
    return this.t0 + Math.max(0, at);
  }

  private track<N extends AudioNode>(node: N): N {
    this.nodes.push(node);
    return node;
  }

  private addSource(src: AudioScheduledSourceNode, at: number, dur: number): void {
    const start = this.T(at);
    src.start(start);
    if (Number.isFinite(dur)) {
      const end = start + Math.max(0.005, dur);
      src.stop(end);
      if (end > this.lastEnd) this.lastEnd = end;
    } else {
      this.lastEnd = Number.POSITIVE_INFINITY;
    }
    this.sources.push(src);
  }

  osc(type: OscillatorType, hz: number, at: number, dur: number, detune = 0): OscillatorNode {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(0.01, hz), this.T(at));
    if (detune !== 0) o.detune.value = detune;
    this.addSource(o, at, dur);
    return o;
  }

  /** Looping noise source starting at a random offset of the shared buffer. */
  noise(color: NoiseColor, at: number, dur: number, rate = 1): AudioBufferSourceNode {
    const src = this.ctx.createBufferSource();
    const buf = this.env.noise[color];
    src.buffer = buf;
    src.loop = true;
    src.playbackRate.value = Math.max(0.05, rate);
    const offset = Math.random() * (buf.duration - 0.1);
    const start = this.T(at);
    src.start(start, offset);
    if (Number.isFinite(dur)) {
      const end = start + Math.max(0.005, dur);
      src.stop(end);
      if (end > this.lastEnd) this.lastEnd = end;
    } else {
      this.lastEnd = Number.POSITIVE_INFINITY;
    }
    this.sources.push(src);
    return src;
  }

  buffer(
    buf: AudioBuffer,
    at: number,
    rate = 1,
    dur = buf.duration / Math.max(0.05, rate),
  ): AudioBufferSourceNode {
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.max(0.05, rate);
    this.addSource(src, at, dur);
    return src;
  }

  /** A silent source that keeps the group alive (for delay/feedback tails). */
  hold(until: number): void {
    const c = this.ctx.createConstantSource();
    c.offset.value = 0;
    c.connect(this.out);
    this.addSource(c, 0, until);
  }

  gain(value = 1): GainNode {
    const g = this.track(this.ctx.createGain());
    g.gain.value = value;
    return g;
  }

  filter(type: BiquadFilterType, hz: number, q = 0.707, db = 0): BiquadFilterNode {
    const f = this.track(this.ctx.createBiquadFilter());
    f.type = type;
    f.frequency.value = Math.min(20000, Math.max(10, hz));
    f.Q.value = q;
    if (db !== 0) f.gain.value = db;
    return f;
  }

  shaper(drive: number): WaveShaperNode {
    const w = this.track(this.ctx.createWaveShaper());
    w.curve = softClipCurve(drive);
    w.oversample = '2x';
    return w;
  }

  panner(pan: number): StereoPannerNode {
    const p = this.track(this.ctx.createStereoPanner());
    p.pan.value = Math.max(-1, Math.min(1, pan));
    return p;
  }

  delay(seconds: number, max = 1): DelayNode {
    const d = this.track(this.ctx.createDelay(Math.max(max, seconds + 0.01)));
    d.delayTime.value = seconds;
    return d;
  }

  /** Connects nodes in series and returns the last one. */
  wire(...chain: AudioNode[]): AudioNode {
    for (let i = 0; i < chain.length - 1; i++) (chain[i] as AudioNode).connect(chain[i + 1] as AudioNode);
    return chain[chain.length - 1] as AudioNode;
  }

  /** Re-routes out → nodes → destination (e.g. distance filter + panner). */
  insert(...chain: AudioNode[]): void {
    if (chain.length === 0) return;
    this.out.disconnect();
    this.wire(this.out, ...chain, this.dest);
  }

  send(node: AudioNode, bus: 'slap' | 'hall', amount: number): void {
    const target = bus === 'slap' ? this.env.slap : this.env.hall;
    if (!target || amount <= 0) return;
    const g = this.gain(amount);
    node.connect(g);
    g.connect(target);
  }

  // ---------------------------------------------------------------- automation

  set(param: AudioParam, at: number, v: number): void {
    param.setValueAtTime(v, this.T(at));
  }

  lin(param: AudioParam, at: number, v: number): void {
    param.linearRampToValueAtTime(v, this.T(at));
  }

  exp(param: AudioParam, at: number, v: number): void {
    param.exponentialRampToValueAtTime(Math.max(MIN, v), this.T(at));
  }

  /** Linear attack to `peak`, exponential decay to silence. */
  perc(param: AudioParam, at: number, peak: number, attack: number, decay: number): void {
    const a = Math.max(0.0005, attack);
    param.setValueAtTime(MIN, this.T(at));
    param.linearRampToValueAtTime(Math.max(MIN, peak), this.T(at + a));
    param.exponentialRampToValueAtTime(MIN, this.T(at + a + Math.max(0.005, decay)));
    param.setValueAtTime(0, this.T(at + a + Math.max(0.005, decay) + 0.001));
  }

  /** Linear attack, hold, linear-ish release. */
  swell(param: AudioParam, at: number, peak: number, attack: number, hold: number, release: number): void {
    param.setValueAtTime(0, this.T(at));
    param.linearRampToValueAtTime(peak, this.T(at + Math.max(0.001, attack)));
    param.setValueAtTime(peak, this.T(at + attack + hold));
    param.setTargetAtTime(0, this.T(at + attack + hold), Math.max(0.003, release / 4));
  }

  /** Exponential frequency sweep. */
  sweep(param: AudioParam, at: number, from: number, to: number, dur: number): void {
    param.setValueAtTime(Math.max(MIN, from), this.T(at));
    param.exponentialRampToValueAtTime(Math.max(MIN, to), this.T(at + Math.max(0.003, dur)));
  }

  /** Oscillator LFO → depth gain → target param. */
  lfo(
    type: OscillatorType,
    hz: number,
    depth: number,
    target: AudioParam,
    at: number,
    dur: number,
  ): GainNode {
    const o = this.osc(type, hz, at, dur);
    const g = this.gain(depth);
    o.connect(g);
    g.connect(target);
    return g;
  }

  // ---------------------------------------------------------------- lifetime

  /** Seals the instance: nodes are released after the last source ends. */
  finish(onDone?: () => void): void {
    if (this.finished) return;
    this.finished = true;
    this.forceRelease = releaseWhenDone(this.sources, this.nodes, onDone);
  }

  /** Quick fade-out and stop (voice stealing / ambience stop). */
  stop(when: number, fade = 0.03): void {
    const g = this.out.gain;
    try {
      g.cancelScheduledValues(when);
      g.setValueAtTime(g.value, when);
      g.linearRampToValueAtTime(0, when + fade);
    } catch {
      // param automation may fail on closed contexts
    }
    for (const src of this.sources) safeStop(src, when + fade + 0.01);
    if (this.sources.length === 0 && this.forceRelease) this.forceRelease();
  }

  /** Immediately disconnects everything (used when a recipe throws or on dispose). */
  abort(): void {
    for (const src of this.sources) safeStop(src, 0);
    if (!this.finished) this.finish();
    if (this.forceRelease) this.forceRelease();
  }
}
