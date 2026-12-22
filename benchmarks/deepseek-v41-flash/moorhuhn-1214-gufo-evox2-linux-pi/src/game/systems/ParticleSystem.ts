import Phaser from 'phaser';
import { MAX_ACTIVE_PARTICLES_QUALITY, type QualityLevel } from '../../config/constants';
import { GAME_WIDTH } from '../../config/constants';
import { FX_TEXTURE_KEYS } from '../art/generate';

type ParticleKind =
  | 'feather'
  | 'spark'
  | 'smoke'
  | 'dot'
  | 'confetti'
  | 'drop'
  | 'rain'
  | 'mote'
  | 'shell'
  | 'muzzle'
  | 'hitburst';

interface Particle {
  active: boolean;
  sprite: Phaser.GameObjects.Image;
  kind: ParticleKind;
  ageMs: number;
  lifeMs: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  rotSpeed: number;
  startScale: number;
  endScale: number;
  startAlpha: number;
  depth: number;
  fadeInMs: number;
}

interface EmitOptions {
  kind: ParticleKind;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  gravity?: number;
  drag?: number;
  lifeMs?: number;
  scale?: number;
  endScale?: number;
  alpha?: number;
  tint?: number;
  rotation?: number;
  rotSpeed?: number;
  additive?: boolean;
  depth?: number;
  fadeInMs?: number;
}

const TEXTURE_BY_KIND: Record<ParticleKind, string> = {
  feather: FX_TEXTURE_KEYS.feather,
  spark: FX_TEXTURE_KEYS.spark,
  smoke: FX_TEXTURE_KEYS.smoke,
  dot: FX_TEXTURE_KEYS.dot,
  confetti: FX_TEXTURE_KEYS.confetti,
  drop: FX_TEXTURE_KEYS.drop,
  rain: FX_TEXTURE_KEYS.rain,
  mote: FX_TEXTURE_KEYS.mote,
  shell: FX_TEXTURE_KEYS.shell,
  muzzle: FX_TEXTURE_KEYS.muzzle,
  hitburst: FX_TEXTURE_KEYS.hitburst,
};

const CONFETTI_COLORS = [0xffd166, 0xef6f6c, 0x7be5c7, 0x8ea9ff, 0xff9f5a, 0xf5e8c8];

/**
 * Gepooltes Partikelsystem mit Qualitäts- und Dichtegrenzen.
 * Alle Partikel sind prozedurale Canvas-Texturen.
 */
export class ParticleSystem {
  private readonly particles: Particle[] = [];
  private readonly freeIndices: number[] = [];
  private scene: Phaser.Scene;
  private density: number = 0.85;
  private maxActive: number = MAX_ACTIVE_PARTICLES_QUALITY.high;
  private reducedMotion = false;
  private rainIntensity = 0;
  private windX = 0;
  private rainAccum = 0;
  private moteRate = 0;
  private moteColor = 0xffee88;
  private moteAccum = 0;
  private featherRate = 0;
  private featherAccum = 0;
  private featherTint = 0xffffff;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  configure(quality: QualityLevel, particleDensity: number, reducedMotion: boolean): void {
    this.density = Math.max(0, Math.min(1, particleDensity));
    this.reducedMotion = reducedMotion;
    this.maxActive = Math.max(
      48,
      Math.round(MAX_ACTIVE_PARTICLES_QUALITY[quality] * (0.42 + 0.58 * this.density) * (quality === 'low' ? 0.72 : 1)),
    );
    while (this.particles.length > this.maxActive) {
      const removed = this.particles.pop();
      removed?.sprite.destroy();
    }
    this.freeIndices.length = 0;
    for (let i = 0; i < this.particles.length; i++) {
      if (!this.particles[i]?.active) this.freeIndices.push(i);
    }
  }

  private count(base: number): number {
    const scaled = Math.round(base * (0.5 + 0.5 * this.density));
    return Math.max(1, scaled);
  }

  private activeCount(): number {
    return this.particles.length - this.freeIndices.length;
  }

  get activeCountValue(): number {
    return this.particles.length - this.freeIndices.length;
  }

  private emit(opts: EmitOptions): Particle | null {
    if (this.activeCount() >= this.maxActive) return null;
    let particle: Particle | undefined;
    let index = this.freeIndices.pop();
    if (index === undefined) {
      const sprite = this.scene.add.image(opts.x, opts.y, TEXTURE_BY_KIND[opts.kind]).setDepth(opts.depth ?? 30);
      particle = {
        active: true,
        sprite,
        kind: opts.kind,
        ageMs: 0,
        lifeMs: 500,
        vx: 0,
        vy: 0,
        gravity: 0,
        drag: 0,
        rotSpeed: 0,
        startScale: 1,
        endScale: 1,
        startAlpha: 1,
        depth: opts.depth ?? 30,
        fadeInMs: 0,
      };
      index = this.particles.length;
      this.particles.push(particle);
    } else {
      particle = this.particles[index];
      if (!particle) return null;
      particle.active = true;
    }
    const lifeMs = Math.max(40, opts.lifeMs ?? 500);
    particle.kind = opts.kind;
    particle.ageMs = 0;
    particle.lifeMs = lifeMs;
    particle.vx = opts.vx ?? 0;
    particle.vy = opts.vy ?? 0;
    particle.gravity = opts.gravity ?? 0;
    particle.drag = opts.drag ?? 0;
    particle.rotSpeed = this.reducedMotion ? 0 : (opts.rotSpeed ?? 0);
    particle.startScale = opts.scale ?? 1;
    particle.endScale = opts.endScale ?? particle.startScale;
    particle.startAlpha = opts.alpha ?? 1;
    particle.depth = opts.depth ?? 30;
    particle.fadeInMs = opts.fadeInMs ?? 0;
    const sprite = particle.sprite;
    sprite.setTexture(TEXTURE_BY_KIND[opts.kind]);
    sprite.setPosition(opts.x, opts.y);
    sprite.setDepth(particle.depth);
    sprite.setScale(particle.startScale);
    sprite.setRotation(opts.rotation ?? 0);
    sprite.setAlpha(particle.startAlpha);
    if (opts.additive) sprite.setBlendMode(Phaser.BlendModes.ADD);
    else sprite.setBlendMode(Phaser.BlendModes.NORMAL);
    if (opts.tint !== undefined) sprite.setTint(opts.tint);
    else sprite.clearTint();
    sprite.setVisible(true);
    sprite.setActive(true);
    return particle;
  }

  feathers(x: number, y: number, tint: number, baseCount = 9, power = 1, dirAngle?: number): void {
    const n = this.count(baseCount);
    for (let i = 0; i < n; i++) {
      const angle = dirAngle !== undefined ? dirAngle + Phaser.Math.FloatBetween(-0.85, 0.85) : Phaser.Math.FloatBetween(0, Math.PI * 2);
      const speed = Phaser.Math.FloatBetween(70, 230) * power;
      const color = i % 3 === 0 ? 0xffffff : tint;
      this.emit({
        kind: 'feather',
        x: x + Phaser.Math.FloatBetween(-10, 10),
        y: y + Phaser.Math.FloatBetween(-10, 10),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40 * power,
        gravity: 155,
        drag: 1.3,
        lifeMs: Phaser.Math.FloatBetween(900, 1700),
        scale: Phaser.Math.FloatBetween(0.55, 1.05) * 0.95,
        endScale: 0.72,
        alpha: 0.94,
        tint: color,
        rotation: Phaser.Math.FloatBetween(0, Math.PI * 2),
        rotSpeed: Phaser.Math.FloatBetween(-5, 5),
        depth: 31,
      });
    }
  }

  sparks(x: number, y: number, tint: number, baseCount = 9, speed = 250): void {
    const n = this.count(baseCount);
    for (let i = 0; i < n; i++) {
      const angle = (i / Math.max(1, n)) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.35, 0.35);
      const s = Phaser.Math.FloatBetween(speed * 0.45, speed);
      this.emit({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(angle) * s + 20,
        vy: Math.sin(angle) * s - 20,
        gravity: 90,
        drag: 2.1,
        lifeMs: Phaser.Math.FloatBetween(270, 520),
        scale: Phaser.Math.FloatBetween(0.35, 0.75),
        endScale: 0.12,
        alpha: 0.95,
        tint,
        rotation: Phaser.Math.FloatBetween(0, Math.PI * 2),
        rotSpeed: Phaser.Math.FloatBetween(-7, 7),
        additive: true,
        depth: 34,
      });
    }
  }

  smoke(x: number, y: number, tint = 0xffffff, baseCount = 4, scale = 0.7): void {
    const n = this.count(baseCount);
    for (let i = 0; i < n; i++) {
      this.emit({
        kind: 'smoke',
        x: x + Phaser.Math.FloatBetween(-10, 10),
        y: y + Phaser.Math.FloatBetween(-8, 8),
        vx: Phaser.Math.FloatBetween(-34, 34),
        vy: Phaser.Math.FloatBetween(-64, -24),
        drag: 0.9,
        lifeMs: Phaser.Math.FloatBetween(460, 820),
        scale: scale * Phaser.Math.FloatBetween(0.65, 1.05),
        endScale: scale * 1.65,
        alpha: 0.3,
        tint,
        rotation: Phaser.Math.FloatBetween(0, Math.PI * 2),
        rotSpeed: Phaser.Math.FloatBetween(-1.2, 1.2),
        depth: 29,
      });
    }
  }

  hitBurst(x: number, y: number, tint = 0xffe9a8, scale = 0.8): void {
    this.emit({
      kind: 'hitburst',
      x,
      y,
      lifeMs: 210,
      scale,
      endScale: 1.22,
      alpha: 0.95,
      tint,
      additive: true,
      depth: 36,
    });
  }

  targetPuff(x: number, y: number, tint: number, big = false): void {
    this.hitBurst(x, y, 0xfff3d0, big ? 1.2 : 0.78);
    this.feathers(x, y, tint, big ? 16 : 9, big ? 1.45 : 1);
    this.sparks(x, y, 0xffe9a8, big ? 12 : 6, big ? 330 : 230);
    this.smoke(x, y, 0xe9e1d1, big ? 5 : 3, big ? 1.05 : 0.62);
  }

  muzzle(x: number, y: number, scale = 1): void {
    this.emit({
      kind: 'muzzle',
      x,
      y,
      vx: 220,
      vy: -20,
      lifeMs: 105,
      scale: 0.72 * scale,
      endScale: 1.08 * scale,
      alpha: 0.98,
      tint: 0xfff0c2,
      rotation: 0,
      additive: true,
      depth: 46,
    });
    this.sparks(x + 8, y, 0xffd27a, 5, 190);
    for (let i = 0; i < this.count(2); i++) {
      this.emit({
        kind: 'smoke',
        x: x + Phaser.Math.FloatBetween(-6, 12),
        y: y + Phaser.Math.FloatBetween(-8, 8),
        vx: Phaser.Math.FloatBetween(20, 95),
        vy: Phaser.Math.FloatBetween(-52, -16),
        drag: 1.1,
        lifeMs: Phaser.Math.FloatBetween(420, 700),
        scale: 0.36,
        endScale: 0.96,
        alpha: 0.22,
        tint: 0xcbbba4,
        depth: 45,
      });
    }
  }

  shell(x: number, y: number): void {
    this.emit({
      kind: 'shell',
      x,
      y,
      vx: Phaser.Math.FloatBetween(-190, -90),
      vy: Phaser.Math.FloatBetween(-280, -160),
      gravity: 900,
      lifeMs: 880,
      scale: 0.85,
      alpha: 0.95,
      tint: 0xf2cc6d,
      rotation: Phaser.Math.FloatBetween(0, Math.PI),
      rotSpeed: Phaser.Math.FloatBetween(-12, 12),
      depth: 45,
    });
  }

  confetti(width: number, baseCount = 90): void {
    const n = this.count(baseCount);
    for (let i = 0; i < n; i++) {
      this.emit({
        kind: 'confetti',
        x: Phaser.Math.FloatBetween(20, width - 20),
        y: Phaser.Math.FloatBetween(-60, -8),
        vx: Phaser.Math.FloatBetween(-90, 90),
        vy: Phaser.Math.FloatBetween(60, 230),
        gravity: 150,
        drag: 0.55,
        lifeMs: Phaser.Math.FloatBetween(2200, 3800),
        scale: Phaser.Math.FloatBetween(0.65, 1.25),
        endScale: 0.8,
        alpha: 0.96,
        tint: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rotation: Phaser.Math.FloatBetween(0, Math.PI * 2),
        rotSpeed: Phaser.Math.FloatBetween(-6, 6),
        depth: 44,
      });
    }
  }

  sparkle(x: number, y: number, tint: number, baseCount = 6, radius = 32): void {
    const n = this.count(baseCount);
    for (let i = 0; i < n; i++) {
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const dist = Phaser.Math.FloatBetween(radius * 0.3, radius);
      this.emit({
        kind: 'mote',
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        vx: Phaser.Math.FloatBetween(-24, 24),
        vy: Phaser.Math.FloatBetween(-52, -12),
        drag: 0.8,
        lifeMs: Phaser.Math.FloatBetween(420, 820),
        scale: Phaser.Math.FloatBetween(0.3, 0.65),
        endScale: 0.1,
        alpha: 0.92,
        tint,
        additive: true,
        depth: 35,
      });
    }
  }

  dust(x: number, y: number, tint = 0xe8dcc0, baseCount = 4): void {
    this.smoke(x, y, tint, baseCount, 0.44);
  }

  setWeather(rainIntensity: number, windX: number): void {
    this.rainIntensity = Math.max(0, Math.min(1, rainIntensity));
    this.windX = windX;
  }

  setMotes(ratePerSecond: number, tint: number): void {
    this.moteRate = Math.max(0, ratePerSecond);
    this.moteColor = tint;
    if (this.moteRate <= 0) this.moteAccum = 0;
  }

  setFeatherRain(ratePerSecond: number, tint: number): void {
    this.featherRate = Math.max(0, ratePerSecond);
    this.featherTint = tint;
    if (this.featherRate <= 0) this.featherAccum = 0;
  }

  private emitAmbient(dtMs: number): void {
    if (this.rainIntensity > 0) {
      this.rainAccum += dtMs * (0.035 + this.rainIntensity * 0.075);
      while (this.rainAccum >= 1) {
        this.rainAccum -= 1;
        if (this.activeCount() < this.maxActive - 12) {
          const wind = this.windX * 180;
          const vy = Phaser.Math.FloatBetween(690, 960);
          this.emit({
            kind: 'rain',
            x: Phaser.Math.FloatBetween(-80, GAME_WIDTH + 80),
            y: Phaser.Math.FloatBetween(-80, -8),
            vx: wind + Phaser.Math.FloatBetween(-30, 30),
            vy,
            lifeMs: Phaser.Math.FloatBetween(880, 1120),
            scale: Phaser.Math.FloatBetween(0.55, 0.95),
            alpha: 0.56,
            tint: 0xbfe8ff,
            rotation: Math.atan2(wind, vy) * -0.45,
            depth: 38,
            fadeInMs: 80,
          });
        }
      }
    }
    if (this.moteRate > 0) {
      this.moteAccum += dtMs * (this.moteRate / 1000) * (0.45 + 0.55 * this.density);
      while (this.moteAccum >= 1) {
        this.moteAccum -= 1;
        if (this.activeCount() < this.maxActive - 8) {
          this.emit({
            kind: 'mote',
            x: Phaser.Math.FloatBetween(40, GAME_WIDTH - 40),
            y: Phaser.Math.FloatBetween(190, 620),
            vx: Phaser.Math.FloatBetween(-30, 30),
            vy: Phaser.Math.FloatBetween(-30, 6),
            drag: 0.8,
            lifeMs: Phaser.Math.FloatBetween(2200, 4600),
            scale: Phaser.Math.FloatBetween(0.3, 0.72),
            endScale: 0.12,
            alpha: 0.85,
            tint: this.moteColor,
            additive: true,
            depth: 33,
            fadeInMs: 420,
          });
        }
      }
    }
    if (this.featherRate > 0) {
      this.featherAccum += dtMs * (this.featherRate / 1000) * (0.4 + 0.6 * this.density);
      while (this.featherAccum >= 1) {
        this.featherAccum -= 1;
        if (this.activeCount() < this.maxActive - 6) {
          this.emit({
            kind: 'feather',
            x: Phaser.Math.FloatBetween(40, GAME_WIDTH - 40),
            y: -30,
            vx: Phaser.Math.FloatBetween(-90, 90) + this.windX * 260,
            vy: Phaser.Math.FloatBetween(120, 310),
            gravity: 18,
            drag: 0.4,
            lifeMs: Phaser.Math.FloatBetween(3600, 5400),
            scale: Phaser.Math.FloatBetween(0.55, 1.12),
            endScale: 0.85,
            alpha: 0.8,
            tint: this.featherTint,
            rotation: Phaser.Math.FloatBetween(0, Math.PI * 2),
            rotSpeed: Phaser.Math.FloatBetween(-3.5, 3.5),
            depth: 34,
          });
        }
      }
    }
  }

  update(dtMs: number): void {
    this.emitAmbient(dtMs);
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p || !p.active) continue;
      p.ageMs += dtMs;
      if (p.ageMs >= p.lifeMs) {
        p.active = false;
        p.sprite.setVisible(false);
        p.sprite.setActive(false);
        this.freeIndices.push(i);
        continue;
      }
      const dt = dtMs / 1000;
      if (p.drag > 0) {
        const factor = Math.max(0, 1 - p.drag * dt);
        p.vx *= factor;
        p.vy *= factor;
      }
      p.vy += p.gravity * dt;
      const sprite = p.sprite;
      sprite.x += p.vx * dt;
      sprite.y += p.vy * dt;
      sprite.rotation += p.rotSpeed * dt;
      const t = p.ageMs / p.lifeMs;
      const scale = p.startScale + (p.endScale - p.startScale) * t;
      sprite.setScale(scale);
      let alpha = p.startAlpha * (1 - Math.pow(t, 2.4));
      if (p.fadeInMs > 0 && p.ageMs < p.fadeInMs) {
        alpha *= p.ageMs / p.fadeInMs;
      }
      sprite.setAlpha(Math.max(0, Math.min(1, alpha)));
    }
  }

  clear(): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p || !p.active) continue;
      p.active = false;
      p.sprite.setVisible(false);
      p.sprite.setActive(false);
      this.freeIndices.push(i);
    }
    this.rainAccum = 0;
    this.moteAccum = 0;
    this.featherAccum = 0;
  }

  destroy(): void {
    for (const particle of this.particles) particle.sprite.destroy();
    this.particles.length = 0;
    this.freeIndices.length = 0;
  }
}
