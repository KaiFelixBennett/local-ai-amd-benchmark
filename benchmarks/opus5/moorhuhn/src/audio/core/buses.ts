/**
 * Mixer graph:
 *   sfx / ui / music / ambience inputs → muffle lowpass → category volume → preMaster
 *   preMaster → master volume → glue compressor → limiter → destination
 * Reverbs are per category (sends return into the category input so volume & muffle apply).
 */
import type { NoiseBank } from './resources';
import { getNoiseBank, makeImpulse } from './resources';
import type { SynthEnv } from './synth';
import { clamp } from './util';

export interface CategoryBus {
  readonly input: GainNode;
  readonly muffle: BiquadFilterNode | null;
  readonly volume: GainNode;
  readonly trim: number;
}

export interface MixBuses {
  readonly sfx: CategoryBus;
  readonly ui: CategoryBus;
  readonly music: CategoryBus;
  readonly ambience: CategoryBus;
  readonly master: GainNode;
  readonly sfxEnv: SynthEnv;
  readonly uiEnv: SynthEnv;
  readonly musicEnv: SynthEnv;
  readonly ambienceEnv: SynthEnv;
  readonly noise: NoiseBank;
  readonly all: readonly AudioNode[];
}

/** Category trims keep music and ambience comfortably under the sfx. */
const TRIM = { sfx: 0.9, ui: 0.8, music: 0.5, ambience: 0.55 } as const;

function makeCategory(
  ctx: BaseAudioContext,
  out: AudioNode,
  trim: number,
  muffled: boolean,
  all: AudioNode[],
): CategoryBus {
  const input = ctx.createGain();
  const volume = ctx.createGain();
  volume.gain.value = trim;
  let muffle: BiquadFilterNode | null = null;
  if (muffled) {
    muffle = ctx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 20000;
    muffle.Q.value = 0.5;
    input.connect(muffle);
    muffle.connect(volume);
    all.push(muffle);
  } else {
    input.connect(volume);
  }
  volume.connect(out);
  all.push(input, volume);
  return { input, muffle, volume, trim };
}

function makeReverb(ctx: BaseAudioContext, ir: AudioBuffer, returnTo: AudioNode, all: AudioNode[]): GainNode {
  const send = ctx.createGain();
  const conv = ctx.createConvolver();
  conv.normalize = true;
  conv.buffer = ir;
  send.connect(conv);
  conv.connect(returnTo);
  all.push(send, conv);
  return send;
}

export function createBuses(ctx: BaseAudioContext, destination: AudioNode): MixBuses {
  const all: AudioNode[] = [];
  const noise = getNoiseBank(ctx);

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -1.5;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.001;
  limiter.release.value = 0.12;
  limiter.connect(destination);

  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -12;
  glue.knee.value = 8;
  glue.ratio.value = 3;
  glue.attack.value = 0.006;
  glue.release.value = 0.22;
  glue.connect(limiter);

  const master = ctx.createGain();
  master.gain.value = 1;
  master.connect(glue);
  all.push(limiter, glue, master);

  const sfx = makeCategory(ctx, master, TRIM.sfx, true, all);
  const ui = makeCategory(ctx, master, TRIM.ui, false, all);
  const music = makeCategory(ctx, master, TRIM.music, true, all);
  const ambience = makeCategory(ctx, master, TRIM.ambience, true, all);

  const slapIr = makeImpulse(ctx, 'slap');
  const hallIr = makeImpulse(ctx, 'hall');
  const sfxSlap = makeReverb(ctx, slapIr, sfx.input, all);
  const sfxHall = makeReverb(ctx, hallIr, sfx.input, all);
  const musicHall = makeReverb(ctx, hallIr, music.input, all);
  const ambHall = makeReverb(ctx, hallIr, ambience.input, all);

  return {
    sfx,
    ui,
    music,
    ambience,
    master,
    noise,
    all,
    sfxEnv: { ctx, noise, slap: sfxSlap, hall: sfxHall },
    uiEnv: { ctx, noise, slap: null, hall: null },
    musicEnv: { ctx, noise, slap: musicHall, hall: musicHall },
    ambienceEnv: { ctx, noise, slap: ambHall, hall: ambHall },
  };
}

/** Smoothly applies a linear 0..1 volume to a category (times its trim). */
export function rampVolume(
  ctx: BaseAudioContext,
  bus: CategoryBus | GainNode,
  value: number,
  trim = 1,
): void {
  const node = 'volume' in bus ? bus.volume : bus;
  const t = 'volume' in bus ? bus.trim : trim;
  const v = clamp(value, 0, 1) * t;
  const now = ctx.currentTime;
  node.gain.cancelScheduledValues(now);
  node.gain.setTargetAtTime(v, now, 0.04);
}

/** Muffle amount 0..1 → lowpass 20 kHz .. 320 Hz (exponential). */
export function applyMuffle(ctx: BaseAudioContext, buses: MixBuses, amount: number): void {
  const a = clamp(amount, 0, 1);
  const hz = 20000 * Math.pow(320 / 20000, Math.pow(a, 0.8));
  const now = ctx.currentTime;
  for (const bus of [buses.sfx, buses.music, buses.ambience]) {
    if (!bus.muffle) continue;
    bus.muffle.frequency.cancelScheduledValues(now);
    bus.muffle.frequency.setTargetAtTime(hz, now, 0.06);
    bus.muffle.Q.setTargetAtTime(0.5 + a * 0.7, now, 0.06);
  }
}

export function disconnectAll(nodes: readonly AudioNode[]): void {
  for (const n of nodes) {
    try {
      n.disconnect();
    } catch {
      // ignore
    }
  }
}
