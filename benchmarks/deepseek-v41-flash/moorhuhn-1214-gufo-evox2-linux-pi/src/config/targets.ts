import type { MapId } from './maps';

export const TARGET_IDS = [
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
] as const;

export type TargetTypeId = (typeof TARGET_IDS)[number];

export type FlightPathKind =
  | 'linear'
  | 'wave'
  | 'sine'
  | 'dive'
  | 'hover'
  | 'spiral'
  | 'zigzag'
  | 'bezier'
  | 'formation'
  | 'depth'
  | 'storm';

export type TargetBehavior =
  | 'standard'
  | 'armored'
  | 'golden'
  | 'fog'
  | 'deceiver'
  | 'swarm'
  | 'depth'
  | 'storm';

export interface TargetConfig {
  id: TargetTypeId;
  nameKey: string;
  descKey: string;
  points: number;
  hp: number;
  size: number;
  hitRadius: number;
  speed: number;
  weight: number;
  paths: readonly FlightPathKind[];
  behavior: TargetBehavior;
  accent: string;
  accentDark: string;
  featherColor: number;
  sound: 'flap' | 'zip' | 'squeak' | 'clank' | 'shimmer' | 'whisper' | 'honk' | 'tweet' | 'whoosh' | 'thunder';
  comicLines: readonly string[];
  minElapsed: number;
  exclusiveMap?: MapId;
  swarmSize?: number;
  canFlee: boolean;
  isRare?: boolean;
}

export const TARGET_CONFIGS: Record<TargetTypeId, TargetConfig> = {
  moorflatterer: {
    id: 'moorflatterer',
    nameKey: 'target.moorflatterer',
    descKey: 'target.moorflatterer.desc',
    points: 100,
    hp: 1,
    size: 108,
    hitRadius: 46,
    speed: 135,
    weight: 38,
    paths: ['linear', 'wave', 'sine', 'bezier'],
    behavior: 'standard',
    accent: '#b56a38',
    accentDark: '#6d3b22',
    featherColor: 0xf1c27b,
    sound: 'flap',
    comicLines: ['QUAK!', 'HONK!', 'FLATTER!'],
    minElapsed: 0,
    canFlee: true,
  },
  schnellfeder: {
    id: 'schnellfeder',
    nameKey: 'target.schnellfeder',
    descKey: 'target.schnellfeder.desc',
    points: 250,
    hp: 1,
    size: 76,
    hitRadius: 25,
    speed: 330,
    weight: 17,
    paths: ['zigzag', 'linear', 'dive'],
    behavior: 'standard',
    accent: '#38b8d8',
    accentDark: '#155c80',
    featherColor: 0x7be5ff,
    sound: 'zip',
    comicLines: ['ZISCH!', 'WEG!', 'FLITZ!'],
    minElapsed: 6,
    exclusiveMap: 'sturmklippen',
    canFlee: true,
  },
  korkenzieher: {
    id: 'korkenzieher',
    nameKey: 'target.korkenzieher',
    descKey: 'target.korkenzieher.desc',
    points: 220,
    hp: 1,
    size: 96,
    hitRadius: 35,
    speed: 165,
    weight: 14,
    paths: ['spiral', 'wave', 'sine'],
    behavior: 'standard',
    accent: '#50b56f',
    accentDark: '#266840',
    featherColor: 0xa4e879,
    sound: 'squeak',
    comicLines: ['WIRBEL!', 'SCHRAUB!', 'KORK!'],
    minElapsed: 10,
    canFlee: true,
  },
  panzerpelz: {
    id: 'panzerpelz',
    nameKey: 'target.panzerpelz',
    descKey: 'target.panzerpelz.desc',
    points: 380,
    hp: 3,
    size: 112,
    hitRadius: 45,
    speed: 95,
    weight: 9,
    paths: ['linear', 'hover', 'wave'],
    behavior: 'armored',
    accent: '#8f8b7d',
    accentDark: '#47463f',
    featherColor: 0xd0c8a4,
    sound: 'clank',
    comicLines: ['KLONK!', 'PENG!', 'KRACH!'],
    minElapsed: 16,
    exclusiveMap: 'nebelmoor',
    canFlee: false,
  },
  goldschnabel: {
    id: 'goldschnabel',
    nameKey: 'target.goldschnabel',
    descKey: 'target.goldschnabel.desc',
    points: 800,
    hp: 1,
    size: 92,
    hitRadius: 32,
    speed: 190,
    weight: 2.5,
    paths: ['bezier', 'wave', 'spiral'],
    behavior: 'golden',
    accent: '#f7ce45',
    accentDark: '#a76512',
    featherColor: 0xffe27a,
    sound: 'shimmer',
    comicLines: ['GLITZ!', 'KLING!', 'GOLD!'],
    minElapsed: 15,
    isRare: true,
    canFlee: true,
  },
  nebelfluesterer: {
    id: 'nebelfluesterer',
    nameKey: 'target.nebelfluesterer',
    descKey: 'target.nebelfluesterer.desc',
    points: 320,
    hp: 1,
    size: 98,
    hitRadius: 38,
    speed: 120,
    weight: 7.5,
    paths: ['hover', 'sine', 'wave'],
    behavior: 'fog',
    accent: '#93d8cb',
    accentDark: '#315e63',
    featherColor: 0xbef4e6,
    sound: 'whisper',
    comicLines: ['WUUUHU!', 'NEBEL!', 'WUPP!'],
    minElapsed: 15,
    exclusiveMap: 'nebelmoor',
    canFlee: false,
  },
  taeuscher: {
    id: 'taeuscher',
    nameKey: 'target.taeuscher',
    descKey: 'target.taeuscher.desc',
    points: 220,
    hp: 1,
    size: 92,
    hitRadius: 34,
    speed: 170,
    weight: 7,
    paths: ['bezier', 'zigzag', 'wave'],
    behavior: 'deceiver',
    accent: '#b35be0',
    accentDark: '#58306e',
    featherColor: 0xd789ff,
    sound: 'honk',
    comicLines: ['BLUFF!', 'ÄTSCH!', 'HAHA!'],
    minElapsed: 18,
    exclusiveMap: 'mondbruch',
    canFlee: true,
  },
  schwarmvogel: {
    id: 'schwarmvogel',
    nameKey: 'target.schwarmvogel',
    descKey: 'target.schwarmvogel.desc',
    points: 120,
    hp: 1,
    size: 72,
    hitRadius: 22,
    speed: 245,
    weight: 10,
    paths: ['formation', 'wave', 'linear'],
    behavior: 'swarm',
    accent: '#e66a4f',
    accentDark: '#8a2f24',
    featherColor: 0xffb07a,
    sound: 'tweet',
    comicLines: ['PIIEP!', 'SCHWIRR!', 'TWIRL!'],
    minElapsed: 20,
    swarmSize: 5,
    canFlee: true,
  },
  kurvensegler: {
    id: 'kurvensegler',
    nameKey: 'target.kurvensegler',
    descKey: 'target.kurvensegler.desc',
    points: 300,
    hp: 1,
    size: 126,
    hitRadius: 38,
    speed: 155,
    weight: 8,
    paths: ['depth', 'bezier'],
    behavior: 'depth',
    accent: '#d7a34c',
    accentDark: '#4f4335',
    featherColor: 0xf5dcae,
    sound: 'whoosh',
    comicLines: ['WUUSCH!', 'TIEF!', 'SEGEL!'],
    minElapsed: 24,
    exclusiveMap: 'sturmklippen',
    canFlee: true,
  },
  sturmvogel: {
    id: 'sturmvogel',
    nameKey: 'target.sturmvogel',
    descKey: 'target.sturmvogel.desc',
    points: 400,
    hp: 1,
    size: 106,
    hitRadius: 34,
    speed: 280,
    weight: 0,
    paths: ['storm', 'zigzag'],
    behavior: 'storm',
    accent: '#7777e4',
    accentDark: '#282a63',
    featherColor: 0xb7b4ff,
    sound: 'thunder',
    comicLines: ['KRRRACK!', 'STURM!', 'WIND!'],
    minElapsed: 0,
    exclusiveMap: 'sturmklippen',
    canFlee: false,
  },
};

export const INTERNAL_BOSS_TYPE = 'boss' as const;

export const TARGET_ORDER: readonly TargetTypeId[] = TARGET_IDS;

export function targetNameKey(id: TargetTypeId): string {
  return TARGET_CONFIGS[id].nameKey;
}

export function targetDescriptionKey(id: TargetTypeId): string {
  return TARGET_CONFIGS[id].descKey;
}
