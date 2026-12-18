import type Phaser from 'phaser';
import { FX, WORLD } from '../config/balance';

export type BurstKind =
  | 'feathers'
  | 'sparks'
  | 'splash'
  | 'smoke'
  | 'spores'
  | 'wisps'
  | 'glow'
  | 'confetti'
  | 'dust'
  | 'flash'
  | 'ring';

export type WeatherKind = 'rain' | 'leaves' | 'fireflies' | 'mist' | 'spores' | null;

export interface BurstOptions {
  count?: number;
  tint?: number | number[];
  speedScale?: number;
}

interface BurstSpec {
  texture: string;
  count: number;
  lifespanMs: number;
  config: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig;
}

/** Per-kind burst definitions. Textures are white/tintable (see src/textures). */
const BURSTS: Record<BurstKind, BurstSpec> = {
  feathers: {
    texture: 'fx_feather',
    count: 10,
    lifespanMs: 1400,
    config: {
      speed: { min: 60, max: 220 },
      angle: { min: 200, max: 340 },
      gravityY: 160,
      scale: { start: 0.9, end: 0.5 },
      alpha: { start: 1, end: 0 },
      rotate: { min: 0, max: 360 },
      lifespan: { min: 900, max: 1600 },
    },
  },
  sparks: {
    texture: 'fx_spark',
    count: 12,
    lifespanMs: 420,
    config: {
      speed: { min: 140, max: 420 },
      scale: { start: 1, end: 0 },
      alpha: { start: 1, end: 0.2 },
      blendMode: 'ADD',
      lifespan: { min: 240, max: 480 },
    },
  },
  splash: {
    texture: 'fx_splash',
    count: 10,
    lifespanMs: 700,
    config: {
      speed: { min: 90, max: 260 },
      angle: { min: 210, max: 330 },
      gravityY: 520,
      scale: { start: 0.8, end: 0.3 },
      alpha: { start: 0.9, end: 0 },
      tint: 0x7fb8e8,
      lifespan: { min: 450, max: 800 },
    },
  },
  smoke: {
    texture: 'fx_smoke',
    count: 6,
    lifespanMs: 1200,
    config: {
      speed: { min: 12, max: 55 },
      angle: { min: 240, max: 300 },
      scale: { start: 0.35, end: 1.15 },
      alpha: { start: 0.4, end: 0 },
      rotate: { min: 0, max: 360 },
      lifespan: { min: 800, max: 1400 },
    },
  },
  spores: {
    texture: 'fx_soft',
    count: 10,
    lifespanMs: 1600,
    config: {
      speed: { min: 15, max: 70 },
      scale: { start: 0.3, end: 0.05 },
      alpha: { start: 0.8, end: 0 },
      tint: 0xbfe8a0,
      blendMode: 'ADD',
      lifespan: { min: 1100, max: 1900 },
    },
  },
  wisps: {
    texture: 'fx_soft',
    count: 8,
    lifespanMs: 1500,
    config: {
      speed: { min: 20, max: 80 },
      angle: { min: 250, max: 290 },
      scale: { start: 0.5, end: 0.1 },
      alpha: { start: 0.7, end: 0 },
      tint: 0xa8c8ff,
      blendMode: 'ADD',
      lifespan: { min: 1000, max: 1700 },
    },
  },
  glow: {
    texture: 'fx_soft',
    count: 6,
    lifespanMs: 600,
    config: {
      speed: { min: 5, max: 30 },
      scale: { start: 1.4, end: 0.2 },
      alpha: { start: 0.9, end: 0 },
      blendMode: 'ADD',
      lifespan: { min: 400, max: 700 },
    },
  },
  confetti: {
    texture: 'fx_confetti',
    count: 24,
    lifespanMs: 1800,
    config: {
      speed: { min: 120, max: 380 },
      angle: { min: 220, max: 320 },
      gravityY: 420,
      rotate: { min: 0, max: 360 },
      scale: { start: 1, end: 0.8 },
      alpha: { start: 1, end: 0.4 },
      tint: [0xff5d5d, 0xffd766, 0x6ec6ff, 0x8ee87f, 0xd78ee8],
      lifespan: { min: 1200, max: 2000 },
    },
  },
  dust: {
    texture: 'fx_soft',
    count: 8,
    lifespanMs: 800,
    config: {
      speed: { min: 25, max: 90 },
      angle: { min: 180, max: 360 },
      scale: { start: 0.5, end: 0.15 },
      alpha: { start: 0.5, end: 0 },
      tint: 0xb0a088,
      lifespan: { min: 500, max: 900 },
    },
  },
  flash: {
    texture: 'fx_flash',
    count: 1,
    lifespanMs: 220,
    config: {
      speed: 0,
      scale: { start: 0.5, end: 1.6 },
      alpha: { start: 0.9, end: 0 },
      blendMode: 'ADD',
      lifespan: 220,
    },
  },
  ring: {
    texture: 'fx_ring',
    count: 1,
    lifespanMs: 450,
    config: {
      speed: 0,
      scale: { start: 0.2, end: 1.5 },
      alpha: { start: 0.8, end: 0 },
      lifespan: 450,
    },
  },
};

interface WeatherSpec {
  texture: string;
  frequencyMs: number;
  quantity: number;
  config: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig;
}

const WEATHER: Record<Exclude<WeatherKind, null>, WeatherSpec> = {
  rain: {
    texture: 'fx_rain',
    frequencyMs: 26,
    quantity: 2,
    config: {
      x: { min: -60, max: WORLD.width + 60 },
      y: -30,
      speedY: { min: 780, max: 980 },
      speedX: { min: -140, max: -60 },
      alpha: { start: 0.5, end: 0.25 },
      lifespan: 1100,
    },
  },
  leaves: {
    texture: 'fx_leaf',
    frequencyMs: 240,
    quantity: 1,
    config: {
      x: { min: -40, max: WORLD.width + 40 },
      y: { min: -30, max: WORLD.height * 0.4 },
      speedY: { min: 40, max: 110 },
      speedX: { min: -190, max: -90 },
      rotate: { min: 0, max: 360 },
      alpha: { start: 0.85, end: 0.5 },
      lifespan: 6500,
    },
  },
  fireflies: {
    texture: 'fx_soft',
    frequencyMs: 380,
    quantity: 1,
    config: {
      x: { min: 0, max: WORLD.width },
      y: { min: WORLD.height * 0.45, max: WORLD.height },
      speedY: { min: -26, max: -6 },
      speedX: { min: -14, max: 14 },
      scale: { start: 0.22, end: 0.08 },
      alpha: { start: 0.9, end: 0 },
      tint: 0xffe89a,
      blendMode: 'ADD',
      lifespan: { min: 2600, max: 5200 },
    },
  },
  mist: {
    texture: 'fx_fog',
    frequencyMs: 900,
    quantity: 1,
    config: {
      x: { min: -160, max: WORLD.width },
      y: { min: WORLD.height * 0.5, max: WORLD.height * 0.95 },
      speedX: { min: 8, max: 26 },
      speedY: { min: -4, max: 4 },
      scale: { start: 1.1, end: 1.5 },
      alpha: { start: 0.16, end: 0 },
      lifespan: { min: 7000, max: 11000 },
    },
  },
  spores: {
    texture: 'fx_soft',
    frequencyMs: 300,
    quantity: 1,
    config: {
      x: { min: 0, max: WORLD.width },
      y: { min: WORLD.height * 0.55, max: WORLD.height },
      speedY: { min: -34, max: -10 },
      speedX: { min: -10, max: 22 },
      scale: { start: 0.16, end: 0.05 },
      alpha: { start: 0.7, end: 0 },
      tint: 0xcfe8b0,
      blendMode: 'ADD',
      lifespan: { min: 3200, max: 6000 },
    },
  },
};

/**
 * Central particle effect hub: pooled burst emitters (one per kind, created
 * lazily) plus one continuous weather emitter. Particle counts scale with the
 * quality setting and the user's particle-density slider; an active-count
 * budget keeps the frame rate stable.
 */
export class ParticleFX {
  activeCount = 0;
  private scene: Phaser.Scene;
  private budget: number;
  private emitters = new Map<BurstKind, Phaser.GameObjects.Particles.ParticleEmitter>();
  private weatherEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private weatherKind: WeatherKind = null;
  private destroyed = false;

  constructor(scene: Phaser.Scene, quality: 'low' | 'medium' | 'high', density: number) {
    this.scene = scene;
    this.budget = Math.round((FX.particles[quality] / 140) * density);
  }

  /** One-shot particle burst at (x, y). Silently degrades under budget. */
  burst(x: number, y: number, kind: BurstKind, opts: BurstOptions = {}): void {
    if (this.destroyed) return;
    const spec = BURSTS[kind];
    const scaled = Math.max(1, Math.round((opts.count ?? spec.count) * (this.budget / 140)));
    const count = Math.max(1, Math.min(scaled, this.budget - this.activeCount));
    if (count <= 0) return;

    let emitter = this.emitters.get(kind);
    if (!emitter) {
      emitter = this.scene.add.particles(0, 0, spec.texture, { ...spec.config, emitting: false });
      emitter.setDepth(96);
      this.emitters.set(kind, emitter);
    }
    if (opts.tint !== undefined) emitter.particleTint = opts.tint;
    emitter.explode(count, x, y);

    this.activeCount += count;
    this.scene.time.delayedCall(spec.lifespanMs + 120, () => {
      this.activeCount = Math.max(0, this.activeCount - count);
    });
  }

  /** Start/stop the continuous ambient weather layer. */
  setWeather(kind: WeatherKind): void {
    if (this.destroyed || kind === this.weatherKind) return;
    this.weatherEmitter?.destroy();
    this.weatherEmitter = null;
    this.weatherKind = kind;
    if (!kind) return;
    const spec = WEATHER[kind];
    const quantity = Math.max(1, Math.round(spec.quantity * (this.budget / 140)));
    this.weatherEmitter = this.scene.add.particles(0, 0, spec.texture, {
      ...spec.config,
      frequency: spec.frequencyMs,
      quantity,
    });
    this.weatherEmitter.setDepth(kind === 'mist' ? 35 : 96);
  }

  get currentWeather(): WeatherKind {
    return this.weatherKind;
  }

  /** Tear everything down between rounds (no leaks). */
  reset(): void {
    this.weatherEmitter?.destroy();
    this.weatherEmitter = null;
    this.weatherKind = null;
    for (const emitter of this.emitters.values()) emitter.destroy();
    this.emitters.clear();
    this.activeCount = 0;
  }

  destroy(): void {
    this.reset();
    this.destroyed = true;
  }
}