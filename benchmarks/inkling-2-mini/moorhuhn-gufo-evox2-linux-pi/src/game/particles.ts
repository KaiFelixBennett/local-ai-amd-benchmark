/**
 * Lightweight particle pool — fixed-size pool, zero per-frame allocations.
 */
import * as Phaser from 'phaser';

export type ParticleKind =
  | 'spark' | 'feather' | 'smoke' | 'ring' | 'firefly' | 'splash' | 'spore'
  | 'ghost' | 'goldshimmer' | 'rain' | 'star' | 'light';

interface Particle {
  image: Phaser.GameObjects.Image;
  active: boolean;
  x: number; y: number;
  vx: number; vy: number;
  gravity: number;
  age: number;
  lifespan: number;
  size: number;
  grow: number;
  alpha: number;
  fadeOut: boolean;
  spin: number;
  rotate: boolean;
}

export interface BurstOptions {
  color?: string;
  speed?: number;
  minSpeed?: number;
  maxSpeed?: number;
  spread?: number; // radians (0..2PI); default full
  direction?: number; // base angle in rad
  scale?: number;
  scaleJitter?: number;
  lifespan?: number;
  lifespanJitter?: number;
  gravity?: number;
  count?: number;
  fadeOut?: boolean;
  opacity?: number;
  spin?: number;
}

function makeStreakTexture(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 8; c.height = 40;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(4, 0, 4, 40);
  grad.addColorStop(0, 'rgba(210,230,255,0)');
  grad.addColorStop(0.5, 'rgba(210,230,255,0.9)');
  grad.addColorStop(1, 'rgba(210,230,255,0)');
  g.fillStyle = grad;
  g.fillRect(1, 0, 6, 40);
  return c;
}

export class ParticlePool {
  readonly scene: Phaser.Scene;
  readonly max: number;
  private parts: Particle[] = [];
  private texturesEnsured = false;

  constructor(scene: Phaser.Scene, max = 260) {
    this.scene = scene;
    this.max = max;
  }

  private ensureTexture(key: string, generator: () => HTMLCanvasElement): void {
    if (this.scene.textures.exists(key)) return;
    const canvas = generator();
    this.scene.textures.addCanvas(key, canvas);
  }

  private makeTemplate(kind: ParticleKind): void {
    switch (kind) {
      case 'spark':
        this.ensureTexture(`pool_${kind}`, () => sparkCanvas('#ffe27a'));
        break;
      case 'feather':
        this.ensureTexture(`pool_${kind}`, () => featherCanvas());
        break;
      case 'smoke':
        this.ensureTexture(`pool_${kind}`, () => smokeCanvas());
        break;
      case 'ring':
        this.ensureTexture(`pool_${kind}`, () => ringCanvas());
        break;
      case 'firefly':
        this.ensureTexture(`pool_${kind}`, () => softCanvas('#eaffb0'));
        break;
      case 'splash':
        this.ensureTexture(`pool_${kind}`, () => softCanvas('#bfe6ff'));
        break;
      case 'spore':
        this.ensureTexture(`pool_${kind}`, () => softCanvas('#d9c8f0'));
        break;
      case 'ghost':
        this.ensureTexture(`pool_${kind}`, () => softCanvas('#cfe6ff'));
        break;
      case 'goldshimmer':
        this.ensureTexture(`pool_${kind}`, () => sparkCanvas('#ffdf6b'));
        break;
      case 'rain':
        this.ensureTexture(`pool_${kind}`, () => makeStreakTexture());
        break;
      case 'star':
        this.ensureTexture(`pool_${kind}`, () => sparkCanvas('#f6c453'));
        break;
      case 'light':
        this.ensureTexture(`pool_${kind}`, () => softCanvas('#fff3c4'));
        break;
      default:
        break;
    }
  }

  ensure(): void {
    const kinds: ParticleKind[] = ['spark','feather','smoke','ring','firefly','splash','spore','ghost','goldshimmer','rain','star','light'];
    for (const k of kinds) this.makeTemplate(k);
    this.texturesEnsured = true;
  }

  init(): void {
    if (this.parts.length > 0) return;
    for (let i = 0; i < this.max; i++) {
      const img = this.scene.add.image(-9999, -9999, 'pool_spark').setVisible(false).setDepth(60).setOrigin(0.5, 0.5);
      const p: Particle = {
        image: img,
        active: false,
        x: 0, y: 0,
        vx: 0, vy: 0,
        gravity: 0,
        age: 0,
        lifespan: 0.5,
        size: 16,
        grow: 0,
        alpha: 1,
        fadeOut: true,
        spin: 0,
        rotate: false,
      };
      this.parts.push(p);
    }
  }

  destroy(): void {
    for (const p of this.parts) p.image.destroy();
    this.parts = [];
  }

  private spawn(p: Particle, kind: ParticleKind, opts: { x: number; y: number; color?: string; speed: number; direction?: number; spread: number; scale: number; lifespan: number; gravity: number; spin: number; rotate: boolean; fadeOut?: boolean; opacity?: number }): void {
    const texture = `pool_${kind}`;
    p.image.setTexture(texture).setVisible(true).setOrigin(0.5, 0.5)
      .setPosition(opts.x, opts.y)
      .setScale(opts.scale)
      .setAlpha(opts.opacity ?? 1)
      .setDepth(60);

    // colorize via tint (textures are mostly near-white)
    if (opts.color) {
      try { p.image.setTint(Phaser.Display.Color.HexStringToColor(opts.color).color as number); } catch { /* ignore */ }
    } else {
      p.image.clearTint();
    }

    const speed = opts.speed * (0.7 + Math.random() * 0.6);
    const dir = (opts.direction ?? Math.random() * Math.PI * 2) + (Math.random() - 0.5) * opts.spread;
    p.vx = Math.cos(dir) * speed;
    p.vy = Math.sin(dir) * speed - speed * 0.35; // slight bias upward
    p.gravity = opts.gravity;
    p.age = 0;
    p.lifespan = opts.lifespan * (0.75 + Math.random() * 0.5);
    p.size = 1;
    p.grow = 0;
    p.fadeOut = opts.fadeOut ?? true;
    p.spin = opts.spin;
    p.rotate = opts.rotate;
    p.x = opts.x; p.y = opts.y;
    p.active = true;

    if (p.rotate) p.image.setRotation(Math.random() * Math.PI * 2);
  }

  burst(kind: ParticleKind, x: number, y: number, opts: BurstOptions = {}): void {
    const count = opts.count ?? 8;
    const speed = opts.speed ?? 160;
    const spread = opts.spread ?? Math.PI * 2;
    const scale = opts.scale ?? 1;
    const lifespan = opts.lifespan ?? 0.5;
    const gravity = opts.gravity ?? 0;
    const rotate = kind === 'feather' || kind === 'ghost';

    for (let i = 0; i < count; i++) {
      const p = this.parts.find((q) => !q.active);
      if (!p) return;
      this.spawn(p, kind, {
        x, y,
        color: opts.color,
        speed,
        direction: opts.direction,
        spread,
        scale: scale * (0.6 + Math.random() * 0.8),
        lifespan,
        gravity,
        spin: opts.spin ?? 0,
        rotate,
        fadeOut: opts.fadeOut,
        opacity: opts.opacity,
      });
    }
  }

  /** long-lived drifting firefly-style particle */
  drift(kind: ParticleKind, x: number, y: number, color: string, lifespan: number, speed = 26): void {
    const p = this.parts.find((q) => !q.active);
    if (!p) return;
    this.spawn(p, kind, {
      x, y, color, speed, direction: Math.random() * Math.PI * 2, spread: Math.PI,
      scale: 0.7 + Math.random() * 0.7, lifespan, gravity: -4, spin: 0, rotate: false, fadeOut: true, opacity: 0.9,
    });
  }

  update(dtSec: number): void {
    for (const p of this.parts) {
      if (!p.active) continue;
      p.age += dtSec;
      if (p.age >= p.lifespan) { this.kill(p); continue; }
      p.vy += p.gravity * dtSec;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      const t = p.age / p.lifespan;
      const img = p.image;
      img.setPosition(p.x, p.y);
      if (p.fadeOut) img.setAlpha(Math.max(0, 1 - t));
      if (p.spin !== 0) img.setRotation((img.rotation ?? 0) + p.spin * dtSec);
    }
  }

  private kill(p: Particle): void {
    p.active = false;
    p.image.setVisible(false).setAlpha(1).setScale(1);
    p.image.clearTint();
  }

  activeCount(): number {
    let n = 0;
    for (const p of this.parts) if (p.active) n++;
    return n;
  }
}

function sparkCanvas(color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(16, 16, 1, 16, 16, 15);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.35, color);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.beginPath(); g.arc(16, 16, 15, 0, Math.PI * 2); g.fill();
  // cross slit
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.fillRect(15, 2, 2, 28);
  g.fillRect(2, 15, 28, 2);
  return c;
}

function smokeCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 48; c.height = 48;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(24, 24, 2, 24, 24, 23);
  grad.addColorStop(0, 'rgba(230,225,215,0.85)');
  grad.addColorStop(0.55, 'rgba(230,225,215,0.35)');
  grad.addColorStop(1, 'rgba(230,225,215,0)');
  g.fillStyle = grad;
  g.beginPath(); g.arc(24, 24, 23, 0, Math.PI * 2); g.fill();
  return c;
}

function featherCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 24; c.height = 40;
  const g = c.getContext('2d')!;
  g.translate(12, 20);
  g.rotate(-0.6);
  g.fillStyle = '#f3ead8';
  g.strokeStyle = 'rgba(24,22,20,0.5)'; g.lineWidth = 1.6;
  g.beginPath(); g.ellipse(0, 0, 5.5, 15, 0, 0, Math.PI * 2);
  g.fill(); g.stroke();
  g.strokeStyle = 'rgba(24,22,20,0.6)';
  g.beginPath(); g.moveTo(0, -14); g.lineTo(0, 14); g.stroke();
  return c;
}

function ringCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#ffffff'; g.lineWidth = 5;
  g.beginPath(); g.arc(32, 32, 24, 0, Math.PI * 2); g.stroke();
  return c;
}

function softCanvas(color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 48; c.height = 48;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(24, 24, 1, 24, 24, 23);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.beginPath(); g.arc(24, 24, 23, 0, Math.PI * 2); g.fill();
  return c;
}
