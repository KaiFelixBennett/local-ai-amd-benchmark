import type { MapId, ModeId, TargetDefinition, TargetKind } from './types';

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;
export const SAVE_KEY = 'moorland-mayhem-save-v2';
export const SAVE_VERSION = 2;

export const MODES: Record<ModeId, {
  nameKey: string;
  duration: number;
  spawnRate: number;
  comboWindow: number;
  autoReload: boolean;
  limitedAmmo: boolean;
  descriptionKey: string;
  color: string;
}> = {
  classic: { nameKey: 'mode.classic', duration: 120, spawnRate: 1.05, comboWindow: 3.8, autoReload: true, limitedAmmo: false, descriptionKey: 'mode.classic.desc', color: '#f4c95d' },
  blitz: { nameKey: 'mode.blitz', duration: 60, spawnRate: 0.48, comboWindow: 2.1, autoReload: true, limitedAmmo: false, descriptionKey: 'mode.blitz.desc', color: '#ff8b6a' },
  precision: { nameKey: 'mode.precision', duration: 120, spawnRate: 1.25, comboWindow: 4.5, autoReload: false, limitedAmmo: true, descriptionKey: 'mode.precision.desc', color: '#8de1c2' },
  endless: { nameKey: 'mode.endless', duration: 0, spawnRate: 0.9, comboWindow: 3.4, autoReload: true, limitedAmmo: false, descriptionKey: 'mode.endless.desc', color: '#c4a7ff' },
  daily: { nameKey: 'mode.daily', duration: 120, spawnRate: 1.0, comboWindow: 3.6, autoReload: true, limitedAmmo: false, descriptionKey: 'mode.daily.desc', color: '#7cc7ff' },
  zen: { nameKey: 'mode.zen', duration: 0, spawnRate: 1.65, comboWindow: 6, autoReload: true, limitedAmmo: false, descriptionKey: 'mode.zen.desc', color: '#b9e39a' },
  tutorial: { nameKey: 'mode.tutorial', duration: 35, spawnRate: 1.3, comboWindow: 6, autoReload: true, limitedAmmo: false, descriptionKey: 'mode.tutorial.desc', color: '#f4c95d' },
};

export const MAPS: Record<MapId, { nameKey: string; descriptionKey: string; color: string; sky: string; unlockLevel: number }> = {
  bog: { nameKey: 'map.bog', descriptionKey: 'map.bog.desc', color: '#e7b76b', sky: '#d98758', unlockLevel: 1 },
  cliffs: { nameKey: 'map.cliffs', descriptionKey: 'map.cliffs.desc', color: '#77c9d4', sky: '#477b91', unlockLevel: 1 },
  moon: { nameKey: 'map.moon', descriptionKey: 'map.moon.desc', color: '#b5a0ff', sky: '#171b46', unlockLevel: 1 },
};

export const TARGETS: Record<TargetKind, TargetDefinition> = {
  moorflatterer: { kind: 'moorflatterer', nameKey: 'target.moorflatterer', basePoints: 100, speed: 105, size: 1, hitRadius: 40, hp: 1, life: 7, color: '#e9a45f', accent: '#fff0c2', rare: false, descriptionKey: 'target.moorflatterer.desc' },
  schnellfeder: { kind: 'schnellfeder', nameKey: 'target.schnellfeder', basePoints: 180, speed: 245, size: 0.72, hitRadius: 30, hp: 1, life: 5.2, color: '#f27c68', accent: '#ffe0a3', rare: false, descriptionKey: 'target.schnellfeder.desc' },
  korkenzieher: { kind: 'korkenzieher', nameKey: 'target.korkenzieher', basePoints: 220, speed: 145, size: 0.9, hitRadius: 35, hp: 1, life: 7.5, color: '#b58be8', accent: '#f5d8ff', rare: false, descriptionKey: 'target.korkenzieher.desc' },
  panzerpelz: { kind: 'panzerpelz', nameKey: 'target.panzerpelz', basePoints: 320, speed: 80, size: 1.18, hitRadius: 45, hp: 3, life: 9, color: '#6f8f82', accent: '#d5c08a', rare: false, descriptionKey: 'target.panzerpelz.desc' },
  goldschnabel: { kind: 'goldschnabel', nameKey: 'target.goldschnabel', basePoints: 900, speed: 135, size: 0.92, hitRadius: 35, hp: 1, life: 5.5, color: '#ffd45e', accent: '#fff7c7', rare: true, descriptionKey: 'target.goldschnabel.desc' },
  nebelfluesterer: { kind: 'nebelfluesterer', nameKey: 'target.nebelfluesterer', basePoints: 280, speed: 115, size: 0.95, hitRadius: 40, hp: 1, life: 7, color: '#a5c9c0', accent: '#e5fff4', rare: false, descriptionKey: 'target.nebelfluesterer.desc' },
  taeuscher: { kind: 'taeuscher', nameKey: 'target.taeuscher', basePoints: 600, speed: 125, size: 1, hitRadius: 40, hp: 1, life: 6.5, color: '#e78ca8', accent: '#ffe2ed', rare: true, descriptionKey: 'target.taeuscher.desc' },
  'schwarmvoegel': { kind: 'schwarmvoegel', nameKey: 'target.schwarmvoegel', basePoints: 140, speed: 175, size: 0.7, hitRadius: 30, hp: 1, life: 6, color: '#8dc9e8', accent: '#e5f7ff', rare: false, descriptionKey: 'target.schwarmvoegel.desc' },
  kurvensegler: { kind: 'kurvensegler', nameKey: 'target.kurvensegler', basePoints: 240, speed: 155, size: 1.05, hitRadius: 45, hp: 1, life: 8, color: '#e8c477', accent: '#fff0b0', rare: false, descriptionKey: 'target.kurvensegler.desc' },
  sturmvogel: { kind: 'sturmvogel', nameKey: 'target.sturmvogel', basePoints: 350, speed: 230, size: 0.9, hitRadius: 35, hp: 1, life: 6, color: '#718aa9', accent: '#d5e5ff', rare: false, descriptionKey: 'target.sturmvogel.desc' },
  'boss-gepanzert': { kind: 'boss-gepanzert', nameKey: 'boss.armored', basePoints: 2500, speed: 65, size: 2.1, hitRadius: 90, hp: 10, life: 24, color: '#66877b', accent: '#e0bd72', rare: true, descriptionKey: 'boss.armored.desc' },
  'boss-akrobat': { kind: 'boss-akrobat', nameKey: 'boss.acrobat', basePoints: 3000, speed: 270, size: 1.65, hitRadius: 70, hp: 8, life: 20, color: '#f07d75', accent: '#ffe09a', rare: true, descriptionKey: 'boss.acrobat.desc' },
  'boss-nacht': { kind: 'boss-nacht', nameKey: 'boss.night', basePoints: 3500, speed: 105, size: 1.9, hitRadius: 80, hp: 12, life: 25, color: '#8d79c7', accent: '#b9f4e5', rare: true, descriptionKey: 'boss.night.desc' },
};

export const EVENT_DEFINITIONS: Record<string, { titleKey: string; subtitleKey: string; duration: number; multiplier: number }> = {
  fog: { titleKey: 'event.fog', subtitleKey: 'event.fog.sub', duration: 12, multiplier: 1.25 },
  wind: { titleKey: 'event.wind', subtitleKey: 'event.wind.sub', duration: 12, multiplier: 1.2 },
  storm: { titleKey: 'event.storm', subtitleKey: 'event.storm.sub', duration: 14, multiplier: 1.5 },
  'golden-flock': { titleKey: 'event.goldenFlock', subtitleKey: 'event.goldenFlock.sub', duration: 10, multiplier: 2 },
  moon: { titleKey: 'event.moon', subtitleKey: 'event.moon.sub', duration: 14, multiplier: 1.4 },
  'mass-start': { titleKey: 'event.massStart', subtitleKey: 'event.massStart.sub', duration: 10, multiplier: 1.5 },
  balloons: { titleKey: 'event.balloons', subtitleKey: 'event.balloons.sub', duration: 12, multiplier: 1.35 },
  'rain-front': { titleKey: 'event.rainFront', subtitleKey: 'event.rainFront.sub', duration: 12, multiplier: 1.3 },
  'frog-concert': { titleKey: 'event.frogConcert', subtitleKey: 'event.frogConcert.sub', duration: 12, multiplier: 1.25 },
  fireflies: { titleKey: 'event.fireflies', subtitleKey: 'event.fireflies.sub', duration: 14, multiplier: 1.4 },
  'time-rift': { titleKey: 'event.timeRift', subtitleKey: 'event.timeRift.sub', duration: 5, multiplier: 2 },
  boss: { titleKey: 'event.boss', subtitleKey: 'event.boss.sub', duration: 20, multiplier: 1.5 },
  featherstorm: { titleKey: 'event.featherstorm', subtitleKey: 'event.featherstorm.sub', duration: 12, multiplier: 2 },
};

export const CROSSHAIRS = [
  { id: 'classic', name: 'Classic', color: '#fff3c4', unlockLevel: 1 },
  { id: 'mint', name: 'Mint', color: '#8de1c2', unlockLevel: 2 },
  { id: 'rose', name: 'Rose', color: '#ff9eb5', unlockLevel: 3 },
  { id: 'violet', name: 'Violet', color: '#c4a7ff', unlockLevel: 4 },
] as const;

export const ACHIEVEMENTS = [
  { id: 'first-blood', nameKey: 'ach.firstBlood', descriptionKey: 'ach.firstBlood.desc' },
  { id: 'perfect-five', nameKey: 'ach.perfectFive', descriptionKey: 'ach.perfectFive.desc' },
  { id: 'combo-twenty', nameKey: 'ach.comboTwenty', descriptionKey: 'ach.comboTwenty.desc' },
  { id: 'chain-five', nameKey: 'ach.chainFive', descriptionKey: 'ach.chainFive.desc' },
  { id: 'boss-slayer', nameKey: 'ach.bossSlayer', descriptionKey: 'ach.bossSlayer.desc' },
  { id: 'gold-storm', nameKey: 'ach.goldStorm', descriptionKey: 'ach.goldStorm.desc' },
  { id: 'accuracy-eighty', nameKey: 'ach.accuracyEighty', descriptionKey: 'ach.accuracyEighty.desc' },
  { id: 'daily-regular', nameKey: 'ach.dailyRegular', descriptionKey: 'ach.dailyRegular.desc' },
] as const;

export const CHALLENGES = [
  { id: 'clean-twenty', nameKey: 'challenge.cleanTwenty', target: 20 },
  { id: 'perfect-five', nameKey: 'challenge.perfectFive', target: 5 },
  { id: 'flock-three', nameKey: 'challenge.flockThree', target: 3 },
  { id: 'boss-clean', nameKey: 'challenge.bossClean', target: 1 },
  { id: 'hidden-bog', nameKey: 'challenge.hiddenBog', target: 6 },
  { id: 'accuracy-eighty', nameKey: 'challenge.accuracyEighty', target: 80 },
  { id: 'chain-five', nameKey: 'challenge.chainFive', target: 5 },
  { id: 'gold-storm', nameKey: 'challenge.goldStorm', target: 1 },
] as const;
