import type Phaser from 'phaser';
import type { EventKind, LocationId, Settings } from '../core/types';

interface Drop {
  x: number;
  y: number;
  speed: number;
  length: number;
}
interface Mote {
  x: number;
  y: number;
  phase: number;
  size: number;
}

export class Weather {
  readonly graphics: Phaser.GameObjects.Graphics;
  private readonly drops: Drop[] = [];
  private readonly motes: Mote[] = [];
  private location: LocationId;
  private event: EventKind | null = null;
  private settings: Settings;
  private time = 0;
  private flash = 0;

  constructor(scene: Phaser.Scene, location: LocationId, settings: Settings) {
    this.location = location;
    this.settings = { ...settings };
    this.graphics = scene.add.graphics();
    this.graphics.setDepth(20);
    for (let index = 0; index < 100; index += 1)
      this.drops.push({
        x: Math.random() * 1280,
        y: Math.random() * 720,
        speed: 500 + Math.random() * 450,
        length: 8 + Math.random() * 18,
      });
    for (let index = 0; index < 38; index += 1)
      this.motes.push({
        x: Math.random() * 1280,
        y: 160 + Math.random() * 500,
        phase: Math.random() * 10,
        size: 1 + Math.random() * 3,
      });
  }

  setLocation(location: LocationId): void {
    this.location = location;
  }
  setEvent(event: EventKind | null): void {
    this.event = event;
  }
  setSettings(settings: Settings): void {
    this.settings = { ...settings };
  }

  update(delta: number): void {
    this.time += delta;
    this.flash = Math.max(0, this.flash - delta);
    const stormy = this.event === 'storm' || (this.location === 'cliffs' && this.event === 'wind');
    const density =
      this.settings.quality === 'low' ? 0.35 : this.settings.quality === 'medium' ? 0.65 : 1;
    for (let index = 0; index < this.drops.length * density; index += 1) {
      const drop = this.drops[index];
      if (!drop) continue;
      drop.y += drop.speed * delta * 0.001;
      drop.x -= (stormy ? 190 : 35) * delta * 0.001;
      if (drop.y > 740 || drop.x < -30) {
        drop.y = -30;
        drop.x = Math.random() * 1400;
      }
    }
    for (const mote of this.motes) {
      mote.phase += delta * 0.001;
      mote.x += Math.sin(mote.phase) * delta * 0.006;
      mote.y += Math.cos(mote.phase * 0.7) * delta * 0.004;
    }
    if (
      stormy &&
      this.event === 'storm' &&
      Math.random() < delta * 0.00007 &&
      !this.settings.reducedFlashes
    )
      this.flash = 110;
  }

  render(): void {
    const g = this.graphics;
    g.clear();
    const stormy = this.event === 'storm' || (this.location === 'cliffs' && this.event === 'wind');
    if (stormy || this.event === 'fog') {
      const count =
        this.settings.quality === 'low' ? 25 : this.settings.quality === 'medium' ? 55 : 90;
      g.lineStyle(2, 0xb8d7df, stormy ? 0.28 : 0.12);
      g.beginPath();
      for (let index = 0; index < count; index += 1) {
        const drop = this.drops[index];
        if (!drop) continue;
        g.moveTo(drop.x, drop.y);
        g.lineTo(drop.x - (stormy ? 8 : 2), drop.y + drop.length);
      }
      g.strokePath();
    }
    if (this.event === 'fog' || (this.location === 'fen' && this.event === null)) {
      g.fillStyle(0xc4d7c7, this.event === 'fog' ? 0.11 : 0.035);
      for (let index = 0; index < 7; index += 1) {
        const x = ((index * 223 + this.time * 0.012) % 1500) - 120;
        g.fillEllipse(x, 350 + index * 37, 360, 75);
      }
    }
    if (this.event === 'wind' || stormy) {
      g.lineStyle(2, 0xc4e1df, 0.18);
      for (let index = 0; index < 9; index += 1) {
        const y = 100 + index * 61;
        const x = ((this.time * 0.25 + index * 173) % 1450) - 100;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 75, y - 8);
        g.strokePath();
      }
    }
    if (this.location === 'moon' || this.event === 'fireflies' || this.event === 'moon') {
      for (const mote of this.motes) {
        const alpha = 0.25 + (Math.sin(mote.phase * 2) + 1) * 0.25;
        g.fillStyle(0xc9ff9c, alpha * 0.15);
        g.fillCircle(mote.x, mote.y, mote.size * 4);
        g.fillStyle(0xe4ffb0, alpha);
        g.fillCircle(mote.x, mote.y, mote.size);
      }
    }
    if (this.flash > 0) {
      g.fillStyle(0xe5edff, (this.flash / 110) * 0.28);
      g.fillRect(0, 0, 1280, 720);
    }
  }
}
