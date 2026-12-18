/**
 * Target (bird) definitions — fully data-driven.
 *
 * Every target has its own silhouette/colors (see textures/birds.ts),
 * movement pattern weights, spawn rules, hitboxes, point values, sounds and
 * a humorous reaction. Nothing here is hard-coded inside gameplay systems.
 */

import type { EventId, MapId, PathKind, PhaseTag, TargetId } from '../core/types';

export type TargetSpecial =
  | 'golden'
  | 'fog'
  | 'decoy'
  | 'storm'
  | 'depth'
  | 'swarm'
  | 'armor'
  | 'illusion';

export interface HitboxDef {
  /** Ellipse radii in texture-local pixels (at scale 1). */
  rx: number;
  ry: number;
  /** Inner ellipse = Perfect Hit zone. */
  perfectRx: number;
  perfectRy: number;
}

export interface TargetDef {
  id: TargetId;
  isBoss: boolean;
  nameKey: string;
  descKey: string;
  basePoints: number;
  /** Hits required to down the target (armor counts as hits). */
  hp: number;
  hitbox: HitboxDef;
  /** Texture key prefix; frames `<texture>_0..3` are generated. */
  texture: string;
  scaleRange: [number, number];
  /** Cruise speed in px/s. */
  speedRange: [number, number];
  /** Depth band: 0 = far background, 1 = near foreground. */
  depthRange: [number, number];
  /** Relative weights for flight path kinds. */
  pathWeights: Partial<Record<PathKind, number>>;
  /** Base spawn weight (multiplied by phase/mode/director factors). */
  spawnWeight: number;
  /** Phases in which this target may appear. */
  phases: PhaseTag[];
  /** If set, the target is exclusive to these maps. */
  maps?: MapId[];
  /** If set, the target only spawns while one of these events is active. */
  events?: EventId[];
  /** Body / accent colors used by the procedural texture factory. */
  color: number;
  accentColor: number;
  bellyColor: number;
  sfx: string;
  /** Key of the humorous reaction shown on a kill. */
  humorKey: string;
  armorStages?: number;
  special?: TargetSpecial;
  /** Number of phases for bosses. */
  bossPhases?: number;
  /** Bosses only appear via the boss event / endless milestones. */
  boss?: boolean;
}

const ALL_PHASES: PhaseTag[] = ['intro', 'buildup', 'midevent', 'recovery', 'intense', 'finale'];
const LATE_PHASES: PhaseTag[] = ['midevent', 'recovery', 'intense', 'finale'];
const PEAK_PHASES: PhaseTag[] = ['intense', 'finale'];

export const TARGETS: readonly TargetDef[] = [
  {
    id: 'moorflatterer',
    isBoss: false,
    nameKey: 'targets.moorflatterer.name',
    descKey: 'targets.moorflatterer.desc',
    basePoints: 100,
    hp: 1,
    hitbox: { rx: 34, ry: 24, perfectRx: 14, perfectRy: 11 },
    texture: 'bird_moorflatterer',
    scaleRange: [0.85, 1.1],
    speedRange: [85, 140],
    depthRange: [0.35, 0.85],
    pathWeights: { line: 3, bezier: 3, sine: 2, hover: 1 },
    spawnWeight: 34,
    phases: ALL_PHASES,
    color: 0x8a5a33,
    accentColor: 0x6d4527,
    bellyColor: 0xd9b98c,
    sfx: 'hit_normal',
    humorKey: 'humor.moorflatterer',
  },
  {
    id: 'schnellfeder',
    isBoss: false,
    nameKey: 'targets.schnellfeder.name',
    descKey: 'targets.schnellfeder.desc',
    basePoints: 250,
    hp: 1,
    hitbox: { rx: 22, ry: 16, perfectRx: 9, perfectRy: 7 },
    texture: 'bird_schnellfeder',
    scaleRange: [0.55, 0.72],
    speedRange: [260, 350,],
    depthRange: [0.4, 0.95],
    pathWeights: { sine: 4, bezier: 3, dive: 1 },
    spawnWeight: 16,
    phases: ['buildup', 'midevent', 'recovery', 'intense', 'finale'],
    color: 0xb5482e,
    accentColor: 0x8c3220,
    bellyColor: 0xf0c9a0,
    sfx: 'hit_normal',
    humorKey: 'humor.schnellfeder',
  },
  {
    id: 'korkenzieher',
    isBoss: false,
    nameKey: 'targets.korkenzieher.name',
    descKey: 'targets.korkenzieher.desc',
    basePoints: 200,
    hp: 1,
    hitbox: { rx: 28, ry: 20, perfectRx: 12, perfectRy: 9 },
    texture: 'bird_korkenzieher',
    scaleRange: [0.7, 0.95],
    speedRange: [150, 210],
    depthRange: [0.3, 0.8],
    pathWeights: { sine: 3, spiral: 3, bezier: 2 },
    spawnWeight: 18,
    phases: ['buildup', 'midevent', 'recovery', 'intense', 'finale'],
    color: 0x4f7a3a,
    accentColor: 0x3a5c2a,
    bellyColor: 0xcfe0a8,
    sfx: 'hit_normal',
    humorKey: 'humor.korkenzieher',
  },
  {
    id: 'panzerpelz',
    isBoss: false,
    nameKey: 'targets.panzerpelz.name',
    descKey: 'targets.panzerpelz.desc',
    basePoints: 350,
    hp: 3,
    hitbox: { rx: 38, ry: 27, perfectRx: 15, perfectRy: 12 },
    texture: 'bird_panzerpelz',
    scaleRange: [0.95, 1.2],
    speedRange: [95, 150],
    depthRange: [0.5, 0.95],
    pathWeights: { line: 3, hover: 2, bezier: 2 },
    spawnWeight: 12,
    phases: LATE_PHASES,
    color: 0x6e6a5e,
    accentColor: 0x8f8a7a,
    bellyColor: 0xb8b2a0,
    sfx: 'hit_armor',
    humorKey: 'humor.panzerpelz',
    armorStages: 3,
    special: 'armor',
  },
  {
    id: 'goldschnabel',
    isBoss: false,
    nameKey: 'targets.goldschnabel.name',
    descKey: 'targets.goldschnabel.desc',
    basePoints: 800,
    hp: 1,
    hitbox: { rx: 24, ry: 18, perfectRx: 10, perfectRy: 8 },
    texture: 'bird_goldschnabel',
    scaleRange: [0.68, 0.9],
    speedRange: [210, 280],
    depthRange: [0.4, 0.9],
    pathWeights: { bezier: 3, dive: 2, sine: 1 },
    spawnWeight: 3,
    phases: LATE_PHASES,
    color: 0xe8b23d,
    accentColor: 0xc98a1e,
    bellyColor: 0xffe9a8,
    sfx: 'hit_rare',
    humorKey: 'humor.goldschnabel',
    special: 'golden',
  },
  {
    id: 'nebelfluesterer',
    isBoss: false,
    nameKey: 'targets.nebelfluesterer.name',
    descKey: 'targets.nebelfluesterer.desc',
    basePoints: 300,
    hp: 1,
    hitbox: { rx: 30, ry: 22, perfectRx: 12, perfectRy: 9 },
    texture: 'bird_nebelfluesterer',
    scaleRange: [0.8, 1.05],
    speedRange: [70, 120],
    depthRange: [0.15, 0.5],
    pathWeights: { sine: 4, line: 2, hover: 1 },
    spawnWeight: 10,
    phases: ALL_PHASES,
    maps: ['nebelmoor', 'mondbruch'],
    color: 0x9fb4c2,
    accentColor: 0x7d95a6,
    bellyColor: 0xd7e3ea,
    sfx: 'hit_normal',
    humorKey: 'humor.nebelfluesterer',
    special: 'fog',
  },
  {
    id: 'taeuser',
    isBoss: false,
    nameKey: 'targets.taeuser.name',
    descKey: 'targets.taeuser.desc',
    basePoints: 500,
    hp: 1,
    hitbox: { rx: 26, ry: 19, perfectRx: 11, perfectRy: 8 },
    texture: 'bird_taeuser',
    scaleRange: [0.72, 0.92],
    speedRange: [180, 240],
    depthRange: [0.4, 0.9],
    pathWeights: { bezier: 3, sine: 2, dive: 1 },
    spawnWeight: 6,
    phases: ['midevent', 'recovery', 'intense', 'finale'],
    maps: ['nebelmoor', 'sturmklippen'],
    color: 0xd8a53d,
    accentColor: 0xb07f22,
    bellyColor: 0xffe6b0,
    sfx: 'hit_decoy',
    humorKey: 'humor.taeuser',
    special: 'decoy',
  },
  {
    id: 'schwarmvoegel',
    isBoss: false,
    nameKey: 'targets.schwarmvoegel.name',
    descKey: 'targets.schwarmvoegel.desc',
    basePoints: 120,
    hp: 1,
    hitbox: { rx: 20, ry: 15, perfectRx: 8, perfectRy: 6 },
    texture: 'bird_schwarmvoegel',
    scaleRange: [0.5, 0.68],
    speedRange: [200, 260],
    depthRange: [0.3, 0.75],
    pathWeights: { formation: 6, line: 1 },
    spawnWeight: 8,
    phases: ['buildup', 'midevent', 'intense', 'finale'],
    maps: ['mondbruch'],
    color: 0x5a5f6e,
    accentColor: 0x42465a,
    bellyColor: 0xa8adbd,
    sfx: 'hit_normal',
    humorKey: 'humor.schwarmvoegel',
    special: 'swarm',
  },
  {
    id: 'kurvensegler',
    isBoss: false,
    nameKey: 'targets.kurvensegler.name',
    descKey: 'targets.kurvensegler.desc',
    basePoints: 180,
    hp: 1,
    hitbox: { rx: 30, ry: 18, perfectRx: 12, perfectRy: 8 },
    texture: 'bird_kurvensegler',
    scaleRange: [0.6, 1.3],
    speedRange: [170, 240],
    depthRange: [0.05, 0.95],
    pathWeights: { depth_sweep: 4, sine: 2, bezier: 2 },
    spawnWeight: 12,
    phases: ['buildup', 'midevent', 'recovery', 'intense', 'finale'],
    maps: ['sturmklippen'],
    color: 0x3f6d8e,
    accentColor: 0x2c5270,
    bellyColor: 0xbcd6e6,
    sfx: 'hit_normal',
    humorKey: 'humor.kurvensegler',
    special: 'depth',
  },
  {
    id: 'sturmvogel',
    isBoss: false,
    nameKey: 'targets.sturmvogel.name',
    descKey: 'targets.sturmvogel.desc',
    basePoints: 400,
    hp: 1,
    hitbox: { rx: 32, ry: 22, perfectRx: 13, perfectRy: 10 },
    texture: 'bird_sturmvogel',
    scaleRange: [0.85, 1.15],
    speedRange: [240, 330],
    depthRange: [0.4, 0.95],
    pathWeights: { dive: 3, sine: 3, bezier: 2 },
    spawnWeight: 9,
    phases: ['intense', 'finale'],
    maps: ['sturmklippen'],
    events: ['thunderstorm', 'featherstorm', 'side_wind', 'rain_front'],
    color: 0x37474f,
    accentColor: 0x263238,
    bellyColor: 0x90a4ae,
    sfx: 'hit_normal',
    humorKey: 'humor.sturmvogel',
    special: 'storm',
  },
  // ---------------------------------------------------------------- bosses
  {
    id: 'panzerhorst',
    isBoss: true,
    boss: true,
    nameKey: 'targets.panzerhorst.name',
    descKey: 'targets.panzerhorst.desc',
    basePoints: 2500,
    hp: 12,
    hitbox: { rx: 84, ry: 60, perfectRx: 34, perfectRy: 26 },
    texture: 'boss_panzerhorst',
    scaleRange: [1, 1],
    speedRange: [60, 110],
    depthRange: [0.8, 0.9],
    pathWeights: { line: 2, hover: 3 },
    spawnWeight: 0,
    phases: PEAK_PHASES,
    color: 0x5d4a32,
    accentColor: 0x7a6a4f,
    bellyColor: 0xa89478,
    sfx: 'boss_hit',
    humorKey: 'humor.panzerhorst',
    armorStages: 3,
    special: 'armor',
    bossPhases: 3,
  },
  {
    id: 'akrobat',
    isBoss: true,
    boss: true,
    nameKey: 'targets.akrobat.name',
    descKey: 'targets.akrobat.desc',
    basePoints: 2200,
    hp: 8,
    hitbox: { rx: 46, ry: 34, perfectRx: 18, perfectRy: 14 },
    texture: 'boss_akrobat',
    scaleRange: [1, 1],
    speedRange: [300, 420],
    depthRange: [0.7, 0.95],
    pathWeights: { sine: 3, spiral: 2, bezier: 2 },
    spawnWeight: 0,
    phases: PEAK_PHASES,
    color: 0x8e3b6b,
    accentColor: 0x6d2a52,
    bellyColor: 0xe6a8cd,
    sfx: 'boss_hit',
    humorKey: 'humor.akrobat',
    bossPhases: 3,
  },
  {
    id: 'nachtschatten',
    isBoss: true,
    boss: true,
    nameKey: 'targets.nachtschatten.name',
    descKey: 'targets.nachtschatten.desc',
    basePoints: 3000,
    hp: 10,
    hitbox: { rx: 60, ry: 44, perfectRx: 24, perfectRy: 18 },
    texture: 'boss_nachtschatten',
    scaleRange: [1, 1],
    speedRange: [140, 220],
    depthRange: [0.5, 0.9],
    pathWeights: { bezier: 3, spiral: 2, hover: 2 },
    spawnWeight: 0,
    phases: PEAK_PHASES,
    color: 0x2a2440,
    accentColor: 0x443a66,
    bellyColor: 0x8f84b8,
    sfx: 'boss_hit',
    humorKey: 'humor.nachtschatten',
    special: 'illusion',
    bossPhases: 3,
  },
];

const targetMap = new Map<TargetId, TargetDef>();
for (const t of TARGETS) targetMap.set(t.id, t);

export function getTarget(id: TargetId): TargetDef {
  const def = targetMap.get(id);
  if (!def) throw new Error(`Unknown target: ${id}`);
  return def;
}

export const BASIC_TARGET_IDS: TargetId[] = TARGETS.filter((t) => !t.isBoss).map((t) => t.id);
export const BOSS_TARGET_IDS: TargetId[] = TARGETS.filter((t) => t.isBoss).map((t) => t.id);

/** Targets available on a given map (respecting exclusivity + event gates). */
export function targetsForMap(mapId: MapId): TargetDef[] {
  return TARGETS.filter((t) => !t.isBoss && (!t.maps || t.maps.includes(mapId)));
}