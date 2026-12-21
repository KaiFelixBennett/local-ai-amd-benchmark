/**
 * Contracts for the procedural painters. Painters are pure Canvas2D drawing
 * functions: no Phaser, no DOM lookups, no global state. The texture factory
 * calls them to bake sprite sheets and parallax layers at startup / map load.
 */
import type { BossId, MapId, TargetTypeId } from '../../types';
import type { EnvArtKind } from '../../config/envArt';
import type { LayerId } from '../../config/world';

export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Deterministic random source in [0,1). */
export type Rand = () => number;

export type CreaturePose = 'fly' | 'hit' | 'perch';

export interface CreatureFrameRequest {
  id: TargetTypeId;
  pose: CreaturePose;
  /** Frame index inside the pose. */
  frame: number;
  /** Number of frames of this pose (use frame/frames as cycle phase). */
  frames: number;
  /** Variant index (armour stage, balloon colour, disguise state …). */
  variant: number;
}

/**
 * Draw one creature frame. The context is already translated so that (0,0) is the
 * CENTRE of a frameW x frameH cell (see TARGETS[id].art); the creature faces right.
 */
export type CreaturePainter = (ctx: Ctx2D, req: CreatureFrameRequest) => void;

export type BossPose = 'fly' | 'hurt';

export interface BossFrameRequest {
  id: BossId;
  pose: BossPose;
  frame: number;
  frames: number;
  variant: number;
}

/** Same convention as CreaturePainter: (0,0) is the cell centre, facing right. */
export type BossPainter = (ctx: Ctx2D, req: BossFrameRequest) => void;

export interface EnvFrameRequest {
  kind: EnvArtKind;
  state: number;
  frame: number;
  w: number;
  h: number;
}

/**
 * Draw one environment cell. The context is translated to the cell's TOP-LEFT corner;
 * draw inside (0,0)-(w,h). Anchor/origin rules: see ENV_ART in config/envArt.ts.
 */
export type EnvPainter = (ctx: Ctx2D, req: EnvFrameRequest) => void;

export interface LayerPaintRequest {
  map: MapId;
  layer: LayerId;
  /** Logical size in world pixels (before quality scaling). */
  width: number;
  height: number;
  rand: Rand;
}

/**
 * Paint a full parallax layer at logical size. The factory has already applied
 * ctx.scale(quality) so painters always use logical coordinates.
 * Everything not painted must stay transparent (except the sky layer).
 */
export type LayerPainter = (ctx: Ctx2D, req: LayerPaintRequest) => void;

export type GunSkinId = 'oak' | 'brass' | 'moss' | 'storm' | 'moon' | 'royal';

export interface GunPaintRequest {
  skin: GunSkinId;
  w: number;
  h: number;
}

export type ParticleTextureId =
  | 'feather'
  | 'featherSmall'
  | 'smoke'
  | 'spark'
  | 'star'
  | 'droplet'
  | 'ring'
  | 'leaf'
  | 'confetti'
  | 'rainStreak'
  | 'dust'
  | 'glow'
  | 'coin'
  | 'spore'
  | 'shell'
  | 'muzzleFlash'
  | 'hitmarker'
  | 'woodChip'
  | 'straw'
  | 'pumpkinBit'
  | 'shard'
  | 'bubble'
  | 'moth'
  | 'lightning';
