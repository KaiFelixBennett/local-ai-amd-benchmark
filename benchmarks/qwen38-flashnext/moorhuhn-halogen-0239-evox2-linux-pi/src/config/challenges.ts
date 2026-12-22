import type { AchievementCondition } from '../logic/types';

export interface ChallengeDef {
  id: string;
  nameKey: string;
  descKey: string;
  condition: AchievementCondition;
  xp: number;
  feathers: number;
  badge?: string;
}

export const CHALLENGES: ChallengeDef[] = [
  {
    id: 'c20nodds',
    nameKey: 'ch.c20nodds.name',
    descKey: 'ch.c20nodds.desc',
    condition: { type: 'hitsWithoutMiss', value: 20 },
    xp: 120,
    feathers: 40,
    badge: 'badge_steeady',
  },
  {
    id: 'c5perfect',
    nameKey: 'ch.c5perfect.name',
    descKey: 'ch.c5perfect.desc',
    condition: { type: 'perfectStreak', value: 5 },
    xp: 100,
    feathers: 35,
  },
  {
    id: 'cSwarm3s',
    nameKey: 'ch.cSwarm3s.name',
    descKey: 'ch.cSwarm3s.desc',
    condition: { type: 'swarmInWindow', value: 5 },
    xp: 150,
    feathers: 50,
  },
  {
    id: 'cBossClean',
    nameKey: 'ch.cBossClean.name',
    descKey: 'ch.cBossClean.desc',
    condition: { type: 'bossWithoutMiss', value: 1 },
    xp: 250,
    feathers: 80,
    badge: 'badge_bossbreaker',
  },
  {
    id: 'cHiddenFen',
    nameKey: 'ch.cHiddenFen.name',
    descKey: 'ch.cHiddenFen.desc',
    condition: { type: 'findHiddenObjects', value: 4, arg: 'nebelfenn' },
    xp: 180,
    feathers: 60,
  },
  {
    id: 'cAcc80',
    nameKey: 'ch.cAcc80.name',
    descKey: 'ch.cAcc80.desc',
    condition: { type: 'roundAccuracy', value: 0.8 },
    xp: 200,
    feathers: 70,
    badge: 'badge_hawk',
  },
  {
    id: 'cChain5',
    nameKey: 'ch.cChain5.name',
    descKey: 'ch.cChain5.desc',
    condition: { type: 'chainStations', value: 5 },
    xp: 220,
    feathers: 75,
  },
  {
    id: 'cGoldStorm',
    nameKey: 'ch.cGoldStorm.name',
    descKey: 'ch.cGoldStorm.desc',
    condition: { type: 'goldDuringEvent', value: 1, arg: 'thunderstorm' },
    xp: 300,
    feathers: 100,
    badge: 'badge_stormgold',
  },
  {
    id: 'cTotalKills',
    nameKey: 'ch.cTotalKills.name',
    descKey: 'ch.cTotalKills.desc',
    condition: { type: 'totalKills', value: 500 },
    xp: 150,
    feathers: 50,
  },
  {
    id: 'cMultikill3',
    nameKey: 'ch.cMultikill3.name',
    descKey: 'ch.cMultikill3.desc',
    condition: { type: 'multikill', value: 3 },
    xp: 180,
    feathers: 60,
  },
  {
    id: 'cTotalScore',
    nameKey: 'ch.cTotalScore.name',
    descKey: 'ch.cTotalScore.desc',
    condition: { type: 'totalScore', value: 50000 },
    xp: 200,
    feathers: 70,
  },
];

/** Shop items (purely cosmetic, in-game currency only). */
export interface ShopItem {
  id: string;
  kind: 'crosshair' | 'hud' | 'skin';
  nameKey: string;
  cost: number;
  unlockLevel: number;
}

export const SHOP_ITEMS: ShopItem[] = [
  { id: 'classic', kind: 'crosshair', nameKey: 'shop.crosshair.classic', cost: 0, unlockLevel: 1 },
  { id: 'ring', kind: 'crosshair', nameKey: 'shop.crosshair.ring', cost: 200, unlockLevel: 2 },
  { id: 'dots', kind: 'crosshair', nameKey: 'shop.crosshair.dots', cost: 350, unlockLevel: 3 },
  { id: 'notch', kind: 'crosshair', nameKey: 'shop.crosshair.notch', cost: 500, unlockLevel: 5 },
  {
    id: 'feather',
    kind: 'crosshair',
    nameKey: 'shop.crosshair.feather',
    cost: 800,
    unlockLevel: 8,
  },
  { id: 'moor', kind: 'hud', nameKey: 'shop.hud.moor', cost: 0, unlockLevel: 1 },
  { id: 'dusk', kind: 'hud', nameKey: 'shop.hud.dusk', cost: 400, unlockLevel: 4 },
  { id: 'minimal', kind: 'hud', nameKey: 'shop.hud.minimal', cost: 700, unlockLevel: 6 },
  { id: 'standard', kind: 'skin', nameKey: 'shop.skin.standard', cost: 0, unlockLevel: 1 },
  { id: 'brass', kind: 'skin', nameKey: 'shop.skin.brass', cost: 500, unlockLevel: 5 },
  { id: 'moss', kind: 'skin', nameKey: 'shop.skin.moss', cost: 650, unlockLevel: 7 },
];
