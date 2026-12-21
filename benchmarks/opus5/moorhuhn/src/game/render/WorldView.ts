/**
 * The painted hunting ground: parallax layers, drifting clouds and fog banks,
 * swaying vegetation, water shimmer, waves, weather overlays (rain, darkness,
 * colour grading, lightning) and the panning camera.
 */
import Phaser from 'phaser';
import { ENV_ART } from '../config/envArt';
import { MAPS, type MapConfig } from '../config/maps';
import {
  DEPTH,
  LAYER_IDS,
  LAYER_SCROLL,
  layerWidth,
  VIEW_H,
  VIEW_W,
  WORLD_W,
  type LayerId,
} from '../config/world';
import { clamp, damp } from '../core/math';
import type { CombinedEffects } from '../systems/eventDirector';
import type { MapId } from '../types';
import type { Settings } from '../../save/schema';
import { texKey } from './TextureFactory';

const LAYER_DEPTH: Record<LayerId, number> = {
  sky: DEPTH.sky,
  far: DEPTH.far,
  mid: DEPTH.mid,
  near: DEPTH.near,
  front: DEPTH.front,
};

interface SwaySprite {
  sprite: Phaser.GameObjects.Image;
  amount: number;
  phase: number;
  speed: number;
}

interface Drifter {
  sprite: Phaser.GameObjects.Image;
  speed: number;
  minX: number;
  maxX: number;
  baseAlpha: number;
  bob: number;
  phase: number;
}

export interface PanInput {
  pointerX: number;
  pointerActive: boolean;
  left: boolean;
  right: boolean;
  stick: number;
}

export class WorldView {
  private readonly scene: Phaser.Scene;
  private readonly getSettings: () => Settings;
  map: MapId | null = null;
  private config: MapConfig | null = null;
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  private readonly sways: SwaySprite[] = [];
  private readonly clouds: Drifter[] = [];
  private readonly fogs: Drifter[] = [];
  private readonly frontFogs: Drifter[] = [];
  private readonly tiles: {
    sprite: Phaser.GameObjects.TileSprite;
    speed: number;
    bob: number;
    baseY: number;
  }[] = [];
  private darkness!: Phaser.GameObjects.Rectangle;
  private grade!: Phaser.GameObjects.Rectangle;
  private lightningBolt!: Phaser.GameObjects.Image;
  private rain: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private ambient: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private moonGlow: Phaser.GameObjects.Image | null = null;
  private time = 0;
  private panVelocity = 0;
  private gust = 0;
  private gustTarget = 0;
  private gustTimer = 0;
  private lightningTimer = 3;
  private lastRainWind = Number.NaN;
  /** Horizontal wind currently affecting targets (px/s). */
  wind = 0;
  onLightning: (() => void) | null = null;
  attractPan = false;

  constructor(scene: Phaser.Scene, getSettings: () => Settings) {
    this.scene = scene;
    this.getSettings = getSettings;
  }

  get mapConfig(): MapConfig {
    if (!this.config) throw new Error('WorldView not built');
    return this.config;
  }

  build(map: MapId, layerScale: number): void {
    this.destroyMapObjects();
    this.map = map;
    this.config = MAPS[map];
    const cfg = this.config;
    const scene = this.scene;
    const cam = scene.cameras.main;
    cam.setBounds(0, 0, WORLD_W, VIEW_H);
    cam.setBackgroundColor(cfg.palette.skyTop);

    for (const layer of LAYER_IDS) {
      const img = scene.add
        .image(0, 0, texKey.layer(map, layer))
        .setOrigin(0, 0)
        .setScale(1 / layerScale)
        .setScrollFactor(LAYER_SCROLL[layer], 1)
        .setDepth(LAYER_DEPTH[layer]);
      if (layer === 'front') img.setY(0);
      this.track(img);
    }

    if (cfg.weather.night) {
      this.moonGlow = scene.add
        .image(1300, 230, texKey.particle('glow'))
        .setScrollFactor(LAYER_SCROLL.sky, 1)
        .setDepth(DEPTH.skyDecor)
        .setScale(9)
        .setAlpha(0.25)
        .setTint(0xcfe4ff)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.track(this.moonGlow);
    }

    // Clouds on the sky plane.
    const skyW = layerWidth('sky') + 600;
    for (let i = 0; i < cfg.weather.clouds; i++) {
      const sprite = scene.add
        .image(
          Math.random() * skyW - 300,
          60 + Math.random() * 300,
          texKey.env('cloud'),
          `0_${i % ENV_ART.cloud.frames}`,
        )
        .setScrollFactor(0.12, 1)
        .setDepth(DEPTH.skyDecor)
        .setScale(0.7 + Math.random() * 0.8)
        .setTint(cfg.weather.night ? 0x6a78a8 : cfg.id === 'nebelmoor' ? 0xffd9b8 : 0xf4f8ff)
        .setAlpha(cfg.weather.night ? 0.35 : 0.85);
      this.clouds.push({
        sprite,
        speed: 6 + Math.random() * 14,
        minX: -400,
        maxX: skyW,
        baseAlpha: sprite.alpha,
        bob: 0,
        phase: Math.random() * 6,
      });
      this.track(sprite);
    }

    // Fog banks between the far/mid and mid/near planes.
    const fogPlanes: { depth: number; sf: number; y: number }[] = [
      { depth: DEPTH.farDecor, sf: 0.4, y: 690 },
      { depth: DEPTH.midDecor, sf: 0.75, y: 780 },
    ];
    for (let i = 0; i < cfg.weather.fogBanks; i++) {
      const plane = fogPlanes[i % fogPlanes.length]!;
      const width = VIEW_W + (WORLD_W - VIEW_W) * plane.sf + 800;
      const sprite = scene.add
        .image(Math.random() * width - 400, plane.y + Math.random() * 60, texKey.env('fogBank'), `0_${i % 2}`)
        .setScrollFactor(plane.sf, 1)
        .setDepth(plane.depth)
        .setScale(1.2 + Math.random() * 0.8, 0.8 + Math.random() * 0.4)
        .setTint(cfg.palette.fog)
        .setAlpha(0.45);
      this.fogs.push({
        sprite,
        speed: 8 + Math.random() * 10,
        minX: -700,
        maxX: width,
        baseAlpha: 0.45,
        bob: 10,
        phase: Math.random() * 6,
      });
      this.track(sprite);
    }
    // Front fog used by fog events – drifting across everything with gaps.
    for (let i = 0; i < 5; i++) {
      const sprite = scene.add
        .image(
          Math.random() * (VIEW_W + 1600) - 800,
          150 + i * 150 + Math.random() * 60,
          texKey.env('fogBank'),
          `0_${i % 2}`,
        )
        .setScrollFactor(0.9, 1)
        .setDepth(DEPTH.weather - 2)
        .setScale(1.6 + Math.random(), 1.1 + Math.random() * 0.6)
        .setTint(cfg.palette.fog)
        .setAlpha(0);
      this.frontFogs.push({
        sprite,
        speed: 30 + Math.random() * 30,
        minX: -900,
        maxX: VIEW_W + 1200 + WORLD_W * 0.9,
        baseAlpha: 0.7,
        bob: 30,
        phase: Math.random() * 6,
      });
      this.track(sprite);
    }

    // Swaying decor.
    for (const d of cfg.decor) {
      const spec = ENV_ART[d.kind];
      const sf = LAYER_SCROLL[d.layer];
      const depth =
        d.layer === 'front' ? DEPTH.front + 1 : d.layer === 'near' ? DEPTH.nearDecor : DEPTH.midDecor;
      const sprite = scene.add
        .image(d.x, d.y, texKey.env(d.kind), `0_${d.frame ?? 0}`)
        .setOrigin(spec.originX, spec.originY)
        .setScrollFactor(sf, 1)
        .setDepth(depth)
        .setScale((d.scale ?? 1) * (d.flipX ? -1 : 1), d.scale ?? 1)
        .setAlpha(d.alpha ?? 1);
      if (cfg.weather.night && d.kind === 'glowPlant') sprite.setBlendMode(Phaser.BlendModes.NORMAL);
      this.sways.push({
        sprite,
        amount: (d.sway ?? 0) * 0.05,
        phase: Math.random() * Math.PI * 2,
        speed: 1 + Math.random() * 0.6,
      });
      this.track(sprite);
    }

    // Water glints and waves.
    for (const w of cfg.water) {
      const shimmer = scene.add
        .tileSprite(w.x0, w.y + 4, w.x1 - w.x0, 60, texKey.env('waterShimmer'), '0_0')
        .setOrigin(0, 0)
        .setDepth(DEPTH.nearDecor - 1)
        .setAlpha(cfg.weather.night ? 0.55 : 0.4)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.tiles.push({ sprite: shimmer, speed: 18, bob: 2, baseY: shimmer.y });
      this.track(shimmer);
      if (map === 'sturmklippen') {
        for (let i = 0; i < 2; i++) {
          const wave = scene.add
            .tileSprite(w.x0, w.y - 40 + i * 34, w.x1 - w.x0, 120, texKey.env('waveStrip'), '0_0')
            .setOrigin(0, 0)
            .setDepth(DEPTH.nearDecor - 2 + i)
            .setAlpha(0.9 - i * 0.2);
          this.tiles.push({ sprite: wave, speed: (i === 0 ? -40 : 60) * 1, bob: 8 + i * 4, baseY: wave.y });
          this.track(wave);
        }
      }
    }

    // Overlays.
    this.grade = scene.add
      .rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W + 400, VIEW_H + 400, 0xffffff, 1)
      .setScrollFactor(0)
      .setDepth(DEPTH.weather)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setAlpha(0);
    this.darkness = scene.add
      .rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W + 400, VIEW_H + 400, 0x05060f, 1)
      .setScrollFactor(0)
      .setDepth(DEPTH.weather + 1)
      .setAlpha(0);
    this.lightningBolt = scene.add
      .image(0, 0, texKey.particle('lightning'))
      .setScrollFactor(0.1, 1)
      .setDepth(DEPTH.skyDecor + 1)
      .setAlpha(0)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.track(this.grade, this.darkness, this.lightningBolt);

    this.rain = scene.add.particles(0, 0, texKey.particle('rainStreak'), {
      x: { min: -200, max: VIEW_W + 200 },
      y: -60,
      lifespan: 900,
      speedY: { min: 1500, max: 1900 },
      speedX: 0,
      scale: { min: 0.7, max: 1.2 },
      alpha: { start: 0.55, end: 0.25 },
      frequency: 30,
      quantity: 2,
      emitting: false,
    });
    this.rain.setScrollFactor(0).setDepth(DEPTH.weather + 2);
    this.track(this.rain);

    const ambientTexture = cfg.weather.fireflies ? 'glow' : cfg.weather.leaves ? 'leaf' : 'droplet';
    this.ambient = scene.add.particles(0, 0, texKey.particle(ambientTexture), {
      x: { min: 0, max: WORLD_W },
      y: cfg.weather.fireflies ? { min: 420, max: 900 } : { min: -40, max: 500 },
      lifespan: cfg.weather.fireflies ? { min: 2500, max: 4500 } : { min: 4000, max: 7000 },
      speedX: { min: -30, max: 30 },
      speedY: cfg.weather.fireflies
        ? { min: -25, max: 15 }
        : cfg.weather.spray
          ? { min: -60, max: -20 }
          : { min: 30, max: 80 },
      scale: cfg.weather.fireflies ? { start: 0.25, end: 0.05 } : { min: 0.5, max: 0.9 },
      alpha: cfg.weather.fireflies ? { start: 0.95, end: 0 } : { start: 0.8, end: 0 },
      rotate: cfg.weather.leaves ? { min: -180, max: 180 } : 0,
      tint: cfg.weather.fireflies
        ? [0xd9f27a, 0xa6ffcf]
        : cfg.weather.leaves
          ? [0xd9823a, 0xb5562a, 0xe0b04a]
          : [0xe6f6ff],
      blendMode: cfg.weather.fireflies ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL,
      frequency: cfg.weather.fireflies ? 160 : cfg.weather.leaves ? 420 : 260,
      quantity: 1,
      emitting: cfg.weather.fireflies || cfg.weather.leaves || cfg.weather.spray,
    });
    this.ambient.setDepth(cfg.weather.fireflies ? DEPTH.nearDecor + 1 : DEPTH.effects - 1);
    this.track(this.ambient);

    this.wind = cfg.weather.baseWind;
    this.lastRainWind = Number.NaN;
  }

  private track(...objs: Phaser.GameObjects.GameObject[]): void {
    this.objects.push(...objs);
  }

  /** Ground y on the near plane at world x. */
  groundY(x: number): number {
    const profile = this.mapConfig.groundProfile;
    let y = profile[0]![1];
    for (let i = 1; i < profile.length; i++) {
      const b = profile[i]!;
      const a = profile[i - 1]!;
      if (x <= b[0]) {
        y = a[1] + ((b[1] - a[1]) * (x - a[0])) / Math.max(1, b[0] - a[0]);
        return y;
      }
      y = b[1];
    }
    return y;
  }

  /** A short strong gust (windmill, flag). */
  addGust(strength: number, seconds: number): void {
    this.gustTarget = strength;
    this.gustTimer = seconds;
  }

  panTo(worldX: number, durationMs: number): void {
    const cam = this.scene.cameras.main;
    const target = clamp(worldX - VIEW_W / 2, 0, WORLD_W - VIEW_W);
    this.scene.tweens.add({ targets: cam, scrollX: target, duration: durationMs, ease: 'Sine.InOut' });
  }

  updateCamera(dt: number, input: PanInput): void {
    const cam = this.scene.cameras.main;
    if (this.attractPan) {
      const target = (WORLD_W - VIEW_W) * (0.5 + 0.5 * Math.sin(this.time * 0.05));
      cam.scrollX = damp(cam.scrollX, target, 1.2, dt);
      return;
    }
    let desired = 0;
    const edge = VIEW_W * 0.12;
    if (this.getSettings().edgePan && input.pointerActive) {
      if (input.pointerX < edge) desired = -Math.pow(1 - input.pointerX / edge, 1.5);
      else if (input.pointerX > VIEW_W - edge)
        desired = Math.pow((input.pointerX - (VIEW_W - edge)) / edge, 1.5);
    }
    if (input.left) desired = -1;
    if (input.right) desired = 1;
    if (Math.abs(input.stick) > 0.15) desired = input.stick;
    this.panVelocity = damp(this.panVelocity, desired * 1500, 10, dt);
    cam.scrollX = clamp(cam.scrollX + this.panVelocity * dt, 0, WORLD_W - VIEW_W);
  }

  update(dt: number, fx: CombinedEffects): void {
    if (!this.config) return;
    const cfg = this.config;
    const s = this.getSettings();
    this.time += dt;

    // Wind: base + events + gusts.
    this.gustTimer -= dt;
    if (this.gustTimer <= 0) this.gustTarget = 0;
    if (fx.gusts && Math.random() < dt * 0.4) this.addGust((Math.random() < 0.5 ? -1 : 1) * 160, 1.5);
    this.gust = damp(this.gust, this.gustTarget, 3, dt);
    this.wind = cfg.weather.baseWind + fx.wind + this.gust;

    const reduced = s.reducedMotion ? 0.4 : 1;
    const windSway = clamp(this.wind / 300, -1, 1);
    for (const sw of this.sways) {
      const base = Math.sin(this.time * sw.speed + sw.phase) * sw.amount * reduced;
      sw.sprite.rotation = base + windSway * sw.amount * 1.8;
    }
    for (const c of this.clouds) {
      c.sprite.x += (c.speed + this.wind * 0.08) * dt;
      if (c.sprite.x > c.maxX) c.sprite.x = c.minX;
      if (c.sprite.x < c.minX) c.sprite.x = c.maxX;
      c.sprite.setAlpha(c.baseAlpha * (1 - fx.darkness * 0.5));
    }
    const fogBase = cfg.weather.fogBanks > 2 ? 0.5 : 0.3;
    for (const f of this.fogs) {
      f.sprite.x += (f.speed + this.wind * 0.05) * dt;
      if (f.sprite.x > f.maxX) f.sprite.x = f.minX;
      f.sprite.setAlpha(clamp(fogBase + fx.fog * 0.5 + Math.sin(this.time * 0.3 + f.phase) * 0.08, 0, 0.95));
    }
    for (const f of this.frontFogs) {
      f.sprite.x += (f.speed * (fx.fog > 0 ? 1 : 0.4) + this.wind * 0.1) * dt;
      if (f.sprite.x > f.maxX) f.sprite.x = f.minX;
      const pulse = 0.55 + 0.45 * Math.sin(this.time * 0.45 + f.phase);
      f.sprite.setAlpha(fx.fog * f.baseAlpha * pulse);
      f.sprite.y += Math.sin(this.time * 0.2 + f.phase) * f.bob * dt * 0.2;
    }
    for (const t of this.tiles) {
      t.sprite.tilePositionX += t.speed * dt;
      t.sprite.y = t.baseY + Math.sin(this.time * 1.4 + t.speed) * t.bob;
    }
    if (this.moonGlow) this.moonGlow.setAlpha(0.22 + Math.sin(this.time * 0.6) * 0.05 + fx.darkness * 0.2);

    // Grading & darkness.
    if (fx.tint !== null) {
      this.grade.setFillStyle(fx.tint, 1);
      this.grade.setAlpha(clamp(Math.max(fx.darkness, fx.fog * 0.5, 0.35), 0, 1));
    } else {
      this.grade.setAlpha(damp(this.grade.alpha, 0, 3, dt));
    }
    this.darkness.setAlpha(fx.darkness * 0.62);

    // Rain.
    const rain = Math.max(fx.rain, cfg.weather.rain * (s.quality === 'low' ? 0.5 : 1));
    if (this.rain) {
      if (rain > 0.03) {
        const freq = Math.max(6, 60 - rain * 54);
        this.rain.setFrequency(freq, s.quality === 'low' ? 1 : 2);
        this.rain.emitting = true;
        const w = Math.round(this.wind / 40) * 40;
        if (w !== this.lastRainWind) {
          this.lastRainWind = w;
          this.rain.setParticleSpeed(w * 1.6, 1700);
          this.rain.updateConfig({ rotate: -Phaser.Math.RadToDeg(Math.atan2(w * 1.6, 1700)) });
        }
      } else {
        this.rain.emitting = false;
      }
    }
    if (this.ambient) {
      this.ambient.emitting =
        s.particles > 0.05 &&
        (cfg.weather.fireflies || cfg.weather.leaves || cfg.weather.spray || fx.fireflies);
    }

    // Lightning.
    if (fx.lightning) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 2.5 + Math.random() * 4;
        this.strikeLightning(s);
      }
    }
  }

  private strikeLightning(s: Settings): void {
    const cam = this.scene.cameras.main;
    const x = cam.scrollX * 0.1 + 200 + Math.random() * (VIEW_W - 400);
    this.lightningBolt
      .setPosition(x, 260)
      .setScale(1.2 + Math.random(), 2.2 + Math.random())
      .setAngle(Math.random() * 20 - 10)
      .setAlpha(s.reducedFlashes ? 0.35 : 1);
    this.scene.tweens.add({ targets: this.lightningBolt, alpha: 0, duration: 260, ease: 'Quad.Out' });
    this.onLightning?.();
  }

  /** Visible world x range. */
  get viewLeft(): number {
    return this.scene.cameras.main.scrollX;
  }

  destroyMapObjects(): void {
    for (const o of this.objects) o.destroy();
    this.objects.length = 0;
    this.sways.length = 0;
    this.clouds.length = 0;
    this.fogs.length = 0;
    this.frontFogs.length = 0;
    this.tiles.length = 0;
    this.rain = null;
    this.ambient = null;
    this.moonGlow = null;
  }

  destroy(): void {
    this.destroyMapObjects();
    this.map = null;
    this.config = null;
  }
}
