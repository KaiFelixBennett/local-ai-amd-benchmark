import type { MapId } from '../../core/config';

export type TargetKind =
  | 'flatterer'
  | 'swift'
  | 'corkscrew'
  | 'armor'
  | 'golden'
  | 'mist'
  | 'deceiver'
  | 'swarm'
  | 'diver'
  | 'storm';

export type PathKind =
  | 'linear'
  | 'bezier'
  | 'sine'
  | 'spiral'
  | 'dive'
  | 'zigzag'
  | 'hover'
  | 'flee'
  | 'formation'
  | 'depth';

export type SfxName =
  | 'shot'
  | 'shotAlt'
  | 'hit'
  | 'hitArmor'
  | 'hitGolden'
  | 'perfect'
  | 'miss'
  | 'reloadStart'
  | 'reloadEnd'
  | 'empty'
  | 'combo'
  | 'rare'
  | 'boss'
  | 'bossHit'
  | 'bossDown'
  | 'chain'
  | 'bell'
  | 'splash'
  | 'thunder'
  | 'whoosh'
  | 'click'
  | 'hover'
  | 'levelUp'
  | 'achievement'
  | 'balloon';

export interface TargetPalette {
  body: string;
  wing: string;
  belly: string;
  beak: string;
  eye: string;
  accent: string;
}

export interface TargetSpec {
  kind: TargetKind;
  nameKey: string;
  descKey: string;
  basePoints: number;
  hp: number;
  radius: number;
  innerRadius: number;
  sizeMin: number;
  sizeMax: number;
  speedMin: number;
  speedMax: number;
  depthMin: number;
  depthMax: number;
  paths: PathKind[];
  spawnWeight: number;
  flapMs: number;
  palette: TargetPalette;
  sound: SfxName;
  hitSound: SfxName;
  /** only spawns while these event ids are active */
  eventOnly?: string[];
  /** only on these maps */
  maps?: MapId[];
  groupSize?: number;
  special?: 'armor' | 'deceiver' | 'swarm' | 'mist' | 'depth' | 'storm' | 'golden';
  reactionKey: string;
}

export const TARGETS: Record<TargetKind, TargetSpec> = {
  flatterer: {
    kind: 'flatterer',
    nameKey: 'target.flatterer',
    descKey: 'target.flatterer.desc',
    basePoints: 40,
    hp: 1,
    radius: 46,
    innerRadius: 17,
    sizeMin: 96,
    sizeMax: 132,
    speedMin: 130,
    speedMax: 235,
    depthMin: 0.35,
    depthMax: 0.85,
    paths: ['linear', 'bezier', 'sine', 'hover'],
    spawnWeight: 32,
    flapMs: 210,
    palette: { body: '#8a5a36', wing: '#6e4226', belly: '#f0d7a8', beak: '#e8a33d', eye: '#241a10', accent: '#c98b4a' },
    sound: 'whoosh',
    hitSound: 'hit',
    reactionKey: 'hint.perfect',
  },
  swift: {
    kind: 'swift',
    nameKey: 'target.swift',
    descKey: 'target.swift.desc',
    basePoints: 110,
    hp: 1,
    radius: 27,
    innerRadius: 9,
    sizeMin: 62,
    sizeMax: 82,
    speedMin: 620,
    speedMax: 980,
    depthMin: 0.45,
    depthMax: 0.95,
    paths: ['linear', 'zigzag', 'bezier'],
    spawnWeight: 17,
    flapMs: 90,
    palette: { body: '#2c3f6b', wing: '#1d2b4d', belly: '#9fb8e8', beak: '#e9b24a', eye: '#f5f0d8', accent: '#5d7fd1' },
    sound: 'whoosh',
    hitSound: 'hit',
    reactionKey: 'hint.combo',
  },
  corkscrew: {
    kind: 'corkscrew',
    nameKey: 'target.corkscrew',
    descKey: 'target.corkscrew.desc',
    basePoints: 95,
    hp: 1,
    radius: 38,
    innerRadius: 13,
    sizeMin: 84,
    sizeMax: 112,
    speedMin: 230,
    speedMax: 390,
    depthMin: 0.3,
    depthMax: 0.8,
    paths: ['spiral', 'sine'],
    spawnWeight: 14,
    flapMs: 160,
    palette: { body: '#2f6f68', wing: '#204e4a', belly: '#c8e6d2', beak: '#f2c14e', eye: '#122022', accent: '#7fc4a8' },
    sound: 'whoosh',
    hitSound: 'hit',
    reactionKey: 'hint.combo',
  },
  armor: {
    kind: 'armor',
    nameKey: 'target.armor',
    descKey: 'target.armor.desc',
    basePoints: 170,
    hp: 3,
    radius: 56,
    innerRadius: 19,
    sizeMin: 118,
    sizeMax: 150,
    speedMin: 130,
    speedMax: 230,
    depthMin: 0.4,
    depthMax: 0.9,
    paths: ['linear', 'hover', 'dive'],
    spawnWeight: 11,
    flapMs: 260,
    palette: { body: '#5b5148', wing: '#3d3530', belly: '#9a8b73', beak: '#d4a44a', eye: '#e8d8b0', accent: '#a8b0b8' },
    sound: 'whoosh',
    hitSound: 'hitArmor',
    special: 'armor',
    reactionKey: 'hint.boss',
  },
  golden: {
    kind: 'golden',
    nameKey: 'target.golden',
    descKey: 'target.golden.desc',
    basePoints: 480,
    hp: 1,
    radius: 42,
    innerRadius: 14,
    sizeMin: 96,
    sizeMax: 128,
    speedMin: 330,
    speedMax: 520,
    depthMin: 0.45,
    depthMax: 0.95,
    paths: ['bezier', 'sine', 'dive'],
    spawnWeight: 3,
    flapMs: 130,
    palette: { body: '#f2b53a', wing: '#c98a24', belly: '#fff0c2', beak: '#ffe9a0', eye: '#4a2c08', accent: '#ffe9a0' },
    sound: 'rare',
    hitSound: 'hitGolden',
    special: 'golden',
    reactionKey: 'hint.perfect',
  },
  mist: {
    kind: 'mist',
    nameKey: 'target.mist',
    descKey: 'target.mist.desc',
    basePoints: 130,
    hp: 1,
    radius: 44,
    innerRadius: 15,
    sizeMin: 92,
    sizeMax: 126,
    speedMin: 180,
    speedMax: 320,
    depthMin: 0.25,
    depthMax: 0.7,
    paths: ['sine', 'hover', 'bezier'],
    spawnWeight: 9,
    flapMs: 300,
    palette: { body: '#c8d4dd', wing: '#aab8c4', belly: '#eef4f8', beak: '#c9bca4', eye: '#6a7684', accent: '#e8f2f8' },
    sound: 'whoosh',
    hitSound: 'hit',
    special: 'mist',
    reactionKey: 'hint.combo',
  },
  deceiver: {
    kind: 'deceiver',
    nameKey: 'target.deceiver',
    descKey: 'target.deceiver.desc',
    basePoints: 0,
    hp: 1,
    radius: 40,
    innerRadius: 13,
    sizeMin: 92,
    sizeMax: 120,
    speedMin: 260,
    speedMax: 430,
    depthMin: 0.4,
    depthMax: 0.9,
    paths: ['bezier', 'zigzag', 'flee'],
    spawnWeight: 6,
    flapMs: 150,
    palette: { body: '#d8b25a', wing: '#b08a3a', belly: '#f0e2b0', beak: '#8a6a2a', eye: '#241a10', accent: '#f6e8c0' },
    sound: 'whoosh',
    hitSound: 'hit',
    special: 'deceiver',
    reactionKey: 'hint.miss',
  },
  swarm: {
    kind: 'swarm',
    nameKey: 'target.swarm',
    descKey: 'target.swarm.desc',
    basePoints: 65,
    hp: 1,
    radius: 26,
    innerRadius: 8,
    sizeMin: 58,
    sizeMax: 78,
    speedMin: 380,
    speedMax: 620,
    depthMin: 0.45,
    depthMax: 0.95,
    paths: ['formation', 'zigzag', 'sine'],
    spawnWeight: 10,
    flapMs: 95,
    palette: { body: '#7a8a3c', wing: '#5c6a2c', belly: '#e8e0a0', beak: '#d8b04a', eye: '#20240c', accent: '#a8b84c' },
    sound: 'whoosh',
    hitSound: 'hit',
    special: 'swarm',
    groupSize: 5,
    reactionKey: 'hint.swarm',
  },
  diver: {
    kind: 'diver',
    nameKey: 'target.diver',
    descKey: 'target.diver.desc',
    basePoints: 100,
    hp: 1,
    radius: 42,
    innerRadius: 14,
    sizeMin: 88,
    sizeMax: 160,
    speedMin: 300,
    speedMax: 560,
    depthMin: 0.2,
    depthMax: 1,
    paths: ['depth', 'bezier', 'dive'],
    spawnWeight: 12,
    flapMs: 170,
    palette: { body: '#cfd6d2', wing: '#9fb0ae', belly: '#f4f0e4', beak: '#e8b04a', eye: '#2a3030', accent: '#7fc4c8' },
    sound: 'whoosh',
    hitSound: 'hit',
    special: 'depth',
    reactionKey: 'hint.longshot',
  },
  storm: {
    kind: 'storm',
    nameKey: 'target.storm',
    descKey: 'target.storm.desc',
    basePoints: 220,
    hp: 1,
    radius: 48,
    innerRadius: 16,
    sizeMin: 110,
    sizeMax: 140,
    speedMin: 420,
    speedMax: 720,
    depthMin: 0.4,
    depthMax: 0.95,
    paths: ['sine', 'zigzag', 'linear'],
    spawnWeight: 0,
    flapMs: 120,
    palette: { body: '#41485a', wing: '#2a3040', belly: '#7a8498', beak: '#f0c040', eye: '#f8f0a0', accent: '#9fb4ff' },
    sound: 'thunder',
    hitSound: 'hit',
    special: 'storm',
    eventOnly: ['thunder'],
    maps: ['sturmklippen'],
    reactionKey: 'hint.combo',
  },
};

export const TARGET_ORDER: TargetKind[] = [
  'flatterer',
  'swift',
  'corkscrew',
  'armor',
  'golden',
  'mist',
  'deceiver',
  'swarm',
  'diver',
  'storm',
];

export function targetSpec(kind: TargetKind): TargetSpec {
  return TARGETS[kind];
}

export type BossKind = 'ironbeak' | 'whirlwing' | 'nightveil';

export interface BossSpec {
  kind: BossKind;
  nameKey: string;
  descKey: string;
  hp: number;
  radius: number;
  innerRadius: number;
  basePoints: number;
  speed: number;
  size: number;
  phases: number;
  palette: TargetPalette;
  reward: number;
  map: MapId | 'any';
}

export const BOSSES: Record<BossKind, BossSpec> = {
  ironbeak: {
    kind: 'ironbeak',
    nameKey: 'boss.ironbeak',
    descKey: 'boss.ironbeak.desc',
    hp: 18,
    radius: 128,
    innerRadius: 44,
    basePoints: 650,
    speed: 150,
    size: 300,
    phases: 2,
    palette: { body: '#4a4640', wing: '#33302c', belly: '#8a8274', beak: '#c8a04a', eye: '#f0e0b0', accent: '#a8b8c0' },
    reward: 5200,
    map: 'any',
  },
  whirlwing: {
    kind: 'whirlwing',
    nameKey: 'boss.whirlwing',
    descKey: 'boss.whirlwing.desc',
    hp: 14,
    radius: 106,
    innerRadius: 36,
    basePoints: 560,
    speed: 480,
    size: 260,
    phases: 3,
    palette: { body: '#3b6f8a', wing: '#2a4f66', belly: '#c8e8f0', beak: '#ffb24a', eye: '#ffe8a0', accent: '#7fd4ff' },
    reward: 4800,
    map: 'sturmklippen',
  },
  nightveil: {
    kind: 'nightveil',
    nameKey: 'boss.nightveil',
    descKey: 'boss.nightveil.desc',
    hp: 16,
    radius: 118,
    innerRadius: 40,
    basePoints: 600,
    speed: 300,
    size: 280,
    phases: 3,
    palette: { body: '#2a2444', wing: '#1a1630', belly: '#6a5c94', beak: '#c8b8ff', eye: '#b58cff', accent: '#b58cff' },
    reward: 5000,
    map: 'mondbruch',
  },
};
