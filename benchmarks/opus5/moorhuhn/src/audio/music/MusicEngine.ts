/**
 * Real-time music: lookahead scheduler (setInterval ~25 ms, ~120 ms ahead on the
 * AudioContext clock), crossfades between tracks, intensity, finale, slow-mo and stings.
 */
import type { MusicStingId, MusicTrackId } from '../ids';
import type { SynthEnv } from '../core/synth';
import { clamp } from '../core/util';
import type { MusicState } from './player';
import { TrackPlayer } from './player';
import type { SampleBank } from './samples';
import { getSampleBank } from './samples';
import { getSong } from './songs';
import { playSting } from './stings';

const LOOKAHEAD = 0.12;
const INTERVAL_MS = 25;

export class MusicEngine {
  private readonly trackBus: GainNode;
  private readonly stingBus: GainNode;
  private readonly nodes: AudioNode[] = [];
  private readonly bank: SampleBank;
  private readonly state: MusicState = { intensity: 1, tempo: 1, pitch: 1, finale: false };
  private players: TrackPlayer[] = [];
  private current: TrackPlayer | null = null;
  private timeScale = 1;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly ctx: BaseAudioContext,
    dest: AudioNode,
    env: SynthEnv,
  ) {
    this.trackBus = ctx.createGain();
    this.stingBus = ctx.createGain();
    this.stingBus.gain.value = 0.9;
    this.trackBus.connect(dest);
    this.stingBus.connect(dest);
    this.nodes.push(this.trackBus, this.stingBus);
    if (env.hall) {
      const a = ctx.createGain();
      a.gain.value = 0.14;
      const b = ctx.createGain();
      b.gain.value = 0.2;
      this.trackBus.connect(a);
      this.stingBus.connect(b);
      a.connect(env.hall);
      b.connect(env.hall);
      this.nodes.push(a, b);
    }
    this.bank = getSampleBank(ctx);
  }

  get track(): MusicTrackId | null {
    return this.current?.id ?? null;
  }

  get intensity(): number {
    return this.state.intensity;
  }

  setTrack(id: MusicTrackId | null, fade = 1.5): void {
    if ((this.current?.id ?? null) === id) return;
    const now = this.ctx.currentTime;
    const f = clamp(Number.isFinite(fade) ? fade : 1.5, 0.05, 10);
    if (this.current) this.current.fadeOut(now, f);
    this.current = null;
    if (id) {
      const player = new TrackPlayer(id, this.ctx, this.trackBus, getSong(id), this.bank, now + 0.06);
      player.fadeIn(now, f);
      this.players.push(player);
      this.current = player;
    }
    this.pump();
  }

  setIntensity(level: number): void {
    this.state.intensity = clamp(Number.isFinite(level) ? level : 0, 0, 1);
  }

  setFinale(on: boolean): void {
    this.state.finale = on;
    this.applyTempo();
  }

  setTimeScale(scale: number): void {
    this.timeScale = clamp(Number.isFinite(scale) ? scale : 1, 0.2, 1);
    this.applyTempo();
  }

  sting(id: MusicStingId): void {
    const now = this.ctx.currentTime + 0.03;
    const dur = playSting(
      { ctx: this.ctx, bank: this.bank, pitch: this.state.pitch },
      this.stingBus,
      id,
      now,
    );
    const g = this.trackBus.gain;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(0.45, now, 0.05);
    g.setTargetAtTime(1, now + dur * 0.8, 0.4);
  }

  /** Schedules all players up to the lookahead horizon and removes finished ones. */
  pump(): void {
    const now = this.ctx.currentTime;
    const keep: TrackPlayer[] = [];
    for (const p of this.players) {
      if (p !== this.current && now > p.stopTime + 3) {
        p.dispose();
        continue;
      }
      p.resync(now);
      p.schedule(now + LOOKAHEAD, this.state);
      keep.push(p);
    }
    this.players = keep;
  }

  start(): void {
    if (this.timer !== null) return;
    this.timer = setInterval(() => {
      try {
        this.pump();
      } catch (err) {
        console.warn('[audio] music scheduler error', err);
      }
    }, INTERVAL_MS);
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  dispose(): void {
    this.stop();
    for (const p of this.players) p.dispose();
    this.players = [];
    this.current = null;
    for (const n of this.nodes) n.disconnect();
  }

  private applyTempo(): void {
    this.state.tempo = (this.state.finale ? 1.08 : 1) * (0.55 + 0.45 * this.timeScale);
    this.state.pitch = 1 - (1 - this.timeScale) * 0.22;
  }
}
