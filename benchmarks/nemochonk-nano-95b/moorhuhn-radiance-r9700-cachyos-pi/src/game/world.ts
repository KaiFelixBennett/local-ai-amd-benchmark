import Phaser from 'phaser';
import type { EventKind, MapId, Settings } from '../types';
import { CHAINS, ENVIRONMENT_LAYOUTS, type ChainStep } from './content';
import { createEnvironmentObject, type EnvironmentObject } from './entities';
import { createMapBackground } from './backgrounds';

interface WeatherParticle {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  phase: number;
}

export class World {
  readonly map: MapId;
  readonly objects: EnvironmentObject[] = [];
  private readonly scene: Phaser.Scene;
  private readonly settings: Settings;
  private background: Phaser.GameObjects.Image | null = null;
  private far: Phaser.GameObjects.Image | null = null;
  private foreground: Phaser.GameObjects.Image | null = null;
  private fog: Phaser.GameObjects.Image[] = [];
  private weather: WeatherParticle[] = [];
  private balloons = new Map<string, number>();
  private balloonCounter = 0;
  private event: EventKind | null = null;

  constructor(scene: Phaser.Scene, map: MapId, settings: Settings) {
    this.scene = scene;
    this.map = map;
    this.settings = settings;
  }

  create(): void {
    createMapBackground(this.scene, this.map);
    this.background = this.scene.add.image(0, 0, `background-${this.map}`).setOrigin(0).setDepth(-30);
    this.far = this.scene.add.image(-20, 0, `far-${this.map}`).setOrigin(0).setDepth(-20).setAlpha(.65);
    this.foreground = this.scene.add.image(0, 0, `foreground-${this.map}`).setOrigin(0).setDepth(15);
    for (let i = 0; i < 4; i += 1) {
      const bank = this.scene.add.image(i * 360 - 100, 300 + (i % 2) * 170, 'fog-bank').setDepth(16).setAlpha(this.map === 'bog' ? .45 : .18);
      this.fog.push(bank);
    }
    for (const layout of ENVIRONMENT_LAYOUTS[this.map]) {
      this.objects.push(createEnvironmentObject(this.scene, layout.id, layout.kind, layout.x, layout.y, layout.scale ?? 1, layout.hidden ?? false));
    }
    const count = this.settings.quality === 'low' ? 14 : this.settings.quality === 'medium' ? 24 : 36;
    for (let i = 0; i < count; i += 1) this.weather.push(this.makeWeather(i));
  }

  private makeWeather(index: number): WeatherParticle {
    const moon = this.map === 'moon';
    const cliffs = this.map === 'cliffs';
    const key = moon ? 'object-firefly' : cliffs ? 'particle-spark' : 'particle-feather';
    const sprite = this.scene.add.image((index * 197) % 1280, (index * 113) % 720, key).setDepth(45).setAlpha(moon ? .65 : .35);
    if (moon) sprite.setScale(.16); else if (cliffs) sprite.setScale(.12, .45).setTint(0xb9e4df); else sprite.setScale(.35).setTint(0xd5c08a);
    return { sprite, vx: moon ? 8 : cliffs ? -160 : 18, vy: moon ? 4 : cliffs ? 420 : 22, phase: index * .7 };
  }

  update(delta: number, time: number, pointerX: number, event: EventKind | null): void {
    this.event = event;
    const seconds = delta / 1000;
    const parallax = (pointerX / 1280 - .5) * 18;
    this.far?.setX(-20 - parallax);
    this.foreground?.setX(parallax * .6 + Math.sin(time * .0004) * 2);
    for (let i = 0; i < this.fog.length; i += 1) {
      const bank = this.fog[i];
      bank.x += seconds * (8 + i * 3);
      if (bank.x > 1450) bank.x = -520;
      bank.y = 280 + i * 90 + Math.sin(time * .0003 + i) * 18;
      const fogActive = event === 'fog' || event === 'rain-front';
      bank.setAlpha(fogActive ? .72 : this.map === 'bog' ? .35 : .12);
    }
    const rainy = this.map === 'cliffs' || event === 'storm' || event === 'rain-front';
    for (const particle of this.weather) {
      particle.sprite.x += particle.vx * seconds;
      particle.sprite.y += particle.vy * seconds;
      if (this.map === 'moon' && !rainy) {
        particle.sprite.x += Math.sin(time * .001 + particle.phase) * 12 * seconds;
        particle.sprite.setAlpha(.35 + Math.sin(time * .002 + particle.phase) * .3);
      }
      if (particle.sprite.y > 750 || particle.sprite.x < -40 || particle.sprite.x > 1320) {
        particle.sprite.x = rainy ? Math.random() * 1400 : Math.random() * 1280;
        particle.sprite.y = rainy ? -20 : 720 + Math.random() * 30;
      }
      if (rainy && this.map !== 'cliffs') {
        particle.sprite.setTexture('particle-spark').setScale(.1, .45).setTint(0xb9e4df).setAlpha(.45);
      } else if (!rainy && this.map !== 'moon') {
        particle.sprite.setTexture('particle-feather').setScale(.35).setTint(0xd5c08a).setAlpha(.35);
      }
    }
    for (const obj of this.objects) obj.cooldown = Math.max(0, obj.cooldown - seconds);
    for (const [id, life] of this.balloons) {
      const remaining = life - seconds;
      if (remaining <= 0) {
        const obj = this.objects.find((item) => item.id === id);
        obj?.sprite.destroy();
        const index = this.objects.findIndex((item) => item.id === id);
        if (index >= 0) this.objects.splice(index, 1);
        this.balloons.delete(id);
      } else this.balloons.set(id, remaining);
    }
  }

  hitTest(x: number, y: number): EnvironmentObject | null {
    for (let i = this.objects.length - 1; i >= 0; i -= 1) {
      const obj = this.objects[i];
      if (obj.cooldown <= 0 && Math.hypot(x - obj.x, y - obj.y) <= obj.radius) return obj;
    }
    return null;
  }

  activate(obj: EnvironmentObject): void {
    obj.cooldown = 2;
    obj.hidden = false;
    obj.sprite.setAlpha(1);
    const originalScale = obj.sprite.scaleX;
    this.scene.tweens.add({ targets: obj.sprite, scale: originalScale * 1.28, angle: obj.kind === 'windmill' ? '+=180' : '+=8', duration: 130, yoyo: true, repeat: 1, ease: 'Back.easeOut' });
    if (obj.kind === 'water') obj.sprite.setTint(0xb9e4df);
    this.scene.time.delayedCall(300, () => { if (obj.sprite.active) obj.sprite.clearTint(); });
  }

  spawnBalloon(x: number, y: number): EnvironmentObject {
    const id = `balloon-${this.balloonCounter += 1}`;
    const obj = createEnvironmentObject(this.scene, id, 'balloon', x, y, .7);
    obj.sprite.setDepth(25);
    this.objects.push(obj);
    this.balloons.set(id, 8);
    return obj;
  }

  chainFor(id: string): ChainStep[] | undefined {
    return CHAINS[this.map].find((chain) => chain[0]?.objectId === id);
  }

  setEvent(event: EventKind | null): void {
    this.event = event;
    if (event === 'storm' || event === 'rain-front') {
      for (const particle of this.weather) { particle.vx = -180; particle.vy = 430; }
    } else if (event === 'fireflies' || this.map === 'moon') {
      for (const particle of this.weather) { particle.vx = 8; particle.vy = 4; }
    }
  }

  get activeEvent(): EventKind | null { return this.event; }

  destroy(): void {
    for (const obj of this.objects) obj.sprite.destroy();
    for (const particle of this.weather) particle.sprite.destroy();
    for (const bank of this.fog) bank.destroy();
    this.background?.destroy(); this.far?.destroy(); this.foreground?.destroy();
    this.objects.length = 0; this.weather.length = 0; this.fog.length = 0; this.balloons.clear();
  }
}

