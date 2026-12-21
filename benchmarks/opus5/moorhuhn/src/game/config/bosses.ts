/**
 * Mini-boss definitions. Bosses never attack the player – they are pure
 * spectacle targets with phases, a health bar and a juicy reward.
 */
import type { VoiceId } from '../../audio/ids';
import type { BossId, MapId } from '../types';

export type BossPattern =
  | 'heavySweep'
  | 'hoverSlam'
  | 'enragedCharge'
  | 'loopDash'
  | 'poseDash'
  | 'afterimageSpin'
  | 'drift'
  | 'illusionSplit'
  | 'moonDance';

export interface BossPhaseConfig {
  /** Phase starts when hp fraction <= this value. First phase uses 1. */
  hpThreshold: number;
  pattern: BossPattern;
  speedMultiplier: number;
  /** Art variant shown in this phase. */
  variant: number;
  /** Number of illusion clones (Mondmaske). */
  clones: number;
}

export interface BossArtSpec {
  frameW: number;
  frameH: number;
  flyFrames: number;
  /** Frames of the hurt flinch pose. */
  hurtFrames: number;
  variants: number;
  flapFps: number;
}

export interface BossConfig {
  id: BossId;
  art: BossArtSpec;
  hitbox: { rx: number; ry: number; offsetX: number; offsetY: number; perfectRatio: number };
  maxHp: number;
  /** Damage dealt by a Perfect Hit. */
  perfectDamage: number;
  phases: readonly BossPhaseConfig[];
  /** Boss leaves after this many seconds (no penalty, just no reward). */
  timeLimitSec: number;
  reward: { score: number; quills: number; xp: number; timeBonus: number };
  scorePerHit: number;
  preferredMaps: readonly MapId[];
  voice: VoiceId;
  tint: number;
  scale: number;
}

export const BOSSES: Record<BossId, BossConfig> = {
  eisenbart: {
    id: 'eisenbart',
    art: { frameW: 440, frameH: 380, flyFrames: 8, hurtFrames: 2, variants: 3, flapFps: 7 },
    hitbox: { rx: 150, ry: 118, offsetX: 0, offsetY: 20, perfectRatio: 0.3 },
    maxHp: 24,
    perfectDamage: 2,
    phases: [
      { hpThreshold: 1, pattern: 'heavySweep', speedMultiplier: 1, variant: 0, clones: 0 },
      { hpThreshold: 0.66, pattern: 'hoverSlam', speedMultiplier: 1.2, variant: 1, clones: 0 },
      { hpThreshold: 0.33, pattern: 'enragedCharge', speedMultiplier: 1.55, variant: 2, clones: 0 },
    ],
    timeLimitSec: 30,
    reward: { score: 3000, quills: 60, xp: 250, timeBonus: 5 },
    scorePerHit: 40,
    preferredMaps: ['nebelmoor', 'sturmklippen', 'mondbruch'],
    voice: 'bossColossus',
    tint: 0x7d8594,
    scale: 1,
  },
  loopington: {
    id: 'loopington',
    art: { frameW: 320, frameH: 230, flyFrames: 8, hurtFrames: 2, variants: 2, flapFps: 20 },
    hitbox: { rx: 72, ry: 46, offsetX: 0, offsetY: 6, perfectRatio: 0.38 },
    maxHp: 12,
    perfectDamage: 2,
    phases: [
      { hpThreshold: 1, pattern: 'loopDash', speedMultiplier: 1, variant: 0, clones: 0 },
      { hpThreshold: 0.6, pattern: 'poseDash', speedMultiplier: 1.25, variant: 0, clones: 0 },
      { hpThreshold: 0.3, pattern: 'afterimageSpin', speedMultiplier: 1.4, variant: 1, clones: 0 },
    ],
    timeLimitSec: 28,
    reward: { score: 3200, quills: 60, xp: 250, timeBonus: 5 },
    scorePerHit: 60,
    preferredMaps: ['sturmklippen', 'nebelmoor'],
    voice: 'bossAcrobat',
    tint: 0xd94f3d,
    scale: 1,
  },
  mondmaske: {
    id: 'mondmaske',
    art: { frameW: 380, frameH: 340, flyFrames: 8, hurtFrames: 2, variants: 2, flapFps: 8 },
    hitbox: { rx: 104, ry: 108, offsetX: 0, offsetY: 10, perfectRatio: 0.32 },
    maxHp: 16,
    perfectDamage: 2,
    phases: [
      { hpThreshold: 1, pattern: 'drift', speedMultiplier: 1, variant: 0, clones: 0 },
      { hpThreshold: 0.7, pattern: 'illusionSplit', speedMultiplier: 1.1, variant: 0, clones: 2 },
      { hpThreshold: 0.35, pattern: 'moonDance', speedMultiplier: 1.3, variant: 1, clones: 3 },
    ],
    timeLimitSec: 32,
    reward: { score: 3500, quills: 70, xp: 280, timeBonus: 5 },
    scorePerHit: 50,
    preferredMaps: ['mondbruch'],
    voice: 'bossOwl',
    tint: 0x6a5acd,
    scale: 1,
  },
};

export const BOSS_IDS = Object.keys(BOSSES) as BossId[];
