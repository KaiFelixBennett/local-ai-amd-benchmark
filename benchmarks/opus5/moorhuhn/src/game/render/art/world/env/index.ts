/**
 * Environment sprite painter entry point. Translates the context to the sprite origin
 * (ENV_ART originX/originY) so every painter works in origin-relative coordinates where
 * ENV_ART anchors can be used verbatim.
 */
import type { Ctx2D, EnvFrameRequest, EnvPainter } from '../../contracts';
import { ENV_ART } from '../../../../config/envArt';
import type { EnvArtKind, EnvArtSpec } from '../../../../config/envArt';
import { can, cart, cartWheel, fence, sign, windmill, windmillBlades } from './moor';
import { bellBody, bellPost, bottle, bucket, lantern, rope } from './props';
import { mushroom, pumpkin, scarecrow, scarecrowHat } from './farm';
import { buoyBell, crab, fish, lighthouse, vaneArrow, weathervane } from './coast';
import { crane, crate, flag, flagPole, trap } from './harbour';
import { chapelArch, deadTree, frog, reeds, runestone, wisp } from './night';
import { cloud, fogBank, glowPlant, grassTuft, reedTuft, waterShimmer, waveStrip } from './decor';

type SpritePainter = (ctx: Ctx2D, req: EnvFrameRequest) => void;

const PAINTERS: Record<EnvArtKind, SpritePainter> = {
  windmill,
  windmillBlades,
  lantern,
  can,
  fence,
  sign,
  rope,
  bucket,
  bellPost,
  bellBody,
  scarecrow,
  scarecrowHat,
  pumpkin,
  mushroom,
  deadTree,
  reeds,
  cart,
  cartWheel,
  bottle,
  lighthouse,
  weathervane,
  vaneArrow,
  buoyBell,
  crane,
  trap,
  crate,
  flagPole,
  flag,
  crab,
  wisp,
  runestone,
  chapelArch,
  frog,
  fish,
  cloud,
  fogBank,
  reedTuft,
  grassTuft,
  glowPlant,
  waveStrip,
  waterShimmer,
};

export const paintEnv: EnvPainter = (ctx, req) => {
  const spec: EnvArtSpec = ENV_ART[req.kind];
  const sx = req.w / spec.frameW;
  const sy = req.h / spec.frameH;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, req.w, req.h);
  ctx.clip();
  ctx.translate(spec.originX * req.w, spec.originY * req.h);
  if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  PAINTERS[req.kind](ctx, { ...req, w: spec.frameW, h: spec.frameH });
  ctx.restore();
};
