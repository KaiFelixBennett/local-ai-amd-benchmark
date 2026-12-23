/**
 * Synthese-Bausteine für prozedurale Sounds (Web Audio API).
 */
export type OscType = OscillatorType;

export type ToneOptions = {
  freq: number;
  endFreq?: number;
  type?: OscType;
  duration: number;
  attack?: number;
  decay?: number;
  gain?: number;
  /** Detune in Cents. */
  detune?: number;
  filterFreq?: number;
  filterQ?: number;
  filterType?: BiquadFilterType;
};

export type NoiseOptions = {
  duration: number;
  gain?: number;
  attack?: number;
  filterFreq?: number;
  filterEndFreq?: number;
  filterType?: BiquadFilterType;
  filterQ?: number;
  /** Bandbreite bei bandpass. */
  playbackRate?: number;
};

let noiseCache: AudioBuffer | null = null;

export function getNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
  if (noiseCache && noiseCache.duration >= seconds && noiseCache.sampleRate === ctx.sampleRate) {
    return noiseCache;
  }
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let seed = 1234567;
  for (let i = 0; i < len; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = (seed / 4294967296) * 2 - 1;
  }
  noiseCache = buf;
  return buf;
}

export function playTone(
  ctx: AudioContext,
  dest: AudioNode,
  o: ToneOptions,
  when = 0,
): OscillatorNode {
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, t0);
  if (o.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.endFreq), t0 + o.duration);
  }
  if (o.detune) osc.detune.value = o.detune;
  const g = ctx.createGain();
  const peak = o.gain ?? 0.3;
  const a = o.attack ?? 0.005;
  const d = o.decay ?? 0.1;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + a);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.3), t0 + a + d);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.duration);
  let node: AudioNode = osc;
  if (o.filterFreq) {
    const f = ctx.createBiquadFilter();
    f.type = o.filterType ?? 'lowpass';
    f.frequency.value = o.filterFreq;
    f.Q.value = o.filterQ ?? 1;
    osc.connect(f);
    node = f;
  }
  node.connect(g);
  g.connect(dest);
  osc.start(t0);
  osc.stop(t0 + o.duration + 0.05);
  return osc;
}

export function playNoise(
  ctx: AudioContext,
  dest: AudioNode,
  o: NoiseOptions,
  when = 0,
): AudioBufferSourceNode {
  const t0 = ctx.currentTime + when;
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  src.loop = true;
  src.playbackRate.value = o.playbackRate ?? 1;
  const f = ctx.createBiquadFilter();
  f.type = o.filterType ?? 'lowpass';
  f.frequency.setValueAtTime(o.filterFreq ?? 2000, t0);
  if (o.filterEndFreq !== undefined) {
    f.frequency.exponentialRampToValueAtTime(Math.max(20, o.filterEndFreq), t0 + o.duration);
  }
  f.Q.value = o.filterQ ?? 0.7;
  const g = ctx.createGain();
  const peak = o.gain ?? 0.3;
  const a = o.attack ?? 0.003;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.duration);
  src.connect(f);
  f.connect(g);
  g.connect(dest);
  src.start(t0, Math.random() * 1.5);
  src.stop(t0 + o.duration + 0.05);
  return src;
}

/** Kurzer gefilterter Knall für Percussion. */
export function playKick(ctx: AudioContext, dest: AudioNode, when = 0, gain = 0.5): void {
  playTone(
    ctx,
    dest,
    { freq: 150, endFreq: 45, type: 'sine', duration: 0.25, gain, decay: 0.15 },
    when,
  );
}

export function playHat(
  ctx: AudioContext,
  dest: AudioNode,
  when = 0,
  gain = 0.08,
  duration = 0.05,
): void {
  playNoise(ctx, dest, { duration, gain, filterType: 'highpass', filterFreq: 6000 }, when);
}

export function playSnare(ctx: AudioContext, dest: AudioNode, when = 0, gain = 0.15): void {
  playNoise(
    ctx,
    dest,
    { duration: 0.14, gain, filterType: 'bandpass', filterFreq: 1800, filterQ: 0.8 },
    when,
  );
  playTone(
    ctx,
    dest,
    { freq: 200, endFreq: 120, duration: 0.1, gain: gain * 0.6, type: 'triangle' },
    when,
  );
}

/** Sanfter Pad-Klang mit zwei leicht verstimmten Oszillatoren. */
export function playPad(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  duration: number,
  when = 0,
  gain = 0.06,
): void {
  const t0 = ctx.currentTime + when;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.6, duration * 0.3));
  g.gain.setValueAtTime(gain, t0 + duration * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 1400;
  for (const det of [-7, 6]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = freq;
    o.detune.value = det;
    o.connect(f);
    o.start(t0);
    o.stop(t0 + duration + 0.05);
  }
  f.connect(g);
  g.connect(dest);
}

export function midiToFreq(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}
