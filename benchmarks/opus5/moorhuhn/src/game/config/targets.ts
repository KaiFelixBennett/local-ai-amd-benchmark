/**
 * Data-driven definition of every target type.
 * All balance-relevant numbers live here instead of inside the entity code.
 */
import type { SfxId, VoiceId } from '../../audio/ids';
import type { EventId, MapId, PathKind, Range, TargetTypeId } from '../types';

/**
 * Art specification. The painter draws the creature facing RIGHT, centred in a
 * frame of frameW x frameH pixels. The body centre is at the frame centre + bodyOffset.
 */
export interface TargetArtSpec {
  frameW: number;
  frameH: number;
  /** Frames of the wing-flap cycle (pose 'fly'). */
  flyFrames: number;
  /** Frames of the hit/tumble reaction (pose 'hit'). */
  hitFrames: number;
  /** Frames of the perch / take-off pose (0 = no perch pose). */
  perchFrames: number;
  /** Number of visual variants (e.g. armour stages). */
  variants: number;
  /** Wing-flap animation speed. */
  flapFps: number;
  /** Body-only glide frame index inside the fly cycle used when banking. */
  glideFrame: number;
}

/** Ellipse hitbox in art pixels at scale 1, relative to the frame centre. */
export interface HitboxSpec {
  rx: number;
  ry: number;
  offsetX: number;
  offsetY: number;
  /** Inner ellipse ratio that counts as a Perfect Hit. */
  perfectRatio: number;
}

export interface PathWeight {
  kind: PathKind;
  weight: number;
}

export interface SpawnRule {
  /** Relative weight in the random selection. */
  weight: number;
  /** Earliest round second the type may appear. */
  minRoundTime: number;
  /** Maximum simultaneous instances. */
  maxConcurrent: number;
  /** Minimum difficulty factor required. */
  minDifficulty: number;
  /** Restrict to maps (undefined = all maps). */
  maps?: readonly MapId[];
  /** Only while one of these events is active (undefined = always). */
  requiresEvent?: readonly EventId[];
  /** Spawn as a formation group. */
  group?: { min: number; max: number };
  /** Excluded from the regular random spawn table (spawned by events/chains only). */
  scriptedOnly?: boolean;
}

export type ReactionKind =
  | 'plucked'
  | 'spin'
  | 'dizzy'
  | 'armorClang'
  | 'coinBurst'
  | 'mistPuff'
  | 'prank'
  | 'tumble'
  | 'glideDrop'
  | 'zap'
  | 'hopFlop'
  | 'gullSquawk'
  | 'owlBlink'
  | 'pop';

export interface TargetPenalty {
  timeSec: number;
  comboFactor: number;
  scorePenalty: number;
}

export interface TargetConfig {
  id: TargetTypeId;
  art: TargetArtSpec;
  hitbox: HitboxSpec;
  baseScore: number;
  /** Hits needed. */
  hp: number;
  /** Extra score per armour stage broken (for hp > 1). */
  armorStageScore: number;
  speed: Range;
  depth: Range;
  paths: readonly PathWeight[];
  spawn: SpawnRule;
  /** Reacts to near misses by fleeing. */
  fleeRadius: number;
  fleeSpeedMultiplier: number;
  voice: VoiceId;
  hitSfx: SfxId;
  spawnSfx?: SfxId;
  reaction: ReactionKind;
  /** Visual opacity cycle (Nebelflüsterer). */
  visibilityCycle?: { periodSec: number; visibleFraction: number; minAlpha: number };
  /** Time bonus awarded on hit (balloons). */
  timeBonus?: number;
  penalty?: TargetPenalty;
  /** Shimmer / sparkle trail. */
  sparkle?: boolean;
  /** Affected strongly by wind. */
  windFactor: number;
  /** Reference colour used for particles / popups. */
  tint: number;
}

const flight = (
  flyFrames = 8,
  flapFps = 14,
): Pick<TargetArtSpec, 'flyFrames' | 'flapFps' | 'glideFrame'> => ({
  flyFrames,
  flapFps,
  glideFrame: Math.floor(flyFrames / 2),
});

export const TARGETS: Record<TargetTypeId, TargetConfig> = {
  moorflatterer: {
    id: 'moorflatterer',
    art: { frameW: 160, frameH: 140, hitFrames: 4, perchFrames: 0, variants: 1, ...flight(8, 12) },
    hitbox: { rx: 46, ry: 38, offsetX: 0, offsetY: 6, perfectRatio: 0.42 },
    baseScore: 25,
    hp: 1,
    armorStageScore: 0,
    speed: [170, 260],
    depth: [0.05, 0.85],
    paths: [
      { kind: 'linear', weight: 3 },
      { kind: 'sine', weight: 3 },
      { kind: 'bezier', weight: 2 },
      { kind: 'hover', weight: 1 },
    ],
    spawn: { weight: 34, minRoundTime: 0, maxConcurrent: 12, minDifficulty: 0 },
    fleeRadius: 160,
    fleeSpeedMultiplier: 1.8,
    voice: 'flatterer',
    hitSfx: 'hit',
    reaction: 'plucked',
    windFactor: 0.6,
    tint: 0x9b6a3c,
  },
  schnellfeder: {
    id: 'schnellfeder',
    art: { frameW: 110, frameH: 80, hitFrames: 4, perchFrames: 0, variants: 1, ...flight(6, 22) },
    hitbox: { rx: 24, ry: 15, offsetX: 2, offsetY: 2, perfectRatio: 0.5 },
    baseScore: 60,
    hp: 1,
    armorStageScore: 0,
    speed: [560, 820],
    depth: [0.1, 0.6],
    paths: [
      { kind: 'zigzag', weight: 4 },
      { kind: 'linear', weight: 1 },
    ],
    spawn: { weight: 12, minRoundTime: 12, maxConcurrent: 4, minDifficulty: 0.8 },
    fleeRadius: 120,
    fleeSpeedMultiplier: 1.4,
    voice: 'swift',
    hitSfx: 'hit',
    reaction: 'spin',
    windFactor: 0.3,
    tint: 0x3f8fd6,
  },
  korkenzieher: {
    id: 'korkenzieher',
    art: { frameW: 140, frameH: 120, hitFrames: 4, perchFrames: 0, variants: 1, ...flight(8, 14) },
    hitbox: { rx: 36, ry: 28, offsetX: 0, offsetY: 4, perfectRatio: 0.45 },
    baseScore: 45,
    hp: 1,
    armorStageScore: 0,
    speed: [220, 320],
    depth: [0.1, 0.7],
    paths: [
      { kind: 'spiral', weight: 3 },
      { kind: 'loop', weight: 2 },
      { kind: 'sine', weight: 1 },
    ],
    spawn: { weight: 14, minRoundTime: 6, maxConcurrent: 5, minDifficulty: 0 },
    fleeRadius: 140,
    fleeSpeedMultiplier: 1.6,
    voice: 'cork',
    hitSfx: 'hit',
    reaction: 'dizzy',
    windFactor: 0.5,
    tint: 0x5fae4a,
  },
  panzerpelz: {
    id: 'panzerpelz',
    art: { frameW: 190, frameH: 170, hitFrames: 4, perchFrames: 0, variants: 3, ...flight(8, 9) },
    hitbox: { rx: 58, ry: 50, offsetX: 0, offsetY: 8, perfectRatio: 0.38 },
    baseScore: 90,
    hp: 3,
    armorStageScore: 30,
    speed: [120, 180],
    depth: [0.05, 0.5],
    paths: [
      { kind: 'linear', weight: 2 },
      { kind: 'hover', weight: 2 },
      { kind: 'bezier', weight: 1 },
    ],
    spawn: { weight: 8, minRoundTime: 18, maxConcurrent: 2, minDifficulty: 0.85 },
    fleeRadius: 0,
    fleeSpeedMultiplier: 1,
    voice: 'armor',
    hitSfx: 'hitArmor',
    reaction: 'armorClang',
    windFactor: 0.15,
    tint: 0x8a8f99,
  },
  goldschnabel: {
    id: 'goldschnabel',
    art: { frameW: 150, frameH: 130, hitFrames: 4, perchFrames: 0, variants: 1, ...flight(8, 16) },
    hitbox: { rx: 38, ry: 30, offsetX: 0, offsetY: 4, perfectRatio: 0.45 },
    baseScore: 300,
    hp: 1,
    armorStageScore: 0,
    speed: [330, 460],
    depth: [0.15, 0.6],
    paths: [
      { kind: 'bezier', weight: 3 },
      { kind: 'hover', weight: 2 },
      { kind: 'zigzag', weight: 1 },
    ],
    spawn: { weight: 2.2, minRoundTime: 20, maxConcurrent: 1, minDifficulty: 0 },
    fleeRadius: 200,
    fleeSpeedMultiplier: 2.2,
    voice: 'gold',
    hitSfx: 'goldHit',
    spawnSfx: 'goldSpawn',
    reaction: 'coinBurst',
    sparkle: true,
    windFactor: 0.4,
    tint: 0xf2c14e,
  },
  nebelfluesterer: {
    id: 'nebelfluesterer',
    art: { frameW: 160, frameH: 140, hitFrames: 4, perchFrames: 0, variants: 1, ...flight(8, 10) },
    hitbox: { rx: 42, ry: 34, offsetX: 0, offsetY: 4, perfectRatio: 0.42 },
    baseScore: 90,
    hp: 1,
    armorStageScore: 0,
    speed: [150, 230],
    depth: [0.3, 0.9],
    paths: [
      { kind: 'float', weight: 3 },
      { kind: 'sine', weight: 2 },
    ],
    spawn: { weight: 7, minRoundTime: 10, maxConcurrent: 3, minDifficulty: 0 },
    fleeRadius: 0,
    fleeSpeedMultiplier: 1,
    voice: 'mist',
    hitSfx: 'hit',
    reaction: 'mistPuff',
    visibilityCycle: { periodSec: 3.2, visibleFraction: 0.38, minAlpha: 0.12 },
    windFactor: 0.7,
    tint: 0xb8b4d8,
  },
  taeuscher: {
    id: 'taeuscher',
    art: { frameW: 150, frameH: 130, hitFrames: 4, perchFrames: 0, variants: 2, ...flight(8, 16) },
    hitbox: { rx: 38, ry: 30, offsetX: 0, offsetY: 4, perfectRatio: 0.45 },
    baseScore: 0,
    hp: 1,
    armorStageScore: 0,
    speed: [300, 420],
    depth: [0.15, 0.6],
    paths: [
      { kind: 'bezier', weight: 2 },
      { kind: 'hover', weight: 2 },
    ],
    spawn: { weight: 2.6, minRoundTime: 30, maxConcurrent: 1, minDifficulty: 0.9 },
    fleeRadius: 0,
    fleeSpeedMultiplier: 1,
    voice: 'trickster',
    hitSfx: 'prank',
    spawnSfx: 'goldSpawn',
    reaction: 'prank',
    sparkle: true,
    penalty: { timeSec: 3, comboFactor: 0.5, scorePenalty: 150 },
    windFactor: 0.4,
    tint: 0xe8a33c,
  },
  schwarmvogel: {
    id: 'schwarmvogel',
    art: { frameW: 90, frameH: 70, hitFrames: 4, perchFrames: 0, variants: 2, ...flight(6, 18) },
    hitbox: { rx: 22, ry: 16, offsetX: 0, offsetY: 2, perfectRatio: 0.5 },
    baseScore: 30,
    hp: 1,
    armorStageScore: 0,
    speed: [300, 380],
    depth: [0.15, 0.55],
    paths: [
      { kind: 'linear', weight: 2 },
      { kind: 'sine', weight: 2 },
    ],
    spawn: { weight: 7, minRoundTime: 15, maxConcurrent: 14, minDifficulty: 0.8, group: { min: 5, max: 7 } },
    fleeRadius: 0,
    fleeSpeedMultiplier: 1,
    voice: 'swarm',
    hitSfx: 'hit',
    reaction: 'tumble',
    windFactor: 0.5,
    tint: 0xe0613a,
  },
  kurvensegler: {
    id: 'kurvensegler',
    art: { frameW: 220, frameH: 120, hitFrames: 4, perchFrames: 0, variants: 1, ...flight(8, 7) },
    hitbox: { rx: 60, ry: 24, offsetX: 0, offsetY: 4, perfectRatio: 0.35 },
    baseScore: 50,
    hp: 1,
    armorStageScore: 0,
    speed: [240, 340],
    depth: [0, 1],
    paths: [{ kind: 'depthSwing', weight: 1 }],
    spawn: { weight: 8, minRoundTime: 8, maxConcurrent: 3, minDifficulty: 0 },
    fleeRadius: 0,
    fleeSpeedMultiplier: 1,
    voice: 'glider',
    hitSfx: 'hit',
    reaction: 'glideDrop',
    windFactor: 0.8,
    tint: 0xe9e4d4,
  },
  sturmvogel: {
    id: 'sturmvogel',
    art: { frameW: 170, frameH: 130, hitFrames: 4, perchFrames: 0, variants: 1, ...flight(8, 15) },
    hitbox: { rx: 40, ry: 28, offsetX: 0, offsetY: 4, perfectRatio: 0.42 },
    baseScore: 120,
    hp: 1,
    armorStageScore: 0,
    speed: [260, 380],
    depth: [0.1, 0.6],
    paths: [{ kind: 'wind', weight: 1 }],
    spawn: {
      weight: 16,
      minRoundTime: 0,
      maxConcurrent: 5,
      minDifficulty: 0,
      requiresEvent: ['thunderstorm', 'crosswind', 'rainFront', 'featherstorm'],
    },
    fleeRadius: 0,
    fleeSpeedMultiplier: 1,
    voice: 'storm',
    hitSfx: 'hit',
    reaction: 'zap',
    windFactor: 2.4,
    tint: 0x3b4f8c,
  },
  schilfhuepfer: {
    id: 'schilfhuepfer',
    art: { frameW: 130, frameH: 130, hitFrames: 4, perchFrames: 4, variants: 1, ...flight(6, 16) },
    hitbox: { rx: 34, ry: 34, offsetX: 0, offsetY: 6, perfectRatio: 0.42 },
    baseScore: 55,
    hp: 1,
    armorStageScore: 0,
    speed: [260, 360],
    depth: [0.05, 0.4],
    paths: [{ kind: 'hop', weight: 1 }],
    spawn: { weight: 9, minRoundTime: 5, maxConcurrent: 3, minDifficulty: 0, maps: ['nebelmoor'] },
    fleeRadius: 0,
    fleeSpeedMultiplier: 1,
    voice: 'hopper',
    hitSfx: 'hit',
    reaction: 'hopFlop',
    windFactor: 0.2,
    tint: 0x7c9a3a,
  },
  klippenmoewe: {
    id: 'klippenmoewe',
    art: { frameW: 180, frameH: 120, hitFrames: 4, perchFrames: 0, variants: 1, ...flight(8, 11) },
    hitbox: { rx: 42, ry: 24, offsetX: 0, offsetY: 4, perfectRatio: 0.4 },
    baseScore: 65,
    hp: 1,
    armorStageScore: 0,
    speed: [320, 460],
    depth: [0.05, 0.6],
    paths: [
      { kind: 'dive', weight: 3 },
      { kind: 'wind', weight: 1 },
    ],
    spawn: { weight: 10, minRoundTime: 5, maxConcurrent: 4, minDifficulty: 0, maps: ['sturmklippen'] },
    fleeRadius: 130,
    fleeSpeedMultiplier: 1.6,
    voice: 'gull',
    hitSfx: 'hit',
    reaction: 'gullSquawk',
    windFactor: 1.2,
    tint: 0xf0f0ea,
  },
  irrlichteule: {
    id: 'irrlichteule',
    art: { frameW: 150, frameH: 150, hitFrames: 4, perchFrames: 0, variants: 1, ...flight(8, 10) },
    hitbox: { rx: 42, ry: 44, offsetX: 0, offsetY: 4, perfectRatio: 0.4 },
    baseScore: 80,
    hp: 1,
    armorStageScore: 0,
    speed: [180, 260],
    depth: [0.1, 0.7],
    paths: [
      { kind: 'blink', weight: 3 },
      { kind: 'float', weight: 1 },
    ],
    spawn: { weight: 9, minRoundTime: 5, maxConcurrent: 3, minDifficulty: 0, maps: ['mondbruch'] },
    fleeRadius: 0,
    fleeSpeedMultiplier: 1,
    voice: 'owl',
    hitSfx: 'hit',
    reaction: 'owlBlink',
    windFactor: 0.3,
    tint: 0x8fe3d0,
  },
  bonusballon: {
    id: 'bonusballon',
    art: {
      frameW: 110,
      frameH: 170,
      hitFrames: 4,
      perchFrames: 0,
      variants: 3,
      flyFrames: 4,
      flapFps: 4,
      glideFrame: 0,
    },
    hitbox: { rx: 38, ry: 46, offsetX: 0, offsetY: -30, perfectRatio: 0.4 },
    baseScore: 40,
    hp: 1,
    armorStageScore: 0,
    speed: [90, 150],
    depth: [0.1, 0.6],
    paths: [{ kind: 'float', weight: 1 }],
    spawn: {
      weight: 0,
      minRoundTime: 0,
      maxConcurrent: 8,
      minDifficulty: 0,
      requiresEvent: ['balloons'],
      scriptedOnly: true,
    },
    fleeRadius: 0,
    fleeSpeedMultiplier: 1,
    voice: 'balloon',
    hitSfx: 'balloonPop',
    reaction: 'pop',
    timeBonus: 2,
    windFactor: 1.4,
    tint: 0xe8553a,
  },
};

export const TARGET_IDS = Object.keys(TARGETS) as TargetTypeId[];

/** The ten core species required on every map. */
export const CORE_TARGET_IDS: readonly TargetTypeId[] = [
  'moorflatterer',
  'schnellfeder',
  'korkenzieher',
  'panzerpelz',
  'goldschnabel',
  'nebelfluesterer',
  'taeuscher',
  'schwarmvogel',
  'kurvensegler',
  'sturmvogel',
];
