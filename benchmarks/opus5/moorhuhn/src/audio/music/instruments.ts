/** Music instruments: each note creates only a handful of nodes and releases them on end. */
import { releaseWhenDone } from '../core/tracker';
import { midiToHz } from '../core/util';
import type { SampleBank } from './samples';
import type { BassKind, DrumId, MelodicKind, PadKind } from './songTypes';

export interface Voicing {
  readonly ctx: BaseAudioContext;
  readonly bank: SampleBank;
  /** Pitch multiplier (slow motion). */
  pitch: number;
}

const MIN = 0.0001;

export function playDrum(v: Voicing, dest: AudioNode, id: DrumId, when: number, vel: number, pan = 0): void {
  const { ctx } = v;
  const src = ctx.createBufferSource();
  src.buffer = v.bank.drums[id];
  src.playbackRate.value = v.pitch;
  const g = ctx.createGain();
  g.gain.value = vel;
  src.connect(g);
  const nodes: AudioNode[] = [g];
  if (pan !== 0) {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p);
    p.connect(dest);
    nodes.push(p);
  } else {
    g.connect(dest);
  }
  src.start(when);
  releaseWhenDone([src], nodes);
}

/** Attack → sustain → release envelope with linear segments. */
function sustainEnv(
  param: AudioParam,
  when: number,
  attack: number,
  dur: number,
  release: number,
  peak: number,
  sustain: number,
): void {
  const d = Math.max(dur, attack + 0.03);
  param.setValueAtTime(0, when);
  param.linearRampToValueAtTime(peak, when + attack);
  param.linearRampToValueAtTime(peak * sustain, when + Math.max(attack + 0.02, d * 0.5));
  param.setValueAtTime(peak * sustain, when + d);
  param.linearRampToValueAtTime(0, when + d + release);
}

function sampleNote(
  v: Voicing,
  dest: AudioNode,
  sample: { buffer: AudioBuffer; hz: number },
  when: number,
  midi: number,
  ring: number,
  vel: number,
): void {
  const { ctx } = v;
  const src = ctx.createBufferSource();
  src.buffer = sample.buffer;
  const rate = (midiToHz(midi) / sample.hz) * v.pitch;
  src.playbackRate.value = rate;
  const g = ctx.createGain();
  const natural = sample.buffer.duration / rate;
  const end = Math.min(natural, ring);
  g.gain.setValueAtTime(vel, when);
  if (end < natural) {
    g.gain.setValueAtTime(vel, when + end - 0.08);
    g.gain.linearRampToValueAtTime(0, when + end);
  }
  src.connect(g);
  g.connect(dest);
  src.start(when);
  src.stop(when + end + 0.01);
  releaseWhenDone([src], [g]);
}

function oscNote(
  v: Voicing,
  dest: AudioNode,
  when: number,
  midi: number,
  dur: number,
  vel: number,
  spec: {
    types: readonly OscillatorType[];
    detune: number;
    lp: number;
    q: number;
    attack: number;
    release: number;
    sustain: number;
    vibrato?: number;
    filterEnv?: readonly [number, number];
    scoop?: boolean;
  },
): void {
  const { ctx } = v;
  const hz = midiToHz(midi) * v.pitch;
  const end = when + Math.max(dur, spec.attack + 0.03) + spec.release + 0.05;
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.Q.value = spec.q;
  filt.frequency.value = spec.lp;
  if (spec.filterEnv) {
    filt.frequency.setValueAtTime(spec.filterEnv[0], when);
    filt.frequency.exponentialRampToValueAtTime(spec.filterEnv[1], when + 0.06);
    filt.frequency.exponentialRampToValueAtTime(Math.max(200, spec.lp), when + Math.max(0.1, dur));
  }
  const g = ctx.createGain();
  sustainEnv(g.gain, when, spec.attack, dur, spec.release, vel / spec.types.length, spec.sustain);
  const sources: AudioScheduledSourceNode[] = [];
  const nodes: AudioNode[] = [filt, g];
  spec.types.forEach((type, i) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(spec.scoop ? hz * 0.985 : hz, when);
    if (spec.scoop) o.frequency.exponentialRampToValueAtTime(hz, when + 0.05);
    if (spec.types.length > 1) o.detune.value = i === 0 ? -spec.detune : spec.detune;
    o.connect(filt);
    o.start(when);
    o.stop(end);
    sources.push(o);
  });
  if (spec.vibrato) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.4;
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0, when);
    depth.gain.linearRampToValueAtTime(hz * spec.vibrato, when + Math.min(0.3, Math.max(0.05, dur * 0.6)));
    lfo.connect(depth);
    for (const s of sources) depth.connect((s as OscillatorNode).frequency);
    lfo.start(when);
    lfo.stop(end);
    sources.push(lfo);
    nodes.push(depth);
  }
  filt.connect(g);
  g.connect(dest);
  releaseWhenDone(sources, nodes);
}

export function playMelodic(
  v: Voicing,
  dest: AudioNode,
  kind: MelodicKind,
  when: number,
  midi: number,
  dur: number,
  vel: number,
): void {
  switch (kind) {
    case 'pluck':
      sampleNote(v, dest, v.bank.pluck(midi), when, midi, dur + 0.8, vel);
      return;
    case 'glock':
      sampleNote(v, dest, v.bank.glock(midi), when, midi, dur + 1.2, vel * 0.9);
      return;
    case 'accordion':
      oscNote(v, dest, when, midi, dur, vel * 0.9, {
        types: ['sawtooth', 'sawtooth'],
        detune: 9,
        lp: 2400,
        q: 0.9,
        attack: 0.025,
        release: 0.08,
        sustain: 0.88,
      });
      return;
    case 'fiddle':
      oscNote(v, dest, when, midi, dur, vel, {
        types: ['sawtooth'],
        detune: 0,
        lp: 3000,
        q: 0.6,
        attack: 0.05,
        release: 0.12,
        sustain: 0.85,
        vibrato: 0.011,
        scoop: true,
      });
      return;
    case 'flute':
      oscNote(v, dest, when, midi, dur, vel * 1.3, {
        types: ['triangle'],
        detune: 0,
        lp: 2200,
        q: 0.5,
        attack: 0.07,
        release: 0.15,
        sustain: 0.9,
        vibrato: 0.008,
      });
      return;
    case 'brass':
      oscNote(v, dest, when, midi, dur, vel, {
        types: ['sawtooth', 'sawtooth'],
        detune: 6,
        lp: 1400,
        q: 1,
        attack: 0.03,
        release: 0.1,
        sustain: 0.8,
        filterEnv: [350, 2600],
      });
      return;
  }
}

export function playBass(
  v: Voicing,
  dest: AudioNode,
  kind: BassKind,
  when: number,
  midi: number,
  dur: number,
  vel: number,
): void {
  const { ctx } = v;
  const hz = midiToHz(midi) * v.pitch;
  const o = ctx.createOscillator();
  o.type = kind === 'saw' ? 'sawtooth' : kind === 'soft' ? 'sine' : 'triangle';
  o.frequency.value = hz;
  const g = ctx.createGain();
  const d = Math.max(0.08, dur);
  const nodes: AudioNode[] = [g];
  g.gain.setValueAtTime(MIN, when);
  g.gain.linearRampToValueAtTime(vel, when + (kind === 'soft' ? 0.02 : 0.006));
  g.gain.exponentialRampToValueAtTime(
    Math.max(MIN, vel * (kind === 'soft' ? 0.8 : 0.45)),
    when + Math.min(d, 0.25),
  );
  g.gain.setValueAtTime(Math.max(MIN, vel * (kind === 'soft' ? 0.8 : 0.45)), when + d);
  g.gain.linearRampToValueAtTime(0, when + d + 0.07);
  if (kind === 'soft') {
    o.connect(g);
  } else {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = kind === 'saw' ? 3 : 0.7;
    f.frequency.setValueAtTime(kind === 'saw' ? 1800 : 1100, when);
    f.frequency.exponentialRampToValueAtTime(
      kind === 'saw' ? 380 : 280,
      when + (kind === 'saw' ? 0.12 : 0.18),
    );
    o.connect(f);
    f.connect(g);
    nodes.push(f);
  }
  g.connect(dest);
  o.start(when);
  o.stop(when + d + 0.1);
  releaseWhenDone([o], nodes);
}

const PAD_SPEC: Record<PadKind, { types: readonly [OscillatorType, OscillatorType]; lp: number }> = {
  warm: { types: ['sawtooth', 'triangle'], lp: 900 },
  dark: { types: ['sawtooth', 'sawtooth'], lp: 520 },
  airy: { types: ['triangle', 'sine'], lp: 2600 },
  reed: { types: ['square', 'sawtooth'], lp: 1300 },
};

export function playPad(
  v: Voicing,
  dest: AudioNode,
  kind: PadKind,
  when: number,
  midis: readonly number[],
  dur: number,
  vel: number,
): void {
  const { ctx } = v;
  const spec = PAD_SPEC[kind];
  const d = Math.max(0.3, dur);
  const end = when + d + 1.0;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.Q.value = 0.5;
  f.frequency.setValueAtTime(spec.lp, when);
  f.frequency.linearRampToValueAtTime(spec.lp * 1.35, when + d * 0.5);
  f.frequency.linearRampToValueAtTime(spec.lp, when + d);
  const g = ctx.createGain();
  const peak = (vel * 0.5) / Math.sqrt(midis.length);
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(peak, when + Math.min(0.4, d * 0.3));
  g.gain.setValueAtTime(peak, when + d);
  g.gain.setTargetAtTime(0, when + d, 0.2);
  const sources: AudioScheduledSourceNode[] = [];
  for (const m of midis) {
    const hz = midiToHz(m) * v.pitch;
    spec.types.forEach((type, i) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = hz;
      o.detune.value = i === 0 ? -6 : 6;
      o.connect(f);
      o.start(when);
      o.stop(end);
      sources.push(o);
    });
  }
  f.connect(g);
  g.connect(dest);
  releaseWhenDone(sources, [f, g]);
}
