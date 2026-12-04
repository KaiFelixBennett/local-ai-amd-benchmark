import Phaser from 'phaser';
import type { MapDef } from '../config/maps';
import type { RoundEventDef } from '../config/roundEvents';
import { WORLD_H, WORLD_W } from '../art/backgrounds';

/**
 * Wetter-/Stimmungsschichten: Nebelbänke, Regen, Funken, Glühwürmchen,
 * Geister und Farb-Tonungen. Reine Darstellung, deterministisch unsensibel.
 */
export class WeatherLayer {
  private fog: Phaser.GameObjects.Graphics;
  private fogPuffs: { x: number; y: number; r: number; sp: number; a: number }[] = [];
  private fogAlpha = 0;
  private fogTarget = 0;
  private tintRect: Phaser.GameObjects.Rectangle;
  private tintTarget = 0;
  private tintCurrent = 0;
  private rain: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private sparkle: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private fireflies: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private ghosts: Phaser.GameObjects.Container;
  private ghostSprites: Phaser.GameObjects.Sprite[] = [];
  private clock = 0;
  private density: number;

  constructor(
    private scene: Phaser.Scene,
    map: MapDef,
    quality: 'low' | 'medium' | 'high',
  ) {
    this.density = quality === 'low' ? 0.35 : quality === 'medium' ? 0.7 : 1;
    this.fog = scene.add.graphics();
    this.fog.setDepth(5.5);
    for (let i = 0; i < 9; i++) {
      this.fogPuffs.push({
        x: Math.random() * WORLD_W,
        y: WORLD_H * (0.3 + Math.random() * 0.55),
        r: 150 + Math.random() * 240,
        sp: 12 + Math.random() * 26,
        a: 0.5 + Math.random() * 0.5,
      });
    }
    this.tintRect = scene.add.rectangle(WORLD_W / 2, WORLD_H / 2, WORLD_W, WORLD_H, 0x000000, 0);
    this.tintRect.setDepth(5.2);
    this.ghosts = scene.add.container(0, 0);
    this.ghosts.setDepth(5.4);
    void map;
  }

  setTint(hex: string | undefined): void {
    if (!hex) {
      this.tintTarget = 0;
      return;
    }
    this.tintRect.setFillStyle(Phaser.Display.Color.HexStringToColor(hex).color, 1);
    this.tintTarget = 0.28;
  }

  setFog(alpha: number): void {
    this.fogTarget = alpha;
  }

  setRain(on: boolean): void {
    if (on && !this.rain) {
      this.rain = this.scene.add.particles(0, 0, 'fx_rain', {
        x: { min: -60, max: WORLD_W + 60 },
        y: -30,
        lifespan: 1400,
        speedY: 620,
        speedX: 60,
        rotate: 75,
        scale: 0.9,
        quantity: Math.round(4 * this.density),
        frequency: 30,
      });
      this.rain.setDepth(5.6);
    } else if (!on && this.rain) {
      this.rain.destroy();
      this.rain = null;
    }
  }

  setSparkle(on: boolean): void {
    if (on && !this.sparkle) {
      this.sparkle = this.scene.add.particles(0, 0, 'fx_star', {
        x: { min: 0, max: WORLD_W },
        y: { min: WORLD_H * 0.1, max: WORLD_H * 0.9 },
        lifespan: 1800,
        alpha: { start: 0.9, end: 0 },
        scale: { start: 0.7, end: 0.2 },
        quantity: Math.round(2 * this.density),
        frequency: 180,
      });
      this.sparkle.setDepth(5.6);
    } else if (!on && this.sparkle) {
      this.sparkle.destroy();
      this.sparkle = null;
    }
  }

  setFireflies(on: boolean): void {
    if (on && !this.fireflies) {
      this.fireflies = this.scene.add.particles(0, 0, 'fx_firefly', {
        x: { min: 40, max: WORLD_W - 40 },
        y: { min: WORLD_H * 0.35, max: WORLD_H * 0.85 },
        lifespan: 4200,
        alpha: { start: 0.15, end: 0.85 },
        scale: 0.8,
        speedX: { min: -22, max: 22 },
        speedY: { min: -14, max: 14 },
        quantity: Math.round(2 * this.density),
        frequency: 320,
      });
      this.fireflies.setDepth(5.6);
    } else if (!on && this.fireflies) {
      this.fireflies.destroy();
      this.fireflies = null;
    }
  }

  setGhosts(on: boolean): void {
    if (on && this.ghostSprites.length === 0) {
      for (let i = 0; i < 4; i++) {
        const s = this.scene.add.sprite(Math.random() * WORLD_W, WORLD_H * (0.3 + Math.random() * 0.4), 'fx_wisp');
        s.setScale(1.6);
        s.setAlpha(0.35);
        this.ghostSprites.push(s);
        this.ghosts.add(s);
      }
    } else if (!on) {
      for (const s of this.ghostSprites) s.destroy();
      this.ghostSprites = [];
    }
  }

  /** Event-Visuelles komplett anwenden/ausschalten */
  applyEvent(ev: RoundEventDef | null): void {
    this.setFog(ev?.fogAlpha ?? 0);
    this.setRain(ev?.weather === 'rain');
    this.setSparkle(ev?.weather === 'sparkle');
    this.setFireflies(ev?.weather === 'firefly');
    this.setGhosts(ev?.weather === 'ghost');
    this.setTint(ev?.tint);
  }

  update(dtMs: number, windX: number): void {
    this.clock += dtMs;
    // Nebel weich überblenden
    if (this.fogAlpha < this.fogTarget) this.fogAlpha = Math.min(this.fogTarget, this.fogAlpha + dtMs / 2600);
    else if (this.fogAlpha > this.fogTarget) this.fogAlpha = Math.max(this.fogTarget, this.fogAlpha - dtMs / 1800);

    if (this.fogAlpha > 0.01) {
      const fogColor = 0xdfe6df;
      this.fog.clear();
      for (const p of this.fogPuffs) {
        p.x += ((windX * 0.4 + p.sp) * dtMs) / 1000;
        if (p.x > WORLD_W + p.r) p.x = -p.r;
        if (p.x < -p.r) p.x = WORLD_W + p.r;
        const wob = Math.sin(this.clock / 2400 + p.r) * 12;
        this.fog.fillStyle(fogColor, this.fogAlpha * p.a);
        this.fog.fillCircle(p.x, p.y + wob, p.r);
      }
    } else if (this.fogAlpha <= 0.01 && this.fogTarget <= 0.01) {
      this.fog.clear();
      this.fogAlpha = 0;
    }

    if (this.tintCurrent < this.tintTarget) this.tintCurrent = Math.min(this.tintTarget, this.tintCurrent + dtMs / 2200);
    else if (this.tintCurrent > this.tintTarget) this.tintCurrent = Math.max(this.tintTarget, this.tintCurrent - dtMs / 1600);
    this.tintRect.setAlpha(this.tintCurrent);

    for (let i = 0; i < this.ghostSprites.length; i++) {
      const s = this.ghostSprites[i];
      s.x += Math.cos(this.clock / 1400 + i * 2) * 0.5 + windX * 0.01;
      s.y += Math.sin(this.clock / 900 + i) * 0.4;
      s.setAlpha(0.25 + 0.2 * Math.sin(this.clock / 600 + i * 1.4));
      if (s.x > WORLD_W + 40) s.x = -40;
      if (s.x < -40) s.x = WORLD_W + 40;
    }
  }

  destroy(): void {
    this.rain?.destroy();
    this.sparkle?.destroy();
    this.fireflies?.destroy();
    for (const s of this.ghostSprites) s.destroy();
    this.ghosts.destroy();
    this.fog.destroy();
    this.tintRect.destroy();
  }
}
