/** Sfx registry: recipes, per-id voice limits, loudness trims and UI routing. */
import type { SfxId } from '../ids';
import type { VoiceLimit } from '../core/voicePool';
import type { SfxRecipe } from './kit';
import { comboSfx } from './combo';
import { flowSfx } from './flow';
import { hitSfx } from './hits';
import { machinerySfx } from './machinery';
import { magicSfx } from './magic';
import { natureSfx } from './nature';
import { uiSfx } from './ui';
import { weaponSfx } from './weapon';

export type { SfxRecipe } from './kit';
export { voiceRecipe } from './voices';

export const SFX_RECIPES: Record<SfxId, SfxRecipe> = {
  ...weaponSfx,
  ...hitSfx,
  ...comboSfx,
  ...flowSfx,
  ...natureSfx,
  ...machinerySfx,
  ...magicSfx,
  ...uiSfx,
};

export const DEFAULT_LIMIT: VoiceLimit = { max: 3, minInterval: 0.02 };
export const VOICE_LIMIT: VoiceLimit = { max: 3, minInterval: 0.05 };

export const SFX_LIMITS: Partial<Record<SfxId, VoiceLimit>> = {
  shot: { max: 4, minInterval: 0.04 },
  shotEmpty: { max: 2, minInterval: 0.06 },
  shellInsert: { max: 2, minInterval: 0.05 },
  hit: { max: 6, minInterval: 0.015 },
  hitPerfect: { max: 4, minInterval: 0.02 },
  featherPoof: { max: 4, minInterval: 0.02 },
  comboUp: { max: 3, minInterval: 0.03 },
  countTick: { max: 1, minInterval: 0.035 },
  uiHover: { max: 2, minInterval: 0.04 },
  timeWarning: { max: 1, minInterval: 0.2 },
  thunder: { max: 2, minInterval: 0.3 },
  bell: { max: 2, minInterval: 0.15 },
  goldHit: { max: 2, minInterval: 0.05 },
  bossIntro: { max: 1, minInterval: 0.5 },
  bossDefeat: { max: 1, minInterval: 0.5 },
  roundStart: { max: 1, minInterval: 0.3 },
  roundEnd: { max: 1, minInterval: 0.3 },
  eclipse: { max: 1, minInterval: 0.5 },
  cartRoll: { max: 2, minInterval: 0.2 },
};

/** Loudness trims derived from the offline check (RMS matching). */
export const SFX_TRIM: Partial<Record<SfxId, number>> = {
  shotEmpty: 1.5,
  shellInsert: 1.6,
  featherPoof: 1.6,
  fleeFlap: 1.8,
  whoosh: 2.2,
  slowmoOut: 1.8,
  sporePuff: 1.8,
  windmillSpin: 3,
  lanternOn: 1.6,
  fireflyBurst: 1.6,
  crabPinch: 1.5,
  flagFlap: 1.4,
  uiHover: 1.3,
  balloonPop: 0.75,
  rankStamp: 0.7,
  roundStart: 0.85,
  crash: 0.8,
  bossHit: 0.85,
  pumpkinSplat: 0.8,
  ropeSnap: 0.8,
  eclipse: 0.8,
};

/** UI sounds bypass the muffle filter and slow-motion pitch. */
export const UI_SFX: ReadonlySet<SfxId> = new Set<SfxId>([
  'uiHover',
  'uiClick',
  'uiBack',
  'uiToggle',
  'uiDenied',
  'purchase',
  'countTick',
  'rankStamp',
  'achievement',
  'levelUp',
  'record',
]);
