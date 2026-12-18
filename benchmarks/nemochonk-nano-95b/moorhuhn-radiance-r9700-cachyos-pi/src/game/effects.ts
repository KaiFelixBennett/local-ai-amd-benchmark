import Phaser from 'phaser';
import type { Settings } from '../types';

interface Particle {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  gravity: number;
  spin: number;
  baseScale: number;
  active: boolean;
}

function colorNumber(color: string): number {
  return Number.parseInt(color.replace('#', ''), 16) || 0xffffff;
}

export class Effects {
  private particles: Particle[] = [];
  private popups: Phaser.GameObjects.Text[] = [];
  private settings: Settings;
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, settings: Settings) {
    this.scene = scene;
    this.settings = settings;
  }

  setSettings(settings: Settings): void { this.settings = settings; }

  burst(x: number, y: number, color = '#fff3c4', count = 10, kind: 'spark' | 'feather' | 'smoke' = 'spark'): void {
    const amount = Math.max(1, Math.round(count * this.settings.particles * (this.settings.quality === 'low' ? .45 : 1)));
    for (let i = 0; i < amount; i += 1) {
      const particle = this.getParticle(kind);
      const angle = Math.random() * Math.PI * 2;
      const speed = kind === 'smoke' ? 20 + Math.random() * 35 : 55 + Math.random() * 150;
      particle.sprite.setPosition(x, y).setVisible(true).setAlpha(kind === 'smoke' ? .55 : 1).setTint(colorNumber(color)).setScale(.35 + Math.random() * .45);
      particle.vx = Math.cos(angle) * speed; particle.vy = Math.sin(angle) * speed - (kind === 'feather' ? 50 : 0);
      particle.life = particle.maxLife = kind === 'smoke' ? .7 + Math.random() * .5 : .35 + Math.random() * .45;
      particle.gravity = kind === 'feather' ? 90 : kind === 'smoke' ? -20 : 180;
      particle.spin = (Math.random() - .5) * 8; particle.baseScale = particle.sprite.scaleX; particle.active = true;
    }
  }

  private getParticle(kind: 'spark' | 'feather' | 'smoke'): Particle {
    const found = this.particles.find((particle) => !particle.active && particle.sprite.texture.key === `particle-${kind}`);
    if (found) return found;
    const sprite = this.scene.add.image(0, 0, `particle-${kind}`).setVisible(false).setDepth(60);
    const particle: Particle = { sprite, vx: 0, vy: 0, life: 0, maxLife: 1, gravity: 0, spin: 0, baseScale: 1, active: false };
    this.particles.push(particle);
    return particle;
  }

  update(delta: number): void {
    const seconds = delta / 1000;
    for (const particle of this.particles) {
      if (!particle.active) continue;
      particle.life -= seconds;
      if (particle.life <= 0) { particle.active = false; particle.sprite.setVisible(false); continue; }
      particle.vy += particle.gravity * seconds;
      particle.sprite.x += particle.vx * seconds; particle.sprite.y += particle.vy * seconds;
      particle.sprite.angle += particle.spin * delta / 1000;
      particle.sprite.setAlpha(Math.max(0, particle.life / particle.maxLife) * .85);
      particle.sprite.setScale(particle.baseScale * (.7 + particle.life / particle.maxLife * .3));
    }
  }

  popup(x: number, y: number, text: string, color = '#fff3c4', size = 24): void {
    const label = this.scene.add.text(x, y, text, { fontFamily: 'Arial, sans-serif', fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#203632', strokeThickness: 5 }).setOrigin(.5).setDepth(80);
    this.popups.push(label);
    this.scene.tweens.add({ targets: label, y: y - 65, alpha: 0, scale: 1.18, duration: this.settings.reducedMotion ? 350 : 750, ease: 'Cubic.easeOut', onComplete: () => { label.destroy(); this.popups = this.popups.filter((item) => item !== label); } });
  }

  ring(x: number, y: number, color = '#fff3c4'): void {
    const ring = this.scene.add.circle(x, y, 18, 0x000000, 0).setStrokeStyle(4, colorNumber(color), 1).setDepth(70);
    this.scene.tweens.add({ targets: ring, scale: 2.8, alpha: 0, duration: this.settings.reducedMotion ? 120 : 280, onComplete: () => ring.destroy() });
  }

  hitmarker(x: number, y: number, perfect: boolean): void {
    const color = perfect ? '#fff3a0' : '#ffffff';
    for (let i = 0; i < 4; i += 1) {
      const angle = i * Math.PI / 2 + Math.PI / 4;
      const marker = this.scene.add.line(0, 0, x + Math.cos(angle) * 16, y + Math.sin(angle) * 16, x + Math.cos(angle) * 30, y + Math.sin(angle) * 30, 0xffffff, 4).setStrokeStyle(4, colorNumber(color), 1).setDepth(75);
      this.scene.tweens.add({ targets: marker, alpha: 0, duration: 180, onComplete: () => marker.destroy() });
    }
  }

  muzzle(x: number, y: number, color = '#ffd45e'): void {
    if (this.settings.reducedFlashes) return;
    const flash = this.scene.add.image(x, y, 'particle-spark').setScale(1.8).setTint(colorNumber(color)).setDepth(75);
    this.scene.tweens.add({ targets: flash, scale: 0, alpha: 0, duration: 90, onComplete: () => flash.destroy() });
    this.burst(x, y, '#e8e4d2', 4, 'smoke');
  }

  shake(intensity: number): void {
    if (this.settings.reducedMotion || this.settings.screenshake <= 0) return;
    this.scene.cameras.main.shake(this.settings.reducedFlashes ? 45 : 90, intensity * this.settings.screenshake * .012);
  }

  featherRain(count = 30): void {
    for (let i = 0; i < count * this.settings.particles; i += 1) {
      const x = Math.random() * 1280; const y = -20 - Math.random() * 300;
      const particle = this.getParticle('feather');
      particle.sprite.setPosition(x, y).setVisible(true).setAlpha(1).setTint(0xfff3c4).setScale(.5);
      particle.vx = 20 + Math.random() * 35; particle.vy = 50 + Math.random() * 60; particle.life = particle.maxLife = 4; particle.gravity = 10; particle.spin = 2; particle.baseScale = .5; particle.active = true;
    }
  }

  get activeCount(): number { return this.particles.filter((particle) => particle.active).length; }
  get poolSize(): number { return this.particles.length; }

  destroy(): void {
    for (const particle of this.particles) particle.sprite.destroy();
    for (const popup of this.popups) popup.destroy();
    this.particles = []; this.popups = [];
  }
}

