/**
 * AudioEngine – public facade of the procedural audio system (no Phaser, no files).
 * The AudioContext is created lazily inside `unlock()` (call from a user gesture).
 */
import type { MapId } from '../game/types';
import type {
  MusicStingId,
  MusicTrackId,
  PlayOptions,
  SfxId,
  VoiceId,
  VoiceMood,
  VolumeSettings,
  WeatherMix,
} from './ids';
import { AmbienceEngine } from './ambience/AmbienceEngine';
import type { MixBuses } from './core/buses';
import { applyMuffle, createBuses, disconnectAll, rampVolume } from './core/buses';
import { Synth } from './core/synth';
import type { SynthEnv } from './core/synth';
import { clamp, finite, jitter } from './core/util';
import type { VoiceLimit } from './core/voicePool';
import { VoicePool } from './core/voicePool';
import { MusicEngine } from './music/MusicEngine';
import type { SfxRecipe } from './sfx';
import { DEFAULT_LIMIT, SFX_LIMITS, SFX_RECIPES, SFX_TRIM, UI_SFX, VOICE_LIMIT, voiceRecipe } from './sfx';

type AudioContextCtor = new (options?: AudioContextOptions) => AudioContext;

function audioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | void> {
  return Promise.race([p, new Promise<void>((resolve) => setTimeout(resolve, ms))]);
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private buses: MixBuses | null = null;
  private music: MusicEngine | null = null;
  private ambience: AmbienceEngine | null = null;
  private readonly pool: VoicePool;
  private unlocking: Promise<void> | null = null;
  private sweepTimer: ReturnType<typeof setInterval> | null = null;
  private unsupported = false;
  private disposed = false;
  private appSuspended = false;
  private volumes: VolumeSettings;
  private muffle = 0;
  private timeScale = 1;
  private sfxPitch = 1;
  private musicTrack: MusicTrackId | null = null;
  private musicFade = 1.5;
  private intensity = 1;
  private finale = false;
  private scene: MapId | 'menu' | null = null;
  private readonly weather: WeatherMix;

  constructor() {
    this.pool = new VoicePool(32);
    this.volumes = { master: 1, music: 1, sfx: 1, ambience: 1 };
    this.weather = { wind: 0, rain: 0, storm: 0, frogs: 0, night: 0, waves: 0 };
  }

  /** True once the AudioContext is running. */
  get ready(): boolean {
    return !this.disposed && this.ctx !== null && this.ctx.state === 'running';
  }

  /** Currently playing sfx voices. */
  get activeVoices(): number {
    return this.pool.count;
  }

  /** 'none' before unlock, 'unsupported' without Web Audio, otherwise the context state. */
  get contextState(): string {
    if (this.unsupported) return 'unsupported';
    return this.ctx ? (this.ctx.state as string) : 'none';
  }

  get currentMusic(): MusicTrackId | null {
    return this.musicTrack;
  }

  unlock(): Promise<void> {
    if (this.disposed || this.unsupported || this.ready) return Promise.resolve();
    if (this.unlocking) return this.unlocking;
    this.unlocking = this.doUnlock()
      .catch((err: unknown) => console.warn('[audio] unlock failed', err))
      .finally(() => {
        this.unlocking = null;
      });
    return this.unlocking;
  }

  setVolumes(v: VolumeSettings): void {
    this.volumes = {
      master: clamp(finite(v.master, 1), 0, 1),
      music: clamp(finite(v.music, 1), 0, 1),
      sfx: clamp(finite(v.sfx, 1), 0, 1),
      ambience: clamp(finite(v.ambience, 1), 0, 1),
    };
    this.applyVolumes();
  }

  play(id: SfxId, opts?: PlayOptions): void {
    if (!this.ready || !this.buses) return;
    const recipe = SFX_RECIPES[id];
    if (!recipe) return;
    const ui = UI_SFX.has(id);
    const b = this.buses;
    this.spawn(
      id,
      recipe,
      opts,
      ui ? b.ui.input : b.sfx.input,
      ui ? b.uiEnv : b.sfxEnv,
      SFX_LIMITS[id] ?? DEFAULT_LIMIT,
      SFX_TRIM[id] ?? 1,
      !ui,
    );
  }

  voice(voice: VoiceId, mood: VoiceMood, opts?: PlayOptions): void {
    if (!this.ready || !this.buses) return;
    this.spawn(
      `voice:${voice}`,
      voiceRecipe(voice, mood),
      opts,
      this.buses.sfx.input,
      this.buses.sfxEnv,
      VOICE_LIMIT,
      1,
      true,
    );
  }

  setMusic(track: MusicTrackId | null, fadeSec = 1.5): void {
    this.musicTrack = track;
    this.musicFade = clamp(finite(fadeSec, 1.5), 0, 10);
    this.music?.setTrack(track, this.musicFade);
  }

  setMusicIntensity(level: number): void {
    this.intensity = clamp(finite(level, 0), 0, 1);
    this.music?.setIntensity(this.intensity);
  }

  setMusicFinale(on: boolean): void {
    this.finale = on;
    this.music?.setFinale(on);
  }

  sting(id: MusicStingId): void {
    if (!this.ready) return;
    this.music?.sting(id);
  }

  setAmbience(map: MapId | 'menu' | null): void {
    this.scene = map;
    this.ambience?.setScene(map);
  }

  setWeather(mix: Partial<WeatherMix>): void {
    for (const key of Object.keys(this.weather) as (keyof WeatherMix)[]) {
      const v = mix[key];
      if (v !== undefined && Number.isFinite(v)) this.weather[key] = clamp(v, 0, 1);
    }
    this.ambience?.setWeather(this.weather);
  }

  setMuffle(amount: number): void {
    this.muffle = clamp(finite(amount, 0), 0, 1);
    if (this.ctx && this.buses) applyMuffle(this.ctx, this.buses, this.muffle);
  }

  setTimeScale(scale: number): void {
    this.timeScale = clamp(finite(scale, 1), 0.2, 1);
    this.sfxPitch = 1 - (1 - this.timeScale) * 0.3;
    this.music?.setTimeScale(this.timeScale);
  }

  suspend(): void {
    this.appSuspended = true;
    this.stopTimers();
    const ctx = this.ctx;
    if (ctx && ctx.state === 'running')
      ctx.suspend().catch((err: unknown) => console.warn('[audio] suspend failed', err));
  }

  resume(): void {
    this.appSuspended = false;
    const ctx = this.ctx;
    if (!ctx || this.disposed || ctx.state === 'closed') return;
    ctx
      .resume()
      .then(() => {
        if (!this.appSuspended && !this.disposed) this.startTimers();
      })
      .catch((err: unknown) => console.warn('[audio] resume failed', err));
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopTimers();
    const ctx = this.ctx;
    if (ctx) {
      try {
        this.pool.stopAll(ctx.currentTime);
        this.music?.dispose();
        this.ambience?.dispose();
        if (this.buses) disconnectAll(this.buses.all);
      } catch (err) {
        console.warn('[audio] dispose error', err);
      }
      if (ctx.state !== 'closed') ctx.close().catch(() => undefined);
    }
    this.music = null;
    this.ambience = null;
    this.buses = null;
    this.ctx = null;
  }

  // ------------------------------------------------------------------ internals

  private async doUnlock(): Promise<void> {
    if (!this.ctx) {
      const Ctor = audioContextCtor();
      if (!Ctor) {
        this.unsupported = true;
        console.warn('[audio] Web Audio API unavailable – running silent');
        return;
      }
      try {
        this.ctx = new Ctor({ latencyHint: 'interactive' });
      } catch (err) {
        this.unsupported = true;
        console.warn('[audio] could not create AudioContext – running silent', err);
        return;
      }
      this.build(this.ctx);
    }
    const ctx = this.ctx;
    if (this.disposed || ctx.state === 'closed') return;
    if (ctx.state !== 'running') {
      try {
        await withTimeout(ctx.resume(), 2000);
      } catch (err) {
        console.warn('[audio] resume rejected', err);
      }
    }
    if ((ctx.state as string) === 'running' && !this.appSuspended) this.startTimers();
  }

  private build(ctx: AudioContext): void {
    try {
      const buses = createBuses(ctx, ctx.destination);
      this.buses = buses;
      this.applyVolumes();
      applyMuffle(ctx, buses, this.muffle);
      this.music = new MusicEngine(ctx, buses.music.input, buses.musicEnv);
      this.music.setIntensity(this.intensity);
      this.music.setFinale(this.finale);
      this.music.setTimeScale(this.timeScale);
      this.music.setTrack(this.musicTrack, this.musicFade);
      this.ambience = new AmbienceEngine(ctx, buses.ambience.input, buses.ambienceEnv);
      this.ambience.setScene(this.scene);
      this.ambience.setWeather(this.weather);
      ctx.onstatechange = () => {
        if (this.disposed) return;
        if (ctx.state === 'running' && !this.appSuspended) this.startTimers();
      };
    } catch (err) {
      console.warn('[audio] failed to build audio graph', err);
      this.unsupported = true;
    }
  }

  private applyVolumes(): void {
    const ctx = this.ctx;
    const b = this.buses;
    if (!ctx || !b) return;
    rampVolume(ctx, b.master, this.volumes.master);
    rampVolume(ctx, b.sfx, this.volumes.sfx);
    rampVolume(ctx, b.ui, this.volumes.sfx);
    rampVolume(ctx, b.music, this.volumes.music);
    rampVolume(ctx, b.ambience, this.volumes.ambience);
  }

  private spawn(
    key: string,
    recipe: SfxRecipe,
    opts: PlayOptions | undefined,
    dest: AudioNode,
    env: SynthEnv,
    limit: VoiceLimit,
    trim: number,
    scaled: boolean,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const volume = clamp(finite(opts?.volume, 1), 0, 2) * jitter(0.04) * trim;
    if (volume <= 0.0001) return;
    if (!this.pool.allow(key, now, limit)) return;
    this.pool.makeRoom(key, now, limit);
    const pitch = clamp(finite(opts?.pitch, 1), 0.25, 4) * jitter(0.04) * (scaled ? this.sfxPitch : 1);
    const pan = clamp(finite(opts?.pan, 0), -1, 1);
    const s = new Synth(env, dest, {
      t0: now + 0.005,
      pitch,
      variant: Math.floor(finite(opts?.variant, 0)),
      gain: volume,
    });
    if (pan !== 0) s.insert(s.panner(pan));
    try {
      recipe(s);
    } catch (err) {
      console.warn(`[audio] sound "${key}" failed`, err);
      s.abort();
      return;
    }
    this.pool.add(key, s, now);
    s.finish(() => this.pool.remove(s));
  }

  private startTimers(): void {
    this.music?.start();
    this.ambience?.start();
    if (this.sweepTimer === null) {
      this.sweepTimer = setInterval(() => {
        if (this.ctx) this.pool.sweep(this.ctx.currentTime);
      }, 1000);
    }
  }

  private stopTimers(): void {
    this.music?.stop();
    this.ambience?.stop();
    if (this.sweepTimer !== null) clearInterval(this.sweepTimer);
    this.sweepTimer = null;
  }
}
