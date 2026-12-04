/**
 * Target (bird) definitions — data driven, no behaviour hard coded in the entities.
 */

import type { PathKindId, TargetKindId } from '../core/types';

export interface TargetPalette {
  body: string;
  belly: string;
  wing: string;
  wingTip: string;
  beak: string;
  head?: string;
  accent: string;
  outline: string;
  eye: string;
  glow?: string;
}

export interface TargetHumor {
  /** funny line bubbles / reactions shown on death or hit */
  deaths: string[];
  onHit?: string[];
  onMiss?: string[];
}

export interface TargetDef {
  id: TargetKindId;
  nameKey: string;
  blurbKey: string;
  baseScore: number;
  /** shots required; armour stages = hp - 1 */
  hp: number;
  /** extra visual/behavioural armour information for armoured species */
  armour?: { plates: number; color: string; breakPitch: number };
  hitboxRadius: number;
  /** radius around the target centre that counts as a perfect hit */
  perfectRadiusRatio: number;
  /** spawn weight relative to other kinds (before mode/difficulty modifiers) */
  weight: number;
  maxActive: number;
  speedRange: [number, number];
  scaleRange: [number, number];
  /** seconds a target may live before it escapes (0 = path bounded) */
  lifespan: number;
  pathKinds: PathKindId[];
  /** depth behaviour: 0 = always mid layer, 1 = can swing near<->far */
  depthSwing: number;
  soundSet: 'small' | 'armour' | 'gold' | 'ghost' | 'decoy' | 'swarm' | 'gull' | 'balloon' | 'frog';
  pitchRange: [number, number];
  palette: TargetPalette;
  humor: TargetHumor;
  /** behaviour flags interpreted by Target behaviour code */
  behaviour: {
    fleesOnMiss?: boolean;
    phasesInFog?: boolean;
    decoy?: boolean;
    swarm?: { size: number; bonusKey: string };
    depthNarration?: boolean;
    windSensitive?: number;
    illusion?: boolean;
    triggersEventTargets?: boolean;
  };
  /** rarity gate: only spawns when difficulty factor exceeds this */
  minDifficulty?: number;
  exclusiveToMaps?: string[];
  eventOnly?: string;
  unlockLevel?: number;
  /** shown in the field guide with a short score hint */
  scoreHint: string;
}

const common = {
  lifespan: 0,
  depthSwing: 0,
  pitchRange: [0.94, 1.06] as [number, number],
  behaviour: {},
};

export const TARGETS: Record<TargetKindId, TargetDef> = {
  moorflatterer: {
    ...common,
    id: 'moorflatterer',
    nameKey: 'target.moorflatterer',
    blurbKey: 'target.moorflatterer.blurb',
    baseScore: 120,
    hp: 1,
    hitboxRadius: 44,
    perfectRadiusRatio: 0.36,
    weight: 46,
    maxActive: 5,
    speedRange: [170, 300],
    scaleRange: [0.94, 1.2],
    pathKinds: ['line', 'bezier', 'sine'],
    soundSet: 'small',
    palette: {
      body: '#8d6b4c',
      belly: '#e8d5b4',
      wing: '#6f5238',
      wingTip: '#543c27',
      beak: '#e0a53a',
      head: '#7c5c40',
      accent: '#c9853f',
      outline: '#2f2318',
      eye: '#241a12',
    },
    humor: {
      deaths: ['humor.plop', 'humor.plumps', 'humor.grumble'],
      onMiss: ['humor.miss.whistle'],
    },
    scoreHint: '120',
  },
  schnellfeder: {
    ...common,
    id: 'schnellfeder',
    nameKey: 'target.schnellfeder',
    blurbKey: 'target.schnellfeder.blurb',
    baseScore: 260,
    hp: 1,
    hitboxRadius: 30,
    perfectRadiusRatio: 0.4,
    weight: 22,
    maxActive: 3,
    speedRange: [420, 640],
    scaleRange: [0.62, 0.82],
    lifespan: 4.2,
    pathKinds: ['line', 'zigzag', 'dive'],
    depthSwing: 0.2,
    soundSet: 'small',
    pitchRange: [1.12, 1.3],
    palette: {
      body: '#4f7fa8',
      belly: '#cfe8f5',
      wing: '#39617f',
      wingTip: '#26445c',
      beak: '#f2c14e',
      head: '#42718f',
      accent: '#7fd0e8',
      outline: '#17283a',
      eye: '#101d29',
    },
    humor: {
      deaths: ['humor.zip', 'humor.toofast'],
      onMiss: ['humor.speedlaugh'],
    },
    minDifficulty: 0.9,
    scoreHint: '260',
  },
  korkenzieher: {
    ...common,
    id: 'korkenzieher',
    nameKey: 'target.korkenzieher',
    blurbKey: 'target.korkenzieher.blurb',
    baseScore: 320,
    hp: 1,
    hitboxRadius: 36,
    perfectRadiusRatio: 0.38,
    weight: 18,
    maxActive: 3,
    speedRange: [230, 360],
    scaleRange: [0.78, 1.0],
    pathKinds: ['spiral', 'sine', 'bezier'],
    depthSwing: 0.35,
    soundSet: 'small',
    pitchRange: [1.0, 1.14],
    palette: {
      body: '#9a5fa8',
      belly: '#f0d8f5',
      wing: '#7a4387',
      wingTip: '#5c2f68',
      beak: '#ffd166',
      head: '#8a5199',
      accent: '#e0a0ff',
      outline: '#2b1730',
      eye: '#1a0e1d',
    },
    humor: {
      deaths: ['humor.corkscrew', 'humor.dizzy'],
    },
    minDifficulty: 1.0,
    scoreHint: '320',
  },
  panzerpelz: {
    ...common,
    id: 'panzerpelz',
    nameKey: 'target.panzerpelz',
    blurbKey: 'target.panzerpelz.blurb',
    baseScore: 420,
    hp: 3,
    armour: { plates: 3, color: '#8a94a6', breakPitch: 0.7 },
    hitboxRadius: 52,
    perfectRadiusRatio: 0.32,
    weight: 14,
    maxActive: 2,
    speedRange: [130, 230],
    scaleRange: [1.05, 1.35],
    pathKinds: ['line', 'bezier', 'hover'],
    soundSet: 'armour',
    pitchRange: [0.82, 0.94],
    palette: {
      body: '#6d7b63',
      belly: '#cfd6bf',
      wing: '#55624e',
      wingTip: '#3f4a39',
      beak: '#d8b04a',
      head: '#63715a',
      accent: '#a8b28f',
      outline: '#232a1f',
      eye: '#171c14',
    },
    humor: {
      deaths: ['humor.armour', 'humor.scrap'],
      onHit: ['humor.clang'],
    },
    minDifficulty: 0.95,
    scoreHint: '420 x3',
  },
  goldschnabel: {
    ...common,
    id: 'goldschnabel',
    nameKey: 'target.goldschnabel',
    blurbKey: 'target.goldschnabel.blurb',
    baseScore: 1400,
    hp: 1,
    hitboxRadius: 40,
    perfectRadiusRatio: 0.3,
    weight: 3.2,
    maxActive: 1,
    speedRange: [330, 470],
    scaleRange: [0.9, 1.06],
    lifespan: 5.5,
    pathKinds: ['bezier', 'line', 'depthSwell'],
    depthSwing: 0.5,
    soundSet: 'gold',
    pitchRange: [1.18, 1.34],
    palette: {
      body: '#f2c14e',
      belly: '#fff3c4',
      wing: '#d69a2c',
      wingTip: '#a8721b',
      beak: '#fff8d8',
      head: '#e8b53d',
      accent: '#ffe98a',
      outline: '#4d3311',
      eye: '#33220c',
      glow: '#ffe27a',
    },
    humor: {
      deaths: ['humor.gold', 'humor.jackpot'],
    },
    minDifficulty: 1.05,
    scoreHint: '1400',
  },
  nebelfluesterer: {
    ...common,
    id: 'nebelfluesterer',
    nameKey: 'target.nebelfluesterer',
    blurbKey: 'target.nebelfluesterer.blurb',
    baseScore: 560,
    hp: 1,
    hitboxRadius: 40,
    perfectRadiusRatio: 0.36,
    weight: 10,
    maxActive: 2,
    speedRange: [190, 280],
    scaleRange: [0.9, 1.1],
    pathKinds: ['sine', 'hover', 'bezier'],
    soundSet: 'ghost',
    pitchRange: [0.9, 1.0],
    palette: {
      body: '#8fa6b8',
      belly: '#e3eef6',
      wing: '#7590a4',
      wingTip: '#5c7488',
      beak: '#cfe6f2',
      head: '#86a0b3',
      accent: '#d7f0ff',
      outline: '#28353f',
      eye: '#1b262e',
      glow: '#bfe6ff',
    },
    humor: {
      deaths: ['humor.mist', 'humor.poof'],
    },
    behaviour: { phasesInFog: true },
    exclusiveToMaps: ['nebelmoor', 'mondbruch'],
    scoreHint: '560',
  },
  taeuscher: {
    ...common,
    id: 'taeuscher',
    nameKey: 'target.taeuscher',
    blurbKey: 'target.taeuscher.blurb',
    baseScore: 900,
    hp: 1,
    hitboxRadius: 42,
    perfectRadiusRatio: 0.34,
    weight: 7,
    maxActive: 1,
    speedRange: [150, 240],
    scaleRange: [1.0, 1.2],
    pathKinds: ['hover', 'bezier', 'sine'],
    soundSet: 'decoy',
    pitchRange: [0.86, 0.96],
    palette: {
      body: '#b8a15c',
      belly: '#f4e8bd',
      wing: '#94803f',
      wingTip: '#6f5e2c',
      beak: '#e8c96a',
      head: '#ac9550',
      accent: '#ffe9a8',
      outline: '#332a12',
      eye: '#221c0c',
      glow: '#ffdf8a',
    },
    humor: {
      deaths: ['humor.decoy1', 'humor.decoy2', 'humor.decoy3'],
    },
    behaviour: { decoy: true },
    scoreHint: '???',
  },
  schwarm: {
    ...common,
    id: 'schwarm',
    nameKey: 'target.schwarm',
    blurbKey: 'target.schwarm.blurb',
    baseScore: 140,
    hp: 1,
    hitboxRadius: 30,
    perfectRadiusRatio: 0.4,
    weight: 12,
    maxActive: 9,
    speedRange: [260, 360],
    scaleRange: [0.6, 0.78],
    pathKinds: ['formation', 'line', 'sine'],
    soundSet: 'swarm',
    pitchRange: [1.08, 1.22],
    palette: {
      body: '#5f8f6a',
      belly: '#d7efc9',
      wing: '#487054',
      wingTip: '#33523d',
      beak: '#e8c76a',
      head: '#568162',
      accent: '#a8e0a0',
      outline: '#1e2c20',
      eye: '#141d16',
    },
    humor: {
      deaths: ['humor.skein1', 'humor.skein2'],
    },
    behaviour: { swarm: { size: 6, bonusKey: 'bonus.swarm' } },
    scoreHint: '140 x6',
  },
  kurvensegler: {
    ...common,
    id: 'kurvensegler',
    nameKey: 'target.kurvensegler',
    blurbKey: 'target.kurvensegler.blurb',
    baseScore: 380,
    hp: 1,
    hitboxRadius: 40,
    perfectRadiusRatio: 0.34,
    weight: 13,
    maxActive: 3,
    speedRange: [190, 300],
    scaleRange: [0.5, 1.45],
    pathKinds: ['depthSwell', 'bezier'],
    depthSwing: 1,
    soundSet: 'small',
    pitchRange: [0.9, 1.12],
    palette: {
      body: '#7b6ba8',
      belly: '#ded6f5',
      wing: '#5f5189',
      wingTip: '#453a66',
      beak: '#ffd166',
      head: '#6f6099',
      accent: '#c3b6ff',
      outline: '#241d38',
      eye: '#151021',
    },
    humor: {
      deaths: ['humor.swell1', 'humor.swell2'],
    },
    behaviour: { depthNarration: true },
    scoreHint: '380 +',
  },
  sturmvogel: {
    ...common,
    id: 'sturmvogel',
    nameKey: 'target.sturmvogel',
    blurbKey: 'target.sturmvogel.blurb',
    baseScore: 460,
    hp: 1,
    hitboxRadius: 40,
    perfectRadiusRatio: 0.34,
    weight: 0,
    maxActive: 4,
    speedRange: [320, 520],
    scaleRange: [0.85, 1.1],
    pathKinds: ['line', 'sine', 'zigzag'],
    depthSwing: 0.3,
    soundSet: 'gull',
    pitchRange: [1.0, 1.2],
    palette: {
      body: '#5b7d92',
      belly: '#f0f6fa',
      wing: '#3f5c6f',
      wingTip: '#2b4152',
      beak: '#f0d24e',
      head: '#527187',
      accent: '#a8d8f0',
      outline: '#182631',
      eye: '#0f1a21',
    },
    humor: {
      deaths: ['humor.gust1', 'humor.gust2'],
    },
    behaviour: { windSensitive: 1.6 },
    eventOnly: 'event.stormwind',
    scoreHint: '460',
  },
  goldschwarm: {
    ...common,
    id: 'goldschwarm',
    nameKey: 'target.goldschwarm',
    blurbKey: 'target.goldschwarm.blurb',
    baseScore: 640,
    hp: 1,
    hitboxRadius: 34,
    perfectRadiusRatio: 0.36,
    weight: 0,
    maxActive: 10,
    speedRange: [300, 430],
    scaleRange: [0.72, 0.92],
    pathKinds: ['formation', 'depthSwell'],
    soundSet: 'gold',
    pitchRange: [1.2, 1.4],
    palette: {
      body: '#f0c352',
      belly: '#fff6cf',
      wing: '#cf9c2b',
      wingTip: '#9f7218',
      beak: '#fffbe0',
      head: '#e5b641',
      accent: '#ffe98a',
      outline: '#4a3310',
      eye: '#302209',
      glow: '#ffe27a',
    },
    humor: { deaths: ['humor.goldrush'] },
    behaviour: { swarm: { size: 8, bonusKey: 'bonus.goldswarm' } },
    eventOnly: 'event.goldenswarm',
    scoreHint: '640 x8',
  },
  bonusballon: {
    ...common,
    id: 'bonusballon',
    nameKey: 'target.bonusballon',
    blurbKey: 'target.bonusballon.blurb',
    baseScore: 300,
    hp: 1,
    hitboxRadius: 46,
    perfectRadiusRatio: 0.42,
    weight: 0,
    maxActive: 4,
    speedRange: [90, 150],
    scaleRange: [0.9, 1.15],
    pathKinds: ['hover', 'sine'],
    soundSet: 'balloon',
    pitchRange: [1.0, 1.1],
    palette: {
      body: '#e2685f',
      belly: '#ffd9c8',
      wing: '#c04a45',
      wingTip: '#9c3634',
      beak: '#f5d76e',
      head: '#e2685f',
      accent: '#fff0d0',
      outline: '#3a1714',
      eye: '#2a100e',
    },
    humor: { deaths: ['humor.balloon1', 'humor.balloon2'] },
    eventOnly: 'event.bonusballoons',
    scoreHint: '300 +time',
  },
  froschkonzert: {
    ...common,
    id: 'froschkonzert',
    nameKey: 'target.froschkonzert',
    blurbKey: 'target.froschkonzert.blurb',
    baseScore: 200,
    hp: 1,
    hitboxRadius: 34,
    perfectRadiusRatio: 0.4,
    weight: 0,
    maxActive: 6,
    speedRange: [140, 230],
    scaleRange: [0.8, 1.0],
    pathKinds: ['dive', 'bezier'],
    soundSet: 'frog',
    pitchRange: [0.8, 1.0],
    palette: {
      body: '#6aa84f',
      belly: '#e2f5c8',
      wing: '#4f8339',
      wingTip: '#396128',
      beak: '#ffd166',
      head: '#619b47',
      accent: '#b9e88a',
      outline: '#1e2f16',
      eye: '#14200e',
    },
    humor: { deaths: ['humor.frog1', 'humor.frog2'] },
    eventOnly: 'event.frogconcert',
    scoreHint: '200',
  },
  gluehwuermchen: {
    ...common,
    id: 'gluehwuermchen',
    nameKey: 'target.gluehwuermchen',
    blurbKey: 'target.gluehwuermchen.blurb',
    baseScore: 90,
    hp: 1,
    hitboxRadius: 22,
    perfectRadiusRatio: 0.5,
    weight: 0,
    maxActive: 12,
    speedRange: [80, 150],
    scaleRange: [0.45, 0.7],
    pathKinds: ['sine', 'hover', 'spiral'],
    soundSet: 'ghost',
    pitchRange: [1.4, 1.7],
    palette: {
      body: '#3c5f4a',
      belly: '#b8f5a0',
      wing: '#2f4a3a',
      wingTip: '#22362b',
      beak: '#d8ffb0',
      head: '#375744',
      accent: '#eaffc8',
      outline: '#16231a',
      eye: '#0e1710',
      glow: '#c8ff9a',
    },
    humor: { deaths: ['humor.firefly'] },
    behaviour: { phasesInFog: true },
    eventOnly: 'event.fireflynight',
    exclusiveToMaps: ['mondbruch'],
    scoreHint: '90',
  },
};

export const TARGET_IDS = Object.keys(TARGETS) as TargetKindId[];

/** Targets available as normal spawns (event-only kinds are injected by events). */
export const BASE_SPAWN_KINDS: TargetKindId[] = TARGET_IDS.filter((id) => !TARGETS[id].eventOnly);

export function getTargetDef(id: TargetKindId): TargetDef {
  const def = TARGETS[id];
  if (!def) throw new Error(`Unknown target kind: ${id}`);
  return def;
}
