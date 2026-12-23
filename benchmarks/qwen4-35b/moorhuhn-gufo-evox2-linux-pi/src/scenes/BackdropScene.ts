/** Animated menu backdrop: parallax scenery + ambient birds behind the DOM UI. */
import Phaser from 'phaser';
import { MAPS } from '../config/maps';
import { SPECIES } from '../config/species';
import { buildBackgroundLayers, ensureFogTexture, type BackgroundLayers } from '../gfx/backgrounds';
import { generateBirdTextures, generateParticleTextures } from '../gfx/textures';
import { GAME_H, GAME_W } from '../config/balance';
import type { MapId, SpeciesId } from '../core/types';

interface AmbientBird {
  sprite: Phaser.GameObjects.Sprite;
  speed: number;
  y: number;
  amp: number;
  phase: number;
  flap: number;
  dir: number;
}

export class BackdropScene extends Phaser.Scene {
  private mapId: MapId = 'moor';
  private layers?: BackgroundLayers;
  private birds: AmbientBird[] = [];
  private fogSprites: Phaser.GameObjects.Image[] = [];
  private elapsed = 0;

  constructor() {
    super('Backdrop');
  }

  init(data: { mapId?: MapId }): void {
    if (data.mapId) this.mapId = data.mapId;
  }

  create(): void {
    // ensure textures for all species (cheap, cached)
    for (const id of ['flapper', 'dartfeather', 'glider', 'goldbeak', 'corkscrew'] as SpeciesId[]) {
      generateBirdTextures(this.textures, id);
    }
    generateParticleTextures(this.textures);
    ensureFogTexture(this.textures);
    this.buildScene();

    this.events.on('shutdown', () => {
      for (const b of this.birds) b.sprite.destroy();
      this.birds = [];
    });
  }

  setMap(mapId: MapId): void {
    if (mapId === this.mapId && this.layers) return;
    this.mapId = mapId;
    if (this.layers) {
      this.layers.sky.destroy();
      this.layers.far.destroy();
      this.layers.mid.destroy();
      this.layers.water.destroy();
      this.layers.fg.destroy();
      for (const f of this.fogSprites) f.destroy();
      this.fogSprites = [];
    }
    this.buildScene();
  }

  private buildScene(): void {
    const map = MAPS[this.mapId];
    this.layers = buildBackgroundLayers(this, this.mapId);
    this.layers.fg.setDepth(50);

    // fog
    for (let i = 0; i < 6; i++) {
      const fog = this.add
        .image(Math.random() * GAME_W, 360 + Math.random() * 240, 'fog_blob')
        .setDepth(40 + i);
      fog.setTint(Phaser.Display.Color.HexStringToColor(map.fogColor).color);
      fog.setAlpha(map.fogAmount * 0.35 * (0.5 + Math.random() * 0.5));
      const s = 2.4 + Math.random() * 2.6;
      fog.setScale(s, s * 0.7);
      fog.setData('speed', 5 + Math.random() * 12);
      this.fogSprites.push(fog);
    }

    // ambient birds
    const ids: SpeciesId[] = ['flapper', 'dartfeather', 'glider', 'corkscrew'];
    for (let i = 0; i < 5; i++) {
      const id = ids[i % ids.length];
      const sprite = this.add.sprite(-100, 100 + Math.random() * 300, `bird_${id}_mid`);
      const sp = SPECIES[id];
      sprite.setScale(0.5 + Math.random() * 0.5);
      sprite.setAlpha(0.5 + Math.random() * 0.4);
      sprite.setDepth(20 + i);
      this.birds.push({
        sprite,
        speed: 40 + Math.random() * 70,
        y: 80 + Math.random() * 340,
        amp: 20 + Math.random() * 50,
        phase: Math.random() * Math.PI * 2,
        flap: Math.random() * Math.PI * 2,
        dir: Math.random() < 0.5 ? 1 : -1,
      });
      if (sp) void sp;
    }

    // fireflies for the moon map
    if (this.mapId === 'moon') {
      this.add
        .particles(0, 0, 'p_firefly', {
          x: { min: 0, max: GAME_W },
          y: { min: GAME_H * 0.35, max: GAME_H * 0.85 },
          speed: { min: 5, max: 20 },
          lifespan: 6000,
          scale: { start: 0.6, end: 0.15 },
          alpha: { start: 0, end: 0.9, ease: 'Sine.easeInOut' },
          quantity: 1,
          frequency: 420,
          blendMode: 'ADD',
        })
        .setDepth(45);
    }
  }

  override update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50);
    this.elapsed += dt;

    // fog drift
    for (const fog of this.fogSprites) {
      fog.x += ((fog.getData('speed') as number) * dt) / 1000;
      if (fog.x > GAME_W + 320) fog.x = -320;
    }

    // birds
    for (const b of this.birds) {
      b.sprite.x += b.dir * b.speed * (dt / 1000);
      b.flap += (dt / 1000) * 9;
      const idx = Math.floor((Math.sin(b.flap) * 0.5 + 0.5) * 2.999);
      b.sprite.setTexture(
        `bird_${b.sprite.texture.key.split('_')[1]}_${idx === 0 ? 'up' : idx === 1 ? 'mid' : 'down'}`,
      );
      b.sprite.y = b.y + Math.sin(this.elapsed / 900 + b.phase) * b.amp;
      b.sprite.setFlipX(b.dir < 0);
      // recycle
      if (b.dir > 0 && b.sprite.x > GAME_W + 120) {
        b.sprite.x = -120;
        b.y = 80 + Math.random() * 340;
      } else if (b.dir < 0 && b.sprite.x < -120) {
        b.sprite.x = GAME_W + 120;
        b.y = 80 + Math.random() * 340;
      }
    }
  }
}
