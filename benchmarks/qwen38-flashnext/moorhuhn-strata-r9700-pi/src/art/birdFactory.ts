/** Builds every species texture as a sprite sheet plus its flap animations. */

import Phaser from 'phaser';
import { TARGETS, TARGET_IDS, type TargetDef } from '../config/targets';
import type { TargetKindId } from '../core/types';
import { MINI_BOSSES, type MiniBossDef } from '../config/minibosses';
import { Rng } from '../core/rng';
import { birdSheetSize, drawBird } from './birdDraw';
import { makeCanvas, registerSheetTexture } from './canvasKit';
import type { ArtPalette } from './palette';

export const FLAP_FRAMES = 6;
export const DEAD_FRAME = FLAP_FRAMES;

export function birdTextureKey(def: TargetDef, stage = 0): string {
  return def.armour ? `tex.${def.id}.s${stage}` : `tex.${def.id}`;
}

export function birdAnimKey(def: TargetDef, variant: string): string {
  return `anim.${def.id}.${variant}`;
}

export interface BirdTextureReport {
  textures: number;
  animations: number;
  bytes: number;
}

export function buildBirdTextures(
  scene: Phaser.Scene,
  palette: ArtPalette,
  report?: { textures: number; animations: number },
): BirdTextureReport {
  const stats = report ?? { textures: 0, animations: 0 };
  let bytes = 0;

  for (const id of TARGET_IDS) {
    const def = TARGETS[id];
    const stages = def.armour ? 3 : 1;
    for (let stage = 0; stage < stages; stage++) {
      const key = birdTextureKey(def, stage);
      if (!scene.textures.exists(key)) {
        const { w, h } = birdSheetSize(def.hitboxRadius);
        const total = FLAP_FRAMES + 1;
        const surface = makeCanvas(w * total, h);
        const rng = new Rng(hashKey(key));
        for (let f = 0; f < total; f++) {
          const surface2 = surface.ctx;
          surface2.save();
          surface2.translate(w * (f + 0.5), h * 0.5);
          const phase = f >= FLAP_FRAMES ? 0.35 : f / FLAP_FRAMES;
          drawBird(
            surface2,
            def.hitboxRadius,
            def,
            {
              phase,
              flinch: 0,
              dead: f >= FLAP_FRAMES,
              stage,
            },
            palette,
            rng,
          );
          surface2.restore();
        }
        registerSheetTexture(scene, key, surface, w, h, total);
        stats.textures += 1;
        bytes += w * h * total * 4;
      }

      const flyKey = birdAnimKey(def, stage === 0 ? 'fly' : `fly${stage}`);
      if (!scene.anims.exists(flyKey)) {
        const frameRate = def.pathKinds.includes('hover') ? 6 : def.speedRange[1] > 380 ? 16 : 11;
        const frames = scene.anims.generateFrameNumbers(key, { start: 0, end: FLAP_FRAMES - 1 });
        if (frames.length > 0) {
          scene.anims.create({ key: flyKey, frames, frameRate, repeat: -1 });
          stats.animations += 1;
        }
      }
      const dieKey = birdAnimKey(def, stage === 0 ? 'die' : `die${stage}`);
      if (!scene.anims.exists(dieKey)) {
        const dieFrames = scene.anims.generateFrameNumbers(key, { start: DEAD_FRAME, end: DEAD_FRAME });
        if (dieFrames.length > 0) {
          scene.anims.create({ key: dieKey, frames: dieFrames, frameRate: 1, repeat: 0 });
          stats.animations += 1;
        }
      }
    }
  }

  return { ...stats, bytes };
}

function hashKey(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// ---------------------------------------------------------------------------
// Mini-boss art: same drawer, bigger silhouette, boss palette
// ---------------------------------------------------------------------------

const BOSS_BASE: Record<string, TargetKindId> = {
  panzermoorvogel: 'panzerpelz',
  akrobat: 'kurvensegler',
  nachtvogel: 'nebelfluesterer',
};

export function bossArtId(bossId: string): string {
  return `boss.${bossId}`;
}

export function bossTextureKey(bossId: string): string {
  return `tex.${bossArtId(bossId)}`;
}

export function bossAnimKey(bossId: string, variant: string): string {
  return `anim.${bossArtId(bossId)}.${variant}`;
}

/** builds a TargetDef-shaped art definition for a mini-boss */
export function bossArtDef(boss: MiniBossDef): TargetDef {
  const base = TARGETS[BOSS_BASE[boss.id] ?? 'moorflatterer'];
  return {
    ...base,
    id: bossArtId(boss.id) as TargetKindId,
    palette: boss.palette,
    hitboxRadius: Math.round(base.hitboxRadius * 1.7),
    armour: base.armour ? { ...base.armour, color: boss.armorColor } : base.armour,
  };
}

export function buildBossTextures(
  scene: Phaser.Scene,
  palette: ArtPalette,
  report: { textures: number; animations: number },
): void {
  for (const boss of MINI_BOSSES) {
    const def = bossArtDef(boss);
    const stages = def.armour ? 3 : 1;
    for (let stage = 0; stage < stages; stage++) {
      const key = birdTextureKey(def, stage);
      if (!scene.textures.exists(key)) {
        const { w, h } = birdSheetSize(def.hitboxRadius);
        const total = FLAP_FRAMES + 1;
        const surface = makeCanvas(w * total, h);
        const rng = new Rng(hashKey(key));
        for (let f = 0; f < total; f++) {
          const ctx = surface.ctx;
          ctx.save();
          ctx.translate(w * (f + 0.5), h * 0.5);
          const phase = f >= FLAP_FRAMES ? 0.35 : f / FLAP_FRAMES;
          drawBird(ctx, def.hitboxRadius, def, { phase, flinch: 0, dead: f >= FLAP_FRAMES, stage }, palette, rng);
          ctx.restore();
        }
        registerSheetTexture(scene, key, surface, w, h, total);
        report.textures += 1;
      }
      const flyKey = birdAnimKey(def, stage === 0 ? 'fly' : `fly${stage}`);
      if (!scene.anims.exists(flyKey)) {
        const bossFrames = scene.anims.generateFrameNumbers(key, { start: 0, end: FLAP_FRAMES - 1 });
        if (bossFrames.length > 0) {
          scene.anims.create({ key: flyKey, frames: bossFrames, frameRate: 8, repeat: -1 });
          report.animations += 1;
        }
      }
    }
  }
}
