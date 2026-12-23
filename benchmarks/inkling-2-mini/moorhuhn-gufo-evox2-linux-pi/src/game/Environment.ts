/**
 * Interactive environment objects: windmills, bells, scarecrows …
 * Each object is a small canvas-drawn container with an invisible hit radius.
 */
import * as Phaser from 'phaser';
import { envTexture, windmillBlades } from './textures';
import { ENV_OBJECTS, type EnvConfig, type MapConfig } from '../core/config';
import type { Rng } from '../core/rng';

export interface EnvObject {
  id: string;
  kind: string;
  label: string;
  x: number;
  y: number;
  r: number;
  points: number;
  chainId?: string;
  cooldownMs: number; // total cooldown between chain re-triggers
  cooldownUntil: number; // ms (scene clock)
  foundOnce: boolean;
  container: Phaser.GameObjects.Container;
  image: Phaser.GameObjects.Image;
  extra: { blades?: Phaser.GameObjects.Image; glow?: Phaser.GameObjects.Image; ghosts?: Phaser.GameObjects.Image[] };
}

export class Environment {
  readonly scene: Phaser.Scene;
  readonly map: MapConfig;
  readonly objects: EnvObject[] = [];

  constructor(scene: Phaser.Scene, map: MapConfig, rng: Rng) {
    this.scene = scene;
    this.map = map;
    for (const cfg of ENV_OBJECTS) {
      if (cfg.exclusiveMaps && !cfg.exclusiveMaps.includes(map.id)) continue;
      const obj = this.createObject(cfg, rng);
      if (obj) this.objects.push(obj);
    }
  }

  private createObject(cfg: EnvConfig, _rng: Rng): EnvObject | null {
    const x = cfg.x * 1280;
    const y = cfg.y * 720;
    const scale = cfg.kind === 'windmill' ? 0.85 : cfg.kind === 'fenceCan' || cfg.kind === 'cart' ? 0.62 : cfg.kind === 'water' ? 0.75 : 0.58;

    // ensure textures
    const key = `env_${cfg.kind}`;
    if (!this.scene.textures.exists(key)) {
      this.scene.textures.addCanvas(key, envTexture(cfg.kind, { ground: this.map.palette.ground, accent: this.map.palette.accent }));
    }

    const container = this.scene.add.container(x, y).setDepth(45 + (cfg.y > 0.75 ? 2 : 0)).setScale(scale);
    const image = this.scene.add.image(0, 0, key);
    container.add(image);

    const extra: EnvObject['extra'] = {};

    if (cfg.kind === 'windmill') {
      if (!this.scene.textures.exists('windmillBlades')) {
        this.scene.textures.addCanvas('windmillBlades', windmillBlades());
      }
      const blades = this.scene.add.image(0, -86, 'windmillBlades').setScale(0.78);
      container.add(blades);
      extra.blades = blades;
    }

    if (cfg.kind === 'weathervane') {
      const key2 = 'weathervaneArrow';
      if (!this.scene.textures.exists(key2)) {
        this.scene.textures.addCanvas(key2, envTexture('weathervaneArrow', { accent: this.map.palette.accent }));
      }
      const arrow = this.scene.add.image(0, -42, key2).setScale(0.5);
      container.add(arrow);
      extra.blades = arrow;
    }

    if (cfg.kind === 'lanterns') {
      if (!this.scene.textures.exists('lanternGlow')) {
        const c = document.createElement('canvas'); c.width = 64; c.height = 64;
        const g = c.getContext('2d')!;
        const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
        grad.addColorStop(0, 'rgba(255,230,150,1)'); grad.addColorStop(0.6, 'rgba(255,210,110,0.4)'); grad.addColorStop(1, 'rgba(255,210,110,0)');
        g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
        this.scene.textures.addCanvas('lanternGlow', c);
      }
      const glow = this.scene.add.image(0, -6, 'lanternGlow').setScale(0.9).setAlpha(0.85);
      container.add(glow);
      extra.glow = glow;
    }

    if (cfg.kind === 'fireflies') {
      const glow = this.scene.add.image(0, 0, 'fireflyGlow').setScale(0.9).setAlpha(0.95);
      container.add(glow);
      extra.glow = glow;
    }

    if (cfg.kind === 'ghostlights') {
      const ghosts: Phaser.GameObjects.Image[] = [];
      // flicker only — texture already includes 3 ghosts
      extra.ghosts = ghosts;
    }

    this.scene.add.existing(container);

    return {
      id: cfg.id,
      kind: cfg.kind,
      label: cfg.id,
      x, y,
      r: cfg.r,
      points: cfg.points,
      chainId: cfg.chainId,
      cooldownMs: 12000,
      cooldownUntil: 0,
      foundOnce: false,
      container,
      image,
      extra,
    };
  }

  update(_dtMs: number, time: number): void {
    for (const obj of this.objects) {
      if (obj.kind === 'windmill' && obj.extra.blades) {
        obj.extra.blades.rotation += 0.0016 * (1 + 0.3 * Math.sin(time * 0.5));
      }
      if (obj.kind === 'weathervane' && obj.extra.blades) {
        // slowly point towards "wind"
        obj.extra.blades.rotation = Math.sin(time * 0.4) * 0.7 - 0.2;
      }
      if (obj.kind === 'lanterns' && obj.extra.glow) {
        obj.extra.glow.alpha = 0.55 + 0.4 * (0.5 + 0.5 * Math.sin(time * 3 + obj.x));
      }
      if (obj.kind === 'fireflies' && obj.extra.glow) {
        obj.extra.glow.alpha = 0.55 + 0.4 * (0.5 + 0.5 * Math.sin(time * 2.2 + obj.y));
        obj.container.y = obj.y + Math.sin(time * 1.5 + obj.x) * 6;
      }
      if (obj.kind === 'ghostlights') {
        obj.container.alpha = 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(time * 1.4 + obj.y));
        obj.container.y = obj.y + Math.sin(time * 0.9 + obj.x) * 5;
      }
      if (obj.kind === 'bucket') {
        obj.container.rotation = Math.sin(time * 1.1 + obj.x * 0.01) * 0.02;
      }
      if (obj.kind === 'water') {
        obj.container.alpha = 0.6 + 0.25 * (0.5 + 0.5 * Math.sin(time * 2 + obj.x));
      }
    }
  }

  hitTest(px: number, py: number): EnvObject | null {
    let best: EnvObject | null = null;
    let bestDist = Infinity;
    for (const obj of this.objects) {
      const dx = px - obj.container.x;
      const dy = py - obj.container.y;
      const d = Math.hypot(dx, dy);
      if (d <= obj.r && d < bestDist) { best = obj; bestDist = d; }
    }
    return best;
  }

  destroy(): void {
    for (const obj of this.objects) obj.container.destroy(true);
    this.objects.length = 0;
  }
}
