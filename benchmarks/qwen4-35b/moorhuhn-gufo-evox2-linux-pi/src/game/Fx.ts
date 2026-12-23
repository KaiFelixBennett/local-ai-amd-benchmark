/**
 * Particle & effect manager: feathers, smoke, sparks, splashes, confetti,
 * weather, muzzle flash, score popups, hit rings and screen shake – all
 * quality-scaled and pooled through Phaser emitters.
 */
import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../config/balance';
import type { Quality } from '../core/types';

export interface FxSettings {
  quality: Quality;
  particleDensity: number;
  shakeIntensity: number;
  reducedMotion: boolean;
  reducedFlashes: boolean;
  highContrastPopups: boolean;
}

const PARTICLE_SCALE: Record<Quality, number> = { low: 0.35, medium: 0.7, high: 1 };

const BASE_QUANTITY: Record<string, number> = {
  feathers: 10,
  burst: 14,
  spark: 8,
  sparks: 8,
  sparkle: 10,
  leaf: 8,
  leaves: 8,
  wood: 7,
  water: 12,
  splash: 12,
  smoke: 6,
  firefly: 5,
  rain: 4,
  confetti: 16,
  gold: 14,
  ghost: 8,
};

export class FxManager {
  private scene: Phaser.Scene;
  private settings: FxSettings;
  private emitters = new Map<string, Phaser.GameObjects.Particles.ParticleEmitter>();
  private rain?: Phaser.GameObjects.Particles.ParticleEmitter;
  private fireflies?: Phaser.GameObjects.Particles.ParticleEmitter;
  private leaves?: Phaser.GameObjects.Particles.ParticleEmitter;
  private gun?: Phaser.GameObjects.Image;
  private gunFlash?: Phaser.GameObjects.Image;
  private flashOverlay?: Phaser.GameObjects.Rectangle;
  private darkness?: Phaser.GameObjects.Rectangle;
  private popups: Phaser.GameObjects.Text[] = [];

  constructor(scene: Phaser.Scene, settings: FxSettings) {
    this.scene = scene;
    this.settings = settings;
    this.createEmitters();
    this.createOverlays();
  }

  updateSettings(settings: FxSettings): void {
    this.settings = settings;
  }

  private scale(n: number): number {
    return Math.max(
      1,
      Math.round(n * PARTICLE_SCALE[this.settings.quality] * this.settings.particleDensity),
    );
  }

  private emitter(
    key: string,
    config: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig,
  ): Phaser.GameObjects.Particles.ParticleEmitter {
    const existing = this.emitters.get(key);
    if (existing) return existing;
    const emitter = this.scene.add.particles(0, 0, key, { emitting: false, ...config });
    emitter.setDepth(850);
    this.emitters.set(key, emitter);
    return emitter;
  }

  private createEmitters(): void {
    this.emitter('feathers', {
      speed: { min: 60, max: 240 },
      angle: { min: 0, max: 360 },
      gravityY: 160,
      lifespan: { min: 500, max: 1100 },
      scale: { start: 1, end: 0.4 },
      rotate: { min: 0, max: 360 },
      quantity: 10,
      tint: [0xffffff, 0xe8d9b0],
    });
    this.emitter('smoke', {
      speed: { min: 20, max: 90 },
      angle: { min: 200, max: 340 },
      gravityY: -40,
      lifespan: { min: 400, max: 900 },
      scale: { start: 0.5, end: 1.4 },
      alpha: { start: 0.6, end: 0 },
      quantity: 6,
    });
    this.emitter('sparks', {
      speed: { min: 120, max: 320 },
      angle: { min: 0, max: 360 },
      gravityY: 300,
      lifespan: { min: 250, max: 550 },
      scale: { start: 0.8, end: 0 },
      quantity: 8,
      blendMode: 'ADD',
    });
    this.emitter('splash', {
      speed: { min: 80, max: 260 },
      angle: { min: 200, max: 340 },
      gravityY: 500,
      lifespan: { min: 400, max: 800 },
      scale: { start: 0.9, end: 0.3 },
      quantity: 12,
      tint: 0x9fc9e8,
    });
    this.emitter('confetti', {
      speed: { min: 120, max: 380 },
      angle: { min: 200, max: 340 },
      gravityY: 260,
      lifespan: { min: 900, max: 1800 },
      scale: { start: 1, end: 0.6 },
      rotate: { min: 0, max: 360 },
      quantity: 24,
      tint: [0xff6b6b, 0xffd93d, 0x6bcb77, 0x4d96ff, 0xff9f1c],
    });
    this.emitter('spores', {
      speed: { min: 20, max: 80 },
      angle: { min: 0, max: 360 },
      gravityY: -20,
      lifespan: { min: 800, max: 1600 },
      scale: { start: 0.7, end: 0.1 },
      alpha: { start: 0.8, end: 0 },
      quantity: 14,
      tint: 0xd9b45f,
    });
    this.emitter('wood', {
      speed: { min: 80, max: 260 },
      angle: { min: 120, max: 300 },
      gravityY: 420,
      lifespan: { min: 400, max: 900 },
      scale: { start: 0.9, end: 0.4 },
      rotate: { min: 0, max: 360 },
      quantity: 10,
      tint: [0x8a6238, 0x6b4a28],
    });
    this.emitter('shell', {
      speed: { min: 140, max: 260 },
      angle: { min: 240, max: 320 },
      gravityY: 700,
      lifespan: 900,
      rotate: { min: 0, max: 360 },
      quantity: 1,
      scale: 0.9,
    });
    this.emitter('gold', {
      speed: { min: 30, max: 120 },
      angle: { min: 0, max: 360 },
      gravityY: 40,
      lifespan: { min: 400, max: 900 },
      scale: { start: 0.9, end: 0 },
      quantity: 10,
      blendMode: 'ADD',
      tint: 0xffd75e,
    });
    this.emitter('ghost', {
      speed: { min: 20, max: 70 },
      angle: { min: 0, max: 360 },
      gravityY: -60,
      lifespan: { min: 500, max: 1000 },
      scale: { start: 1, end: 0.2 },
      alpha: { start: 0.7, end: 0 },
      quantity: 10,
      tint: 0x9fd8ff,
      blendMode: 'ADD',
    });
  }

  private createOverlays(): void {
    // white flash overlay for lightning & big events
    this.flashOverlay = this.scene.add
      .rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0xffffff, 0)
      .setDepth(950);
    // darkness overlay for night/storm events
    this.darkness = this.scene.add
      .rectangle(GAME_W / 2, GAME_H / 2, GAME_W + 40, GAME_H + 40, 0x0a0e24, 0)
      .setDepth(890);
  }

  // ------------------------------------------------------------ bursts ----

  burst(kind: string, x: number, y: number, opts?: { tint?: number; quantity?: number }): void {
    const em = this.emitters.get(kind);
    if (!em) return;
    const qty = this.scale(opts?.quantity ?? BASE_QUANTITY[kind] ?? 10);
    if (opts?.tint !== undefined) em.particleTint = opts.tint;
    em.explode(qty, x, y);
  }

  featherBurst(x: number, y: number, tint: number, big = false): void {
    const em = this.emitters.get('feathers')!;
    em.particleTint = tint;
    em.explode(this.scale(big ? 18 : 10), x, y);
    this.burst('smoke', x, y, { quantity: 4 });
  }

  goldBurst(x: number, y: number): void {
    this.burst('gold', x, y, { quantity: 16 });
    this.burst('sparks', x, y, { quantity: 10, tint: 0xffd75e });
  }

  confettiRain(x?: number, y?: number): void {
    const px = x ?? GAME_W / 2;
    const py = y ?? 120;
    this.burst('confetti', px, py, { quantity: 30 });
  }

  // ------------------------------------------------------------- gun -----

  attachGun(x: number, y: number): void {
    const gun = this.scene.add.image(x, y, 'gun').setDepth(960);
    const flash = this.scene.add.image(x - 60, y - 120, 'p_muzzle').setDepth(961);
    flash.setBlendMode(Phaser.BlendModes.ADD);
    flash.setAlpha(0);
    flash.setScale(1.4);
    this.gun = gun;
    this.gunFlash = flash;
  }

  /** Fire animation: recoil, muzzle flash, smoke, shell eject. */
  gunFire(tipX: number, tipY: number): void {
    if (!this.gun) return;
    const gun = this.gun;
    this.scene.tweens.add({
      targets: gun,
      y: gun.y + 26,
      angle: gun.angle + 7,
      duration: 55,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (gun.active) gun.setAngle(0);
      },
    });
    if (this.gunFlash && !this.settings.reducedFlashes) {
      const flash = this.gunFlash;
      flash.setPosition(tipX, tipY);
      flash.setAlpha(1);
      flash.setScale(1 + Math.random() * 0.5);
      flash.setAngle(Math.random() * 360);
      this.scene.tweens.add({
        targets: flash,
        alpha: 0,
        scale: 0.4,
        duration: 90,
      });
    }
    this.burst('smoke', tipX, tipY, { quantity: 5 });
    this.burst('shell', gun.x - 30, gun.y - 40, { quantity: 1 });
  }

  getGunTip(): { x: number; y: number } {
    if (!this.gun) return { x: GAME_W / 2, y: GAME_H };
    return { x: this.gun.x - 70, y: this.gun.y - 160 };
  }

  // ------------------------------------------------------------ popups ----

  popup(
    x: number,
    y: number,
    text: string,
    opts?: {
      color?: string;
      size?: number;
      big?: boolean;
      life?: number;
      stroke?: string;
    },
  ): void {
    if (this.popups.length > 24) {
      const old = this.popups.shift();
      old?.destroy();
    }
    const size = opts?.size ?? (opts?.big ? 34 : 22);
    const t = this.scene.add
      .text(x, y, text, {
        fontFamily: '"Trebuchet MS", "Verdana", sans-serif',
        fontSize: `${size}px`,
        fontStyle: 'bold',
        color: opts?.color ?? (this.settings.highContrastPopups ? '#ffffff' : '#ffd75e'),
        stroke: opts?.stroke ?? (this.settings.highContrastPopups ? '#000000' : '#3a2317'),
        strokeThickness: this.settings.highContrastPopups ? 6 : 4,
      })
      .setOrigin(0.5)
      .setDepth(940);
    this.popups.push(t);
    const rise = opts?.big ? 90 : 60;
    this.scene.tweens.add({
      targets: t,
      y: y - rise,
      scale: { from: opts?.big ? 1.5 : 1.2, to: 1 },
      duration: opts?.big ? 500 : 350,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.scene.tweens.add({
          targets: t,
          alpha: 0,
          y: t.y - 30,
          duration: opts?.big ? 700 : 450,
          delay: opts?.big ? 500 : 250,
          onComplete: () => {
            t.destroy();
            const i = this.popups.indexOf(t);
            if (i >= 0) this.popups.splice(i, 1);
          },
        });
      },
    });
  }

  /** Multi-line breakdown popup for valuable hits. */
  breakdown(x: number, y: number, lines: string[], color = '#ffd75e'): void {
    const t = this.scene.add
      .text(x, y, lines.join('\n'), {
        fontFamily: '"Trebuchet MS", "Verdana", sans-serif',
        fontSize: '17px',
        fontStyle: 'bold',
        color,
        stroke: '#241a10',
        strokeThickness: 4,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(941)
      .setScale(0);
    this.scene.tweens.add({
      targets: t,
      scale: 1,
      duration: 260,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.scene.tweens.add({
          targets: t,
          alpha: 0,
          y: y - 46,
          duration: 600,
          delay: 900,
          onComplete: () => t.destroy(),
        });
      },
    });
  }

  hitRing(x: number, y: number, perfect: boolean): void {
    const ring = this.scene.add.image(x, y, 'p_ring').setDepth(930);
    ring.setTint(perfect ? 0xffd75e : 0xffffff);
    ring.setBlendMode(Phaser.BlendModes.ADD);
    ring.setScale(0.3);
    this.scene.tweens.add({
      targets: ring,
      scale: perfect ? 1.6 : 1.1,
      alpha: 0,
      duration: perfect ? 420 : 300,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  // ----------------------------------------------------------- weather ----

  setRain(on: boolean, windX = 0): void {
    if (on && !this.rain) {
      this.rain = this.scene.add.particles(0, -20, 'p_rain', {
        x: { min: -100, max: GAME_W + 100 },
        y: -20,
        speedY: { min: 700, max: 1000 },
        speedX: { min: windX * 0.4, max: windX * 0.4 + 60 },
        lifespan: 1400,
        quantity: this.scale(2),
        frequency: 40,
        alpha: 0.55,
      });
      this.rain.setDepth(880);
    } else if (!on && this.rain) {
      this.rain.stop();
      const r = this.rain;
      this.rain = undefined;
      this.scene.time.delayedCall(1600, () => r.destroy());
    }
  }

  setFireflies(on: boolean): void {
    if (on && !this.fireflies) {
      this.fireflies = this.scene.add.particles(0, 0, 'p_firefly', {
        x: { min: 0, max: GAME_W },
        y: { min: GAME_H * 0.4, max: GAME_H * 0.9 },
        speed: { min: 6, max: 24 },
        lifespan: 6000,
        scale: { start: 0.7, end: 0.2 },
        alpha: { start: 0, end: 1, ease: 'Sine.easeInOut' },
        quantity: 1,
        frequency: 500,
        blendMode: 'ADD',
      });
      this.fireflies.setDepth(700);
    } else if (!on && this.fireflies) {
      this.fireflies.stop();
      const f = this.fireflies;
      this.fireflies = undefined;
      this.scene.time.delayedCall(6200, () => f.destroy());
    }
  }

  setLeaves(on: boolean): void {
    if (on && !this.leaves) {
      this.leaves = this.scene.add.particles(0, -20, 'p_leaf', {
        x: { min: -50, max: GAME_W + 50 },
        y: { min: -40, max: 100 },
        speedX: { min: 20, max: 90 },
        speedY: { min: 30, max: 80 },
        rotate: { min: 0, max: 360 },
        lifespan: 9000,
        quantity: 1,
        frequency: 900,
        alpha: 0.8,
        tint: [0xc97b4a, 0xd9a441, 0x8a5a3b],
      });
      this.leaves.setDepth(700);
    } else if (!on && this.leaves) {
      this.leaves.stop();
      const l = this.leaves;
      this.leaves = undefined;
      this.scene.time.delayedCall(9200, () => l.destroy());
    }
  }

  /** Full-screen white flash (lightning). Respects reducedFlashes. */
  lightningFlash(strength = 0.75): void {
    if (!this.flashOverlay || this.settings.reducedFlashes) return;
    this.scene.tweens.add({
      targets: this.flashOverlay,
      fillAlpha: strength,
      duration: 60,
      yoyo: true,
      onComplete: () => this.flashOverlay?.setFillStyle(0xffffff, 0),
    });
  }

  setDarkness(level: number, durationMs = 800): void {
    if (!this.darkness) return;
    this.scene.tweens.add({
      targets: this.darkness,
      fillAlpha: level,
      duration: durationMs,
    });
  }

  getDarkness(): number {
    return this.darkness?.fillAlpha ?? 0;
  }

  /** Screen shake respecting the user setting & reduced motion. */
  shake(durationMs: number, intensity: number): void {
    if (this.settings.reducedMotion) intensity *= 0.3;
    intensity *= this.settings.shakeIntensity;
    if (intensity <= 0.01) return;
    this.scene.cameras.main.shake(durationMs, intensity * 0.004);
  }

  /** Quick color tint flash on the camera (subtle). */
  cameraFlash(color: number, durationMs = 120): void {
    if (this.settings.reducedFlashes) return;
    this.scene.cameras.main.flash(
      durationMs,
      (color >> 16) & 0xff,
      (color >> 8) & 0xff,
      color & 0xff,
    );
  }

  destroy(): void {
    for (const em of this.emitters.values()) em.destroy();
    this.emitters.clear();
    this.rain?.destroy();
    this.fireflies?.destroy();
    this.leaves?.destroy();
    this.gun?.destroy();
    this.gunFlash?.destroy();
    this.flashOverlay?.destroy();
    this.darkness?.destroy();
    for (const p of this.popups) p.destroy();
    this.popups = [];
  }
}
