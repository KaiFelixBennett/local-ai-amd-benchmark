/**
 * Music sample bank: drums, Karplus-Strong plucks and glockenspiel notes rendered
 * once in plain JS into AudioBuffers, so every music note is just 2-3 nodes.
 */
import { clamp, midiToHz, seeded } from '../core/util';
import type { DrumId } from './songTypes';

type FilterKind = 'lowpass' | 'highpass' | 'bandpass';

function biquad(x: Float32Array, kind: FilterKind, f: number, q: number, sr: number): void {
  const w0 = (2 * Math.PI * Math.min(f, sr * 0.45)) / sr;
  const cos = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  let b0: number, b1: number, b2: number;
  if (kind === 'lowpass') {
    b0 = (1 - cos) / 2;
    b1 = 1 - cos;
    b2 = b0;
  } else if (kind === 'highpass') {
    b0 = (1 + cos) / 2;
    b1 = -(1 + cos);
    b2 = b0;
  } else {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
  }
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const xi = x[i] as number;
    const y = (b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = xi;
    y2 = y1;
    y1 = y;
    x[i] = y;
  }
}

type Gen = (d: Float32Array, sr: number, rnd: () => number) => void;

function noiseArr(len: number, rnd: () => number): Float32Array {
  const n = new Float32Array(len);
  for (let i = 0; i < len; i++) n[i] = rnd() * 2 - 1;
  return n;
}

function render(ctx: BaseAudioContext, seconds: number, peak: number, seed: number, gen: Gen): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.max(32, Math.floor(seconds * sr));
  const d = new Float32Array(len);
  gen(d, sr, seeded(seed));
  let max = 0;
  for (let i = 0; i < len; i++) max = Math.max(max, Math.abs(d[i] as number));
  const k = max > 0 ? peak / max : 0;
  const fade = Math.min(len, Math.floor(sr * 0.01));
  for (let i = 0; i < len; i++) {
    const tail = len - i < fade ? (len - i) / fade : 1;
    d[i] = (d[i] as number) * k * tail;
  }
  const buf = ctx.createBuffer(1, len, sr);
  buf.getChannelData(0).set(d);
  return buf;
}

const env = (t: number, attack: number, tau: number): number =>
  t < attack ? t / attack : Math.exp(-(t - attack) / tau);

const DRUM_GENS: Record<DrumId, [number, number, Gen]> = {
  kick: [
    0.5,
    0.95,
    (d, sr, rnd) => {
      const n = noiseArr(d.length, rnd);
      biquad(n, 'lowpass', 3000, 0.7, sr);
      let ph = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        ph += (2 * Math.PI * (48 + 95 * Math.exp(-t / 0.035))) / sr;
        const v = Math.sin(ph) * env(t, 0.002, 0.18) + (n[i] as number) * Math.exp(-t / 0.004) * 0.35;
        d[i] = Math.tanh(1.6 * v);
      }
    },
  ],
  frame: [
    0.6,
    0.9,
    (d, sr, rnd) => {
      const n = noiseArr(d.length, rnd);
      biquad(n, 'bandpass', 900, 0.8, sr);
      let ph = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        ph += (2 * Math.PI * (70 + 55 * Math.exp(-t / 0.06))) / sr;
        d[i] =
          Math.sin(ph) * env(t, 0.003, 0.25) +
          Math.sin(ph * 1.58) * Math.exp(-t / 0.09) * 0.35 +
          (n[i] as number) * Math.exp(-t / 0.03) * 0.6;
      }
    },
  ],
  snare: [
    0.35,
    0.85,
    (d, sr, rnd) => {
      const n = noiseArr(d.length, rnd);
      biquad(n, 'highpass', 1500, 0.7, sr);
      biquad(n, 'lowpass', 8000, 0.7, sr);
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        d[i] =
          Math.sin(2 * Math.PI * 185 * t) * Math.exp(-t / 0.06) * 0.6 +
          Math.sin(2 * Math.PI * 330 * t) * Math.exp(-t / 0.03) * 0.25 +
          (n[i] as number) * env(t, 0.001, 0.13) * 0.9;
      }
    },
  ],
  brush: [
    0.3,
    0.7,
    (d, sr, rnd) => {
      const n = noiseArr(d.length, rnd);
      biquad(n, 'bandpass', 4000, 0.5, sr);
      for (let i = 0; i < d.length; i++) d[i] = (n[i] as number) * env(i / sr, 0.02, 0.08);
    },
  ],
  shaker: [
    0.16,
    0.6,
    (d, sr, rnd) => {
      const n = noiseArr(d.length, rnd);
      biquad(n, 'highpass', 5500, 0.7, sr);
      for (let i = 0; i < d.length; i++) d[i] = (n[i] as number) * env(i / sr, 0.012, 0.045);
    },
  ],
  clap: [
    0.35,
    0.85,
    (d, sr, rnd) => {
      const n = noiseArr(d.length, rnd);
      biquad(n, 'bandpass', 1300, 1.2, sr);
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        let e = 0;
        for (const p of [0, 0.011, 0.022]) if (t >= p) e += Math.exp(-(t - p) / 0.005);
        if (t >= 0.03) e += Math.exp(-(t - 0.03) / 0.09) * 0.7;
        d[i] = (n[i] as number) * e;
      }
    },
  ],
  stomp: [
    0.4,
    0.95,
    (d, sr, rnd) => {
      const lo = noiseArr(d.length, rnd);
      biquad(lo, 'lowpass', 500, 0.7, sr);
      const hi = noiseArr(d.length, rnd);
      biquad(hi, 'bandpass', 1800, 1, sr);
      let ph = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        ph += (2 * Math.PI * (55 + 45 * Math.exp(-t / 0.025))) / sr;
        d[i] =
          Math.sin(ph) * env(t, 0.002, 0.14) +
          (lo[i] as number) * Math.exp(-t / 0.05) * 1.2 +
          (hi[i] as number) * Math.exp(-t / 0.01) * 0.5;
      }
    },
  ],
  tamb: [
    0.3,
    0.6,
    (d, sr, rnd) => {
      const n = noiseArr(d.length, rnd);
      biquad(n, 'highpass', 6000, 0.7, sr);
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        let metal = 0;
        for (const f of [5270, 6870, 8130, 9540]) metal += Math.sin(2 * Math.PI * f * t);
        const e = env(t, 0.002, 0.08) + (t > 0.05 ? Math.exp(-(t - 0.05) / 0.05) * 0.4 : 0);
        d[i] = ((n[i] as number) * 0.7 + metal * 0.12 * (rnd() * 2 - 1)) * e;
      }
    },
  ],
  hat: [
    0.09,
    0.5,
    (d, sr, rnd) => {
      const n = noiseArr(d.length, rnd);
      biquad(n, 'highpass', 7000, 0.7, sr);
      for (let i = 0; i < d.length; i++) d[i] = (n[i] as number) * env(i / sr, 0.001, 0.018);
    },
  ],
  tom: [
    0.55,
    0.9,
    (d, sr, rnd) => {
      const n = noiseArr(d.length, rnd);
      biquad(n, 'lowpass', 1200, 0.7, sr);
      let ph = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        ph += (2 * Math.PI * (110 + 50 * Math.exp(-t / 0.04))) / sr;
        d[i] = Math.sin(ph) * env(t, 0.002, 0.22) + (n[i] as number) * Math.exp(-t / 0.02) * 0.4;
      }
    },
  ],
  tomLo: [
    0.65,
    0.9,
    (d, sr, rnd) => {
      const n = noiseArr(d.length, rnd);
      biquad(n, 'lowpass', 900, 0.7, sr);
      let ph = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        ph += (2 * Math.PI * (78 + 35 * Math.exp(-t / 0.05))) / sr;
        d[i] = Math.sin(ph) * env(t, 0.002, 0.28) + (n[i] as number) * Math.exp(-t / 0.02) * 0.35;
      }
    },
  ],
  block: [
    0.15,
    0.7,
    (d, sr, rnd) => {
      const n = noiseArr(d.length, rnd);
      biquad(n, 'bandpass', 2000, 1, sr);
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        d[i] =
          Math.sin(2 * Math.PI * 1050 * t) * Math.exp(-t / 0.035) +
          Math.sin(2 * Math.PI * 1720 * t) * Math.exp(-t / 0.018) * 0.5 +
          (n[i] as number) * Math.exp(-t / 0.004) * 0.6;
      }
    },
  ],
  crash: [
    1.8,
    0.55,
    (d, sr, rnd) => {
      const n = noiseArr(d.length, rnd);
      biquad(n, 'highpass', 3500, 0.7, sr);
      biquad(n, 'lowpass', 12000, 0.7, sr);
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        let ring = 0;
        for (const f of [3130, 4410, 5880, 7020]) ring += Math.sin(2 * Math.PI * f * t);
        d[i] = (n[i] as number) * env(t, 0.002, 0.55) + ring * 0.05 * Math.exp(-t / 0.4);
      }
    },
  ],
};

export interface PitchedSample {
  readonly buffer: AudioBuffer;
  readonly hz: number;
}

export interface SampleBank {
  readonly drums: Readonly<Record<DrumId, AudioBuffer>>;
  pluck(midi: number): PitchedSample;
  glock(midi: number): PitchedSample;
}

function ksPluck(ctx: BaseAudioContext, midi: number): PitchedSample {
  const sr = ctx.sampleRate;
  const f = midiToHz(midi);
  const N = Math.max(2, Math.round(sr / f - 0.5));
  const hz = sr / (N + 0.5);
  const seconds = clamp(2.4 - (midi - 40) * 0.035, 0.7, 2.4);
  const buffer = render(ctx, seconds, 0.8, 1000 + midi, (d, _sr, rnd) => {
    const exc = new Float32Array(N);
    let lp = 0;
    const bright = clamp(0.35 + (midi - 48) * 0.01, 0.3, 0.7);
    for (let k = 0; k < N; k++) {
      lp += (rnd() * 2 - 1 - lp) * bright;
      exc[k] = lp;
    }
    const pick = Math.max(1, Math.floor(N * 0.18));
    let mean = 0;
    for (let k = 0; k < N; k++) mean += exc[k] as number;
    mean /= N;
    const rho = Math.pow(10, (-3 * (N + 0.5)) / (sr * seconds * 0.8));
    for (let n = 0; n < d.length; n++) {
      const a = n >= N ? (d[n - N] as number) : 0;
      const b = n >= N + 1 ? (d[n - N - 1] as number) : 0;
      const e = n < N ? (exc[n] as number) - (n >= pick ? (exc[n - pick] as number) : 0) - mean : 0;
      d[n] = e + rho * 0.5 * (a + b);
    }
    // DC blocker
    let px = 0,
      py = 0;
    for (let n = 0; n < d.length; n++) {
      const x = d[n] as number;
      py = x - px + 0.995 * py;
      px = x;
      d[n] = py;
    }
  });
  return { buffer, hz };
}

function glockNote(ctx: BaseAudioContext, midi: number): PitchedSample {
  const hz = midiToHz(midi);
  const scale = clamp(1.3 - (midi - 72) * 0.02, 0.5, 1.3);
  const buffer = render(ctx, 2.0, 0.8, 2000 + midi, (d, sr, rnd) => {
    const partials: readonly [number, number, number][] = [
      [1, 1, 1.0],
      [2.756, 0.32, 0.28],
      [5.404, 0.12, 0.09],
      [8.933, 0.06, 0.04],
    ];
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      let v = 0;
      for (const [r, a, tau] of partials) {
        if (hz * r < sr * 0.45) v += Math.sin(2 * Math.PI * hz * r * t) * a * Math.exp(-t / (tau * scale));
      }
      v *= Math.min(1, t / 0.001);
      v += (rnd() * 2 - 1) * Math.exp(-t / 0.002) * 0.15;
      d[i] = v;
    }
  });
  return { buffer, hz };
}

const bankCache = new WeakMap<BaseAudioContext, SampleBank>();

export function getSampleBank(ctx: BaseAudioContext): SampleBank {
  const cached = bankCache.get(ctx);
  if (cached) return cached;
  const drums = {} as Record<DrumId, AudioBuffer>;
  (Object.keys(DRUM_GENS) as DrumId[]).forEach((id, i) => {
    const [seconds, peak, gen] = DRUM_GENS[id];
    drums[id] = render(ctx, seconds, peak, 500 + i, gen);
  });
  const plucks = new Map<number, PitchedSample>();
  const glocks = new Map<number, PitchedSample>();
  const bank: SampleBank = {
    drums,
    pluck(midi) {
      const key = clamp(33 + 3 * Math.round((midi - 33) / 3), 33, 99);
      let s = plucks.get(key);
      if (!s) {
        s = ksPluck(ctx, key);
        plucks.set(key, s);
      }
      return s;
    },
    glock(midi) {
      const key = clamp(60 + 4 * Math.round((midi - 60) / 4), 60, 108);
      let s = glocks.get(key);
      if (!s) {
        s = glockNote(ctx, key);
        glocks.set(key, s);
      }
      return s;
    },
  };
  bankCache.set(ctx, bank);
  return bank;
}
