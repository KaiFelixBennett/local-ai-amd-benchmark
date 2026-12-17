import Phaser from 'phaser';
import type { Palette } from './artCore';

interface ParticleState {
  img: Phaser.GameObjects.Image;
  active: boolean;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
  spin: number;
  scaleStart: number;
  scaleEnd: number;
  alpha: number;
  additive: boolean;
}

export interface ParticleSpawn {
  key: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  scaleStart: number;
  scaleEnd: number;
  alpha: number;
  gravity?: number;
  drag?: number;
  rotation?: number;
  spin?: number;
  tint?: number;
  additive?: boolean;
  depth?: number;
}

/**
 * Pre-allocated image pool. Nothing is instantiated during update/spawn loops.
 * Capacity follows quality tier; density factor is applied by callers.
 */
export class ParticleManager {
  private particles: ParticleState[] = [];
  private cursor = 0;
  private activeCount = 0;

  constructor(scene: Phaser.Scene, capacity: number) {
    for (let i = 0; i < capacity; i++) {
      const img = scene.add.image(0, 0, 'fx_spark');
      img.setVisible(false).setActive(false);
      img.setBlendMode(Phaser.BlendModes.ADD);
      this.particles.push({
        img,
        active: false,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        gravity: 0,
        drag: 0,
        spin: 0,
        scaleStart: 1,
        scaleEnd: 0,
        alpha: 1,
        additive: false,
      });
    }
  }

  get active(): number {
    return this.activeCount;
  }

  get capacity(): number {
    return this.particles.length;
  }

  spawn(options: ParticleSpawn): Phaser.GameObjects.Image | null {
    if (this.activeCount >= this.particles.length) return null;
    let chosen: ParticleState | null = null;
    for (let i = 0; i < this.particles.length; i++) {
      const idx = (this.cursor + i) % this.particles.length;
      const p = this.particles[idx];
      if (p && !p.active) {
        chosen = p;
        this.cursor = (idx + 1) % this.particles.length;
        break;
      }
    }
    if (!chosen) return null;
    chosen.active = true;
    chosen.vx = options.vx;
    chosen.vy = options.vy;
    chosen.life = options.life;
    chosen.maxLife = Math.max(0.01, options.life);
    chosen.gravity = options.gravity ?? 0;
    chosen.drag = options.drag ?? 0;
    chosen.spin = options.spin ?? 0;
    chosen.scaleStart = options.scaleStart;
    chosen.scaleEnd = options.scaleEnd;
    chosen.alpha = options.alpha;
    chosen.additive = options.additive ?? false;
    this.activeCount += 1;
    const img = chosen.img;
    img.setTexture(options.key);
    img.setPosition(options.x, options.y);
    img.setRotation(options.rotation ?? 0);
    img.setScale(options.scaleStart);
    img.setAlpha(options.alpha);
    img.setTint(options.tint ?? 0xffffff);
    img.setBlendMode(options.additive ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    img.setDepth(options.depth ?? 7);
    img.setVisible(true).setActive(true);
    return img;
  }

  update(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        this.deactivate(p);
        continue;
      }
      const progress = 1 - p.life / p.maxLife;
      p.img.x += p.vx * dt;
      p.img.y += p.vy * dt;
      p.vy += p.gravity * dt;
      const damping = 1 / (1 + p.drag * dt);
      p.vx *= damping;
      p.vy *= damping;
      p.img.rotation += p.spin * dt;
      const scale = p.scaleStart + (p.scaleEnd - p.scaleStart) * progress;
      p.img.setScale(scale);
      p.img.setAlpha(p.alpha * Math.pow(1 - progress, 0.8));
    }
  }

  private deactivate(p: ParticleState): void {
    p.active = false;
    p.img.setVisible(false).setActive(false);
    this.activeCount -= 1;
  }

  private rnd(min: number, max: number): number {
    return min + Math.random() * (max - min);
  }

  feathers(x: number, y: number, count: number, colors: number[], force = 1): void {
    for (let i = 0; i < count; i++) {
      const angle = this.rnd(-Math.PI, Math.PI);
      const speed = this.rnd(70, 240) * force;
      this.spawn({
        key: 'fx_feather',
        x: x + this.rnd(-12, 12),
        y: y + this.rnd(-12, 12),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 50 * force,
        life: this.rnd(0.7, 1.4),
        scaleStart: this.rnd(0.7, 1.2),
        scaleEnd: this.rnd(0.25, 0.45),
        alpha: 0.95,
        gravity: 130,
        drag: 1.8,
        rotation: this.rnd(0, Math.PI * 2),
        spin: this.rnd(-5, 5),
        tint: colors[i % colors.length] ?? 0xffffff,
        depth: 7,
      });
    }
  }

  sparks(x: number, y: number, count: number, color = 0xffd166, force = 1): void {
    for (let i = 0; i < count; i++) {
      const angle = this.rnd(0, Math.PI * 2);
      const speed = this.rnd(140, 380) * force;
      this.spawn({
        key: Math.random() < 0.55 ? 'fx_spark' : 'fx_glow',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: this.rnd(0.2, 0.48),
        scaleStart: this.rnd(0.45, 0.9) * force,
        scaleEnd: 0.1,
        alpha: 0.95,
        gravity: 120,
        drag: 2.5,
        spin: this.rnd(-8, 8),
        tint: color,
        additive: true,
        depth: 8,
      });
    }
  }

  smoke(x: number, y: number, count: number, tint = 0xc9c2ae): void {
    for (let i = 0; i < count; i++) {
      this.spawn({
        key: 'fx_smoke',
        x: x + this.rnd(-10, 10),
        y: y + this.rnd(-10, 10),
        vx: this.rnd(-35, 35),
        vy: this.rnd(-95, -35),
        life: this.rnd(0.45, 0.95),
        scaleStart: this.rnd(0.35, 0.6),
        scaleEnd: this.rnd(1.0, 1.6),
        alpha: 0.38,
        gravity: -20,
        drag: 1.6,
        spin: this.rnd(-1, 1),
        tint,
        depth: 6,
      });
    }
  }

  splash(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = this.rnd(-Math.PI * 0.85, -Math.PI * 0.15);
      const speed = this.rnd(90, 250);
      this.spawn({
        key: 'fx_drop',
        x: x + this.rnd(-18, 18),
        y: y + this.rnd(-8, 8),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: this.rnd(0.45, 0.8),
        scaleStart: this.rnd(0.5, 0.9),
        scaleEnd: 0.3,
        alpha: 0.85,
        gravity: 520,
        drag: 0.6,
        tint: 0xbfe9ff,
        depth: 7,
      });
    }
  }

  leaves(x: number, y: number, count: number, colors: number[]): void {
    for (let i = 0; i < count; i++) {
      this.spawn({
        key: 'fx_leaf',
        x: x + this.rnd(-30, 30),
        y: y + this.rnd(-24, 24),
        vx: this.rnd(-90, 90),
        vy: this.rnd(-160, -40),
        life: this.rnd(0.8, 1.6),
        scaleStart: this.rnd(0.5, 0.9),
        scaleEnd: 0.35,
        alpha: 0.85,
        gravity: 110,
        drag: 1.4,
        rotation: this.rnd(0, Math.PI * 2),
        spin: this.rnd(-4, 4),
        tint: colors[i % colors.length] ?? 0x7d8f4a,
        depth: 6,
      });
    }
  }

  confetti(count: number, colors: number[]): void {
    for (let i = 0; i < count; i++) {
      this.spawn({
        key: 'fx_confetti',
        x: this.rnd(80, 1200),
        y: this.rnd(-80, -10),
        vx: this.rnd(-70, 70),
        vy: this.rnd(40, 130),
        life: this.rnd(2.2, 3.8),
        scaleStart: this.rnd(0.8, 1.5),
        scaleEnd: 0.9,
        alpha: 0.95,
        gravity: 70,
        drag: 0.4,
        rotation: this.rnd(0, Math.PI * 2),
        spin: this.rnd(-7, 7),
        tint: colors[i % colors.length] ?? 0xffd166,
        depth: 12,
      });
    }
  }

  glowBurst(x: number, y: number, color: number, count = 4, force = 1): void {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + this.rnd(-0.3, 0.3);
      const speed = this.rnd(30, 110) * force;
      this.spawn({
        key: 'fx_glow',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: this.rnd(0.45, 0.8),
        scaleStart: this.rnd(0.5, 0.9),
        scaleEnd: 1.4,
        alpha: 0.55,
        drag: 1.2,
        tint: color,
        additive: true,
        depth: 8,
      });
    }
  }

  paletteFeathers(x: number, y: number, count: number, palette: Palette): void {
    this.feathers(x, y, count, [palette.body, palette.wing, palette.belly, palette.accent]);
  }

  destroy(): void {
    for (const p of this.particles) p.img.destroy();
    this.particles = [];
    this.activeCount = 0;
  }
}
