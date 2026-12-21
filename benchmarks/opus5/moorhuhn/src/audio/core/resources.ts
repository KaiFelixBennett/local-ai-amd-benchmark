/**
 * Pre-generated buffers shared by all sounds of one context: seamless looping
 * noise (white/pink/brown), impulse responses for the reverbs and waveshaper curves.
 * Everything is created once per BaseAudioContext and cached.
 */
import { seeded } from './util';

export type NoiseColor = 'white' | 'pink' | 'brown';

export interface NoiseBank {
  readonly white: AudioBuffer;
  readonly pink: AudioBuffer;
  readonly brown: AudioBuffer;
}

const NOISE_SECONDS = 4;
const noiseCache = new WeakMap<BaseAudioContext, NoiseBank>();

/** Makes a loop seamless by crossfading the head with material that follows the tail. */
function seamless(src: Float32Array, len: number, fade: number): Float32Array {
  const out = new Float32Array(len);
  for (let i = fade; i < len; i++) out[i] = src[i] as number;
  for (let i = 0; i < fade; i++) {
    const w = i / fade;
    out[i] = (src[i] as number) * w + (src[len + i] as number) * (1 - w);
  }
  return out;
}

function normalise(data: Float32Array, peak: number): void {
  let max = 0;
  for (let i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i] as number));
  if (max <= 0) return;
  const k = peak / max;
  for (let i = 0; i < data.length; i++) data[i] = (data[i] as number) * k;
}

function makeNoise(ctx: BaseAudioContext, color: NoiseColor, seed: number): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * NOISE_SECONDS);
  const fade = Math.floor(sr * 0.05);
  const total = len + fade;
  const raw = new Float32Array(total);
  const rnd = seeded(seed);
  if (color === 'white') {
    for (let i = 0; i < total; i++) raw[i] = rnd() * 2 - 1;
  } else if (color === 'pink') {
    // Paul Kellet's refined pink noise filter.
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < total; i++) {
      const w = rnd() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  } else {
    let last = 0;
    let dc = 0;
    for (let i = 0; i < total; i++) {
      const w = rnd() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      // gentle DC blocker keeps the loop centred
      dc += (last - dc) * 0.0005;
      raw[i] = last - dc;
    }
  }
  const data = seamless(raw, len, fade);
  normalise(data, 0.9);
  const buf = ctx.createBuffer(1, len, sr);
  buf.getChannelData(0).set(data);
  return buf;
}

export function getNoiseBank(ctx: BaseAudioContext): NoiseBank {
  let bank = noiseCache.get(ctx);
  if (!bank) {
    bank = {
      white: makeNoise(ctx, 'white', 11),
      pink: makeNoise(ctx, 'pink', 23),
      brown: makeNoise(ctx, 'brown', 37),
    };
    noiseCache.set(ctx, bank);
  }
  return bank;
}

export type ImpulseKind = 'slap' | 'hall';

/** Generates a stereo impulse response. 'slap' = short outdoor echo, 'hall' = long soft tail. */
export function makeImpulse(ctx: BaseAudioContext, kind: ImpulseKind): AudioBuffer {
  const sr = ctx.sampleRate;
  const seconds = kind === 'slap' ? 0.9 : 2.6;
  const len = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    const rnd = seeded(kind === 'slap' ? 101 + ch : 202 + ch);
    let lp = 0;
    if (kind === 'slap') {
      const tau = 0.11;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = t < 0.012 ? t / 0.012 : Math.exp(-(t - 0.012) / tau);
        const w = rnd() * 2 - 1;
        lp += (w - lp) * (0.35 - Math.min(0.25, t * 0.6));
        data[i] = lp * env * 0.55;
      }
      // discrete reflections: ground, nearby wall, distant slap echoes
      const taps: readonly [number, number][] =
        ch === 0
          ? [
              [0.019, 0.5],
              [0.043, 0.32],
              [0.118, 0.26],
              [0.231, 0.14],
              [0.37, 0.07],
            ]
          : [
              [0.027, 0.46],
              [0.056, 0.3],
              [0.131, 0.24],
              [0.249, 0.12],
              [0.39, 0.06],
            ];
      for (const [time, amp] of taps) {
        const at = Math.floor(time * sr);
        for (let k = 0; k < 90 && at + k < len; k++) {
          const idx = at + k;
          data[idx] = (data[idx] as number) + amp * Math.exp(-k / 18) * (rnd() * 2 - 1);
        }
      }
    } else {
      const rt60 = 2.1;
      const pre = Math.floor(0.018 * sr);
      for (let i = 0; i < len; i++) {
        if (i < pre) {
          data[i] = 0;
          continue;
        }
        const t = (i - pre) / sr;
        const env = Math.exp((-6.9 * t) / rt60) * Math.min(1, t / 0.04);
        const w = rnd() * 2 - 1;
        // brightness decays over time
        const coeff = Math.max(0.04, 0.7 * Math.exp(-t * 1.6));
        lp += (w - lp) * coeff;
        data[i] = lp * env;
      }
    }
    // fade out the last 50 ms
    const f = Math.floor(0.05 * sr);
    for (let i = 0; i < f; i++) {
      const idx = len - 1 - i;
      data[idx] = (data[idx] as number) * (i / f);
    }
  }
  return buf;
}

const curveCache = new Map<number, Float32Array<ArrayBuffer>>();

/** Symmetric tanh soft-clip curve normalised to ±1. */
export function softClipCurve(drive: number): Float32Array<ArrayBuffer> {
  const key = Math.round(drive * 100);
  let curve = curveCache.get(key);
  if (!curve) {
    const n = 1025;
    curve = new Float32Array(new ArrayBuffer(n * 4));
    const norm = Math.tanh(drive);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * drive) / norm;
    }
    curveCache.set(key, curve);
  }
  return curve;
}
