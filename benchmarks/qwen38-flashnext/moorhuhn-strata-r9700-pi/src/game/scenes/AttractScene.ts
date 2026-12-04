/** Animated backdrop behind the DOM menus: parallax, scenery, weather, idle birds. */

import Phaser from 'phaser';
import { MAPS } from '../../config/maps';
import type { MapId } from '../../core/types';
import { VIEW } from '../../config/balance';

import { TARGETS } from '../../config/targets';
import { Rng } from '../../core/rng';
import { createArtPalette } from '../../art/palette';
import { mapGroundKey, mapSkyKey } from '../../art/mapFactory';
import { generatePath } from '../../paths/pathGenerator';
import { samplePath } from '../../paths/flightPaths';
import { birdAnimKey, birdTextureKey } from '../../art/birdFactory';
import type { GameContext } from '../gameContext';
import { EnvProp, type EnvPlacement } from '../entities/EnvProp';
import { Effects } from '../entities/Effects';
import { Weather } from '../entities/Weather';

const IDLE_SPECIES = ['moorflatterer', 'schnellfeder', 'kurvensegler', 'goldschnabel'] as const;

export class AttractScene extends Phaser.Scene {
  private props: EnvProp[] = [];
  private weather: Weather | null = null;
  private birds: { sprite: Phaser.GameObjects.Sprite; spec: ReturnType<typeof generatePath>; t: number; speed: number }[] = [];
  private elapsed = 0;
  private hills: Phaser.GameObjects.TileSprite | null = null;
  private clouds: Phaser.GameObjects.TileSprite | null = null;

  constructor(private ctx: GameContext) {
    super('attract');
  }

  create(data: { map?: MapId } = {}): void {
    const mapId = data.map ?? this.ctx.session.map;
    const map = MAPS[mapId];
    const palette = createArtPalette(this.ctx.settings.colorblind);
    const rng = new Rng(97 + mapId.length);

    this.cameras.main.setBackgroundColor(map.sky.stops[0].color);

    const sky = this.add.image(0, 0, mapSkyKey(map)).setOrigin(0, 0).setDepth(0);
    sky.setDisplaySize(VIEW.width, VIEW.height);

    this.clouds = this.add
      .tileSprite(0, VIEW.height * 0.06, VIEW.width, 320, `tex.clouds.${mapId}`)
      .setOrigin(0, 0)
      .setDepth(1)
      .setAlpha(0.85);

    this.hills = this.add
      .tileSprite(0, VIEW.height - 340, VIEW.width, 340, `tex.hills.${mapId}`)
      .setOrigin(0, 0)
      .setDepth(2);

    if (map.water.enabled) {
      this.add
        .tileSprite(0, VIEW.height - 132, VIEW.width, 132, `tex.water.${mapId}`)
        .setOrigin(0, 0)
        .setDepth(5)
        .setAlpha(1);
    }

    const ground = this.add.image(0, VIEW.height - 130, mapGroundKey(map)).setOrigin(0, 1).setDepth(4);
    ground.setDisplaySize(VIEW.width, 340);

    const fx = new Effects(this, this.ctx.settings.quality, rng);
    const placements: EnvPlacement[] = map.scenery.map((s) => ({
      id: s.id,
      x: s.x,
      y: s.y,
      depth: s.depth,
      flip: s.flip ?? rng.chance(0.3),
    }));
    for (const p of placements) {
      try {
        this.props.push(new EnvProp(this, p, fx, 4242));
      } catch {
        /* unknown prop id for this map: skip silently in the backdrop */
      }
    }

    this.weather = new Weather(this, map, palette, this.ctx.settings.quality, 1234);
    this.ctx.audio.setAmbientForMap(map.ambientBeds, map.weather.rain !== 'none');

    // idle demo birds so the menu never looks like a still image
    const count = this.ctx.settings.reducedMotion ? 3 : 6;
    for (let i = 0; i < count; i++) {
      const kind = IDLE_SPECIES[i % IDLE_SPECIES.length];
      const def = TARGETS[kind];
      const spec = generatePath({ kind: 'bezier', targetId: kind, rng, speed: rng.float(140, 240) });
      const sprite = this.add.sprite(0, 0, birdTextureKey(def), 0);
      const anim = birdAnimKey(def, 'fly');
      if (this.anims.exists(anim)) sprite.play(anim);
      sprite.setAlpha(0.85);
      sprite.setDepth(6);
      this.birds.push({ sprite, spec, t: rng.float(0, 0.4), speed: 1 });
    }
  }

  override update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50);
    this.elapsed += dt / 1000;
    const reduced = this.ctx.settings.reducedMotion;

    if (this.clouds) this.clouds.tilePositionX = this.elapsed * (reduced ? 3 : 9);
    if (this.hills) this.hills.tilePositionX = this.elapsed * (reduced ? 1 : 2.5);
    this.weather?.update(dt);
    const wind = this.weather?.windX ?? 0;
    for (const prop of this.props) prop.update(dt, wind);

    for (const bird of this.birds) {
      bird.t += (dt / 1000) / Math.max(0.5, bird.spec.duration);
      if (bird.t >= 1) {
        bird.t = 0;
        bird.spec = generatePath({ kind: 'bezier', targetId: 'moorflatterer', rng: new Rng(Math.floor(this.elapsed * 1000)), speed: 180 });
      }
      const sample = samplePath(bird.spec, bird.t, { time: this.elapsed, windX: wind });
      bird.sprite.setPosition(sample.x, sample.y - 40);
      const scale = 0.5 + (1 - sample.depth) * 0.45;
      const facing = Math.cos(sample.angle) < 0 ? -1 : 1;
      bird.sprite.setScale(scale * facing, scale);
    }
  }

  shutdownCleanup(): void {
    for (const prop of this.props) prop.destroy();
    this.props = [];
    this.weather?.destroy();
    this.weather = null;
    for (const bird of this.birds) bird.sprite.destroy();
    this.birds = [];
  }

  shutdown(): void {
    this.shutdownCleanup();
  }
}
