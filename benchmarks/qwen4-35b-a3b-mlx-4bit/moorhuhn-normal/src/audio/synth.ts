/**
 * Low-level Web Audio synthesis primitives shared by the SFX, music and
 * ambient engines. Everything here is pure synthesis — no assets, no fetches.
 */

// ---------------------------------------------------------------------------
// Small math + parameter helpers
// ---------------------------------------------------------------------------

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Uniform random in [lo, hi). */
export const rand = (lo: number, hi: number): number => lo + Math.random() * (hi - lo);

/** Multiply by 1 ± amt (default ±5%) so repeated sounds don't fatigue. */
export const jitter = (v: number, amt = 0.05): number => v * (1 + rand(-amt, amt));

/** MIDI note number -> frequency in Hz (A4 = 69 = 440 Hz). */
export const midiToFreq = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** Smoothly move an AudioParam to `value` over `ramp` seconds. */
export function setParam(param: AudioParam, value: number, when: number, ramp: number): void {
  param.cancelScheduledValues(when);
  param.setValueAtTime(param.value, when);
  if (ramp > 0) {
    param.linearRampToValueAtTime(value, when + ramp);
  } else {
    param.setValueAtTime(value, when);
  }
}

/**
 * Percussive envelope: silence -> linear attack to `peak` -> exponential
 * decay to silence, all within `dur` seconds total.
 */
export function shapeEnvelope(
  param: AudioParam,
  when: number,
  peak: number,
  attack: number,
  dur: number,
): void {
  const p = Math.max(0.0002, peak);
  const a = clamp(attack, 0.001, dur * 0.8);
  param.setValueAtTime(0.0001, when);
  param.linearRampToValueAtTime(p, when + a);
  param.exponentialRampToValueAtTime(0.0001, when + dur);
}

// ---------------------------------------------------------------------------
// Noise buffers (generated once per AudioContext, cached via WeakMap)
// ---------------------------------------------------------------------------

export type NoiseKind = 'white' | 'brown' | 'pink';

function createNoiseBuffer(ctx: AudioContext, kind: NoiseKind): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 2);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  if (kind === 'white') {
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
  } else if (kind === 'pink') {
    // Paul Kellet's pink-noise filter.
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i += 1) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  } else {
    // Brown noise (integrated white noise), roughly normalized.
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      data[i] = last * 3.5;
    }
  }
  return buffer;
}

const noiseCache = new WeakMap<AudioContext, Map<NoiseKind, AudioBuffer>>();

/** Get (and cache) a looping noise buffer of the given kind for a context. */
export function noiseBuffer(ctx: AudioContext, kind: NoiseKind): AudioBuffer {
  let byKind = noiseCache.get(ctx);
  if (!byKind) {
    byKind = new Map<NoiseKind, AudioBuffer>();
    noiseCache.set(ctx, byKind);
  }
  let buf = byKind.get(kind);
  if (!buf) {
    buf = createNoiseBuffer(ctx, kind);
    byKind.set(kind, buf);
  }
  return buf;
}

// ---------------------------------------------------------------------------
// Synth context + node tracking
// ---------------------------------------------------------------------------

export interface FilterSpec {
  type: BiquadFilterType;
  freq: number;
  /** Optional exponential ramp target for the cutoff. */
  freqTo?: number;
  q?: number;
}

/**
 * Everything a synth function needs: context, output node, nominal start
 * time, pitch/playback-rate multiplier, noise-buffer access and a `track`
 * callback that starts/stops sources and disconnects them when they end.
 */
export interface Synth {
  readonly ctx: AudioContext;
  readonly dest: AudioNode;
  /** Nominal start time for this sound. */
  readonly t: number;
  /** Pitch/playback-rate multiplier applied to oscillators and noise. */
  readonly rate: number;
  readonly buffer: (kind: NoiseKind) => AudioBuffer;
  readonly track: (
    src: AudioScheduledSourceNode,
    when: number,
    stopAt: number,
    cleanup?: AudioNode[],
    offset?: number,
  ) => void;
}

/**
 * Start `src` at `when`, stop at `stopAt`, disconnect `src` plus every node
 * in `cleanup` on 'ended'. Used for music/ambient one-shots (no voice cap).
 */
export function simpleTrack(
  src: AudioScheduledSourceNode,
  when: number,
  stopAt: number,
  cleanup: AudioNode[] = [],
  offset?: number,
): void {
  src.onended = () => {
    try {
      src.disconnect();
      for (const n of cleanup) n.disconnect();
    } catch {
      // Already gone — nothing to do.
    }
  };
  try {
    if (offset !== undefined && src instanceof AudioBufferSourceNode) {
      src.start(when, offset);
    } else {
      src.start(when);
    }
    src.stop(stopAt);
  } catch {
    // Never throw from synthesis.
  }
}

/** Build a Synth that writes into `dest` starting at `when` (rate 1). */
export function makeSynth(ctx: AudioContext, dest: AudioNode, when: number, rate = 1): Synth {
  return {
    ctx,
    dest,
    t: when,
    rate,
    buffer: (kind) => noiseBuffer(ctx, kind),
    track: simpleTrack,
  };
}

function makeFilter(s: Synth, spec: FilterSpec, when: number, dur: number): BiquadFilterNode {
  const f = s.ctx.createBiquadFilter();
  f.type = spec.type;
  f.frequency.setValueAtTime(Math.max(20, spec.freq), when);
  if (spec.freqTo !== undefined) {
    f.frequency.exponentialRampToValueAtTime(Math.max(20, spec.freqTo), when + dur);
  }
  if (spec.q !== undefined) {
    f.Q.value = spec.q;
  }
  return f;
}

// ---------------------------------------------------------------------------
// Tone / noise / bell primitives
// ---------------------------------------------------------------------------

export interface ToneSpec {
  type?: OscillatorType;
  freq: number;
  /** Optional glide target (exponential ramp over `glide` seconds). */
  freqTo?: number;
  glide?: number;
  when: number;
  dur: number;
  peak: number;
  attack?: number;
  detune?: number;
  dest?: AudioNode;
  filter?: FilterSpec;
}

export function playTone(s: Synth, spec: ToneSpec): void {
  const { ctx } = s;
  const when = spec.when;
  const dur = Math.max(0.01, spec.dur);
  const osc = ctx.createOscillator();
  osc.type = spec.type ?? 'sine';
  osc.frequency.setValueAtTime(Math.max(1, spec.freq * s.rate), when);
  if (spec.freqTo !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(1, spec.freqTo * s.rate),
      when + clamp(spec.glide ?? dur, 0.01, dur),
    );
  }
  if (spec.detune !== undefined) {
    osc.detune.value = spec.detune;
  }
  const g = ctx.createGain();
  shapeEnvelope(g.gain, when, spec.peak, spec.attack ?? 0.004, dur);
  const chain: AudioNode[] = [g];
  const out = spec.dest ?? s.dest;
  if (spec.filter) {
    const f = makeFilter(s, spec.filter, when, dur);
    osc.connect(g);
    g.connect(f);
    f.connect(out);
    chain.push(f);
  } else {
    osc.connect(g);
    g.connect(out);
  }
  s.track(osc, when, when + dur + 0.05, chain);
}

export interface NoiseSpec {
  when: number;
  dur: number;
  peak: number;
  kind?: NoiseKind;
  attack?: number;
  playbackRate?: number;
  filter?: FilterSpec;
  dest?: AudioNode;
}

export function playNoise(s: Synth, spec: NoiseSpec): void {
  const { ctx } = s;
  const when = spec.when;
  const dur = Math.max(0.01, spec.dur);
  const src = ctx.createBufferSource();
  src.buffer = s.buffer(spec.kind ?? 'white');
  src.loop = true;
  src.playbackRate.value = clamp((spec.playbackRate ?? 1) * s.rate, 0.05, 8);
  const g = ctx.createGain();
  shapeEnvelope(g.gain, when, spec.peak, spec.attack ?? 0.004, dur);
  const chain: AudioNode[] = [g];
  const out = spec.dest ?? s.dest;
  if (spec.filter) {
    const f = makeFilter(s, spec.filter, when, dur);
    src.connect(f);
    f.connect(g);
    chain.push(f);
  } else {
    src.connect(g);
  }
  g.connect(out);
  // Random offset into the loop buffer so repeats never sound identical.
  s.track(src, when, when + dur + 0.05, chain, rand(0, 1.5));
}

/** Inharmonic bell: fundamental + decaying partials at the given ratios. */
export function playBell(
  s: Synth,
  base: number,
  when: number,
  dur: number,
  peak: number,
  ratios: readonly number[],
): void {
  ratios.forEach((ratio, i) => {
    playTone(s, {
      type: i === 0 ? 'sine' : 'triangle',
      freq: base * ratio,
      when,
      dur: dur * (1 - i * 0.1),
      peak: peak / (1 + i * 0.9),
      attack: 0.003,
    });
  });
}
