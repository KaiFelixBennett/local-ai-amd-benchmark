import type { PathKind, TargetTypeId } from '../logic/types';

/**
 * Data-driven target configuration. Every target type references a procedural
 * texture key, movement paths, spawn rules and scoring values — no behavior is
 * hard-coded in the entity code.
 */

export interface TargetConfig {
  id: TargetTypeId;
  nameKey: string;
  textureKey: string;
  baseScore: number;
  hp: number;
  /** Hitbox radius in px at z=1. */
  hitRadius: number;
  /** Relative display size multiplier. */
  size: number;
  weight: number;
  paths: PathKind[];
  speedMin: number;
  speedMax: number;
  cooldownSec: number;
  groupSize?: [number, number];
  phases?: string[];
  maps?: string[];
  /** Whether this counts toward "normal" stats. */
  countsAsKill: boolean;
  flapsPerSec: number;
  color: number;
  accent: number;
  silhouette: 'plump' | 'sleek' | 'long' | 'round' | 'armored' | 'ghost' | 'large';
  /** humor reaction id handled by the presentation layer. */
  reaction:
    | 'featherpop'
    | 'spin'
    | 'fall'
    | 'poof'
    | 'shine'
    | 'reveal'
    | 'backfire'
    | 'swarm'
    | 'zoom'
    | 'wind';
}

export const TARGETS: Record<TargetTypeId, TargetConfig> = {
  moorflatterer: {
    id: 'moorflatterer',
    nameKey: 'target.moorflatterer',
    textureKey: 'bird_moorflatterer',
    baseScore: 100,
    hp: 1,
    hitRadius: 34,
    size: 1,
    weight: 34,
    paths: ['line', 'sine', 'bezier', 'zigzag'],
    speedMin: 0.16,
    speedMax: 0.26,
    cooldownSec: 0,
    countsAsKill: true,
    flapsPerSec: 7,
    color: 0x5d6b3c,
    accent: 0x8a9a52,
    silhouette: 'plump',
    reaction: 'featherpop',
  },
  fastfeather: {
    id: 'fastfeather',
    nameKey: 'target.fastfeather',
    textureKey: 'bird_fastfeather',
    baseScore: 180,
    hp: 1,
    hitRadius: 24,
    size: 0.72,
    weight: 16,
    paths: ['line', 'zigzag', 'climb'],
    speedMin: 0.42,
    speedMax: 0.6,
    cooldownSec: 1.2,
    countsAsKill: true,
    flapsPerSec: 12,
    color: 0x3f7f8c,
    accent: 0x7fd4de,
    silhouette: 'sleek',
    reaction: 'spin',
  },
  corkscrew: {
    id: 'corkscrew',
    nameKey: 'target.corkscrew',
    textureKey: 'bird_corkscrew',
    baseScore: 220,
    hp: 1,
    hitRadius: 28,
    size: 0.85,
    weight: 12,
    paths: ['spiral', 'sine', 'bezier'],
    speedMin: 0.22,
    speedMax: 0.34,
    cooldownSec: 2,
    countsAsKill: true,
    flapsPerSec: 9,
    color: 0x7a5b9c,
    accent: 0xc9a3f0,
    silhouette: 'long',
    reaction: 'spin',
  },
  panzerpelz: {
    id: 'panzerpelz',
    nameKey: 'target.panzerpelz',
    textureKey: 'bird_panzerpelz',
    baseScore: 160,
    hp: 3,
    hitRadius: 38,
    size: 1.15,
    weight: 10,
    paths: ['line', 'sine', 'hoverstop'],
    speedMin: 0.12,
    speedMax: 0.2,
    cooldownSec: 3,
    countsAsKill: true,
    flapsPerSec: 5,
    color: 0x6e6250,
    accent: 0x9fb0b8,
    silhouette: 'armored',
    reaction: 'fall',
  },
  goldschnabel: {
    id: 'goldschnabel',
    nameKey: 'target.goldschnabel',
    textureKey: 'bird_goldschnabel',
    baseScore: 500,
    hp: 1,
    hitRadius: 30,
    size: 0.95,
    weight: 3,
    paths: ['line', 'depth', 'bezier'],
    speedMin: 0.3,
    speedMax: 0.42,
    cooldownSec: 12,
    phases: ['build', 'midEvent', 'intense', 'finale'],
    countsAsKill: true,
    flapsPerSec: 8,
    color: 0xe8b23a,
    accent: 0xffe9a8,
    silhouette: 'plump',
    reaction: 'shine',
  },
  nebelfluisterer: {
    id: 'nebelfluisterer',
    nameKey: 'target.nebelfluisterer',
    textureKey: 'bird_nebelfluisterer',
    baseScore: 320,
    hp: 1,
    hitRadius: 30,
    size: 0.9,
    weight: 6,
    paths: ['depth', 'sine', 'hoverstop'],
    speedMin: 0.14,
    speedMax: 0.22,
    cooldownSec: 6,
    countsAsKill: true,
    flapsPerSec: 4,
    color: 0x8fa3ad,
    accent: 0xd7e6ee,
    silhouette: 'ghost',
    reaction: 'reveal',
  },
  taeuscher: {
    id: 'taeuscher',
    nameKey: 'target.taeuscher',
    textureKey: 'bird_taeuscher',
    baseScore: 60,
    hp: 1,
    hitRadius: 32,
    size: 1,
    weight: 8,
    paths: ['line', 'sine', 'hoverstop'],
    speedMin: 0.12,
    speedMax: 0.2,
    cooldownSec: 5,
    countsAsKill: false,
    flapsPerSec: 6,
    color: 0xb0592f,
    accent: 0xf2c14e,
    silhouette: 'round',
    reaction: 'backfire',
  },
  swarm: {
    id: 'swarm',
    nameKey: 'target.swarm',
    textureKey: 'bird_swarm',
    baseScore: 70,
    hp: 1,
    hitRadius: 22,
    size: 0.6,
    weight: 14,
    paths: ['formation'],
    speedMin: 0.22,
    speedMax: 0.3,
    cooldownSec: 4,
    groupSize: [5, 7],
    countsAsKill: true,
    flapsPerSec: 10,
    color: 0x4a5d43,
    accent: 0xa4c47d,
    silhouette: 'sleek',
    reaction: 'swarm',
  },
  kurvensegler: {
    id: 'kurvensegler',
    nameKey: 'target.kurvensegler',
    textureKey: 'bird_kurvensegler',
    baseScore: 240,
    hp: 1,
    hitRadius: 30,
    size: 1,
    weight: 10,
    paths: ['depth', 'bezier', 'climb'],
    speedMin: 0.2,
    speedMax: 0.3,
    cooldownSec: 3,
    countsAsKill: true,
    flapsPerSec: 3,
    color: 0x53718a,
    accent: 0x9dc3e0,
    silhouette: 'long',
    reaction: 'zoom',
  },
  sturmvogel: {
    id: 'sturmvogel',
    nameKey: 'target.sturmvogel',
    textureKey: 'bird_sturmvogel',
    baseScore: 260,
    hp: 1,
    hitRadius: 32,
    size: 1.05,
    weight: 0, // only spawned during wind/storm events
    paths: ['line', 'sine', 'zigzag'],
    speedMin: 0.34,
    speedMax: 0.5,
    cooldownSec: 1.5,
    countsAsKill: true,
    flapsPerSec: 6,
    color: 0x37506b,
    accent: 0x8fb6d9,
    silhouette: 'sleek',
    reaction: 'wind',
  },
  bossPatriarch: {
    id: 'bossPatriarch',
    nameKey: 'target.bossPatriarch',
    textureKey: 'bird_boss_patriarch',
    baseScore: 1500,
    hp: 6,
    hitRadius: 64,
    size: 2.1,
    weight: 0,
    paths: ['hoverstop', 'line'],
    speedMin: 0.1,
    speedMax: 0.16,
    cooldownSec: 0,
    countsAsKill: true,
    flapsPerSec: 3,
    color: 0x4b4436,
    accent: 0xb9a45c,
    silhouette: 'large',
    reaction: 'fall',
  },
  bossAcrobat: {
    id: 'bossAcrobat',
    nameKey: 'target.bossAcrobat',
    textureKey: 'bird_boss_acrobat',
    baseScore: 1500,
    hp: 4,
    hitRadius: 40,
    size: 1.3,
    weight: 0,
    paths: ['spiral', 'zigzag', 'climb'],
    speedMin: 0.4,
    speedMax: 0.55,
    cooldownSec: 0,
    countsAsKill: true,
    flapsPerSec: 14,
    color: 0x2e6f6a,
    accent: 0x6fe3c1,
    silhouette: 'sleek',
    reaction: 'spin',
  },
  bossNight: {
    id: 'bossNight',
    nameKey: 'target.bossNight',
    textureKey: 'bird_boss_night',
    baseScore: 1800,
    hp: 5,
    hitRadius: 44,
    size: 1.5,
    weight: 0,
    paths: ['depth', 'spiral', 'hoverstop'],
    speedMin: 0.18,
    speedMax: 0.26,
    cooldownSec: 0,
    countsAsKill: true,
    flapsPerSec: 5,
    color: 0x39406b,
    accent: 0xa9b8ff,
    silhouette: 'ghost',
    reaction: 'poof',
  },
};
