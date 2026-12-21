/** Map ambience crossfades + weather layers, driven by a coarse timer (or manually offline). */
import type { WeatherMix } from '../ids';
import type { SynthEnv } from '../core/synth';
import { clamp, rand } from '../core/util';
import type { Bed } from './beds';
import type { SceneDef, SceneId } from './scenes';
import { SCENES, WEATHER_LAYERS } from './scenes';

const HORIZON = 0.6;
const INTERVAL_MS = 100;

export class ScenePlayer {
  readonly out: GainNode;
  private readonly beds: Bed[] = [];
  private readonly next: number[];
  private stopAt = Number.POSITIVE_INFINITY;
  private stopped = false;

  constructor(
    private readonly env: SynthEnv,
    dest: AudioNode,
    private readonly def: SceneDef,
    t0: number,
    level: number,
    fade: number,
  ) {
    const ctx = env.ctx;
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0, t0);
    this.out.gain.linearRampToValueAtTime(level, t0 + Math.max(0.02, fade));
    this.out.connect(dest);
    for (const make of def.beds) this.beds.push(make(env, this.out, t0));
    this.next = def.emitters.map((e) => t0 + rand(e.gap[0] * 0.2, e.gap[1] * 0.6));
  }

  get finishedAt(): number {
    return this.stopAt;
  }

  setLevel(level: number, now: number, tau = 0.6): void {
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setTargetAtTime(level, now, tau);
  }

  fadeOut(now: number, dur: number): void {
    const g = this.out.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + Math.max(0.02, dur));
    this.stopAt = now + dur;
  }

  /** rate scales emitter density (weather level). */
  update(now: number, rate = 1): void {
    if (this.stopped) return;
    if (now > this.stopAt) {
      this.stopBeds(now);
      return;
    }
    for (const b of this.beds) b.update(now);
    this.def.emitters.forEach((e, i) => {
      let n = this.next[i] ?? now;
      if (n < now - 5) n = now + rand(0, e.gap[0]);
      let guard = 0;
      while (n < now + HORIZON && guard++ < 16) {
        if (rate > 0.02 && n < this.stopAt) e.play(this.env, this.out, Math.max(n, now + 0.01));
        n += rand(e.gap[0], e.gap[1]) / Math.max(rate, 0.05);
      }
      this.next[i] = n;
    });
  }

  dispose(now: number): void {
    this.stopBeds(now);
    try {
      this.out.disconnect();
    } catch {
      // ignore
    }
  }

  private stopBeds(now: number): void {
    if (this.stopped) return;
    this.stopped = true;
    for (const b of this.beds) b.synth.stop(now, 0.05);
  }
}

type WeatherKey = keyof WeatherMix;
const WEATHER_KEYS: readonly WeatherKey[] = ['wind', 'rain', 'storm', 'frogs', 'night', 'waves'];

interface WeatherSlot {
  level: number;
  player: ScenePlayer | null;
  zeroSince: number;
}

export class AmbienceEngine {
  private readonly bus: GainNode;
  private scene: ScenePlayer | null = null;
  private sceneId: SceneId | null = null;
  private fading: ScenePlayer[] = [];
  private readonly weather: Record<WeatherKey, WeatherSlot>;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly ctx: BaseAudioContext,
    dest: AudioNode,
    private readonly env: SynthEnv,
  ) {
    this.bus = ctx.createGain();
    this.bus.connect(dest);
    const slot = (): WeatherSlot => ({ level: 0, player: null, zeroSince: -1 });
    this.weather = { wind: slot(), rain: slot(), storm: slot(), frogs: slot(), night: slot(), waves: slot() };
  }

  get currentScene(): SceneId | null {
    return this.sceneId;
  }

  setScene(id: SceneId | null, fade = 2.5): void {
    if (id === this.sceneId) return;
    const now = this.ctx.currentTime;
    if (this.scene) {
      this.scene.fadeOut(now, fade);
      this.fading.push(this.scene);
    }
    this.scene = id ? new ScenePlayer(this.env, this.bus, SCENES[id], now, 1, fade) : null;
    this.sceneId = id;
    this.update(now);
  }

  setWeather(mix: Partial<WeatherMix>): void {
    const now = this.ctx.currentTime;
    for (const key of WEATHER_KEYS) {
      const v = mix[key];
      if (v === undefined || !Number.isFinite(v)) continue;
      const slot = this.weather[key];
      slot.level = clamp(v, 0, 1);
      if (slot.level > 0.001 && !slot.player) {
        slot.player = new ScenePlayer(this.env, this.bus, WEATHER_LAYERS[key], now, slot.level, 1.5);
      } else if (slot.player) {
        slot.player.setLevel(slot.level, now);
      }
    }
    this.update(now);
  }

  update(now = this.ctx.currentTime): void {
    this.scene?.update(now);
    this.fading = this.fading.filter((p) => {
      if (now > p.finishedAt + 0.5) {
        p.dispose(now);
        return false;
      }
      p.update(now);
      return true;
    });
    for (const key of WEATHER_KEYS) {
      const slot = this.weather[key];
      if (!slot.player) continue;
      slot.player.update(now, slot.level);
      if (slot.level <= 0.001) {
        if (slot.zeroSince < 0) slot.zeroSince = now;
        if (now - slot.zeroSince > 4) {
          slot.player.dispose(now);
          slot.player = null;
          slot.zeroSince = -1;
        }
      } else {
        slot.zeroSince = -1;
      }
    }
  }

  start(): void {
    if (this.timer !== null) return;
    this.timer = setInterval(() => {
      try {
        this.update();
      } catch (err) {
        console.warn('[audio] ambience update error', err);
      }
    }, INTERVAL_MS);
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  dispose(): void {
    this.stop();
    const now = this.ctx.currentTime;
    this.scene?.dispose(now);
    for (const p of this.fading) p.dispose(now);
    for (const key of WEATHER_KEYS) this.weather[key].player?.dispose(now);
    this.scene = null;
    this.fading = [];
    this.bus.disconnect();
  }
}
