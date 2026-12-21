/**
 * Bird & boss vocalisations: one source oscillator with a syllable pitch contour,
 * formant (peaking) filters, optional breath noise, roughness (AM) and vibrato.
 */
import type { VoiceId, VoiceMood } from '../ids';
import type { Synth } from '../core/synth';
import { jitter, midiToHz, rand } from '../core/util';
import { chime, clicks, echo, randomTimes } from './kit';

interface Syllable {
  readonly at: number;
  readonly dur: number;
  readonly f0: number;
  readonly f1: number;
  readonly peak?: number;
  readonly amp: number;
}

interface Timbre {
  readonly wave: OscillatorType;
  readonly base: number;
  readonly formants: readonly (readonly [number, number, number])[];
  readonly lowpass: number;
  readonly highpass: number;
  readonly breath: number;
  readonly rough: number;
  readonly roughHz: number;
  readonly vibratoHz: number;
  readonly vibrato: number;
  readonly attack: number;
  readonly level: number;
  readonly sub?: number;
  readonly drive?: number;
  readonly slap?: number;
  readonly hall?: number;
  readonly echo?: boolean;
  readonly extra?: (s: Synth, mood: VoiceMood) => void;
}

const T = (t: Partial<Timbre> & Pick<Timbre, 'wave' | 'base'>): Timbre => ({
  formants: [],
  lowpass: 6000,
  highpass: 120,
  breath: 0,
  rough: 0,
  roughHz: 40,
  vibratoHz: 6,
  vibrato: 0,
  attack: 0.012,
  level: 0.5,
  ...t,
});

type Shape = (b: number) => Syllable[];

const syl = (at: number, dur: number, f0: number, f1: number, amp = 1, peak?: number): Syllable =>
  peak === undefined ? { at, dur, f0, f1, amp } : { at, dur, f0, f1, amp, peak };

const repeat = (n: number, gap: number, make: (i: number) => Omit<Syllable, 'at'>): Syllable[] =>
  Array.from({ length: n }, (_, i) => ({ at: i * gap, ...make(i) }));

interface VoiceDef {
  readonly timbre: Timbre;
  readonly call: Shape;
  readonly hit?: Shape;
  readonly panic?: Shape;
  readonly taunt?: Shape;
}

const genericHit: Shape = (b) => [syl(0, 0.13, b * 1.5, b * 1.05, 1, b * 2.1)];
const genericPanic: Shape = (b) =>
  repeat(5, 0.075, () => ({ dur: 0.06, f0: b * rand(1.25, 1.65), f1: b * rand(1.0, 1.3), amp: 0.85 }));
const genericTaunt: Shape = (b) => [
  syl(0, 0.15, b, b * 1.2, 0.9, b * 1.45),
  syl(0.2, 0.26, b * 1.25, b * 0.9, 1, b * 1.1),
];

const crackle = (s: Synth): void => {
  const t = randomTimes(9, 0, 0.35);
  clicks(s, t, { type: 'highpass', hz: 2500, peak: t.map(() => rand(0.05, 0.16)), decay: 0.01 });
};

const sparkle = (s: Synth): void => {
  chime(s, [96 + Math.floor(rand(0, 5)), 101], { at: 0.05, step: 0.07, peak: 0.05, dur: 0.3 });
};

const VOICES: Record<VoiceId, VoiceDef> = {
  flatterer: {
    timbre: T({
      wave: 'sawtooth',
      base: 420,
      formants: [
        [800, 3, 9],
        [1250, 4, 7],
      ],
      lowpass: 3000,
      breath: 0.15,
      rough: 0.35,
      roughHz: 45,
      slap: 0.15,
      level: 0.45,
    }),
    call: (b) => [syl(0, 0.07, b * 0.8, b * 1.1, 0.6), syl(0.075, 0.22, b * 1.15, b * 0.72, 1, b * 1.3)],
    taunt: (b) => [
      syl(0, 0.12, b, b * 1.3, 0.8),
      syl(0.16, 0.12, b * 1.1, b * 1.35, 0.8),
      syl(0.32, 0.24, b * 1.3, b * 0.7, 1, b * 1.45),
    ],
  },
  swift: {
    timbre: T({ wave: 'sine', base: 3200, lowpass: 9000, highpass: 1500, level: 0.22, attack: 0.005 }),
    call: (b) => repeat(3, 0.09, () => ({ dur: 0.06, f0: b, f1: b * 1.1, peak: b * 1.4, amp: 1 })),
    hit: (b) => [syl(0, 0.1, b * 1.5, b * 0.8, 1)],
    panic: (b) =>
      repeat(7, 0.055, (i) => ({ dur: 0.04, f0: b * (1.1 + (i % 2) * 0.2), f1: b * 1.5, amp: 0.9 })),
    taunt: (b) => [
      syl(0, 0.08, b, b * 1.6, 1),
      syl(0.1, 0.08, b * 1.6, b, 1),
      syl(0.22, 0.2, b * 0.9, b * 1.8, 1),
    ],
  },
  cork: {
    timbre: T({
      wave: 'sine',
      base: 2200,
      lowpass: 7000,
      highpass: 800,
      vibratoHz: 18,
      vibrato: 0.12,
      level: 0.24,
    }),
    call: (b) => [syl(0, 0.4, b * 0.9, b, 1, b * 1.15)],
    hit: (b) => [syl(0, 0.12, b * 1.4, b * 0.9, 1)],
    taunt: (b) => [syl(0, 0.2, b * 0.8, b * 1.3, 1), syl(0.24, 0.25, b * 1.3, b * 0.8, 1)],
  },
  armor: {
    timbre: T({
      wave: 'sawtooth',
      base: 190,
      formants: [
        [520, 4, 10],
        [900, 6, 8],
      ],
      lowpass: 1100,
      rough: 0.2,
      roughHz: 30,
      slap: 0.3,
      echo: true,
      level: 0.5,
    }),
    call: (b) => [syl(0, 0.28, b, b * 0.9, 1, b * 1.12)],
    hit: (b) => [syl(0, 0.15, b * 1.4, b * 1.1, 1, b * 1.7)],
    taunt: (b) => [syl(0, 0.16, b, b * 1.05, 1), syl(0.22, 0.3, b * 1.15, b * 0.8, 1)],
  },
  gold: {
    timbre: T({
      wave: 'sine',
      base: midiToHz(91),
      lowpass: 9000,
      highpass: 600,
      vibrato: 0.01,
      vibratoHz: 9,
      hall: 0.25,
      level: 0.3,
      extra: sparkle,
    }),
    call: (b) =>
      [0, 2, 4, 7, 4].map((n, i) =>
        syl(i * 0.07, 0.065, b * Math.pow(2, n / 12), b * Math.pow(2, (n + 0.5) / 12), 1),
      ),
    taunt: (b) =>
      [0, 4, 7, 12, 7, 12].map((n, i) =>
        syl(i * 0.06, 0.055, b * Math.pow(2, n / 12), b * Math.pow(2, n / 12), 1),
      ),
  },
  mist: {
    timbre: T({
      wave: 'triangle',
      base: 440,
      breath: 0.8,
      formants: [[600, 2, 6]],
      lowpass: 1800,
      hall: 0.35,
      attack: 0.05,
      level: 0.32,
    }),
    call: (b) => [syl(0, 0.45, b * 1.05, b * 0.85, 0.7, b * 1.1)],
    hit: (b) => [syl(0, 0.16, b * 1.4, b, 1)],
    panic: (b) => repeat(4, 0.1, () => ({ dur: 0.08, f0: b * rand(1.1, 1.3), f1: b, amp: 0.7 })),
  },
  trickster: {
    timbre: T({
      wave: 'sawtooth',
      base: 620,
      formants: [
        [500, 3, 8],
        [1900, 4, 8],
      ],
      breath: 0.35,
      lowpass: 3500,
      level: 0.4,
    }),
    call: (b) =>
      repeat(5, 0.075, (i) => ({ dur: 0.055, f0: b * (1.1 - i * 0.04), f1: b * 0.9, amp: 0.9 - i * 0.1 })),
    taunt: (b) =>
      repeat(6, 0.085, (i) => ({
        dur: 0.065,
        f0: b * (1.35 + (i % 2) * 0.1),
        f1: b * 1.1,
        amp: 1 - i * 0.08,
      })),
  },
  swarm: {
    timbre: T({ wave: 'sine', base: 4200, highpass: 2000, lowpass: 10000, attack: 0.004, level: 0.2 }),
    call: (b) => [0, 0.05, 0.13, 0.17].map((at) => syl(at, 0.03, b * rand(0.8, 1.2), b * 1.35, 1)),
    hit: (b) => [syl(0, 0.07, b * 1.3, b * 0.7, 1)],
  },
  glider: {
    timbre: T({
      wave: 'sawtooth',
      base: 950,
      formants: [
        [1200, 3, 8],
        [2600, 4, 6],
      ],
      lowpass: 4500,
      breath: 0.1,
      vibratoHz: 6,
      vibrato: 0.015,
      slap: 0.3,
      level: 0.35,
    }),
    call: (b) => [syl(0, 0.5, b * 0.9, b * 0.8, 1, b * 1.35)],
    taunt: (b) => [syl(0, 0.2, b, b * 1.3, 1), syl(0.25, 0.3, b * 1.4, b * 0.8, 1, b * 1.5)],
  },
  storm: {
    timbre: T({
      wave: 'sawtooth',
      base: 1300,
      formants: [
        [1800, 3, 9],
        [3200, 4, 6],
      ],
      rough: 0.7,
      roughHz: 70,
      breath: 0.4,
      drive: 3,
      lowpass: 6000,
      level: 0.3,
      extra: crackle,
    }),
    call: (b) => [syl(0, 0.3, b, b * 0.85, 1, b * 1.2)],
    taunt: (b) => [syl(0, 0.35, b * 0.8, b * 1.3, 1), syl(0.38, 0.18, b * 1.3, b * 0.7, 1)],
  },
  hopper: {
    timbre: T({
      wave: 'square',
      base: 300,
      formants: [[700, 3, 8]],
      rough: 0.6,
      roughHz: 40,
      lowpass: 2000,
      level: 0.35,
    }),
    call: (b) => [
      syl(0, 0.09, b, b * 1.05, 1),
      syl(0.12, 0.09, b * 1.1, b * 1.15, 1),
      syl(0.25, 0.08, b * 4, b * 5.5, 0.5),
    ],
    hit: (b) => [syl(0, 0.12, b * 1.6, b * 1.1, 1), syl(0.13, 0.06, b * 5, b * 6, 0.4)],
  },
  gull: {
    timbre: T({
      wave: 'sawtooth',
      base: 900,
      formants: [
        [1300, 3, 8],
        [2400, 4, 6],
      ],
      lowpass: 4000,
      breath: 0.15,
      slap: 0.3,
      level: 0.35,
    }),
    call: (b) =>
      repeat(4, 0.11, (i) => ({
        dur: 0.08,
        f0: b * (1.25 - i * 0.05),
        f1: b * 0.85,
        peak: b * 1.35,
        amp: 1 - i * 0.12,
      })),
    hit: (b) => [syl(0, 0.2, b * 1.4, b * 0.9, 1, b * 1.8)],
    taunt: (b) =>
      repeat(6, 0.09, (i) => ({ dur: 0.07, f0: b * (1.4 - i * 0.05), f1: b * 0.9, peak: b * 1.5, amp: 1 })),
  },
  owl: {
    timbre: T({
      wave: 'sine',
      base: 370,
      breath: 0.25,
      formants: [[400, 2, 4]],
      lowpass: 1200,
      hall: 0.35,
      attack: 0.04,
      level: 0.35,
    }),
    call: (b) => [syl(0, 0.22, b * 1.02, b * 0.95, 0.9), syl(0.32, 0.28, b * 1.05, b * 0.9, 1)],
    hit: (b) => [syl(0, 0.15, b * 1.5, b * 1.1, 1)],
    taunt: (b) => [syl(0, 0.15, b, b, 0.8), syl(0.2, 0.15, b, b, 0.8), syl(0.4, 0.2, b * 1.2, b * 0.85, 1)],
  },
  balloon: {
    timbre: T({
      wave: 'triangle',
      base: 900,
      vibratoHz: 30,
      vibrato: 0.08,
      formants: [[1500, 2, 6]],
      lowpass: 5000,
      level: 0.28,
    }),
    call: (b) => [syl(0, 0.18, b, b * 1.2, 1, b * 1.6)],
    hit: (b) => [syl(0, 0.1, b * 1.8, b * 0.6, 1)],
  },
  bossColossus: {
    timbre: T({
      wave: 'sawtooth',
      base: 110,
      sub: 0.5,
      formants: [
        [380, 3, 10],
        [850, 4, 8],
      ],
      lowpass: 1500,
      rough: 0.3,
      roughHz: 35,
      drive: 1.5,
      slap: 0.4,
      hall: 0.2,
      level: 0.45,
    }),
    call: (b) => [syl(0, 0.5, b * 0.9, b * 0.8, 1, b * 1.1)],
    hit: (b) => [syl(0, 0.2, b * 1.5, b, 1, b * 1.8)],
    taunt: (b) => [syl(0, 0.2, b, b * 1.2, 1), syl(0.25, 0.32, b * 1.2, b * 0.75, 1, b * 1.3)],
  },
  bossAcrobat: {
    timbre: T({
      wave: 'sawtooth',
      base: 520,
      formants: [
        [900, 3, 8],
        [2200, 4, 6],
      ],
      vibratoHz: 7,
      vibrato: 0.02,
      lowpass: 4000,
      slap: 0.25,
      level: 0.35,
    }),
    call: (b) => [syl(0, 0.3, b * 0.8, b * 1.8, 1, b * 2.2), syl(0.33, 0.12, b * 2.4, b * 1.2, 0.9)],
    taunt: (b) => [
      syl(0, 0.12, b, b * 1.5, 1),
      syl(0.15, 0.12, b * 1.2, b * 1.8, 1),
      syl(0.3, 0.28, b * 2, b * 2.6, 1, b * 2.9),
    ],
  },
  bossOwl: {
    timbre: T({
      wave: 'sine',
      base: 260,
      breath: 0.3,
      formants: [[320, 2, 5]],
      lowpass: 1000,
      hall: 0.35,
      echo: true,
      attack: 0.05,
      level: 0.36,
    }),
    call: (b) => [syl(0, 0.25, b, b * 0.92, 0.9, b * 1.08), syl(0.3, 0.3, b * 1.1, b * 0.85, 1, b * 1.15)],
    hit: (b) => [syl(0, 0.2, b * 1.6, b * 1.1, 1)],
  },
};

function render(s: Synth, t: Timbre, syllables: readonly Syllable[], mood: VoiceMood): void {
  if (syllables.length === 0) return;
  const end = Math.max(...syllables.map((x) => x.at + x.dur));
  const first = syllables[0] as Syllable;
  const osc = s.osc(t.wave, first.f0, 0, end + 0.05);
  const g = s.gain(0);
  s.set(g.gain, 0, 0);
  for (const x of syllables) {
    const a = Math.min(t.attack, x.dur * 0.3);
    s.set(osc.frequency, x.at, x.f0);
    if (x.peak !== undefined) {
      s.lin(osc.frequency, x.at + x.dur * 0.35, x.peak);
      s.exp(osc.frequency, x.at + x.dur, x.f1);
    } else {
      s.exp(osc.frequency, x.at + x.dur, x.f1);
    }
    s.set(g.gain, x.at, 0);
    s.lin(g.gain, x.at + a, x.amp);
    s.lin(g.gain, x.at + x.dur * 0.7, x.amp * 0.8);
    s.lin(g.gain, x.at + x.dur, 0);
  }
  if (t.vibrato > 0) s.lfo('sine', t.vibratoHz, first.f0 * t.vibrato, osc.frequency, 0, end + 0.05);

  const chain: AudioNode[] = [osc, s.filter('highpass', t.highpass, 0.7)];
  if (t.sub) {
    const sub = s.osc('sine', first.f0 * t.sub, 0, end + 0.05);
    for (const x of syllables) {
      s.set(sub.frequency, x.at, x.f0 * t.sub);
      s.exp(sub.frequency, x.at + x.dur, x.f1 * t.sub);
    }
    const sg = s.gain(0.6);
    s.wire(sub, sg, g);
  }
  for (const [hz, q, db] of t.formants) chain.push(s.filter('peaking', hz * Math.sqrt(s.p), q, db));
  chain.push(s.filter('lowpass', t.lowpass, 0.8));
  if (t.rough > 0) {
    const am = s.gain(1 - t.rough / 2);
    s.lfo('square', t.roughHz, t.rough / 2, am.gain, 0, end + 0.05);
    chain.push(am);
  }
  // normalise the strong formant boosts
  const boost = t.formants.reduce((acc, [, , db]) => acc + db, 0);
  chain.push(s.gain(Math.pow(10, -boost / 40)));
  chain.push(g);
  s.wire(...chain);

  if (t.breath > 0) {
    const n = s.noise('white', 0, end + 0.05);
    const f = s.filter('bandpass', (t.formants[0]?.[0] ?? first.f0 * 2) * s.p, 1.5);
    const bg = s.gain(t.breath);
    s.wire(n, f, bg, g);
  }

  const outLevel = s.gain(t.level * (mood === 'hit' ? 1.15 : 1));
  if (t.drive) {
    const sh = s.shaper(t.drive);
    s.wire(g, sh, outLevel, s.out);
  } else {
    s.wire(g, outLevel, s.out);
  }
  if (t.echo) echo(s, outLevel, 0.19, 0.4, 0.45, end + 0.9);
  if (t.slap) s.send(outLevel, 'slap', t.slap);
  if (t.hall) s.send(outLevel, 'hall', t.hall);
  if (t.extra) t.extra(s, mood);
}

/** Returns the recipe for a voice/mood; pitch is randomised per call. */
export function voiceRecipe(voice: VoiceId, mood: VoiceMood): (s: Synth) => void {
  const def = VOICES[voice];
  return (s: Synth) => {
    const b = def.timbre.base * s.p * jitter(0.07);
    const shape =
      mood === 'call'
        ? def.call
        : mood === 'hit'
          ? (def.hit ?? genericHit)
          : mood === 'panic'
            ? (def.panic ?? genericPanic)
            : (def.taunt ?? genericTaunt);
    render(s, def.timbre, shape(b), mood);
  };
}
