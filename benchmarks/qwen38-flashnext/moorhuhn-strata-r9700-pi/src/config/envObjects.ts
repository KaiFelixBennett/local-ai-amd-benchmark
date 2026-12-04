/** Interactive scenery: shot-reactive props, hidden secrets and chain reactions. */

import type { TargetKindId } from '../core/types';

export type EnvArtKind =
  | 'windmill'
  | 'lantern'
  | 'cans'
  | 'sign'
  | 'bell'
  | 'bucket'
  | 'mushrooms'
  | 'water'
  | 'wagon'
  | 'treehollow'
  | 'reeds'
  | 'scarecrow'
  | 'pumpkins'
  | 'fireflies'
  | 'ghostlights'
  | 'glowplants'
  | 'stones'
  | 'lighthouse'
  | 'weathervane'
  | 'crate'
  | 'buoy'
  | 'rope'
  | 'kelp';

export type EnvReaction =
  | 'spinup'
  | 'swing'
  | 'fall'
  | 'shatter'
  | 'splash'
  | 'puff'
  | 'ring'
  | 'flash'
  | 'glowburst'
  | 'wobble'
  | 'pop';

export type EnvReward = 'points' | 'time' | 'multiplier' | 'slowmo' | 'chain' | 'secret' | 'spawn';

export interface EnvObjectDef {
  id: string;
  nameKey: string;
  blurbKey: string;
  art: EnvArtKind;
  /** art sheet size in logical pixels */
  size: [number, number];
  hitRadius: number;
  points: number;
  reaction: EnvReaction;
  reward: EnvReward;
  rewardValue?: number;
  spawns?: { kind: TargetKindId; count: number }[];
  chain?: string;
  sound: string;
  animate?: 'rotor' | 'swing' | 'flicker' | 'bubble' | 'sway' | 'pulse' | 'drift';
  maxTriggers: number;
  resetMs: number;
  /** scenery that must be discovered (counts for the "found all secrets" achievement) */
  secret?: boolean;
  /** hidden props only become visible when provoked */
  hidden?: boolean;
  humorKey?: string;
}

export const ENV_OBJECTS: Record<string, EnvObjectDef> = {
  windmill: {
    id: 'windmill',
    nameKey: 'env.windmill',
    blurbKey: 'env.windmill.blurb',
    art: 'windmill',
    size: [260, 340],
    hitRadius: 92,
    points: 180,
    reaction: 'spinup',
    reward: 'chain',
    chain: 'chain.windmillgust',
    sound: 'wood',
    animate: 'rotor',
    maxTriggers: 3,
    resetMs: 4200,
    humorKey: 'env.windmill.humor',
  },
  lantern: {
    id: 'lantern',
    nameKey: 'env.lantern',
    blurbKey: 'env.lantern.blurb',
    art: 'lantern',
    size: [90, 150],
    hitRadius: 40,
    points: 140,
    reaction: 'flash',
    reward: 'spawn',
    spawns: [{ kind: 'nebelfluesterer', count: 1 }],
    sound: 'glass',
    animate: 'flicker',
    maxTriggers: 2,
    resetMs: 6000,
    secret: true,
    humorKey: 'env.lantern.humor',
  },
  cans: {
    id: 'cans',
    nameKey: 'env.cans',
    blurbKey: 'env.cans.blurb',
    art: 'cans',
    size: [170, 90],
    hitRadius: 46,
    points: 120,
    reaction: 'fall',
    reward: 'chain',
    chain: 'chain.cansdomino',
    sound: 'metal',
    maxTriggers: 3,
    resetMs: 5200,
    humorKey: 'env.cans.humor',
  },
  sign: {
    id: 'sign',
    nameKey: 'env.sign',
    blurbKey: 'env.sign.blurb',
    art: 'sign',
    size: [150, 120],
    hitRadius: 52,
    points: 100,
    reaction: 'wobble',
    reward: 'points',
    sound: 'wood',
    maxTriggers: 4,
    resetMs: 2200,
    humorKey: 'env.sign.humor',
  },
  bell: {
    id: 'bell',
    nameKey: 'env.bell',
    blurbKey: 'env.bell.blurb',
    art: 'bell',
    size: [110, 140],
    hitRadius: 46,
    points: 220,
    reaction: 'ring',
    reward: 'multiplier',
    rewardValue: 1.5,
    sound: 'bell',
    animate: 'swing',
    maxTriggers: 2,
    resetMs: 9000,
    humorKey: 'env.bell.humor',
  },
  bucket: {
    id: 'bucket',
    nameKey: 'env.bucket',
    blurbKey: 'env.bucket.blurb',
    art: 'bucket',
    size: [100, 150],
    hitRadius: 42,
    points: 160,
    reaction: 'fall',
    reward: 'chain',
    chain: 'chain.bucketbell',
    sound: 'metal',
    animate: 'swing',
    maxTriggers: 2,
    resetMs: 8000,
  },
  mushrooms: {
    id: 'mushrooms',
    nameKey: 'env.mushrooms',
    blurbKey: 'env.mushrooms.blurb',
    art: 'mushrooms',
    size: [150, 90],
    hitRadius: 44,
    points: 90,
    reaction: 'puff',
    reward: 'spawn',
    spawns: [{ kind: 'gluehwuermchen', count: 3 }],
    sound: 'spore',
    maxTriggers: 4,
    resetMs: 3600,
    humorKey: 'env.mushrooms.humor',
  },
  water: {
    id: 'water',
    nameKey: 'env.water',
    blurbKey: 'env.water.blurb',
    art: 'water',
    size: [320, 140],
    hitRadius: 96,
    points: 80,
    reaction: 'splash',
    reward: 'spawn',
    spawns: [{ kind: 'froschkonzert', count: 2 }],
    sound: 'splash',
    maxTriggers: 6,
    resetMs: 1800,
    humorKey: 'env.water.humor',
  },
  wagon: {
    id: 'wagon',
    nameKey: 'env.wagon',
    blurbKey: 'env.wagon.blurb',
    art: 'wagon',
    size: [260, 170],
    hitRadius: 84,
    points: 200,
    reaction: 'wobble',
    reward: 'chain',
    chain: 'chain.wagonload',
    sound: 'wood',
    maxTriggers: 2,
    resetMs: 7000,
    secret: true,
  },
  treehollow: {
    id: 'treehollow',
    nameKey: 'env.treehollow',
    blurbKey: 'env.treehollow.blurb',
    art: 'treehollow',
    size: [180, 260],
    hitRadius: 60,
    points: 150,
    reaction: 'puff',
    reward: 'spawn',
    spawns: [{ kind: 'goldschnabel', count: 1 }],
    sound: 'wood',
    maxTriggers: 1,
    resetMs: 20000,
    secret: true,
    humorKey: 'env.treehollow.humor',
  },
  reeds: {
    id: 'reeds',
    nameKey: 'env.reeds',
    blurbKey: 'env.reeds.blurb',
    art: 'reeds',
    size: [200, 220],
    hitRadius: 72,
    points: 70,
    reaction: 'wobble',
    reward: 'spawn',
    spawns: [{ kind: 'schwarm', count: 4 }],
    sound: 'reed',
    animate: 'sway',
    maxTriggers: 4,
    resetMs: 3000,
  },
  scarecrow: {
    id: 'scarecrow',
    nameKey: 'env.scarecrow',
    blurbKey: 'env.scarecrow.blurb',
    art: 'scarecrow',
    size: [180, 260],
    hitRadius: 64,
    points: 210,
    reaction: 'swing',
    reward: 'chain',
    chain: 'chain.scarecrowspin',
    sound: 'wood',
    animate: 'sway',
    maxTriggers: 2,
    resetMs: 9000,
    humorKey: 'env.scarecrow.humor',
  },
  pumpkins: {
    id: 'pumpkins',
    nameKey: 'env.pumpkins',
    blurbKey: 'env.pumpkins.blurb',
    art: 'pumpkins',
    size: [210, 130],
    hitRadius: 62,
    points: 130,
    reaction: 'shatter',
    reward: 'points',
    rewardValue: 2,
    sound: 'squash',
    maxTriggers: 3,
    resetMs: 4200,
    humorKey: 'env.pumpkins.humor',
  },
  fireflies: {
    id: 'fireflies',
    nameKey: 'env.fireflies',
    blurbKey: 'env.fireflies.blurb',
    art: 'fireflies',
    size: [180, 160],
    hitRadius: 70,
    points: 110,
    reaction: 'glowburst',
    reward: 'spawn',
    spawns: [{ kind: 'gluehwuermchen', count: 5 }],
    sound: 'chime',
    animate: 'drift',
    maxTriggers: 3,
    resetMs: 5000,
    secret: true,
  },
  ghostlights: {
    id: 'ghostlights',
    nameKey: 'env.ghostlights',
    blurbKey: 'env.ghostlights.blurb',
    art: 'ghostlights',
    size: [200, 180],
    hitRadius: 74,
    points: 260,
    reaction: 'glowburst',
    reward: 'chain',
    chain: 'chain.ghostlantern',
    sound: 'spirit',
    animate: 'drift',
    maxTriggers: 2,
    resetMs: 9000,
    secret: true,
    humorKey: 'env.ghostlights.humor',
  },
  glowplants: {
    id: 'glowplants',
    nameKey: 'env.glowplants',
    blurbKey: 'env.glowplants.blurb',
    art: 'glowplants',
    size: [190, 150],
    hitRadius: 66,
    points: 150,
    reaction: 'glowburst',
    reward: 'slowmo',
    rewardValue: 2.5,
    sound: 'chime',
    animate: 'pulse',
    maxTriggers: 2,
    resetMs: 8000,
    secret: true,
  },
  stones: {
    id: 'stones',
    nameKey: 'env.stones',
    blurbKey: 'env.stones.blurb',
    art: 'stones',
    size: [220, 140],
    hitRadius: 68,
    points: 90,
    reaction: 'wobble',
    reward: 'time',
    rewardValue: 2,
    sound: 'stone',
    maxTriggers: 3,
    resetMs: 6000,
    humorKey: 'env.stones.humor',
  },
  lighthouse: {
    id: 'lighthouse',
    nameKey: 'env.lighthouse',
    blurbKey: 'env.lighthouse.blurb',
    art: 'lighthouse',
    size: [220, 420],
    hitRadius: 96,
    points: 240,
    reaction: 'flash',
    reward: 'chain',
    chain: 'chain.lighthousebeam',
    sound: 'stone',
    maxTriggers: 2,
    resetMs: 11000,
    secret: true,
  },
  weathervane: {
    id: 'weathervane',
    nameKey: 'env.weathervane',
    blurbKey: 'env.weathervane.blurb',
    art: 'weathervane',
    size: [140, 170],
    hitRadius: 52,
    points: 160,
    reaction: 'spinup',
    reward: 'multiplier',
    rewardValue: 1.3,
    sound: 'metal',
    animate: 'rotor',
    maxTriggers: 3,
    resetMs: 4200,
  },
  crate: {
    id: 'crate',
    nameKey: 'env.crate',
    blurbKey: 'env.crate.blurb',
    art: 'crate',
    size: [160, 150],
    hitRadius: 60,
    points: 120,
    reaction: 'shatter',
    reward: 'spawn',
    spawns: [{ kind: 'schnellfeder', count: 3 }],
    sound: 'wood',
    maxTriggers: 3,
    resetMs: 4200,
  },
  buoy: {
    id: 'buoy',
    nameKey: 'env.buoy',
    blurbKey: 'env.buoy.blurb',
    art: 'buoy',
    size: [140, 160],
    hitRadius: 58,
    points: 130,
    reaction: 'splash',
    reward: 'time',
    rewardValue: 3,
    sound: 'splash',
    animate: 'swing',
    maxTriggers: 3,
    resetMs: 5200,
  },
  rope: {
    id: 'rope',
    nameKey: 'env.rope',
    blurbKey: 'env.rope.blurb',
    art: 'rope',
    size: [200, 90],
    hitRadius: 46,
    points: 100,
    reaction: 'fall',
    reward: 'chain',
    chain: 'chain.ropecrate',
    sound: 'rope',
    maxTriggers: 2,
    resetMs: 8000,
  },
  kelp: {
    id: 'kelp',
    nameKey: 'env.kelp',
    blurbKey: 'env.kelp.blurb',
    art: 'kelp',
    size: [200, 200],
    hitRadius: 70,
    points: 80,
    reaction: 'wobble',
    reward: 'spawn',
    spawns: [{ kind: 'sturmvogel', count: 2 }],
    sound: 'splash',
    animate: 'sway',
    maxTriggers: 4,
    resetMs: 3000,
  },
};

/** chain reactions: ordered, timed steps producing a spectacular payoff */
export type ChainAction =
  | 'hitEnv'
  | 'spawn'
  | 'particles'
  | 'score'
  | 'multiplier'
  | 'slowmo'
  | 'announce'
  | 'sfx'
  | 'time'
  | 'screenFx';

export interface ChainStep {
  atMs: number;
  action: ChainAction;
  envId?: string;
  kind?: TargetKindId;
  count?: number;
  amount?: number;
  textKey?: string;
  color?: string;
  formation?: boolean;
}

export interface ChainDef {
  id: string;
  nameKey: string;
  blurbKey: string;
  minStations: number;
  steps: ChainStep[];
  reward: { points: number; multiplier?: number; timeSec?: number };
  secret?: boolean;
  icon: string;
}

export const CHAINS: Record<string, ChainDef> = {
  'chain.bucketbell': {
    id: 'chain.bucketbell',
    nameKey: 'chain.bucketbell',
    blurbKey: 'chain.bucketbell.blurb',
    minStations: 5,
    icon: '🔔',
    steps: [
      { atMs: 0, action: 'hitEnv', envId: 'bucket' },
      { atMs: 420, action: 'sfx', textKey: 'sfx.bell' },
      { atMs: 520, action: 'hitEnv', envId: 'bell' },
      { atMs: 900, action: 'particles', color: '#ffe27a', count: 24 },
      { atMs: 1000, action: 'spawn', kind: 'goldschnabel', count: 1 },
      { atMs: 1050, action: 'announce', textKey: 'chain.bucketbell.reveal' },
      { atMs: 1200, action: 'score', amount: 400 },
    ],
    reward: { points: 900, multiplier: 1.6 },
  },
  'chain.cansdomino': {
    id: 'chain.cansdomino',
    nameKey: 'chain.cansdomino',
    blurbKey: 'chain.cansdomino.blurb',
    minStations: 5,
    icon: '🥫',
    steps: [
      { atMs: 0, action: 'hitEnv', envId: 'cans' },
      { atMs: 320, action: 'hitEnv', envId: 'sign' },
      { atMs: 640, action: 'hitEnv', envId: 'mushrooms' },
      { atMs: 900, action: 'particles', color: '#c8a0ff', count: 20 },
      { atMs: 1000, action: 'spawn', kind: 'korkenzieher', count: 3 },
      { atMs: 1150, action: 'announce', textKey: 'chain.cansdomino.reveal' },
      { atMs: 1300, action: 'score', amount: 350 },
    ],
    reward: { points: 800, timeSec: 2 },
  },
  'chain.windmillgust': {
    id: 'chain.windmillgust',
    nameKey: 'chain.windmillgust',
    blurbKey: 'chain.windmillgust.blurb',
    minStations: 5,
    icon: '🌀',
    steps: [
      { atMs: 0, action: 'hitEnv', envId: 'windmill' },
      { atMs: 380, action: 'screenFx', amount: 1 },
      { atMs: 520, action: 'hitEnv', envId: 'reeds' },
      { atMs: 860, action: 'hitEnv', envId: 'water' },
      { atMs: 1000, action: 'particles', color: '#cfe8f5', count: 30 },
      { atMs: 1150, action: 'spawn', kind: 'schwarm', count: 6, formation: true },
      { atMs: 1300, action: 'announce', textKey: 'chain.windmillgust.reveal' },
      { atMs: 1450, action: 'multiplier', amount: 1.4 },
    ],
    reward: { points: 1000 },
  },
  'chain.wagonload': {
    id: 'chain.wagonload',
    nameKey: 'chain.wagonload',
    blurbKey: 'chain.wagonload.blurb',
    minStations: 4,
    icon: '🛒',
    secret: true,
    steps: [
      { atMs: 0, action: 'hitEnv', envId: 'wagon' },
      { atMs: 420, action: 'spawn', kind: 'schnellfeder', count: 4 },
      { atMs: 700, action: 'hitEnv', envId: 'cans' },
      { atMs: 980, action: 'particles', color: '#ffd166', count: 22 },
      { atMs: 1100, action: 'score', amount: 500 },
      { atMs: 1250, action: 'announce', textKey: 'chain.wagonload.reveal' },
    ],
    reward: { points: 700, timeSec: 3 },
  },
  'chain.ropecrate': {
    id: 'chain.ropecrate',
    nameKey: 'chain.ropecrate',
    blurbKey: 'chain.ropecrate.blurb',
    minStations: 4,
    icon: '🪢',
    steps: [
      { atMs: 0, action: 'hitEnv', envId: 'rope' },
      { atMs: 420, action: 'hitEnv', envId: 'crate' },
      { atMs: 760, action: 'spawn', kind: 'schnellfeder', count: 4 },
      { atMs: 1000, action: 'hitEnv', envId: 'cans' },
      { atMs: 1200, action: 'score', amount: 420 },
      { atMs: 1350, action: 'announce', textKey: 'chain.ropecrate.reveal' },
    ],
    reward: { points: 850 },
  },
  'chain.lighthousebeam': {
    id: 'chain.lighthousebeam',
    nameKey: 'chain.lighthousebeam',
    blurbKey: 'chain.lighthousebeam.blurb',
    minStations: 5,
    icon: '🔦',
    secret: true,
    steps: [
      { atMs: 0, action: 'hitEnv', envId: 'lighthouse' },
      { atMs: 500, action: 'screenFx', amount: 2 },
      { atMs: 700, action: 'hitEnv', envId: 'weathervane' },
      { atMs: 1000, action: 'hitEnv', envId: 'buoy' },
      { atMs: 1300, action: 'spawn', kind: 'sturmvogel', count: 5 },
      { atMs: 1500, action: 'announce', textKey: 'chain.lighthousebeam.reveal' },
      { atMs: 1700, action: 'multiplier', amount: 1.8 },
    ],
    reward: { points: 1200, timeSec: 3 },
  },
  'chain.ghostlantern': {
    id: 'chain.ghostlantern',
    nameKey: 'chain.ghostlantern',
    blurbKey: 'chain.ghostlantern.blurb',
    minStations: 5,
    icon: '👻',
    secret: true,
    steps: [
      { atMs: 0, action: 'hitEnv', envId: 'ghostlights' },
      { atMs: 420, action: 'hitEnv', envId: 'lantern' },
      { atMs: 780, action: 'hitEnv', envId: 'treehollow' },
      { atMs: 1100, action: 'hitEnv', envId: 'glowplants' },
      { atMs: 1350, action: 'particles', color: '#d8ffb0', count: 34 },
      { atMs: 1500, action: 'announce', textKey: 'chain.ghostlantern.reveal' },
      { atMs: 1700, action: 'score', amount: 800 },
      { atMs: 1800, action: 'slowmo', amount: 2.5 },
    ],
    reward: { points: 1500, multiplier: 2 },
  },
  'chain.scarecrowspin': {
    id: 'chain.scarecrowspin',
    nameKey: 'chain.scarecrowspin',
    blurbKey: 'chain.scarecrowspin.blurb',
    minStations: 4,
    icon: '🎃',
    steps: [
      { atMs: 0, action: 'hitEnv', envId: 'scarecrow' },
      { atMs: 460, action: 'hitEnv', envId: 'pumpkins' },
      { atMs: 820, action: 'spawn', kind: 'schwarm', count: 6, formation: true },
      { atMs: 1050, action: 'particles', color: '#ff9a5c', count: 26 },
      { atMs: 1200, action: 'score', amount: 460 },
      { atMs: 1350, action: 'announce', textKey: 'chain.scarecrowspin.reveal' },
    ],
    reward: { points: 900, timeSec: 2 },
  },
};

export function getEnvDef(id: string): EnvObjectDef | undefined {
  return ENV_OBJECTS[id];
}

export function getChainDef(id: string): ChainDef | undefined {
  return CHAINS[id];
}

export const ALL_CHAIN_IDS = Object.keys(CHAINS);
export const SECRET_ENV_IDS = Object.values(ENV_OBJECTS)
  .filter((e) => e.secret)
  .map((e) => e.id);
