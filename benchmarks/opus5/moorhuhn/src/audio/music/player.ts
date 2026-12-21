/**
 * TrackPlayer: tick-accurate scheduler for one song. `schedule(until)` is pure
 * with respect to wall time so it works for real-time lookahead and offline rendering.
 */
import type { MusicTrackId } from '../ids';
import { rand, smoothstep } from '../core/util';
import type { Voicing } from './instruments';
import { playBass, playDrum, playMelodic, playPad } from './instruments';
import type { SampleBank } from './samples';
import type { Chord, LayerId, ParsedBar, ParsedDrum, ParsedSong } from './songTypes';
import { arpMidi, bassMidi, padVoicing } from './theory';

export interface MusicState {
  intensity: number;
  /** Tempo multiplier (finale, slow-mo). */
  tempo: number;
  pitch: number;
  finale: boolean;
}

const LAYERS: readonly LayerId[] = ['base', 'perc', 'lead', 'full', 'finale'];
const THRESHOLD: Readonly<Record<LayerId, number>> = {
  base: 0,
  perc: 0.33,
  lead: 0.66,
  full: 0.95,
  finale: 2,
};

export function layerLevel(layer: LayerId, intensity: number, finale: boolean): number {
  if (layer === 'base') return 1;
  if (layer === 'finale') return finale ? 1 : 0;
  const th = THRESHOLD[layer];
  return smoothstep(th - 0.14, th, intensity);
}

function chordAt(bar: ParsedBar, tick: number): Chord | null {
  for (const c of bar.chords) if (tick >= c.tick && tick < c.tick + c.len) return c.chord;
  return bar.chords[0]?.chord ?? null;
}

export class TrackPlayer {
  readonly out: GainNode;
  private readonly layerGain: Record<LayerId, GainNode>;
  private readonly level: Record<LayerId, number> = { base: 0, perc: 0, lead: 0, full: 0, finale: 0 };
  private readonly audibleUntil: Record<LayerId, number> = { base: 0, perc: 0, lead: 0, full: 0, finale: 0 };
  private readonly voicing: Voicing;
  private nextTime: number;
  private bar = 0;
  private tick = 0;
  private stopAt = Number.POSITIVE_INFINITY;
  private first = true;

  constructor(
    readonly id: MusicTrackId,
    ctx: BaseAudioContext,
    dest: AudioNode,
    private readonly song: ParsedSong,
    bank: SampleBank,
    start: number,
  ) {
    this.out = ctx.createGain();
    this.out.connect(dest);
    const mk = (): GainNode => {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(this.out);
      return g;
    };
    this.layerGain = { base: mk(), perc: mk(), lead: mk(), full: mk(), finale: mk() };
    this.voicing = { ctx, bank, pitch: 1 };
    this.nextTime = start;
  }

  get stopTime(): number {
    return this.stopAt;
  }

  fadeIn(now: number, dur: number): void {
    const g = this.out.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(0, now);
    g.linearRampToValueAtTime(1, now + Math.max(0.02, dur));
  }

  fadeOut(now: number, dur: number): void {
    const g = this.out.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + Math.max(0.02, dur));
    this.stopAt = Math.min(this.stopAt, now + dur);
  }

  /** After a suspension the clock may have jumped: continue from now instead of catching up. */
  resync(now: number): void {
    if (this.nextTime < now - 0.08) this.nextTime = now + 0.03;
  }

  schedule(until: number, st: MusicState): void {
    let guard = 0;
    while (this.nextTime < until && this.nextTime < this.stopAt && guard++ < 256) {
      this.scheduleTick(this.nextTime, st);
      this.nextTime += this.tickDuration(this.tick, st);
      this.tick++;
      if (this.tick >= this.song.ticksPerBar) {
        this.tick = 0;
        this.bar++;
      }
    }
  }

  dispose(): void {
    for (const l of LAYERS) this.layerGain[l].disconnect();
    this.out.disconnect();
  }

  private beatSeconds(st: MusicState): number {
    return 60 / (this.song.def.bpm * Math.max(0.2, st.tempo));
  }

  private tickDuration(k: number, st: MusicState): number {
    const beat = this.beatSeconds(st);
    const tpb = this.song.ticksPerBeat;
    const pos = this.song.swingPos;
    if (pos) {
      const kb = k % tpb;
      return ((pos[kb + 1] as number) - (pos[kb] as number)) * beat;
    }
    return beat / tpb;
  }

  private active(layer: LayerId, t: number): boolean {
    return this.level[layer] > 0.001 || t < this.audibleUntil[layer];
  }

  private updateLayers(t: number, st: MusicState): void {
    const def = this.song.def;
    const eff = def.fixedIntensity ?? Math.max(def.intensityFloor ?? 0, st.intensity);
    const tau = this.beatSeconds(st) * 0.35;
    for (const layer of LAYERS) {
      const target = layerLevel(layer, eff, st.finale);
      const g = this.layerGain[layer].gain;
      if (this.first) {
        g.setValueAtTime(target, t);
      } else if (Math.abs(target - this.level[layer]) > 0.001) {
        g.setTargetAtTime(target, t, tau);
        if (target < this.level[layer]) this.audibleUntil[layer] = t + tau * 6;
      }
      this.level[layer] = target;
    }
    this.first = false;
  }

  private scheduleTick(t: number, st: MusicState): void {
    const song = this.song;
    const def = song.def;
    const secIdx = def.order[Math.floor(this.bar / 8) % def.order.length] ?? 0;
    const section = song.sections[secIdx];
    if (!section) return;
    const barIdx = this.bar % 8;
    const bar = section.bars[barIdx % Math.max(1, section.bars.length)];
    const k = this.tick;
    const tickSec = (this.beatSeconds(st) * song.beatsPerBar) / song.ticksPerBar;
    const v = this.voicing;
    v.pitch = st.pitch;
    if (k === 0) this.updateLayers(t, st);
    const L = this.layerGain;
    const mix = song.mix;
    const accent = k === 0 ? 1.06 : k % song.ticksPerBeat === 0 ? 1 : 0.9;
    const human = (): number => t + Math.random() * 0.007;
    const hv = (x: number): number => x * accent * rand(0.86, 1.0);

    if (bar) {
      if (this.active('base', t)) {
        for (const c of bar.chords) {
          if (c.tick === k) playPad(v, L.base, def.pad, t, padVoicing(c.chord), c.len * tickSec, mix.pad);
        }
        for (const b of section.bass) {
          if (b.tick !== k) continue;
          const c = chordAt(bar, k);
          if (c)
            playBass(v, L.base, def.bass, human(), bassMidi(c, b.deg), b.len * tickSec * 0.9, hv(mix.bass));
        }
      }
      if (this.active('lead', t)) {
        for (const n of bar.lead) {
          if (n.tick === k)
            playMelodic(v, L.lead, section.leadInst, human(), n.midi, n.len * tickSec * 0.95, hv(mix.lead));
        }
      }
      const cl = def.counterLayer ?? 'full';
      if (this.active(cl, t)) {
        for (const n of bar.counter) {
          if (n.tick === k)
            playMelodic(v, L[cl], def.counter, human(), n.midi, n.len * tickSec * 0.95, hv(mix.counter));
        }
      }
      const al = def.arpLayer ?? 'full';
      if (this.active(al, t)) {
        for (const a of section.arp) {
          if (a.tick !== k) continue;
          const c = chordAt(bar, k);
          if (c) playMelodic(v, L[al], def.arpInst, human(), arpMidi(c, a.deg), a.len * tickSec, hv(mix.arp));
        }
      }
    }

    const lastBar = barIdx === 7;
    const drum = (d: ParsedDrum, layer: LayerId): void => {
      if (!this.active(layer, t)) return;
      const pat = lastBar && d.fill ? d.fill : d.hits;
      const vel = pat[k] ?? 0;
      if (vel > 0) playDrum(v, L[layer], d.drum, human(), hv(vel * d.vel * mix.drums), d.pan);
    };
    for (const d of section.drums) drum(d, d.layer);
    for (const d of song.finale) drum(d, 'finale');
  }
}
