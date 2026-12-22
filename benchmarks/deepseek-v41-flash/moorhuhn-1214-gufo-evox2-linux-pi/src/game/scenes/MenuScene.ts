import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../../config/constants';
import { MAP_CONFIGS, type MapId } from '../../config/maps';
import type { TargetTypeId } from '../../config/targets';
import type { Settings } from '../../core/types';
import { audio } from '../../audio';
import { mapLayerKey, targetFrameCount, targetTextureKey } from '../art/dimensions';
import type { BackgroundLayerKind } from '../art/backgroundPainter';
import { ensureArtTextures } from '../art/generate';
import { ParticleSystem } from '../systems/ParticleSystem';

export interface MenuSceneData {
  mapId?: MapId;
  settings?: Settings;
}

interface AttractBird {
  image: Phaser.GameObjects.Image;
  type: TargetTypeId;
  baseY: number;
  speed: number;
  amplitude: number;
  frequency: number;
  phase: number;
  offset: number;
  scale: number;
  frameOffset: number;
  direction: 1 | -1;
}

interface DriftLayer {
  image: Phaser.GameObjects.Image;
  factor: number;
  phase: number;
}

const ATTRACT_TYPES: readonly TargetTypeId[] = [
  'moorflatterer',
  'schnellfeder',
  'korkenzieher',
  'goldschnabel',
  'nebelfluesterer',
  'kurvensegler',
  'moorflatterer',
];

/**
 * Lebendige Attract-Szene hinter dem Menü: Parallax-Landschaft, Nebel,
 * Ambient-Partikel und vorbeiziehende Moorbewohner. Rein dekorativ.
 */
export class MenuScene extends Phaser.Scene {
  private mapId: MapId = 'nebelmoor';
  private elapsedMs = 0;
  private driftLayers: DriftLayer[] = [];
  private birds: AttractBird[] = [];
  private fogImage: Phaser.GameObjects.Image | null = null;
  private particles: ParticleSystem | null = null;
  private settings: Settings | null = null;

  constructor() {
    super({ key: 'MenuScene' });
  }

  init(data?: MenuSceneData): void {
    this.mapId = data?.mapId && MAP_CONFIGS[data.mapId] ? data.mapId : 'nebelmoor';
    this.settings = data?.settings ?? (this.registry.get('settings') as Settings | undefined) ?? null;
    this.elapsedMs = 0;
    this.driftLayers = [];
    this.birds = [];
    this.fogImage = null;
    this.particles = null;
  }

  create(): void {
    ensureArtTextures(this);
    const map = MAP_CONFIGS[this.mapId];
    const layers: BackgroundLayerKind[] = ['sky', 'mid', 'fore', 'fog'];
    for (const layer of layers) {
      const image = this.add
        .image(GAME_WIDTH / 2, GAME_HEIGHT / 2, mapLayerKey(this.mapId, layer))
        .setDepth(layer === 'fog' ? 19 : layer === 'sky' ? -10 : layer === 'mid' ? -9 : -8);
      if (layer === 'fog') {
        image.setAlpha(0.38);
        this.fogImage = image;
      } else {
        this.driftLayers.push({
          image,
          factor: layer === 'sky' ? 9 : layer === 'mid' ? 6 : 4,
          phase: layer === 'sky' ? 0.2 : layer === 'mid' ? 1.4 : 2.3,
        });
      }
    }

    const particleSettings = this.settings;
    const quality = particleSettings?.quality ?? 'high';
    const density = particleSettings?.particleDensity ?? 1;
    const reducedMotion = particleSettings?.reducedMotion ?? false;
    this.particles = new ParticleSystem(this);
    this.particles.configure(quality, density, reducedMotion);
    this.particles.setMotes(reducedMotion ? 3 : 8, this.mapId === 'mondbruch' ? 0xc9ffdd : 0xffe6a0);
    this.particles.setFeatherRain(reducedMotion ? 0.4 : 1.3, 0xfff1dc);

    const birdCount = reducedMotion ? 3 : ATTRACT_TYPES.length;
    for (let i = 0; i < birdCount; i++) {
      const type = ATTRACT_TYPES[i % ATTRACT_TYPES.length] ?? 'moorflatterer';
      const direction: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const scale = 0.34 + ((i * 37) % 17) * 0.022;
      const image = this.add
        .image(GAME_WIDTH / 2, GAME_HEIGHT / 2, targetTextureKey(type, 0, 0))
        .setScale(scale)
        .setAlpha(0.88)
        .setDepth(2)
        .setFlipX(direction === -1);
      this.birds.push({
        image,
        type,
        baseY: 150 + ((i * 97) % 320),
        speed: 46 + ((i * 53) % 42),
        amplitude: 22 + ((i * 23) % 34),
        frequency: 0.5 + ((i * 11) % 7) * 0.08,
        phase: i * 1.37,
        offset: (i * 197 + 80) % (GAME_WIDTH + 260),
        scale,
        frameOffset: i,
        direction,
      });
    }

    audio.setScene('menu');
    audio.setMap(this.mapId);
    audio.setWeather(false);
    audio.setPaused(false);
    audio.setGameMusic(0.22, null);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.particles?.destroy();
      this.particles = null;
      this.birds = [];
      this.driftLayers = [];
      this.fogImage = null;
    });

    void map;
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(48, Math.max(0, delta));
    this.elapsedMs += dt;
    const t = this.elapsedMs / 1000;

    for (const layer of this.driftLayers) {
      const dx = Math.sin(t * 0.24 + layer.phase) * layer.factor;
      const dy = Math.cos(t * 0.19 + layer.phase * 1.7) * layer.factor * 0.24;
      layer.image.setPosition(GAME_WIDTH / 2 + dx, GAME_HEIGHT / 2 + dy);
    }
    if (this.fogImage) {
      this.fogImage.setAlpha(0.34 + Math.sin(t * 0.42) * 0.07);
      this.fogImage.x = GAME_WIDTH / 2 + Math.sin(t * 0.31 + 0.8) * 10;
    }

    const span = GAME_WIDTH + 280;
    const frames = targetFrameCount();
    for (const bird of this.birds) {
      const travel = (t * bird.speed + bird.offset) % span;
      const x = bird.direction === 1 ? travel - 140 : GAME_WIDTH + 140 - travel;
      const y = bird.baseY + Math.sin(t * bird.frequency * Math.PI + bird.phase) * bird.amplitude;
      const frame = Math.floor(this.elapsedMs / 155 + bird.frameOffset) % frames;
      bird.image.setTexture(targetTextureKey(bird.type, 0, frame));
      bird.image.setPosition(x, y);
      bird.image.setRotation(Math.sin(t * bird.frequency * Math.PI + bird.phase) * 0.1);
    }

    this.particles?.update(dt);
  }
}
