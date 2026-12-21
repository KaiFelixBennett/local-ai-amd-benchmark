/**
 * Game-feel toolbox: pooled particle emitters, floating score popups, flashes,
 * screen shake, hitstop and slow motion. All intensities respect accessibility
 * settings (screenshake, particle density, reduced motion / flashes).
 */
import Phaser from 'phaser';
import type { ParticleTextureId } from './art/contracts';
import { DEPTH, VIEW_H, VIEW_W } from '../config/world';
import type { Settings } from '../../save/schema';
import { texKey } from './TextureFactory';

type EmitterKey =
  | 'feathers'
  | 'featherSmall'
  | 'smoke'
  | 'sparks'
  | 'stars'
  | 'droplets'
  | 'leaves'
  | 'confetti'
  | 'dust'
  | 'glow'
  | 'coins'
  | 'spores'
  | 'woodChips'
  | 'straw'
  | 'pumpkin'
  | 'shards'
  | 'bubbles';

interface EmitterDef {
  texture: ParticleTextureId;
  config: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig;
  depth?: number;
}

const DEFS: Record<EmitterKey, EmitterDef> = {
  feathers: {
    texture: 'feather',
    config: {
      lifespan: { min: 900, max: 1700 },
      speed: { min: 90, max: 420 },
      angle: { min: 0, max: 360 },
      rotate: { min: -180, max: 180 },
      scale: { start: 0.9, end: 0.5 },
      alpha: { start: 1, end: 0 },
      gravityY: 260,
      emitting: false,
    },
  },
  featherSmall: {
    texture: 'featherSmall',
    config: {
      lifespan: { min: 600, max: 1100 },
      speed: { min: 60, max: 260 },
      angle: { min: 0, max: 360 },
      rotate: { min: -180, max: 180 },
      scale: { start: 1, end: 0.4 },
      alpha: { start: 1, end: 0 },
      gravityY: 200,
      emitting: false,
    },
  },
  smoke: {
    texture: 'smoke',
    config: {
      lifespan: { min: 500, max: 900 },
      speed: { min: 20, max: 90 },
      angle: { min: 0, max: 360 },
      scale: { start: 0.5, end: 1.6 },
      alpha: { start: 0.55, end: 0 },
      gravityY: -40,
      emitting: false,
    },
  },
  sparks: {
    texture: 'spark',
    config: {
      lifespan: { min: 200, max: 450 },
      speed: { min: 250, max: 700 },
      angle: { min: 0, max: 360 },
      scale: { start: 0.8, end: 0 },
      alpha: { start: 1, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    },
  },
  stars: {
    texture: 'star',
    config: {
      lifespan: { min: 500, max: 900 },
      speed: { min: 120, max: 360 },
      angle: { min: 0, max: 360 },
      rotate: { min: 0, max: 360 },
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0.2 },
      emitting: false,
    },
  },
  droplets: {
    texture: 'droplet',
    config: {
      lifespan: { min: 500, max: 900 },
      speed: { min: 150, max: 520 },
      angle: { min: 220, max: 320 },
      scale: { start: 1, end: 0.4 },
      alpha: { start: 0.95, end: 0 },
      gravityY: 1300,
      emitting: false,
    },
  },
  leaves: {
    texture: 'leaf',
    config: {
      lifespan: { min: 1400, max: 2600 },
      speed: { min: 40, max: 200 },
      angle: { min: 0, max: 360 },
      rotate: { min: -180, max: 180 },
      scale: { start: 1, end: 0.6 },
      alpha: { start: 1, end: 0 },
      gravityY: 120,
      emitting: false,
    },
  },
  confetti: {
    texture: 'confetti',
    config: {
      lifespan: { min: 1200, max: 2200 },
      speed: { min: 200, max: 700 },
      angle: { min: 200, max: 340 },
      rotate: { min: -180, max: 180 },
      scale: { start: 1, end: 0.6 },
      alpha: { start: 1, end: 0 },
      gravityY: 700,
      tint: [0xe8553a, 0xf2c14e, 0x5cc3cf, 0x8fd16a, 0xff7ad9, 0xffffff],
      emitting: false,
    },
  },
  dust: {
    texture: 'dust',
    config: {
      lifespan: { min: 400, max: 900 },
      speed: { min: 30, max: 160 },
      angle: { min: 180, max: 360 },
      scale: { start: 0.8, end: 1.8 },
      alpha: { start: 0.6, end: 0 },
      gravityY: -20,
      emitting: false,
    },
  },
  glow: {
    texture: 'glow',
    config: {
      lifespan: { min: 500, max: 1100 },
      speed: { min: 40, max: 220 },
      angle: { min: 0, max: 360 },
      scale: { start: 0.6, end: 0 },
      alpha: { start: 0.9, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    },
  },
  coins: {
    texture: 'coin',
    config: {
      lifespan: { min: 800, max: 1400 },
      speed: { min: 260, max: 640 },
      angle: { min: 200, max: 340 },
      rotate: { min: -180, max: 180 },
      scale: { start: 0.9, end: 0.6 },
      alpha: { start: 1, end: 0 },
      gravityY: 1100,
      emitting: false,
    },
  },
  spores: {
    texture: 'spore',
    config: {
      lifespan: { min: 1400, max: 2600 },
      speed: { min: 20, max: 130 },
      angle: { min: 0, max: 360 },
      scale: { start: 0.6, end: 1.6 },
      alpha: { start: 0.8, end: 0 },
      gravityY: -30,
      emitting: false,
    },
  },
  woodChips: {
    texture: 'woodChip',
    config: {
      lifespan: { min: 600, max: 1100 },
      speed: { min: 200, max: 560 },
      angle: { min: 200, max: 340 },
      rotate: { min: -180, max: 180 },
      scale: { start: 1, end: 0.7 },
      alpha: { start: 1, end: 0 },
      gravityY: 1200,
      emitting: false,
    },
  },
  straw: {
    texture: 'straw',
    config: {
      lifespan: { min: 800, max: 1500 },
      speed: { min: 120, max: 420 },
      angle: { min: 0, max: 360 },
      rotate: { min: -180, max: 180 },
      scale: { start: 1, end: 0.6 },
      alpha: { start: 1, end: 0 },
      gravityY: 500,
      emitting: false,
    },
  },
  pumpkin: {
    texture: 'pumpkinBit',
    config: {
      lifespan: { min: 600, max: 1100 },
      speed: { min: 200, max: 620 },
      angle: { min: 190, max: 350 },
      rotate: { min: -180, max: 180 },
      scale: { start: 1.1, end: 0.6 },
      alpha: { start: 1, end: 0 },
      gravityY: 1300,
      emitting: false,
    },
  },
  shards: {
    texture: 'shard',
    config: {
      lifespan: { min: 500, max: 900 },
      speed: { min: 150, max: 500 },
      angle: { min: 180, max: 360 },
      rotate: { min: -180, max: 180 },
      scale: { start: 1, end: 0.5 },
      alpha: { start: 1, end: 0 },
      gravityY: 1300,
      emitting: false,
    },
  },
  bubbles: {
    texture: 'bubble',
    config: {
      lifespan: { min: 800, max: 1600 },
      speed: { min: 30, max: 120 },
      angle: { min: 240, max: 300 },
      scale: { start: 0.5, end: 1.1 },
      alpha: { start: 0.9, end: 0 },
      gravityY: -60,
      emitting: false,
    },
  },
};

interface Popup {
  text: Phaser.GameObjects.Text;
  active: boolean;
}

export type PopupStyle = 'normal' | 'perfect' | 'bonus' | 'penalty' | 'big' | 'info';

const POPUP_COLORS: Record<PopupStyle, { fill: string; stroke: string; size: number }> = {
  normal: { fill: '#fff6e0', stroke: '#2a1b12', size: 34 },
  perfect: { fill: '#ffe14d', stroke: '#3a1d05', size: 44 },
  bonus: { fill: '#8ff0ff', stroke: '#06283a', size: 38 },
  penalty: { fill: '#ff6b5a', stroke: '#2a0805', size: 40 },
  big: { fill: '#ffd24d', stroke: '#3a1405', size: 64 },
  info: { fill: '#ffffff', stroke: '#1a1a2a', size: 28 },
};

export class Effects {
  private readonly scene: Phaser.Scene;
  private readonly getSettings: () => Settings;
  private readonly emitters = new Map<EmitterKey, Phaser.GameObjects.Particles.ParticleEmitter>();
  private readonly screenEmitters = new Map<EmitterKey, Phaser.GameObjects.Particles.ParticleEmitter>();
  private readonly popups: Popup[] = [];
  private flashRect!: Phaser.GameObjects.Rectangle;
  private vignette!: Phaser.GameObjects.Rectangle;
  private hitstopMs = 0;
  private slowmo = 1;
  private slowmoTween: Phaser.Tweens.Tween | null = null;
  private readonly slowmoHolder = { value: 1 };

  constructor(scene: Phaser.Scene, getSettings: () => Settings) {
    this.scene = scene;
    this.getSettings = getSettings;
  }

  create(): void {
    for (const key of Object.keys(DEFS) as EmitterKey[]) {
      const def = DEFS[key];
      const world = this.scene.add.particles(0, 0, texKey.particle(def.texture), def.config);
      world.setDepth(def.depth ?? DEPTH.effects);
      this.emitters.set(key, world);
    }
    for (const key of ['smoke', 'sparks', 'confetti', 'feathers', 'glow'] as const) {
      const def = DEFS[key];
      const screen = this.scene.add.particles(0, 0, texKey.particle(def.texture), def.config);
      screen.setScrollFactor(0);
      screen.setDepth(key === 'confetti' || key === 'feathers' ? DEPTH.popups : DEPTH.gun + 1);
      this.screenEmitters.set(key, screen);
    }
    this.flashRect = this.scene.add
      .rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W + 200, VIEW_H + 200, 0xffffff, 1)
      .setScrollFactor(0)
      .setDepth(DEPTH.flash)
      .setAlpha(0)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.vignette = this.scene.add
      .rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W + 200, VIEW_H + 200, 0xff2a1a, 1)
      .setScrollFactor(0)
      .setDepth(DEPTH.flash - 1)
      .setAlpha(0);
  }

  private get density(): number {
    const s = this.getSettings();
    const q = s.quality === 'low' ? 0.5 : s.quality === 'medium' ? 0.75 : 1;
    return Math.max(0, s.particles) * q;
  }

  private count(n: number): number {
    const d = n * this.density;
    return Math.max(d > 0 ? 1 : 0, Math.round(d));
  }

  burst(key: EmitterKey, x: number, y: number, n: number, tint?: number, screen = false): void {
    const emitter = screen ? this.screenEmitters.get(key) : this.emitters.get(key);
    if (!emitter) return;
    const c = this.count(n);
    if (c <= 0) return;
    if (tint !== undefined) emitter.setParticleTint(tint);
    emitter.explode(c, x, y);
    if (tint !== undefined) emitter.setParticleTint(0xffffff);
  }

  /** Continuous emission helper for trails (call per frame with probability). */
  trail(key: EmitterKey, x: number, y: number, chancePerSec: number, dt: number, tint?: number): void {
    if (Math.random() < chancePerSec * dt * this.density) this.burst(key, x, y, 1, tint);
  }

  get activeParticles(): number {
    let n = 0;
    for (const e of this.emitters.values()) n += e.getAliveParticleCount();
    for (const e of this.screenEmitters.values()) n += e.getAliveParticleCount();
    return n;
  }

  // ------------------------------------------------------------------ popups

  private acquirePopup(): Popup {
    let popup = this.popups.find((p) => !p.active);
    if (!popup) {
      if (this.popups.length >= 40) {
        popup = this.popups[0]!;
        this.scene.tweens.killTweensOf(popup.text);
      } else {
        const text = this.scene.add
          .text(0, 0, '', {
            fontFamily: '"Trebuchet MS", "Segoe UI", system-ui, sans-serif',
            fontStyle: '900',
            fontSize: '34px',
            color: '#ffffff',
            stroke: '#2a1b12',
            strokeThickness: 8,
            align: 'center',
          })
          .setOrigin(0.5)
          .setDepth(DEPTH.popups);
        popup = { text, active: false };
        this.popups.push(popup);
      }
    }
    popup.active = true;
    return popup;
  }

  popup(x: number, y: number, message: string, style: PopupStyle = 'normal', screen = false): void {
    const popup = this.acquirePopup();
    const colors = POPUP_COLORS[style];
    const t = popup.text;
    const hc = this.getSettings().highContrastHits;
    t.setText(message)
      .setPosition(x, y)
      .setScrollFactor(screen ? 0 : 1)
      .setFontSize(colors.size * (hc ? 1.15 : 1))
      .setColor(hc && style === 'normal' ? '#ffff00' : colors.fill)
      .setStroke(hc ? '#000000' : colors.stroke, hc ? 10 : 8)
      .setAlpha(1)
      .setScale(0.4)
      .setVisible(true)
      .setAngle(style === 'penalty' ? -6 : Phaser.Math.Between(-4, 4));
    const rise = this.getSettings().reducedMotion ? 40 : 90;
    this.scene.tweens.add({ targets: t, scale: 1, duration: 160, ease: 'Back.Out' });
    this.scene.tweens.add({
      targets: t,
      y: y - rise,
      alpha: 0,
      delay: style === 'big' ? 700 : 380,
      duration: style === 'big' ? 700 : 520,
      ease: 'Cubic.In',
      onComplete: () => {
        popup.active = false;
        t.setVisible(false);
      },
    });
  }

  /** Small breakdown list under a significant hit. */
  breakdown(x: number, y: number, lines: string[]): void {
    const popup = this.acquirePopup();
    const t = popup.text;
    t.setText(lines.join('\n'))
      .setPosition(x, y + 46)
      .setScrollFactor(1)
      .setFontSize(20)
      .setColor('#fff2cc')
      .setStroke('#2a1b12', 6)
      .setAlpha(0)
      .setScale(1)
      .setAngle(0)
      .setVisible(true);
    this.scene.tweens.add({ targets: t, alpha: 1, duration: 120 });
    this.scene.tweens.add({
      targets: t,
      alpha: 0,
      y: y + 20,
      delay: 900,
      duration: 400,
      onComplete: () => {
        popup.active = false;
        t.setVisible(false);
      },
    });
  }

  // ------------------------------------------------------------------ screen feedback

  flash(color: number, alpha: number, durationMs = 120): void {
    const s = this.getSettings();
    const a = s.reducedFlashes ? Math.min(alpha, 0.08) : alpha;
    if (a <= 0) return;
    this.scene.tweens.killTweensOf(this.flashRect);
    this.flashRect.setFillStyle(color, 1).setAlpha(a);
    this.scene.tweens.add({ targets: this.flashRect, alpha: 0, duration: durationMs, ease: 'Quad.Out' });
  }

  damageVignette(): void {
    this.scene.tweens.killTweensOf(this.vignette);
    this.vignette.setAlpha(this.getSettings().reducedFlashes ? 0.06 : 0.18);
    this.scene.tweens.add({ targets: this.vignette, alpha: 0, duration: 400 });
  }

  shake(intensity: number, durationMs: number): void {
    const s = this.getSettings();
    const scale = s.screenshake * (s.reducedMotion ? 0.3 : 1);
    if (scale <= 0.01) return;
    this.scene.cameras.main.shake(durationMs, intensity * scale, false);
  }

  hitstop(ms: number): void {
    if (this.getSettings().reducedMotion) ms *= 0.5;
    this.hitstopMs = Math.max(this.hitstopMs, ms);
  }

  slowMotion(scale: number, holdMs: number): void {
    const s = this.getSettings();
    const target = s.reducedMotion ? Math.max(scale, 0.7) : scale;
    this.slowmoTween?.stop();
    this.slowmoHolder.value = target;
    this.slowmo = target;
    this.slowmoTween = this.scene.tweens.add({
      targets: this.slowmoHolder,
      value: 1,
      delay: holdMs,
      duration: 350,
      ease: 'Sine.InOut',
      onUpdate: () => {
        this.slowmo = this.slowmoHolder.value;
      },
    });
  }

  /** Advance real-time based effects; returns the world time scale for this frame. */
  update(realDtMs: number): number {
    if (this.hitstopMs > 0) {
      this.hitstopMs -= realDtMs;
      return 0.04;
    }
    return this.slowmo;
  }

  get slowmoValue(): number {
    return this.slowmo;
  }

  shockwave(x: number, y: number, color: number, scale = 1): void {
    const ring = this.scene.add
      .image(x, y, texKey.particle('ring'))
      .setDepth(DEPTH.effects)
      .setTint(color)
      .setScale(0.2 * scale)
      .setAlpha(0.9)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: ring,
      scale: 2.4 * scale,
      alpha: 0,
      duration: 420,
      ease: 'Cubic.Out',
      onComplete: () => ring.destroy(),
    });
  }

  resetTransient(): void {
    this.hitstopMs = 0;
    this.slowmoTween?.stop();
    this.slowmo = 1;
    for (const p of this.popups) {
      this.scene.tweens.killTweensOf(p.text);
      p.active = false;
      p.text.setVisible(false);
    }
    for (const e of this.emitters.values()) e.killAll();
    for (const e of this.screenEmitters.values()) e.killAll();
  }

  destroy(): void {
    for (const e of this.emitters.values()) e.destroy();
    for (const e of this.screenEmitters.values()) e.destroy();
    for (const p of this.popups) p.text.destroy();
    this.emitters.clear();
    this.screenEmitters.clear();
    this.popups.length = 0;
    this.flashRect?.destroy();
    this.vignette?.destroy();
  }
}
