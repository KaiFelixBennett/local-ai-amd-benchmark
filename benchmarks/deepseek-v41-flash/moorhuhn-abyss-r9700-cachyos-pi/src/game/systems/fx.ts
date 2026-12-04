import type Phaser from 'phaser';
import { FX } from '../../core/config';

export interface FxSettings {
  quality: 'low' | 'medium' | 'high';
  particleScale: number;
  shakeScale: number;
  reduceMotion: boolean;
  reduceFlashes: boolean;
}

interface Particle {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
  spin: number;
  fade: boolean;
  scaleStart: number;
  scaleEnd: number;
  active: boolean;
}

const QUALITY_CAP: Record<FxSettings['quality'], number> = {
  low: 150,
  medium: 300,
  high: FX.maxParticles,
};

/**
 * Lightweight, pooled particle layer. Deliberately not Phaser's particle manager so we can
 * count and cap every live particle for the debug overlay and quality tiers.
 */
export class FxSystem {
  private scene: Phaser.Scene;
  private settings: FxSettings;
  private particles: Particle[] = [];
  private texts: { text: Phaser.GameObjects.Text; life: number; vy: number; active: boolean }[] = [];
  private nextParticle = 0;
  private nextText = 0;

  constructor(scene: Phaser.Scene, settings: FxSettings) {
    this.scene = scene;
    this.settings = settings;
    const cap = Math.round(QUALITY_CAP[settings.quality] * settings.particleScale);
    for (let i = 0; i < cap; i++) {
      const sprite = scene.add
        .image(0, 0, 'fx-spark')
        .setVisible(false)
        .setActive(false)
        .setDepth(60);
      this.particles.push({
        sprite,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        gravity: 0,
        drag: 0,
        spin: 0,
        fade: true,
        scaleStart: 1,
        scaleEnd: 0,
        active: false,
      });
    }
    for (let i = 0; i < 18; i++) {
      const text = scene.add
        .text(0, 0, '', { fontFamily: 'Georgia, serif', fontSize: '28px', color: '#fff6d8' })
        .setOrigin(0.5)
        .setDepth(80)
        .setVisible(false)
        .setActive(false);
      this.texts.push({ text, life: 0, vy: 0, active: false });
    }
  }

  get activeCount(): number {
    return this.particles.filter((particle) => particle.active).length;
  }

  get poolSize(): number {
    return this.particles.length;
  }

  setSettings(settings: FxSettings): void {
    this.settings = settings;
  }

  private take(): Particle | null {
    for (let i = 0; i < this.particles.length; i++) {
      const index = (this.nextParticle + i) % this.particles.length;
      const particle = this.particles[index]!;
      if (!particle.active) {
        this.nextParticle = (index + 1) % this.particles.length;
        return particle;
      }
    }
    return null;
  }

  private emit(
    texture: string,
    x: number,
    y: number,
    options: {
      vx?: number;
      vy?: number;
      life?: number;
      gravity?: number;
      drag?: number;
      scaleStart?: number;
      scaleEnd?: number;
      rotation?: number;
      spin?: number;
      tint?: number;
      alpha?: number;
      fade?: boolean;
    },
  ): void {
    if (this.settings.reduceMotion && Math.random() > 0.5) return;
    const particle = this.take();
    if (!particle) return;
    particle.sprite.setTexture(texture);
    particle.sprite.setPosition(x, y);
    particle.sprite.setVisible(true).setActive(true);
    particle.sprite.setScale(options.scaleStart ?? 1);
    particle.sprite.setRotation(options.rotation ?? Math.random() * Math.PI * 2);
    particle.sprite.setAlpha(options.alpha ?? 1);
    if (options.tint !== undefined) particle.sprite.setTint(options.tint);
    else particle.sprite.clearTint();
    particle.vx = options.vx ?? 0;
    particle.vy = options.vy ?? 0;
    particle.life = options.life ?? 0.7;
    particle.maxLife = particle.life;
    particle.gravity = options.gravity ?? 0;
    particle.drag = options.drag ?? 0;
    particle.spin = options.spin ?? 0;
    particle.fade = options.fade ?? true;
    particle.scaleStart = options.scaleStart ?? 1;
    particle.scaleEnd = options.scaleEnd ?? 0;
    particle.active = true;
  }

  update(dt: number): void {
    for (const particle of this.particles) {
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.active = false;
        particle.sprite.setVisible(false).setActive(false);
        continue;
      }
      const t = 1 - particle.life / particle.maxLife;
      particle.vx -= particle.vx * particle.drag * dt;
      particle.vy -= particle.vy * particle.drag * dt;
      particle.vy += particle.gravity * dt;
      particle.sprite.x += particle.vx * dt;
      particle.sprite.y += particle.vy * dt;
      particle.sprite.rotation += particle.spin * dt;
      const scale = particle.scaleStart + (particle.scaleEnd - particle.scaleStart) * t;
      particle.sprite.setScale(Math.max(0.01, scale));
      if (particle.fade) particle.sprite.setAlpha(Math.max(0, 1 - t * t));
    }
    for (const entry of this.texts) {
      if (!entry.active) continue;
      entry.life -= dt;
      if (entry.life <= 0) {
        entry.active = false;
        entry.text.setVisible(false).setActive(false);
        continue;
      }
      entry.text.y += entry.vy * dt;
      entry.vy *= 0.96;
      entry.text.setAlpha(Math.min(1, entry.life * 2));
    }
  }

  spark(x: number, y: number, count: number, tint = 0xffe9a0, speed = 260): void {
    const scale = this.settings.particleScale;
    for (let i = 0; i < Math.round(count * scale); i++) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.4 + Math.random() * 0.9);
      this.emit('fx-spark', x, y, {
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: 0.28 + Math.random() * 0.28,
        drag: 2.6,
        scaleStart: 0.35 + Math.random() * 0.4,
        scaleEnd: 0,
        tint,
      });
    }
  }

  feathers(x: number, y: number, count: number, tint?: number): void {
    const scale = this.settings.particleScale;
    for (let i = 0; i < Math.round(count * scale); i++) {
      const angle = Math.random() * Math.PI * 2;
      this.emit('fx-feather', x + Math.cos(angle) * 12, y + Math.sin(angle) * 12, {
        vx: Math.cos(angle) * (60 + Math.random() * 140),
        vy: Math.sin(angle) * (60 + Math.random() * 120) - 40,
        life: 0.8 + Math.random() * 0.9,
        gravity: 60,
        drag: 1.2,
        scaleStart: 0.5 + Math.random() * 0.5,
        scaleEnd: 0.25,
        spin: (Math.random() - 0.5) * 3,
        tint,
      });
    }
  }

  smoke(x: number, y: number, count = 6): void {
    for (let i = 0; i < count; i++) {
      this.emit('fx-smoke', x + (Math.random() - 0.5) * 20, y + (Math.random() - 0.5) * 20, {
        vx: (Math.random() - 0.5) * 40,
        vy: -20 - Math.random() * 40,
        life: 0.5 + Math.random() * 0.5,
        scaleStart: 0.35,
        scaleEnd: 1.4,
        alpha: 0.5,
      });
    }
  }

  muzzle(x: number, y: number, angle: number): void {
    this.emit('fx-muzzle', x, y, {
      rotation: angle,
      scaleStart: 0.9,
      scaleEnd: 1.35,
      life: 0.09,
      alpha: 0.95,
      fade: true,
    });
    this.spark(x, y, 9, 0xfff0b0, 420);
    this.smoke(x, y, 4);
  }

  ring(x: number, y: number, tint = 0xffffff, scale = 0.5): void {
    this.emit('fx-ring', x, y, {
      scaleStart: scale,
      scaleEnd: scale * 2.6,
      life: 0.22,
      tint,
      alpha: 0.9,
    });
  }

  hitBurst(x: number, y: number, tint: number): void {
    this.spark(x, y, 14, tint, 340);
    this.ring(x, y, tint, 0.35);
  }

  dust(x: number, y: number): void {
    for (let i = 0; i < 7; i++) {
      const angle = Math.random() * Math.PI * 2;
      this.emit('fx-dust', x + Math.cos(angle) * 10, y + Math.sin(angle) * 8, {
        vx: Math.cos(angle) * (20 + Math.random() * 60),
        vy: Math.sin(angle) * (20 + Math.random() * 40) - 20,
        gravity: -40,
        drag: 1.4,
        life: 0.4 + Math.random() * 0.4,
        scaleStart: 0.5,
        scaleEnd: 1.1,
        alpha: 0.6,
      });
    }
  }

  splash(x: number, y: number): void {
    for (let i = 0; i < 14; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
      this.emit('fx-droplet', x, y, {
        vx: Math.cos(angle) * (60 + Math.random() * 120),
        vy: Math.sin(angle) * (140 + Math.random() * 160),
        gravity: 520,
        life: 0.45 + Math.random() * 0.3,
        scaleStart: 0.7,
        scaleEnd: 0.5,
      });
    }
  }

  leaves(x: number, y: number, count = 5): void {
    for (let i = 0; i < count; i++) {
      this.emit('fx-leaf', x, y, {
        vx: (Math.random() - 0.5) * 160,
        vy: -40 - Math.random() * 80,
        gravity: 90,
        drag: 0.8,
        life: 1 + Math.random(),
        scaleStart: 0.7,
        scaleEnd: 0.4,
        spin: (Math.random() - 0.5) * 4,
      });
    }
  }

  confetti(x: number, y: number, count = 26): void {
    const colors = [0xffd86a, 0xff7a5e, 0x9fe3cf, 0xb58cff, 0xf4ead2];
    for (let i = 0; i < count; i++) {
      this.emit('fx-spark', x + (Math.random() - 0.5) * 40, y, {
        vx: (Math.random() - 0.5) * 420,
        vy: -180 - Math.random() * 260,
        gravity: 520,
        life: 0.9 + Math.random() * 0.7,
        scaleStart: 0.5,
        scaleEnd: 0.5,
        spin: (Math.random() - 0.5) * 8,
        tint: colors[i % colors.length]!,
        drag: 0.5,
      });
    }
  }

  chalk(x: number, y: number): void {
    for (let i = 0; i < 16; i++) {
      const angle = Math.random() * Math.PI * 2;
      this.emit('fx-chalk', x, y, {
        vx: Math.cos(angle) * (40 + Math.random() * 110),
        vy: Math.sin(angle) * (40 + Math.random() * 90) - 20,
        gravity: 40,
        drag: 1.5,
        life: 0.6 + Math.random() * 0.5,
        scaleStart: 0.8,
        scaleEnd: 0.3,
      });
    }
  }

  /** Returns false when reduced motion or a full text pool hides the popup. */
  floatText(x: number, y: number, message: string, color = '#fff6d8', size = 30): boolean {
    if (this.settings.reduceMotion) return false;
    for (let i = 0; i < this.texts.length; i++) {
      const index = (this.nextText + i) % this.texts.length;
      const entry = this.texts[index]!;
      if (entry.active) continue;
      this.nextText = (index + 1) % this.texts.length;
      entry.text.setText(message);
      entry.text.setStyle({ fontFamily: 'Georgia, serif', fontSize: `${size}px`, color, stroke: '#1a140c', strokeThickness: 4 });
      entry.text.setPosition(x, y);
      entry.text.setVisible(true).setActive(true).setAlpha(1);
      entry.life = 0.85;
      entry.vy = -70;
      entry.active = true;
      return true;
    }
    return false;
  }

  clear(): void {
    for (const particle of this.particles) {
      particle.active = false;
      particle.sprite.setVisible(false).setActive(false);
    }
    for (const entry of this.texts) {
      entry.active = false;
      entry.text.setVisible(false).setActive(false);
    }
  }

  destroy(): void {
    for (const particle of this.particles) particle.sprite.destroy();
    for (const entry of this.texts) entry.text.destroy();
    this.particles = [];
    this.texts = [];
  }
}
