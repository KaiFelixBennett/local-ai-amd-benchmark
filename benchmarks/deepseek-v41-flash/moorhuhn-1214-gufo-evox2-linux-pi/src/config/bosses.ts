import type { MapId } from './maps';

export type BossId = 'panzerkoloss' | 'windschnitter' | 'schattenruf';

export interface BossConfig {
  id: BossId;
  nameKey: string;
  titleKey: string;
  mapId: MapId;
  maxHp: number;
  size: number;
  hitRadius: number;
  hitPoints: number;
  rewardPoints: number;
  introMs: number;
  fightMs: number;
  featherColor: number;
  accent: string;
  accentDark: string;
  flightKind: 'swoop' | 'lissajous' | 'phantom';
}

export const BOSS_IDS: readonly BossId[] = ['panzerkoloss', 'windschnitter', 'schattenruf'];

export const BOSS_CONFIGS: Record<BossId, BossConfig> = {
  panzerkoloss: {
    id: 'panzerkoloss',
    nameKey: 'boss.panzerkoloss',
    titleKey: 'boss.panzerkoloss.title',
    mapId: 'nebelmoor',
    maxHp: 9,
    size: 248,
    hitRadius: 78,
    hitPoints: 180,
    rewardPoints: 2400,
    introMs: 1700,
    fightMs: 20_000,
    featherColor: 0xdac698,
    accent: '#b98a4c',
    accentDark: '#53412c',
    flightKind: 'swoop',
  },
  windschnitter: {
    id: 'windschnitter',
    nameKey: 'boss.windschnitter',
    titleKey: 'boss.windschnitter.title',
    mapId: 'sturmklippen',
    maxHp: 7,
    size: 188,
    hitRadius: 54,
    hitPoints: 210,
    rewardPoints: 2900,
    introMs: 1500,
    fightMs: 18_000,
    featherColor: 0xffb25e,
    accent: '#f07c44',
    accentDark: '#4b3b74',
    flightKind: 'lissajous',
  },
  schattenruf: {
    id: 'schattenruf',
    nameKey: 'boss.schattenruf',
    titleKey: 'boss.schattenruf.title',
    mapId: 'mondbruch',
    maxHp: 8,
    size: 214,
    hitRadius: 64,
    hitPoints: 230,
    rewardPoints: 3400,
    introMs: 1700,
    fightMs: 20_000,
    featherColor: 0x9bc9ff,
    accent: '#7f86ff',
    accentDark: '#29234f',
    flightKind: 'phantom',
  },
};

export function bossForMap(mapId: MapId): BossId {
  return BOSS_IDS.find((id) => BOSS_CONFIGS[id].mapId === mapId) ?? 'panzerkoloss';
}
