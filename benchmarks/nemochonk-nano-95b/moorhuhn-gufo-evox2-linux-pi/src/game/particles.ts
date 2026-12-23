import type Phaser from 'phaser';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
  alpha: number;
  gravity: number;
  rotation: number;
  spin: number;
  shape: 'circle' | 'feather' | 'spark' | 'square';
}

export class ParticleSystem {
  private readonly pool: Particle[] = [];
  private readonly active: Particle[] = [];
  private readonly max: number;

  constructor(max = 320) {
    this.max = max;
    for (let index = 0; index < max; index += 1) {
      this.pool.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        color: 0xffffff,
        alpha: 1,
        gravity: 0,
        rotation: 0,
        spin: 0,
        shape: 'circle',
      });
    }
  }

  get count(): number {
    return this.active.length;
  }
  get pooled(): number {
    return this.pool.length;
  }

  spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    size: number,
    color: number,
    shape: Particle['shape'] = 'circle',
    gravity = 0,
  ): void {
    const particle = this.pool.pop();
    if (!particle) {
      if (this.active.length >= this.max) this.recycle(this.active.shift());
      const replacement = this.pool.pop();
      if (!replacement) return;
      this.initialize(replacement, x, y, vx, vy, life, size, color, shape, gravity);
      this.active.push(replacement);
      return;
    }
    this.initialize(particle, x, y, vx, vy, life, size, color, shape, gravity);
    this.active.push(particle);
  }

  private initialize(
    p: Particle,
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    size: number,
    color: number,
    shape: Particle['shape'],
    gravity: number,
  ): void {
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = life;
    p.maxLife = life;
    p.size = size;
    p.color = color;
    p.alpha = 1;
    p.gravity = gravity;
    p.rotation = Math.random() * Math.PI * 2;
    p.spin = (Math.random() - 0.5) * 8;
    p.shape = shape;
  }

  burst(
    x: number,
    y: number,
    colors: number[],
    count: number,
    power = 180,
    shape: Particle['shape'] = 'circle',
  ): void {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = power * (0.35 + Math.random() * 0.75);
      this.spawn(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        350 + Math.random() * 450,
        2 + Math.random() * 5,
        colors[index % colors.length] ?? 0xffffff,
        shape,
        shape === 'feather' ? 90 : 180,
      );
    }
  }

  update(delta: number): void {
    const seconds = delta / 1000;
    for (let index = this.active.length - 1; index >= 0; index -= 1) {
      const p = this.active[index];
      if (!p) continue;
      p.life -= delta;
      if (p.life <= 0) {
        this.recycle(p);
        this.active.splice(index, 1);
        continue;
      }
      p.vy += p.gravity * seconds;
      p.vx *= 1 - 0.7 * seconds;
      p.x += p.vx * seconds;
      p.y += p.vy * seconds;
      p.rotation += p.spin * seconds;
      p.alpha = Math.min(1, p.life / Math.min(180, p.maxLife));
    }
  }

  render(graphics: Phaser.GameObjects.Graphics): void {
    graphics.clear();
    for (const p of this.active) {
      graphics.fillStyle(p.color, Math.max(0, p.alpha) * 0.85);
      if (p.shape === 'circle') {
        graphics.fillCircle(p.x, p.y, p.size * (0.5 + p.alpha * 0.5));
      } else if (p.shape === 'square') {
        graphics.save();
        graphics.translateCanvas(p.x, p.y);
        graphics.rotateCanvas(p.rotation);
        graphics.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
        graphics.restore();
      } else if (p.shape === 'feather') {
        graphics.save();
        graphics.translateCanvas(p.x, p.y);
        graphics.rotateCanvas(p.rotation);
        graphics.fillEllipse(0, 0, p.size * 2.8, p.size);
        graphics.fillStyle(0x26343a, p.alpha * 0.5);
        graphics.fillRect(-p.size * 1.4, -0.5, p.size * 2.8, 1);
        graphics.restore();
      } else {
        graphics.fillTriangle(
          p.x,
          p.y - p.size * 2,
          p.x - p.size,
          p.y + p.size,
          p.x + p.size,
          p.y + p.size,
        );
      }
    }
  }

  clear(): void {
    for (const particle of this.active) this.recycle(particle);
    this.active.length = 0;
  }

  private recycle(particle: Particle | undefined): void {
    if (!particle) return;
    particle.active = false;
    this.pool.push(particle);
  }
}
