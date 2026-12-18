/**
 * AudioManager — the public audio API for the game.
 *
 * Mix graph:
 *   sfx voices ──┐
 *   music layers ─┼─> sfxBus / musicBus / ambientBus ─> masterGain ─> limiter ─> destination
 *   ambient beds ─┘
 *
 * Autoplay safety: the AudioContext is created ONLY inside `unlock()`, which
 * must be called from a user gesture. Every public method is a safe no-op
 * before unlock (or if context creation failed), and nothing ever throws —
 * the game runs silently without audio if anything goes wrong.
 */

import { FX } from '../config/balance';
import { AmbientEngine, type AmbientSpec } from './ambient';
import { MusicEngine, type MusicKind } from './music';
import { CRITICAL_SFX, SYNTHS, UI_SFX, type SfxName, type SfxOptions } from './sfx';
import { clamp, noiseBuffer, setParam, type Synth } from './synth';

export type { SfxName, SfxOptions } from './sfx';
export type { AmbientSpec } from './ambient';
export type { MusicKind } from './music';

/** Live volume settings, sampled from the caller on demand. */
export interface VolumeProvider {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  ambientVolume: number;
}

const DEFAULT_VOLUMES: VolumeProvider = {
  masterVolume: 1,
  musicVolume: 0.7,
  sfxVolume: 1,
  ambientVolume: 0.8,
};

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private ambientBus: GainNode | null = null;

  private readonly music = new MusicEngine();
  private readonly ambient = new AmbientEngine();

  /** Desired state, remembered so unlock() can start it after the gesture. */
  private musicKind: MusicKind | null = null;
  private ambientSpec: AmbientSpec | null = null;

  private activeVoices = 0;
  private paused = false;
  private disposed = false;

  constructor(private readonly getVolumes: () => VolumeProvider) {}

  /** True once the AudioContext exists and the manager is usable. */
  get unlocked(): boolean {
    return this.ctx !== null && !this.disposed;
  }

  // -- lifecycle -------------------------------------------------------------

  /**
   * Create/resume the AudioContext. MUST be called from a user gesture.
   * Safe to call repeatedly; starts any music/ambient requested beforehand.
   */
  unlock(): void {
    if (this.disposed) return;
    try {
      let ctx = this.ctx;
      if (!ctx) {
        const w = window as Window & {
          AudioContext?: typeof AudioContext;
          webkitAudioContext?: typeof AudioContext;
        };
        const Ctor = w.AudioContext ?? w.webkitAudioContext;
        if (!Ctor) return;
        const fresh = new Ctor();
        // Master chain: buses -> masterGain -> soft limiter -> destination.
        const masterGain = fresh.createGain();
        const limiter = fresh.createDynamicsCompressor();
        limiter.threshold.value = -12;
        limiter.knee.value = 10;
        limiter.ratio.value = 12;
        limiter.attack.value = 0.004;
        limiter.release.value = 0.2;
        masterGain.connect(limiter);
        limiter.connect(fresh.destination);
        const sfxBus = fresh.createGain();
        const musicBus = fresh.createGain();
        const ambientBus = fresh.createGain();
        sfxBus.connect(masterGain);
        musicBus.connect(masterGain);
        ambientBus.connect(masterGain);
        ctx = fresh;
        this.ctx = ctx;
        this.masterGain = masterGain;
        this.limiter = limiter;
        this.sfxBus = sfxBus;
        this.musicBus = musicBus;
        this.ambientBus = ambientBus;
        this.applyVolumes();
      }
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      // Start anything that was requested before unlock.
      const musicBus = this.musicBus;
      const ambientBus = this.ambientBus;
      if (this.musicKind && musicBus) {
        this.music.start(this.musicKind, ctx, musicBus);
      }
      if (this.ambientSpec && ambientBus) {
        this.ambient.set(this.ambientSpec, ctx, ambientBus);
      }
    } catch {
      // Context creation failed — run silently.
      this.failSilently();
    }
  }

  /** Stop everything, clear all timers, close the context. Idempotent. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    try {
      this.musicKind = null;
      this.ambientSpec = null;
      this.music.dispose();
      this.ambient.dispose();
      for (const node of [
        this.sfxBus,
        this.musicBus,
        this.ambientBus,
        this.masterGain,
        this.limiter,
      ]) {
        try {
          node?.disconnect();
        } catch {
          // Already gone.
        }
      }
      void this.ctx?.close();
    } catch {
      // Never throw.
    }
    this.ctx = null;
    this.masterGain = null;
    this.limiter = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.ambientBus = null;
    this.activeVoices = 0;
  }

  // -- sfx -------------------------------------------------------------------

  /**
   * Play a synthesized sound effect. No-op (never throws) when not unlocked.
   *
   * Voice cap: menu/UI sounds are dropped first (at cap-2), then all
   * non-critical sounds (at cap); shots/hits/boss sounds may push slightly
   * over `FX.maxActiveSfx`.
   */
  playSfx(name: SfxName, options?: SfxOptions): void {
    const ctx = this.ctx;
    const bus = this.sfxBus;
    if (this.disposed || !ctx || !bus) return;
    try {
      if (UI_SFX.has(name) && this.activeVoices >= FX.maxActiveSfx - 2) return;
      if (!CRITICAL_SFX.has(name) && this.activeVoices >= FX.maxActiveSfx) return;

      const panner = ctx.createStereoPanner();
      const input = ctx.createGain();
      // Per-sfx volume; the bus already carries the live sfxVolume.
      input.gain.value = clamp(options?.volume ?? 1, 0, 2);
      panner.pan.value = clamp(options?.pan ?? 0, -1, 1);
      input.connect(panner);
      panner.connect(bus);

      const state = { pending: 0, released: false };
      this.activeVoices += 1;
      const release = (): void => {
        if (state.released) return;
        state.released = true;
        this.activeVoices = Math.max(0, this.activeVoices - 1);
        try {
          input.disconnect();
          panner.disconnect();
        } catch {
          // Already gone.
        }
      };
      const track: Synth['track'] = (src, when, stopAt, cleanup = [], offset) => {
        state.pending += 1;
        src.onended = () => {
          try {
            src.disconnect();
            for (const n of cleanup) n.disconnect();
          } catch {
            // Already gone.
          }
          state.pending = Math.max(0, state.pending - 1);
          if (state.pending === 0) release();
        };
        try {
          if (offset !== undefined && src instanceof AudioBufferSourceNode) {
            src.start(when, offset);
          } else {
            src.start(when);
          }
          src.stop(stopAt);
        } catch {
          release();
        }
      };
      const s: Synth = {
        ctx,
        dest: input,
        t: ctx.currentTime + 0.005,
        rate: clamp(options?.rate ?? 1, 0.25, 4),
        buffer: (kind) => noiseBuffer(ctx, kind),
        track,
      };
      const synth = SYNTHS[name];
      if (synth) {
        try {
          synth(s);
        } catch {
          release();
        }
      } else {
        release();
      }
      if (state.pending === 0) {
        release();
      } else {
        // Safety net in case 'ended' never fires (e.g. context suspended).
        window.setTimeout(release, 10_000);
      }
    } catch {
      // Never throw from a public method.
    }
  }

  // -- music -------------------------------------------------------------------

  /** Start (or replace) the generative music. */
  startMusic(kind: 'menu' | 'round'): void {
    if (this.disposed) return;
    this.musicKind = kind;
    try {
      if (this.ctx && this.musicBus) {
        this.music.start(kind, this.ctx, this.musicBus);
      } else {
        this.music.stop();
      }
    } catch {
      // Never throw.
    }
  }

  /** Stop music and tear down its graph. */
  stopMusic(): void {
    if (this.disposed) return;
    this.musicKind = null;
    try {
      this.music.stop();
    } catch {
      // Never throw.
    }
  }

  /** 0..1 — smooth layer crossfade for the round track. */
  setMusicIntensity(v: number): void {
    if (this.disposed) return;
    try {
      this.music.setIntensity(v);
    } catch {
      // Never throw.
    }
  }

  // -- ambient ------------------------------------------------------------------

  /** Replace the ambient mix (wind/water/rain levels + creature type). */
  setAmbient(a: {
    wind: number;
    water: number;
    rain: number;
    creatures: 'frogs' | 'crickets' | 'gulls' | 'owls' | null;
  }): void {
    if (this.disposed) return;
    this.ambientSpec = { ...a };
    try {
      this.ambient.set(this.ambientSpec, this.ctx, this.ambientBus);
    } catch {
      // Never throw.
    }
  }

  /** Silence and tear down the ambient mix. */
  stopAmbient(): void {
    if (this.disposed) return;
    this.ambientSpec = null;
    try {
      this.ambient.stop();
    } catch {
      // Never throw.
    }
  }

  // -- pause / volumes -------------------------------------------------------------

  /**
   * Pause music/ambient scheduling and ramp their buses to 0 over ~0.2 s.
   * SFX remain playable. Restores on `setPaused(false)`.
   */
  setPaused(paused: boolean): void {
    if (this.disposed) return;
    this.paused = paused;
    try {
      this.music.setPaused(paused);
      this.ambient.setPaused(paused);
      const ctx = this.ctx;
      if (ctx && this.musicBus && this.ambientBus) {
        const v = this.readVolumes();
        const t = ctx.currentTime;
        const ramp = paused ? 0.2 : 0.15;
        setParam(this.musicBus.gain, paused ? 0 : v.musicVolume, t, ramp);
        setParam(this.ambientBus.gain, paused ? 0 : v.ambientVolume, t, ramp);
      }
    } catch {
      // Never throw.
    }
  }

  /** Re-read `getVolumes()` and update all gain nodes. */
  applyVolumes(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || !this.sfxBus || !this.musicBus || !this.ambientBus) return;
    try {
      const v = this.readVolumes();
      const t = ctx.currentTime;
      setParam(this.masterGain.gain, v.masterVolume, t, 0.05);
      setParam(this.sfxBus.gain, v.sfxVolume, t, 0.05);
      setParam(this.musicBus.gain, this.paused ? 0 : v.musicVolume, t, this.paused ? 0.2 : 0.1);
      setParam(this.ambientBus.gain, this.paused ? 0 : v.ambientVolume, t, this.paused ? 0.2 : 0.1);
    } catch {
      // Never throw.
    }
  }

  // -- internals ---------------------------------------------------------------------

  private readVolumes(): VolumeProvider {
    try {
      const v = this.getVolumes();
      return {
        masterVolume: clamp(v.masterVolume, 0, 1),
        musicVolume: clamp(v.musicVolume, 0, 1),
        sfxVolume: clamp(v.sfxVolume, 0, 1),
        ambientVolume: clamp(v.ambientVolume, 0, 1),
      };
    } catch {
      return { ...DEFAULT_VOLUMES };
    }
  }

  /** Context creation failed midway — drop everything, stay silent. */
  private failSilently(): void {
    try {
      void this.ctx?.close();
    } catch {
      // Ignore.
    }
    this.ctx = null;
    this.masterGain = null;
    this.limiter = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.ambientBus = null;
  }
}
