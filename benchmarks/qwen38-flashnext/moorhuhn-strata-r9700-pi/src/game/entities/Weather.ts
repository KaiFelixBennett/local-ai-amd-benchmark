/** Weather layer: drifting fog bands, rain, gusts, lightning flashes, motes. */

import Phaser from 'phaser';
import type { MapDef } from '../../config/maps';
import { VIEW } from '../../config/balance';
import { QUALITY_SETTINGS } from '../../config/balance';
import { Rng } from '../../core/rng';
import { clamp, lerp } from '../../core/math';
import type { ArtPalette } from '../../art/palette';

function tintOf(hex: string): number {
  const clean = hex.replace('#', '');
  return parseInt(clean.length >= 6 ? clean.slice(0, 6) : clean, 16) || 0xffffff;
}
import { withAlpha } from '../../art/palette';

export interface WeatherModifier {
  fogScale?: number;
  windScale?: number;
  rainScale?: number;
}

interface FogBand {
  sprite: Phaser.GameObjects.Image;
  speed: number;
  baseAlpha: number;
}

interface Mote {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  phase: number;
}

export class Weather {
  private scene: Phaser.Scene;
  private map: MapDef;
  private rng: Rng;
  private bands: FogBand[] = [];
  private rain: Phaser.GameObjects.TileSprite | null = null;
  private flash: Phaser.GameObjects.Image | null = null;
  private motes: Mote[] = [];
  private time = 0;
  private windValue: number;
  private gustPhase = 0;
  private nextFlashSec = 0;
  private fogScale = 1;
  private windScale = 1;
  private rainScale = 1;
  private qualityHigh: boolean;

  private rainKey(scene: Phaser.Scene): string {
    const key = `tex.rain.${this.map.id}`;
    return scene.textures.exists(key) ? key : 'tex.rain';
  }

  constructor(scene: Phaser.Scene, map: MapDef, palette: ArtPalette, quality: 'low' | 'medium' | 'high', seed: number) {
    this.scene = scene;
    this.map = map;
    this.rng = new Rng(seed * 31 + map.id.length);
    this.windValue = map.weather.wind;
    this.qualityHigh = QUALITY_SETTINGS[quality].weatherLayers;

    // fog bands
    const bandCount = this.qualityHigh ? map.fog.bands : Math.min(2, map.fog.bands);
    for (let i = 0; i < bandCount; i++) {
      const sprite = scene.add.image(
        VIEW.width * (0.2 + 0.6 * (i / Math.max(1, bandCount - 1))),
        lerp(VIEW.height * 0.42, VIEW.height * 0.86, i / Math.max(1, bandCount - 1)),
        'tex.fog',
      );
      sprite.setDepth(32 + i);
      sprite.setAlpha(map.fog.density * 0.42);
      sprite.setScale(2.4 + i * 0.7);
      sprite.setTint(tintOf(palette.color(map.fog.color)));
      this.bands.push({
        sprite,
        speed: (12 + i * 9) * (this.rng.chance(0.5) ? 1 : -1),
        baseAlpha: Math.min(0.46, map.fog.density * (0.34 + 0.16 * i)),
      });
    }

    // rain
    if (map.weather.rain !== 'none') {
      this.rain = scene.add.tileSprite(VIEW.width / 2, VIEW.height / 2, VIEW.width, VIEW.height, this.rainKey(scene));
      this.rain.setDepth(44);
      this.rain.setAlpha(map.weather.rain === 'heavy' ? 0.5 : 0.32);
      this.rain.setBlendMode(Phaser.BlendModes.SCREEN);
    }

    // lightning flash overlay
    if (map.weather.lightning) {
      this.flash = scene.add.image(VIEW.width / 2, VIEW.height / 2, 'tex.fog');
      this.flash.setDepth(150);
      this.flash.setAlpha(0);
      this.flash.setBlendMode(Phaser.BlendModes.ADD);
      this.nextFlashSec = this.rng.float(6, 16);
    }

    // drifting motes (dust, spray, spores) keep the air alive
    if (this.qualityHigh) {
      const count = 16;
      for (let i = 0; i < count; i++) {
        const sprite = scene.add.image(this.rng.float(0, VIEW.width), this.rng.float(VIEW.top, VIEW.bottom), 'tex.spark');
        sprite.setDepth(45);
        sprite.setAlpha(this.rng.float(0.1, 0.35));
        sprite.setTint(tintOf(palette.color(map.palette.haze)));
        this.motes.push({
          sprite,
          vx: this.rng.float(6, 34),
          vy: this.rng.float(-8, 8),
          phase: this.rng.float(0, Math.PI * 2),
        });
      }
    }
  }

  get fogDensity(): number {
    return clamp(this.map.fog.density * this.fogScale, 0, 1);
  }

  get windX(): number {
    return this.windValue;
  }

  get rainIntensity(): number {
    return this.map.weather.rain === 'heavy' ? 1 : this.map.weather.rain === 'light' ? 0.5 : 0;
  }

  setModifier(mod: WeatherModifier): void {
    this.fogScale = mod.fogScale ?? 1;
    this.windScale = mod.windScale ?? 1;
    this.rainScale = mod.rainScale ?? 1;
  }

  setRain(level: 'none' | 'light' | 'heavy'): void {
    if (level === 'none') {
      this.rain?.setVisible(false);
      return;
    }
    if (!this.rain) {
      this.rain = this.scene.add.tileSprite(VIEW.width / 2, VIEW.height / 2, VIEW.width, VIEW.height, this.rainKey(this.scene));
      this.rain.setDepth(44);
      this.rain.setBlendMode(Phaser.BlendModes.SCREEN);
    }
    this.rain.setVisible(true);
    this.rain.setAlpha((level === 'heavy' ? 0.5 : 0.28) * this.rainScale);
  }

  update(dtMs: number): void {
    const dt = dtMs / 1000;
    this.time += dt;

    // wind with gusts
    const base = this.map.weather.wind * this.windScale;
    if (this.map.weather.gusts) {
      this.gustPhase += dt;
      const gust = Math.sin(this.gustPhase * 0.37) * 0.5 + Math.sin(this.gustPhase * 1.13) * 0.3;
      this.windValue = base * (1 + gust * 0.9);
    } else {
      this.windValue = base * (1 + Math.sin(this.time * 0.2) * 0.12);
    }

    for (const band of this.bands) {
      const drift = (band.speed + this.windValue * 0.6) * dt;
      band.sprite.x += drift;
      if (band.sprite.x > VIEW.width + 420) band.sprite.x = -420;
      if (band.sprite.x < -420) band.sprite.x = VIEW.width + 420;
      band.sprite.y += Math.sin(this.time * 0.4 + band.speed) * 0.15;
      band.sprite.setAlpha(band.baseAlpha * this.fogScale);
    }

    if (this.rain && this.rain.visible) {
      const speed = this.map.weather.rain === 'heavy' ? 900 : 520;
      this.rain.tilePositionX = this.windValue * 1.1 * dt * 60 * 0.02 + this.time * this.windValue * 0.25;
      this.rain.tilePositionY += speed * dt;
      this.rain.setAlpha((this.map.weather.rain === 'heavy' ? 0.5 : 0.28) * clamp(this.rainScale, 0, 1.4));
    }

    for (const mote of this.motes) {
      mote.phase += dt;
      mote.sprite.x += (mote.vx + this.windValue * 0.25) * dt;
      mote.sprite.y += (mote.vy + Math.sin(mote.phase * 1.4) * 8) * dt;
      if (mote.sprite.x > VIEW.width + 10) mote.sprite.x = -10;
      if (mote.sprite.y < VIEW.top - 10) mote.sprite.y = VIEW.bottom;
      if (mote.sprite.y > VIEW.bottom + 10) mote.sprite.y = VIEW.top;
    }

    if (this.flash) {
      if (this.flash.alpha > 0) {
        this.flash.setAlpha(Math.max(0, this.flash.alpha - dt * 2.6));
      } else {
        this.nextFlashSec -= dt;
        if (this.nextFlashSec <= 0) {
          this.doFlash();
          this.nextFlashSec = this.rng.float(7, 18);
        }
      }
    }
  }

  doFlash(): void {
    if (!this.flash) {
      this.flash = this.scene.add.image(VIEW.width / 2, VIEW.height / 2, 'tex.fog');
      this.flash.setDepth(150);
      this.flash.setBlendMode(Phaser.BlendModes.ADD);
    }
    this.flash.setAlpha(0.75);
    this.flash.setTint(0xdfe9ff);
  }

  /** subtle darkening used by event modifiers */
  setDarkness(amount: number, color: string): void {
    if (!this.flash) return;
    this.flash.setTint(amount > 0 ? 0x223044 : 0xdfe9ff);
    void color;
  }

  screenFlash(color: string, alpha = 0.5): void {
    const img = this.scene.add.image(VIEW.width / 2, VIEW.height / 2, 'tex.fog');
    img.setDepth(150);
    img.setBlendMode(Phaser.BlendModes.ADD);
    img.setTint(parseInt(color.replace('#', ''), 16) || 0xffffff);
    img.setAlpha(alpha);
    this.scene.tweens.add({
      targets: img,
      alpha: 0,
      duration: 520,
      ease: 'Quad.Out',
      onComplete: () => img.destroy(),
    });
  }

  fogPreviewColor(): string {
    return withAlpha(this.map.fog.color, 0.5);
  }

  destroy(): void {
    for (const band of this.bands) band.sprite.destroy();
    for (const mote of this.motes) mote.sprite.destroy();
    this.rain?.destroy();
    this.flash?.destroy();
    this.bands = [];
    this.motes = [];
  }
}
