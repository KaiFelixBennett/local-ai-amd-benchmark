import type { EventId } from './events';
import type { TargetTypeId } from './targets';

export const MAP_IDS = ['nebelmoor', 'sturmklippen', 'mondbruch'] as const;
export type MapId = (typeof MAP_IDS)[number];

export type EnvObjectKind =
  | 'windmill'
  | 'lantern'
  | 'cans'
  | 'sign'
  | 'bell'
  | 'scarecrow'
  | 'pumpkin'
  | 'mushroom'
  | 'water'
  | 'bucket'
  | 'treehollow'
  | 'reeds'
  | 'wagon'
  | 'weathervane'
  | 'bottle'
  | 'firefly'
  | 'ghostlight'
  | 'rope'
  | 'lighthouse'
  | 'net'
  | 'balloon';

export type EnvEffect = 'points' | 'slow' | 'time' | 'multiplier' | 'reveal' | 'scare' | 'wind' | 'humor';

export interface EnvObjectConfig {
  id: string;
  kind: EnvObjectKind;
  x: number;
  y: number;
  radius: number;
  scale?: number;
  alpha?: number;
  hidden?: boolean;
  foreground?: boolean;
  effect: EnvEffect;
  effectValue?: number;
  points: number;
  chainId?: string;
  labelKey: string;
}

export interface ChainReward {
  points: number;
  slowmoMs?: number;
  multiplierMs?: number;
  bonusTimeMs?: number;
  goldenFlock?: boolean;
  balloons?: number;
  revealHidden?: boolean;
}

export interface ChainReactionConfig {
  id: string;
  labelKey: string;
  steps: string[];
  reward: ChainReward;
  secret?: boolean;
}

export interface MapConfig {
  id: MapId;
  nameKey: string;
  descKey: string;
  subtitleKey: string;
  unlockLevel: number;
  palette: {
    skyTop: string;
    skyBottom: string;
    haze: string;
    ink: string;
    accent: string;
    water: string;
    foreground: string;
  };
  targetWeights: Partial<Record<TargetTypeId, number>>;
  specialEvent: EventId;
  eventPool: EventId[];
  ambience: 'moor' | 'coast' | 'moon';
  weatherLabelKey: string;
  objects: EnvObjectConfig[];
  chains: ChainReactionConfig[];
}

const nebulaObjects: EnvObjectConfig[] = [
  {
    id: 'windrad',
    kind: 'windmill',
    x: 1138,
    y: 336,
    radius: 64,
    scale: 1.08,
    effect: 'wind',
    points: 120,
    labelKey: 'object.windmill',
  },
  {
    id: 'laterne',
    kind: 'lantern',
    x: 204,
    y: 384,
    radius: 34,
    effect: 'reveal',
    points: 100,
    labelKey: 'object.lantern',
  },
  {
    id: 'dosen',
    kind: 'cans',
    x: 420,
    y: 490,
    radius: 32,
    effect: 'points',
    points: 90,
    labelKey: 'object.cans',
  },
  {
    id: 'schild',
    kind: 'sign',
    x: 822,
    y: 462,
    radius: 38,
    effect: 'humor',
    points: 80,
    labelKey: 'object.sign',
  },
  {
    id: 'glocke',
    kind: 'bell',
    x: 716,
    y: 326,
    radius: 34,
    effect: 'points',
    points: 110,
    labelKey: 'object.bell',
  },
  {
    id: 'vogelscheuche',
    kind: 'scarecrow',
    x: 274,
    y: 474,
    radius: 58,
    scale: 1.12,
    effect: 'scare',
    points: 130,
    chainId: 'moor_mechanik',
    labelKey: 'object.scarecrow',
  },
  {
    id: 'kurbis',
    kind: 'pumpkin',
    x: 354,
    y: 612,
    radius: 38,
    effect: 'slow',
    effectValue: 3200,
    points: 120,
    foreground: true,
    labelKey: 'object.pumpkin',
  },
  {
    id: 'pilz',
    kind: 'mushroom',
    x: 902,
    y: 568,
    radius: 32,
    effect: 'multiplier',
    effectValue: 8000,
    points: 120,
    labelKey: 'object.mushroom',
  },
  {
    id: 'wasser',
    kind: 'water',
    x: 664,
    y: 614,
    radius: 66,
    effect: 'slow',
    effectValue: 2600,
    points: 90,
    labelKey: 'object.water',
  },
  {
    id: 'eimer',
    kind: 'bucket',
    x: 602,
    y: 286,
    radius: 31,
    effect: 'points',
    points: 100,
    labelKey: 'object.bucket',
  },
  {
    id: 'seil',
    kind: 'rope',
    x: 526,
    y: 268,
    radius: 34,
    effect: 'points',
    points: 80,
    chainId: 'bucket_bell',
    labelKey: 'object.rope',
  },
  {
    id: 'baumhoehle',
    kind: 'treehollow',
    x: 986,
    y: 430,
    radius: 38,
    hidden: true,
    alpha: 0.58,
    effect: 'reveal',
    points: 160,
    labelKey: 'object.treehollow',
  },
  {
    id: 'schilf',
    kind: 'reeds',
    x: 82,
    y: 552,
    radius: 58,
    scale: 1.15,
    effect: 'scare',
    points: 80,
    foreground: true,
    labelKey: 'object.reeds',
  },
  {
    id: 'wagen',
    kind: 'wagon',
    x: 762,
    y: 566,
    radius: 64,
    scale: 1.15,
    effect: 'points',
    points: 180,
    foreground: true,
    labelKey: 'object.wagon',
  },
  {
    id: 'flasche',
    kind: 'bottle',
    x: 1096,
    y: 590,
    radius: 27,
    alpha: 0.62,
    hidden: true,
    effect: 'time',
    effectValue: 3000,
    points: 150,
    labelKey: 'object.bottle',
  },
  {
    id: 'gluehwurm',
    kind: 'firefly',
    x: 862,
    y: 302,
    radius: 26,
    alpha: 0.55,
    hidden: true,
    effect: 'reveal',
    points: 120,
    labelKey: 'object.firefly',
  },
];

const cliffObjects: EnvObjectConfig[] = [
  {
    id: 'wetterfahne',
    kind: 'weathervane',
    x: 1026,
    y: 278,
    radius: 42,
    effect: 'wind',
    points: 120,
    chainId: 'sturm_kette',
    labelKey: 'object.weathervane',
  },
  {
    id: 'leuchtturm',
    kind: 'lighthouse',
    x: 1150,
    y: 336,
    radius: 52,
    scale: 0.94,
    effect: 'reveal',
    points: 160,
    chainId: 'leuchtturm_kette',
    labelKey: 'object.lighthouse',
  },
  {
    id: 'fischernetz',
    kind: 'net',
    x: 812,
    y: 356,
    radius: 48,
    effect: 'slow',
    effectValue: 2800,
    points: 110,
    labelKey: 'object.net',
  },
  {
    id: 'sturmglocke',
    kind: 'bell',
    x: 706,
    y: 420,
    radius: 34,
    effect: 'points',
    points: 120,
    labelKey: 'object.bell',
  },
  {
    id: 'blechdosen',
    kind: 'cans',
    x: 278,
    y: 504,
    radius: 32,
    effect: 'points',
    points: 90,
    labelKey: 'object.cans',
  },
  {
    id: 'laterne',
    kind: 'lantern',
    x: 392,
    y: 392,
    radius: 34,
    effect: 'reveal',
    points: 100,
    labelKey: 'object.lantern',
  },
  {
    id: 'eimer',
    kind: 'bucket',
    x: 472,
    y: 290,
    radius: 31,
    effect: 'points',
    points: 100,
    labelKey: 'object.bucket',
  },
  {
    id: 'schild',
    kind: 'sign',
    x: 864,
    y: 478,
    radius: 38,
    effect: 'humor',
    points: 80,
    labelKey: 'object.sign',
  },
  {
    id: 'wagen',
    kind: 'wagon',
    x: 618,
    y: 568,
    radius: 64,
    scale: 1.15,
    effect: 'points',
    points: 180,
    foreground: true,
    labelKey: 'object.wagon',
  },
  {
    id: 'flasche',
    kind: 'bottle',
    x: 162,
    y: 592,
    radius: 27,
    alpha: 0.6,
    hidden: true,
    effect: 'time',
    effectValue: 3000,
    points: 150,
    labelKey: 'object.bottle',
  },
  {
    id: 'pilz',
    kind: 'mushroom',
    x: 552,
    y: 588,
    radius: 32,
    effect: 'multiplier',
    effectValue: 8000,
    points: 120,
    labelKey: 'object.mushroom',
  },
  {
    id: 'wasser',
    kind: 'water',
    x: 846,
    y: 608,
    radius: 66,
    effect: 'slow',
    effectValue: 2600,
    points: 90,
    labelKey: 'object.water',
  },
  {
    id: 'schilf',
    kind: 'reeds',
    x: 84,
    y: 556,
    radius: 58,
    scale: 1.12,
    effect: 'scare',
    points: 80,
    foreground: true,
    labelKey: 'object.reeds',
  },
  {
    id: 'seil',
    kind: 'rope',
    x: 1000,
    y: 220,
    radius: 32,
    alpha: 0.55,
    hidden: true,
    effect: 'points',
    points: 80,
    labelKey: 'object.rope',
  },
];

const moonObjects: EnvObjectConfig[] = [
  {
    id: 'geisterlicht',
    kind: 'ghostlight',
    x: 208,
    y: 404,
    radius: 31,
    effect: 'reveal',
    points: 150,
    chainId: 'mond_kette',
    labelKey: 'object.ghostlight',
  },
  {
    id: 'mondpilz',
    kind: 'mushroom',
    x: 418,
    y: 552,
    radius: 39,
    scale: 1.16,
    effect: 'multiplier',
    effectValue: 8000,
    points: 140,
    labelKey: 'object.mushroom',
  },
  {
    id: 'hohlbaum',
    kind: 'treehollow',
    x: 938,
    y: 456,
    radius: 42,
    effect: 'reveal',
    points: 160,
    labelKey: 'object.treehollow',
  },
  {
    id: 'flasche',
    kind: 'bottle',
    x: 758,
    y: 568,
    radius: 28,
    alpha: 0.58,
    hidden: true,
    effect: 'time',
    effectValue: 3500,
    points: 150,
    labelKey: 'object.bottle',
  },
  {
    id: 'gluehwurm',
    kind: 'firefly',
    x: 606,
    y: 306,
    radius: 34,
    scale: 1.2,
    effect: 'reveal',
    points: 160,
    labelKey: 'object.firefly',
  },
  {
    id: 'laterne',
    kind: 'lantern',
    x: 1042,
    y: 426,
    radius: 34,
    effect: 'reveal',
    points: 100,
    labelKey: 'object.lantern',
  },
  {
    id: 'wasser',
    kind: 'water',
    x: 650,
    y: 608,
    radius: 66,
    effect: 'slow',
    effectValue: 2800,
    points: 90,
    labelKey: 'object.water',
  },
  {
    id: 'schilf',
    kind: 'reeds',
    x: 92,
    y: 560,
    radius: 58,
    scale: 1.12,
    effect: 'scare',
    points: 80,
    foreground: true,
    labelKey: 'object.reeds',
  },
  {
    id: 'schild',
    kind: 'sign',
    x: 862,
    y: 342,
    radius: 36,
    alpha: 0.55,
    hidden: true,
    effect: 'humor',
    points: 100,
    labelKey: 'object.sign',
  },
  {
    id: 'kurbis',
    kind: 'pumpkin',
    x: 300,
    y: 596,
    radius: 40,
    scale: 1.12,
    effect: 'slow',
    effectValue: 3000,
    points: 120,
    foreground: true,
    labelKey: 'object.pumpkin',
  },
  {
    id: 'wagen',
    kind: 'wagon',
    x: 800,
    y: 560,
    radius: 64,
    scale: 1.15,
    effect: 'points',
    points: 180,
    foreground: true,
    labelKey: 'object.wagon',
  },
  {
    id: 'geisterlicht2',
    kind: 'ghostlight',
    x: 1000,
    y: 332,
    radius: 27,
    alpha: 0.58,
    hidden: true,
    effect: 'reveal',
    points: 150,
    labelKey: 'object.ghostlight',
  },
  {
    id: 'sturmglocke',
    kind: 'bell',
    x: 520,
    y: 392,
    radius: 34,
    effect: 'points',
    points: 110,
    labelKey: 'object.bell',
  },
];

export const MAP_CONFIGS: Record<MapId, MapConfig> = {
  nebelmoor: {
    id: 'nebelmoor',
    nameKey: 'map.nebelmoor',
    descKey: 'map.nebelmoor.desc',
    subtitleKey: 'map.nebelmoor.subtitle',
    unlockLevel: 0,
    palette: {
      skyTop: '#273a4a',
      skyBottom: '#f7a667',
      haze: '#f7d3a0',
      ink: '#1b2524',
      accent: '#ffcf78',
      water: '#204c50',
      foreground: '#0c2220',
    },
    targetWeights: {
      moorflatterer: 39,
      korkenzieher: 16,
      panzerpelz: 12,
      goldschnabel: 3,
      nebelfluesterer: 9,
      schwarmvogel: 12,
    },
    specialEvent: 'reedRush',
    eventPool: ['fog', 'balloonBonus', 'frogChoir', 'goldenSwarm'],
    ambience: 'moor',
    weatherLabelKey: 'weather.nebelmoor',
    objects: nebulaObjects,
    chains: [
      {
        id: 'bucket_bell',
        labelKey: 'chain.bucket_bell',
        steps: ['seil', 'eimer', 'glocke'],
        reward: { points: 1200, goldenFlock: true, slowmoMs: 2400 },
      },
      {
        id: 'moor_mechanik',
        labelKey: 'chain.moor_mechanik',
        steps: ['vogelscheuche', 'dosen', 'windrad', 'laterne', 'wagen'],
        reward: { points: 2000, slowmoMs: 3000, multiplierMs: 8000, bonusTimeMs: 3000 },
        secret: true,
      },
    ],
  },
  sturmklippen: {
    id: 'sturmklippen',
    nameKey: 'map.sturmklippen',
    descKey: 'map.sturmklippen.desc',
    subtitleKey: 'map.sturmklippen.subtitle',
    unlockLevel: 2,
    palette: {
      skyTop: '#172b3b',
      skyBottom: '#7ea2b0',
      haze: '#c8dfe5',
      ink: '#101c25',
      accent: '#ffb65e',
      water: '#28556b',
      foreground: '#0c1c24',
    },
    targetWeights: {
      moorflatterer: 27,
      schnellfeder: 22,
      korkenzieher: 8,
      goldschnabel: 2.5,
      schwarmvogel: 11,
      kurvensegler: 12,
    },
    specialEvent: 'thunderstorm',
    eventPool: ['crosswind', 'rainFront', 'balloonBonus', 'goldenSwarm'],
    ambience: 'coast',
    weatherLabelKey: 'weather.sturmklippen',
    objects: cliffObjects,
    chains: [
      {
        id: 'sturm_kette',
        labelKey: 'chain.sturm_kette',
        steps: ['wetterfahne', 'fischernetz', 'sturmglocke', 'blechdosen'],
        reward: { points: 1500, slowmoMs: 2200, multiplierMs: 7000, bonusTimeMs: 2000 },
      },
      {
        id: 'leuchtturm_kette',
        labelKey: 'chain.leuchtturm_kette',
        steps: ['leuchtturm', 'laterne', 'eimer'],
        reward: { points: 1200, goldenFlock: true, slowmoMs: 1600 },
        secret: true,
      },
    ],
  },
  mondbruch: {
    id: 'mondbruch',
    nameKey: 'map.mondbruch',
    descKey: 'map.mondbruch.desc',
    subtitleKey: 'map.mondbruch.subtitle',
    unlockLevel: 4,
    palette: {
      skyTop: '#0d1433',
      skyBottom: '#55428a',
      haze: '#c1b6ff',
      ink: '#0a0d23',
      accent: '#a7f4e4',
      water: '#1c3163',
      foreground: '#080b1d',
    },
    targetWeights: {
      moorflatterer: 27,
      korkenzieher: 15,
      goldschnabel: 4,
      taeuscher: 12,
      schwarmvogel: 11,
    },
    specialEvent: 'fullMoon',
    eventPool: ['fireflyNight', 'timeRift', 'fog', 'goldenSwarm'],
    ambience: 'moon',
    weatherLabelKey: 'weather.mondbruch',
    objects: moonObjects,
    chains: [
      {
        id: 'mond_kette',
        labelKey: 'chain.mond_kette',
        steps: ['geisterlicht', 'mondpilz', 'hohlbaum', 'flasche', 'gluehwurm'],
        reward: { points: 2500, slowmoMs: 3800, multiplierMs: 8000, goldenFlock: true },
        secret: true,
      },
    ],
  },
};

export const MAP_CONFIG_LIST: readonly MapConfig[] = MAP_IDS.map((id) => MAP_CONFIGS[id]);

export function getMapConfig(mapId: MapId): MapConfig {
  return MAP_CONFIGS[mapId];
}

export function findObject(mapId: MapId, id: string): EnvObjectConfig | undefined {
  return MAP_CONFIGS[mapId].objects.find((object) => object.id === id);
}
