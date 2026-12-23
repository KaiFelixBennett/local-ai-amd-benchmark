/** Map (scene) definitions: palettes, parallax plan, props, events, chains. */
import type { MapId, SpeciesId } from '../core/types';

export interface PropDef {
  id: string;
  kind: string;
  x: number;
  y: number;
  scale: number;
  hitRadius: number;
  /** hidden props are invisible until revealed */
  hidden?: boolean;
  /** prop gives bonus points when shot */
  score?: number;
  /** chain this prop belongs to (station order handled by chains.ts) */
  chain?: string;
  /** effect when shot */
  effect?:
    | 'wobble'
    | 'break'
    | 'ring'
    | 'splash'
    | 'spore'
    | 'light'
    | 'clatter'
    | 'startle'
    | 'reveal'
    | 'timeBonus'
    | 'multBoost'
    | 'slowmo'
    | 'confetti'
    | 'humor';
  humorKey?: string;
  /** seconds until prop resets after being shot */
  resetMs?: number;
  /** label shown in the codex */
  nameKey: string;
}

export interface MapEventDef {
  id: string;
  announceKey: string;
  durationMs: number;
  /** earliest start (ms into round) */
  earliestMs: number;
  weight: number;
  /** visual + mechanic modifiers */
  fog?: number;
  wind?: number;
  rain?: number;
  darkness?: number;
  lightning?: boolean;
  spawnBonus?: Partial<Record<SpeciesId, number>>;
  slowmo?: boolean;
  goldenSwarm?: boolean;
  scoreMult?: number;
  balloons?: boolean;
  frogs?: boolean;
  fireflies?: boolean;
  massStart?: boolean;
  colorTint?: string;
}

export interface ChainStation {
  propId: string;
  /** next station prop ids (first match wins) */
  leadsTo: string[];
  /** delay after trigger until the next station activates visually */
  delayMs: number;
  labelKey: string;
}

export interface ChainDef {
  id: string;
  nameKey: string;
  stations: ChainStation[];
  rewardScore: number;
  rewardEffect: 'goldenSwarm' | 'timeSlow' | 'bonusTime' | 'multBoost' | 'confetti' | 'secret';
  secret?: boolean;
}

export interface MapConfig {
  id: MapId;
  nameKey: string;
  descKey: string;
  unlockLevel: number;
  accent: string;
  sky: { top: string; mid: string; bottom: string; sun: string; sunGlow: string };
  fogColor: string;
  fogAmount: number;
  ambientKey: 'moorDusk' | 'cliffStorm' | 'moonNight';
  exclusiveSpecies: SpeciesId[];
  specialEventId: string;
  props: PropDef[];
  chains: ChainDef[];
  /** ambient creature sounds */
  critters: Array<'birds' | 'frogs' | 'insects' | 'gulls' | 'owls'>;
}

export const MAPS: Record<MapId, MapConfig> = {
  moor: {
    id: 'moor',
    nameKey: 'map.moor.name',
    descKey: 'map.moor.desc',
    unlockLevel: 0,
    accent: '#f2a541',
    sky: { top: '#2c1e3e', mid: '#8a4a52', bottom: '#e8935a', sun: '#ffd9a0', sunGlow: '#ff9e5e' },
    fogColor: '#e8c9a8',
    fogAmount: 0.55,
    ambientKey: 'moorDusk',
    exclusiveSpecies: ['mistwhisper'],
    specialEventId: 'reedMassStart',
    props: [
      {
        id: 'windmill',
        kind: 'windmill',
        x: 170,
        y: 330,
        scale: 1,
        hitRadius: 90,
        score: 60,
        effect: 'wobble',
        nameKey: 'prop.windmill',
      },
      {
        id: 'scarecrow',
        kind: 'scarecrow',
        x: 1058,
        y: 430,
        scale: 1,
        hitRadius: 55,
        score: 40,
        effect: 'startle',
        humorKey: 'humor.scarecrow',
        nameKey: 'prop.scarecrow',
      },
      {
        id: 'canA',
        kind: 'can',
        x: 380,
        y: 596,
        scale: 1,
        hitRadius: 18,
        score: 35,
        effect: 'clatter',
        chain: 'canChain',
        nameKey: 'prop.can',
      },
      {
        id: 'canB',
        kind: 'can',
        x: 420,
        y: 596,
        scale: 1,
        hitRadius: 18,
        score: 35,
        effect: 'clatter',
        chain: 'canChain',
        nameKey: 'prop.can',
      },
      {
        id: 'canC',
        kind: 'can',
        x: 460,
        y: 596,
        scale: 1,
        hitRadius: 18,
        score: 35,
        effect: 'clatter',
        chain: 'canChain',
        nameKey: 'prop.can',
      },
      {
        id: 'rope',
        kind: 'rope',
        x: 806,
        y: 250,
        scale: 1,
        hitRadius: 34,
        score: 25,
        effect: 'break',
        chain: 'bucketBell',
        nameKey: 'prop.rope',
      },
      {
        id: 'bucket',
        kind: 'bucket',
        x: 806,
        y: 300,
        scale: 1,
        hitRadius: 26,
        score: 0,
        effect: 'break',
        chain: 'bucketBell',
        nameKey: 'prop.bucket',
      },
      {
        id: 'bell',
        kind: 'bell',
        x: 866,
        y: 208,
        scale: 1,
        hitRadius: 30,
        score: 80,
        effect: 'ring',
        chain: 'bucketBell',
        nameKey: 'prop.bell',
      },
      {
        id: 'mushroomA',
        kind: 'mushroom',
        x: 120,
        y: 640,
        scale: 1,
        hitRadius: 24,
        score: 30,
        effect: 'spore',
        humorKey: 'humor.mushroom',
        nameKey: 'prop.mushroom',
      },
      {
        id: 'mushroomB',
        kind: 'mushroom',
        x: 160,
        y: 652,
        scale: 0.8,
        hitRadius: 20,
        score: 30,
        effect: 'spore',
        humorKey: 'humor.mushroom',
        nameKey: 'prop.mushroom',
      },
      {
        id: 'lantern',
        kind: 'lantern',
        x: 640,
        y: 210,
        scale: 1,
        hitRadius: 26,
        score: 45,
        effect: 'light',
        nameKey: 'prop.lantern',
      },
      {
        id: 'sign',
        kind: 'sign',
        x: 940,
        y: 610,
        scale: 1,
        hitRadius: 40,
        score: 20,
        effect: 'break',
        humorKey: 'humor.sign',
        nameKey: 'prop.sign',
      },
      {
        id: 'hollow',
        kind: 'hollow',
        x: 262,
        y: 470,
        scale: 1,
        hitRadius: 30,
        score: 0,
        effect: 'reveal',
        chain: 'bottleSecret',
        nameKey: 'prop.hollow',
      },
      {
        id: 'bottle',
        kind: 'bottle',
        x: 262,
        y: 470,
        scale: 0.9,
        hitRadius: 16,
        score: 120,
        effect: 'confetti',
        hidden: true,
        chain: 'bottleSecret',
        nameKey: 'prop.bottle',
      },
      {
        id: 'wagon',
        kind: 'wagon',
        x: 560,
        y: 560,
        scale: 1,
        hitRadius: 80,
        score: 25,
        effect: 'wobble',
        humorKey: 'humor.wagon',
        nameKey: 'prop.wagon',
      },
      {
        id: 'weathervane',
        kind: 'weathervane',
        x: 1180,
        y: 260,
        scale: 1,
        hitRadius: 34,
        score: 50,
        effect: 'wobble',
        nameKey: 'prop.weathervane',
      },
      {
        id: 'puddle',
        kind: 'puddle',
        x: 700,
        y: 660,
        scale: 1.4,
        hitRadius: 70,
        score: 15,
        effect: 'splash',
        nameKey: 'prop.puddle',
      },
    ],
    chains: [
      {
        id: 'bucketBell',
        nameKey: 'chain.bucketBell',
        stations: [
          { propId: 'rope', leadsTo: ['bucket'], delayMs: 250, labelKey: 'chain.station.rope' },
          { propId: 'bucket', leadsTo: ['bell'], delayMs: 700, labelKey: 'chain.station.bucket' },
          { propId: 'bell', leadsTo: [], delayMs: 400, labelKey: 'chain.station.bell' },
        ],
        rewardScore: 600,
        rewardEffect: 'goldenSwarm',
      },
      {
        id: 'canChain',
        nameKey: 'chain.canChain',
        stations: [
          { propId: 'canA', leadsTo: ['canB', 'canC'], delayMs: 0, labelKey: 'chain.station.can' },
          { propId: 'canB', leadsTo: ['canC', 'canA'], delayMs: 0, labelKey: 'chain.station.can' },
          { propId: 'canC', leadsTo: ['canA', 'canB'], delayMs: 0, labelKey: 'chain.station.can' },
        ],
        rewardScore: 400,
        rewardEffect: 'confetti',
      },
      {
        id: 'bottleSecret',
        nameKey: 'chain.bottleSecret',
        stations: [
          { propId: 'hollow', leadsTo: ['bottle'], delayMs: 500, labelKey: 'chain.station.hollow' },
          { propId: 'bottle', leadsTo: [], delayMs: 0, labelKey: 'chain.station.bottle' },
        ],
        rewardScore: 300,
        rewardEffect: 'secret',
        secret: true,
      },
    ],
    critters: ['birds', 'frogs', 'insects'],
  },
  cliffs: {
    id: 'cliffs',
    nameKey: 'map.cliffs.name',
    descKey: 'map.cliffs.desc',
    unlockLevel: 3,
    accent: '#6fb7e8',
    sky: { top: '#1e2a3a', mid: '#41586e', bottom: '#7d95a8', sun: '#dfe9f2', sunGlow: '#a8c4d9' },
    fogColor: '#b9c9d6',
    fogAmount: 0.3,
    ambientKey: 'cliffStorm',
    exclusiveSpecies: ['stormwing'],
    specialEventId: 'rainFront',
    props: [
      {
        id: 'lighthouse',
        kind: 'lighthouse',
        x: 1130,
        y: 300,
        scale: 1,
        hitRadius: 80,
        score: 70,
        effect: 'light',
        nameKey: 'prop.lighthouse',
      },
      {
        id: 'gullDecoy',
        kind: 'gullDecoy',
        x: 300,
        y: 250,
        scale: 1,
        hitRadius: 30,
        score: 30,
        effect: 'startle',
        humorKey: 'humor.gull',
        nameKey: 'prop.gullDecoy',
      },
      {
        id: 'shipBell',
        kind: 'shipBell',
        x: 150,
        y: 420,
        scale: 1,
        hitRadius: 26,
        score: 90,
        effect: 'ring',
        chain: 'bellStorm',
        nameKey: 'prop.shipBell',
      },
      {
        id: 'stormRope',
        kind: 'rope',
        x: 520,
        y: 210,
        scale: 1,
        hitRadius: 34,
        score: 25,
        effect: 'break',
        chain: 'bellStorm',
        nameKey: 'prop.rope',
      },
      {
        id: 'stormBucket',
        kind: 'bucket',
        x: 520,
        y: 262,
        scale: 1,
        hitRadius: 26,
        score: 0,
        effect: 'break',
        chain: 'bellStorm',
        nameKey: 'prop.bucket',
      },
      {
        id: 'barrelA',
        kind: 'barrel',
        x: 880,
        y: 600,
        scale: 1,
        hitRadius: 30,
        score: 40,
        effect: 'break',
        humorKey: 'humor.barrel',
        nameKey: 'prop.barrel',
      },
      {
        id: 'barrelB',
        kind: 'barrel',
        x: 930,
        y: 606,
        scale: 0.9,
        hitRadius: 28,
        score: 40,
        effect: 'break',
        chain: 'barrelRun',
        nameKey: 'prop.barrel',
      },
      {
        id: 'barrelC',
        kind: 'barrel',
        x: 978,
        y: 600,
        scale: 1,
        hitRadius: 30,
        score: 40,
        effect: 'break',
        chain: 'barrelRun',
        nameKey: 'prop.barrel',
      },
      {
        id: 'crate',
        kind: 'crate',
        x: 700,
        y: 610,
        scale: 1,
        hitRadius: 34,
        score: 30,
        effect: 'break',
        nameKey: 'prop.crate',
      },
      {
        id: 'flagpole',
        kind: 'weathervane',
        x: 420,
        y: 300,
        scale: 1.2,
        hitRadius: 36,
        score: 50,
        effect: 'wobble',
        nameKey: 'prop.flagpole',
      },
      {
        id: 'wavesplash',
        kind: 'puddle',
        x: 640,
        y: 680,
        scale: 2,
        hitRadius: 90,
        score: 15,
        effect: 'splash',
        nameKey: 'prop.waves',
      },
      {
        id: 'driftBottle',
        kind: 'bottle',
        x: 1010,
        y: 640,
        scale: 0.9,
        hitRadius: 16,
        score: 120,
        effect: 'confetti',
        hidden: true,
        chain: 'cliffBottle',
        nameKey: 'prop.bottle',
      },
      {
        id: 'nestEgg',
        kind: 'nest',
        x: 240,
        y: 560,
        scale: 1,
        hitRadius: 26,
        score: 60,
        effect: 'humor',
        humorKey: 'humor.nest',
        nameKey: 'prop.nest',
      },
    ],
    chains: [
      {
        id: 'bellStorm',
        nameKey: 'chain.bellStorm',
        stations: [
          {
            propId: 'stormRope',
            leadsTo: ['stormBucket'],
            delayMs: 200,
            labelKey: 'chain.station.rope',
          },
          {
            propId: 'stormBucket',
            leadsTo: ['shipBell'],
            delayMs: 650,
            labelKey: 'chain.station.bucket',
          },
          { propId: 'shipBell', leadsTo: [], delayMs: 300, labelKey: 'chain.station.bell' },
        ],
        rewardScore: 700,
        rewardEffect: 'multBoost',
      },
      {
        id: 'barrelRun',
        nameKey: 'chain.barrelRun',
        stations: [
          {
            propId: 'barrelB',
            leadsTo: ['barrelA', 'barrelC'],
            delayMs: 0,
            labelKey: 'chain.station.barrel',
          },
          {
            propId: 'barrelC',
            leadsTo: ['barrelA', 'barrelB'],
            delayMs: 0,
            labelKey: 'chain.station.barrel',
          },
          { propId: 'barrelA', leadsTo: [], delayMs: 0, labelKey: 'chain.station.barrel' },
        ],
        rewardScore: 450,
        rewardEffect: 'bonusTime',
      },
      {
        id: 'cliffBottle',
        nameKey: 'chain.cliffBottle',
        stations: [
          { propId: 'driftBottle', leadsTo: [], delayMs: 0, labelKey: 'chain.station.bottle' },
        ],
        rewardScore: 300,
        rewardEffect: 'secret',
        secret: true,
      },
    ],
    critters: ['gulls', 'birds'],
  },
  moon: {
    id: 'moon',
    nameKey: 'map.moon.name',
    descKey: 'map.moon.desc',
    unlockLevel: 7,
    accent: '#8fe3ff',
    sky: { top: '#0a0e24', mid: '#1c2145', bottom: '#33305e', sun: '#f2f0d8', sunGlow: '#b8c9f0' },
    fogColor: '#7d8fc9',
    fogAmount: 0.4,
    ambientKey: 'moonNight',
    exclusiveSpecies: ['mistwhisper'],
    specialEventId: 'fireflyNight',
    props: [
      {
        id: 'shroomRing1',
        kind: 'glowshroom',
        x: 200,
        y: 630,
        scale: 1,
        hitRadius: 22,
        score: 40,
        effect: 'spore',
        chain: 'glowRing',
        nameKey: 'prop.glowshroom',
      },
      {
        id: 'shroomRing2',
        kind: 'glowshroom',
        x: 260,
        y: 648,
        scale: 1.1,
        hitRadius: 22,
        score: 40,
        effect: 'spore',
        chain: 'glowRing',
        nameKey: 'prop.glowshroom',
      },
      {
        id: 'shroomRing3',
        kind: 'glowshroom',
        x: 320,
        y: 632,
        scale: 0.95,
        hitRadius: 22,
        score: 40,
        effect: 'spore',
        chain: 'glowRing',
        nameKey: 'prop.glowshroom',
      },
      {
        id: 'shroomRing4',
        kind: 'glowshroom',
        x: 380,
        y: 648,
        scale: 1.05,
        hitRadius: 22,
        score: 40,
        effect: 'spore',
        chain: 'glowRing',
        nameKey: 'prop.glowshroom',
      },
      {
        id: 'shroomRing5',
        kind: 'glowshroom',
        x: 440,
        y: 630,
        scale: 0.9,
        hitRadius: 22,
        score: 40,
        effect: 'spore',
        chain: 'glowRing',
        nameKey: 'prop.glowshroom',
      },
      {
        id: 'ghostLantern1',
        kind: 'lantern',
        x: 520,
        y: 240,
        scale: 0.9,
        hitRadius: 24,
        score: 50,
        effect: 'light',
        chain: 'lanternWalk',
        nameKey: 'prop.ghostLantern',
      },
      {
        id: 'ghostLantern2',
        kind: 'lantern',
        x: 640,
        y: 210,
        scale: 0.9,
        hitRadius: 24,
        score: 50,
        effect: 'light',
        chain: 'lanternWalk',
        nameKey: 'prop.ghostLantern',
      },
      {
        id: 'ghostLantern3',
        kind: 'lantern',
        x: 760,
        y: 244,
        scale: 0.9,
        hitRadius: 24,
        score: 50,
        effect: 'light',
        chain: 'lanternWalk',
        nameKey: 'prop.ghostLantern',
      },
      {
        id: 'owlStatue',
        kind: 'owlStatue',
        x: 1080,
        y: 440,
        scale: 1,
        hitRadius: 40,
        score: 60,
        effect: 'startle',
        humorKey: 'humor.owl',
        nameKey: 'prop.owlStatue',
      },
      {
        id: 'crystal',
        kind: 'crystal',
        x: 900,
        y: 600,
        scale: 1,
        hitRadius: 30,
        score: 80,
        effect: 'slowmo',
        nameKey: 'prop.crystal',
      },
      {
        id: 'moonWell',
        kind: 'puddle',
        x: 420,
        y: 668,
        scale: 1.6,
        hitRadius: 70,
        score: 20,
        effect: 'splash',
        nameKey: 'prop.well',
      },
      {
        id: 'batHollow',
        kind: 'hollow',
        x: 140,
        y: 300,
        scale: 1.1,
        hitRadius: 30,
        score: 0,
        effect: 'startle',
        humorKey: 'humor.bat',
        nameKey: 'prop.hollow',
      },
      {
        id: 'moonBottle',
        kind: 'bottle',
        x: 1180,
        y: 620,
        scale: 0.9,
        hitRadius: 16,
        score: 120,
        effect: 'confetti',
        hidden: true,
        chain: 'moonBottle',
        nameKey: 'prop.bottle',
      },
      {
        id: 'gravestone',
        kind: 'sign',
        x: 760,
        y: 590,
        scale: 1.1,
        hitRadius: 36,
        score: 25,
        effect: 'wobble',
        humorKey: 'humor.grave',
        nameKey: 'prop.gravestone',
      },
    ],
    chains: [
      {
        id: 'glowRing',
        nameKey: 'chain.glowRing',
        stations: [
          {
            propId: 'shroomRing1',
            leadsTo: ['shroomRing2'],
            delayMs: 150,
            labelKey: 'chain.station.shroom',
          },
          {
            propId: 'shroomRing2',
            leadsTo: ['shroomRing3'],
            delayMs: 150,
            labelKey: 'chain.station.shroom',
          },
          {
            propId: 'shroomRing3',
            leadsTo: ['shroomRing4'],
            delayMs: 150,
            labelKey: 'chain.station.shroom',
          },
          {
            propId: 'shroomRing4',
            leadsTo: ['shroomRing5'],
            delayMs: 150,
            labelKey: 'chain.station.shroom',
          },
          { propId: 'shroomRing5', leadsTo: [], delayMs: 150, labelKey: 'chain.station.shroom' },
        ],
        rewardScore: 900,
        rewardEffect: 'timeSlow',
      },
      {
        id: 'lanternWalk',
        nameKey: 'chain.lanternWalk',
        stations: [
          {
            propId: 'ghostLantern1',
            leadsTo: ['ghostLantern2'],
            delayMs: 300,
            labelKey: 'chain.station.lantern',
          },
          {
            propId: 'ghostLantern2',
            leadsTo: ['ghostLantern3'],
            delayMs: 300,
            labelKey: 'chain.station.lantern',
          },
          { propId: 'ghostLantern3', leadsTo: [], delayMs: 300, labelKey: 'chain.station.lantern' },
        ],
        rewardScore: 550,
        rewardEffect: 'bonusTime',
      },
      {
        id: 'moonBottle',
        nameKey: 'chain.moonBottle',
        stations: [
          { propId: 'moonBottle', leadsTo: [], delayMs: 0, labelKey: 'chain.station.bottle' },
        ],
        rewardScore: 300,
        rewardEffect: 'secret',
        secret: true,
      },
    ],
    critters: ['owls', 'insects'],
  },
};

export const MAP_LIST: MapConfig[] = Object.values(MAPS);
