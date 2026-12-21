/**
 * Bakes the procedural painters into Phaser textures and animations.
 * Work is time-sliced across frames so loading screens stay animated.
 */
import type Phaser from 'phaser';
import { BOSSES, BOSS_IDS } from '../config/bosses';
import { ENV_ART, type EnvArtKind } from '../config/envArt';
import { MAPS, type EnvBehaviorKind } from '../config/maps';
import { TARGETS, TARGET_IDS } from '../config/targets';
import { LAYER_IDS, layerWidth, VIEW_H, type LayerId } from '../config/world';
import { makeRng } from '../core/rng';
import type { BossId, MapId, TargetTypeId } from '../types';
import type { QualityLevel } from '../../save/schema';
import { CROSSHAIRS } from '../../progression/cosmetics';
import { paintBoss } from './art/bosses';
import { paintCreature } from './art/creatures';
import type { CreaturePose, GunSkinId, ParticleTextureId } from './art/contracts';
import { CROSSHAIR_SIZE, paintCrosshair, paintHitMarker } from './art/crosshairs';
import { GUN_ART, GUN_SKINS, paintGunBody, paintGunPump } from './art/gun';
import { PARTICLE_ART, paintParticle } from './art/particles';
import { paintEnv } from './art/world/env';
import { paintLayer } from './art/world/layers';

export type ProgressFn = (fraction: number) => void;

const nextFrame = (): Promise<void> =>
  new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => resolve());
    else setTimeout(resolve, 0);
  });

export const texKey = {
  creature: (id: TargetTypeId) => `creature:${id}`,
  boss: (id: BossId) => `boss:${id}`,
  env: (kind: EnvArtKind) => `env:${kind}`,
  layer: (map: MapId, layer: LayerId) => `layer:${map}:${layer}`,
  gunBody: (skin: GunSkinId) => `gun:${skin}:body`,
  gunPump: (skin: GunSkinId) => `gun:${skin}:pump`,
  particle: (id: ParticleTextureId) => `fx:${id}`,
  crosshair: (style: string) => `crosshair:${style}`,
  hitmarker: 'crosshair:hitmarker',
  pixel: 'fx:pixel',
};

export const frameName = (pose: string, variant: number, frame: number): string =>
  `${pose}_${variant}_${frame}`;
export const animKey = (base: string, pose: string, variant: number): string => `${base}:${pose}:${variant}`;

/** Which art kinds each interactive behaviour needs. */
const BEHAVIOR_ART: Record<EnvBehaviorKind, readonly EnvArtKind[]> = {
  windmill: ['windmill', 'windmillBlades'],
  lantern: ['lantern'],
  canFence: ['fence', 'can'],
  sign: ['sign'],
  ropeBucket: ['rope', 'bucket'],
  bell: ['bellPost', 'bellBody'],
  scarecrow: ['scarecrow', 'scarecrowHat'],
  pumpkin: ['pumpkin'],
  mushroom: ['mushroom'],
  pond: ['frog', 'fish'],
  deadTree: ['deadTree'],
  reeds: ['reeds'],
  cart: ['cart', 'cartWheel'],
  bottle: ['bottle'],
  lighthouse: ['lighthouse'],
  weathervane: ['weathervane', 'vaneArrow'],
  buoyBell: ['buoyBell'],
  ropeTrap: ['crane', 'rope', 'trap', 'fish'],
  crate: ['crate'],
  flag: ['flagPole', 'flag'],
  crab: ['crab'],
  wisp: ['wisp'],
  fireflies: [],
  runestone: ['runestone'],
  chapelBell: ['chapelArch', 'bellBody'],
};

const QUALITY_SCALE: Record<QualityLevel, number> = { low: 0.5, medium: 0.75, high: 1 };

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  return { canvas, ctx };
}

export class TextureFactory {
  private readonly scene: Phaser.Scene;
  quality: QualityLevel;

  constructor(scene: Phaser.Scene, quality: QualityLevel) {
    this.scene = scene;
    this.quality = quality;
  }

  private get textures(): Phaser.Textures.TextureManager {
    return this.scene.textures;
  }

  private replaceTexture(key: string, canvas: HTMLCanvasElement): Phaser.Textures.CanvasTexture {
    if (this.textures.exists(key)) this.textures.remove(key);
    const tex = this.textures.addCanvas(key, canvas);
    if (!tex) throw new Error(`Could not create texture ${key}`);
    return tex;
  }

  // ------------------------------------------------------------------ common

  async buildCommon(onProgress: ProgressFn): Promise<void> {
    const jobs: (() => void)[] = [];
    jobs.push(() => this.buildPixel());
    for (const id of TARGET_IDS) jobs.push(() => this.buildCreature(id));
    for (const id of BOSS_IDS) jobs.push(() => this.buildBoss(id));
    jobs.push(() => this.buildGuns());
    jobs.push(() => this.buildParticles());
    jobs.push(() => this.buildCrosshairs());
    for (let i = 0; i < jobs.length; i++) {
      jobs[i]!();
      onProgress((i + 1) / jobs.length);
      await nextFrame();
    }
  }

  private buildPixel(): void {
    if (this.textures.exists(texKey.pixel)) return;
    const { canvas, ctx } = makeCanvas(4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 4, 4);
    this.replaceTexture(texKey.pixel, canvas);
  }

  buildCreature(id: TargetTypeId): void {
    const art = TARGETS[id].art;
    const poses: { pose: CreaturePose; frames: number }[] = [
      { pose: 'fly', frames: art.flyFrames },
      { pose: 'hit', frames: art.hitFrames },
    ];
    if (art.perchFrames > 0) poses.push({ pose: 'perch', frames: art.perchFrames });
    const cols = Math.max(...poses.map((p) => p.frames));
    const rows = poses.length * art.variants;
    const pad = 2;
    const cw = art.frameW + pad * 2;
    const ch = art.frameH + pad * 2;
    const { canvas, ctx } = makeCanvas(cols * cw, rows * ch);
    const frames: { name: string; x: number; y: number }[] = [];
    let row = 0;
    for (let v = 0; v < art.variants; v++) {
      for (const { pose, frames: count } of poses) {
        for (let f = 0; f < count; f++) {
          const x = f * cw + pad;
          const y = row * ch + pad;
          ctx.save();
          ctx.beginPath();
          ctx.rect(x, y, art.frameW, art.frameH);
          ctx.clip();
          ctx.translate(x + art.frameW / 2, y + art.frameH / 2);
          try {
            paintCreature(ctx, { id, pose, frame: f, frames: count, variant: v });
          } catch (err) {
            console.error(`[art] creature ${id} ${pose} failed`, err);
          }
          ctx.restore();
          frames.push({ name: frameName(pose, v, f), x, y });
        }
        row++;
      }
    }
    const key = texKey.creature(id);
    const tex = this.replaceTexture(key, canvas);
    for (const fr of frames) tex.add(fr.name, 0, fr.x, fr.y, art.frameW, art.frameH);
    for (let v = 0; v < art.variants; v++) {
      for (const { pose, frames: count } of poses) {
        const ak = animKey(key, pose, v);
        if (this.scene.anims.exists(ak)) this.scene.anims.remove(ak);
        this.scene.anims.create({
          key: ak,
          frames: Array.from({ length: count }, (_, f) => ({ key, frame: frameName(pose, v, f) })),
          frameRate: pose === 'fly' ? art.flapFps : pose === 'perch' ? 8 : 10,
          repeat: pose === 'hit' ? 0 : -1,
        });
      }
    }
  }

  buildBoss(id: BossId): void {
    const art = BOSSES[id].art;
    const poses = [
      { pose: 'fly' as const, frames: art.flyFrames },
      { pose: 'hurt' as const, frames: art.hurtFrames },
    ];
    const cols = Math.max(art.flyFrames, art.hurtFrames);
    const pad = 2;
    const cw = art.frameW + pad * 2;
    const ch = art.frameH + pad * 2;
    const { canvas, ctx } = makeCanvas(cols * cw, art.variants * poses.length * ch);
    const frames: { name: string; x: number; y: number }[] = [];
    let row = 0;
    for (let v = 0; v < art.variants; v++) {
      for (const { pose, frames: count } of poses) {
        for (let f = 0; f < count; f++) {
          const x = f * cw + pad;
          const y = row * ch + pad;
          ctx.save();
          ctx.beginPath();
          ctx.rect(x, y, art.frameW, art.frameH);
          ctx.clip();
          ctx.translate(x + art.frameW / 2, y + art.frameH / 2);
          try {
            paintBoss(ctx, { id, pose, frame: f, frames: count, variant: v });
          } catch (err) {
            console.error(`[art] boss ${id} failed`, err);
          }
          ctx.restore();
          frames.push({ name: frameName(pose, v, f), x, y });
        }
        row++;
      }
    }
    const key = texKey.boss(id);
    const tex = this.replaceTexture(key, canvas);
    for (const fr of frames) tex.add(fr.name, 0, fr.x, fr.y, art.frameW, art.frameH);
    for (let v = 0; v < art.variants; v++) {
      for (const { pose, frames: count } of poses) {
        const ak = animKey(key, pose, v);
        if (this.scene.anims.exists(ak)) this.scene.anims.remove(ak);
        this.scene.anims.create({
          key: ak,
          frames: Array.from({ length: count }, (_, f) => ({ key, frame: frameName(pose, v, f) })),
          frameRate: pose === 'fly' ? art.flapFps : 12,
          repeat: pose === 'fly' ? -1 : 0,
        });
      }
    }
  }

  private buildGuns(): void {
    for (const skin of GUN_SKINS) {
      const body = makeCanvas(GUN_ART.body.w, GUN_ART.body.h);
      paintGunBody(body.ctx, { skin, w: GUN_ART.body.w, h: GUN_ART.body.h });
      this.replaceTexture(texKey.gunBody(skin), body.canvas);
      const pump = makeCanvas(GUN_ART.pump.w, GUN_ART.pump.h);
      paintGunPump(pump.ctx, { skin, w: GUN_ART.pump.w, h: GUN_ART.pump.h });
      this.replaceTexture(texKey.gunPump(skin), pump.canvas);
    }
  }

  private buildParticles(): void {
    for (const id of Object.keys(PARTICLE_ART) as ParticleTextureId[]) {
      const size = PARTICLE_ART[id];
      const { canvas, ctx } = makeCanvas(size.w, size.h);
      paintParticle(ctx, id, size.w, size.h);
      this.replaceTexture(texKey.particle(id), canvas);
    }
  }

  private buildCrosshairs(): void {
    for (const style of CROSSHAIRS) {
      const { canvas, ctx } = makeCanvas(CROSSHAIR_SIZE, CROSSHAIR_SIZE);
      ctx.translate(CROSSHAIR_SIZE / 2, CROSSHAIR_SIZE / 2);
      paintCrosshair(ctx, style);
      this.replaceTexture(texKey.crosshair(style), canvas);
    }
    const { canvas, ctx } = makeCanvas(CROSSHAIR_SIZE, CROSSHAIR_SIZE);
    ctx.translate(CROSSHAIR_SIZE / 2, CROSSHAIR_SIZE / 2);
    paintHitMarker(ctx);
    this.replaceTexture(texKey.hitmarker, canvas);
  }

  // ------------------------------------------------------------------ maps

  envKindsForMap(map: MapId): EnvArtKind[] {
    const cfg = MAPS[map];
    const kinds = new Set<EnvArtKind>(['cloud', 'fogBank', 'waterShimmer', 'frog', 'fish']);
    for (const obj of cfg.objects) for (const k of BEHAVIOR_ART[obj.kind]) kinds.add(k);
    for (const d of cfg.decor) kinds.add(d.kind);
    if (map === 'sturmklippen') kinds.add('waveStrip');
    return [...kinds];
  }

  buildEnvKind(kind: EnvArtKind): void {
    const key = texKey.env(kind);
    if (this.textures.exists(key)) return;
    const spec = ENV_ART[kind];
    const pad = 2;
    const cw = spec.frameW + pad * 2;
    const ch = spec.frameH + pad * 2;
    const { canvas, ctx } = makeCanvas(spec.frames * cw, spec.states * ch);
    const cells: { name: string; x: number; y: number }[] = [];
    for (let s = 0; s < spec.states; s++) {
      for (let f = 0; f < spec.frames; f++) {
        const x = f * cw + pad;
        const y = s * ch + pad;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, spec.frameW, spec.frameH);
        ctx.clip();
        ctx.translate(x, y);
        try {
          paintEnv(ctx, { kind, state: s, frame: f, w: spec.frameW, h: spec.frameH });
        } catch (err) {
          console.error(`[art] env ${kind} failed`, err);
        }
        ctx.restore();
        cells.push({ name: `${s}_${f}`, x, y });
      }
    }
    const tex = this.replaceTexture(key, canvas);
    for (const c of cells) tex.add(c.name, 0, c.x, c.y, spec.frameW, spec.frameH);
  }

  async buildMap(map: MapId, onProgress: ProgressFn): Promise<void> {
    const kinds = this.envKindsForMap(map);
    const total = LAYER_IDS.length + kinds.length;
    let done = 0;
    const scale = QUALITY_SCALE[this.quality];
    for (const layer of LAYER_IDS) {
      const key = texKey.layer(map, layer);
      if (!this.textures.exists(key)) {
        const w = layerWidth(layer);
        const h = VIEW_H;
        const { canvas, ctx } = makeCanvas(w * scale, h * scale);
        ctx.scale(scale, scale);
        const rng = makeRng(`${map}:${layer}`);
        try {
          paintLayer(ctx, { map, layer, width: w, height: h, rand: () => rng.next() });
        } catch (err) {
          console.error(`[art] layer ${map}/${layer} failed`, err);
        }
        this.replaceTexture(key, canvas);
      }
      onProgress(++done / total);
      await nextFrame();
    }
    for (const kind of kinds) {
      this.buildEnvKind(kind);
      onProgress(++done / total);
      if (done % 4 === 0) await nextFrame();
    }
  }

  /** Free the big layer textures of a map that is no longer shown. */
  releaseMap(map: MapId): void {
    for (const layer of LAYER_IDS) {
      const key = texKey.layer(map, layer);
      if (this.textures.exists(key)) this.textures.remove(key);
    }
  }

  /** Scale factor at which layer textures were baked. */
  get layerScale(): number {
    return QUALITY_SCALE[this.quality];
  }
}
