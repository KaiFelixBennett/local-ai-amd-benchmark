import type { MapId, TargetTypeId } from '../types';

/** Interaktive Umgebung + Kettenreaktionen je Schauplatz. */

export type InteractableKind =
  | 'windmill'
  | 'lamp'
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
  | 'fireflies'
  | 'wisp'
  | 'lighthouse'
  | 'boat'
  | 'gullnest'
  | 'glowplant'
  | 'gravestone'
  | 'feeder'
  | 'barrel'
  // Deko-/Übungsobjekte (Tutorial, Schießstand-Flair):
  | 'hootch'
  | 'haybale'
  | 'campfire'
  | 'gnarledtree'
  | 'targetroundel'
  | 'banner';

export type InteractableEffect =
  | { type: 'points'; value: number }
  | { type: 'bonusTime' }
  | { type: 'slowmo' }
  | { type: 'mult' }
  | { type: 'spawnTarget'; target: TargetTypeId }
  | { type: 'scare' }
  | { type: 'chain' };

export interface InteractableDef {
  id: string;
  kind: InteractableKind;
  x: number; // 0..1
  y: number; // 0..1
  hidden?: boolean; // versteckt -> Achievement "alle finden"
  points: number;
  oneShot?: boolean;
  effect?: InteractableEffect;
  chainNext?: { id: string; delayMs: number };
}

export interface MapPalette {
  skyTop: string;
  skyBottom: string;
  hillFar: string;
  hillNear: string;
  ground: string;
  water: string;
  accent: string;
  fog: string;
  vignette: string;
  lightTint: string;
}

export interface MapDef {
  id: MapId;
  palette: MapPalette;
  parallaxFar: number;
  parallaxNear: number;
  ambient: ('wind' | 'water' | 'frogs' | 'nightbirds' | 'waves' | 'crickets')[];
  exclusiveTarget: TargetTypeId;
  specialEvent: 'lighthousebeam' | 'ghostflock' | 'tidesurge';
  interactables: InteractableDef[];
  weatherBase: 'calm' | 'windy' | 'misty';
  windStrength: number; // Grundwind px/s
  unlockLevel: number;
  /** Anzahl versteckter interaktiver Objekte für "map_explorer" */
  hiddenTotal: number;
}

export const MAP_DEFS: Record<MapId, MapDef> = {
  moor: {
    id: 'moor',
    palette: {
      skyTop: '#3b6ea5',
      skyBottom: '#e8a15c',
      hillFar: '#6f8f5a',
      hillNear: '#4b6b40',
      ground: '#38542f',
      water: '#4a7a8c',
      accent: '#d9b45b',
      fog: '#cfd8d2',
      vignette: '#1c2416',
      lightTint: '#ffd9a0',
    },
    parallaxFar: 6,
    parallaxNear: 16,
    ambient: ['water', 'frogs'],
    exclusiveTarget: 'reedpiper',
    specialEvent: 'tidesurge',
    weatherBase: 'misty',
    windStrength: 18,
    unlockLevel: 1,
    hiddenTotal: 5,
    interactables: [
      { id: 'moor_windmill', kind: 'windmill', x: 0.14, y: 0.44, points: 120, effect: { type: 'chain' }, chainNext: { id: 'moor_bucket', delayMs: 700 } },
      { id: 'moor_bucket', kind: 'bucket', x: 0.22, y: 0.62, hidden: true, points: 100, chainNext: { id: 'moor_bell', delayMs: 800 }, effect: { type: 'spawnTarget', target: 'flatterer' } },
      { id: 'moor_bell', kind: 'bell', x: 0.3, y: 0.5, points: 150, chainNext: { id: 'moor_wagon', delayMs: 800 } },
      { id: 'moor_wagon', kind: 'wagon', x: 0.42, y: 0.72, points: 130, chainNext: { id: 'moor_reeds', delayMs: 900 }, effect: { type: 'scare' } },
      { id: 'moor_reeds', kind: 'reeds', x: 0.55, y: 0.8, points: 90, effect: { type: 'spawnTarget', target: 'reedpiper' } },
      { id: 'moor_cans', kind: 'cans', x: 0.7, y: 0.68, points: 70, oneShot: true, effect: { type: 'points', value: 70 } },
      { id: 'moor_sign', kind: 'sign', x: 0.8, y: 0.66, points: 80, effect: { type: 'chain' }, chainNext: { id: 'moor_lamp', delayMs: 750 } },
      { id: 'moor_lamp', kind: 'lamp', x: 0.88, y: 0.55, hidden: true, points: 110, effect: { type: 'mult' } },
      { id: 'moor_water', kind: 'water', x: 0.36, y: 0.88, points: 60, effect: { type: 'slowmo' } },
      { id: 'moor_pumpkin', kind: 'pumpkin', x: 0.64, y: 0.84, hidden: true, points: 90, effect: { type: 'spawnTarget', target: 'goldbill' } },
      { id: 'moor_mushroom', kind: 'mushroom', x: 0.48, y: 0.9, hidden: true, points: 70, effect: { type: 'slowmo' } },
      { id: 'moor_treehollow', kind: 'treehollow', x: 0.06, y: 0.7, points: 100, effect: { type: 'bonusTime' } },
      { id: 'moor_scarecrow', kind: 'scarecrow', x: 0.93, y: 0.74, points: 130, effect: { type: 'scare' } },
      { id: 'moor_gnarledtree', kind: 'gnarledtree', x: 0.5, y: 0.58, points: 90, effect: { type: 'scare' } },
      { id: 'moor_haybale', kind: 'haybale', x: 0.76, y: 0.86, hidden: true, points: 60, effect: { type: 'spawnTarget', target: 'flatterer' } },
    ],
  },
  cliffs: {
    id: 'cliffs',
    palette: {
      skyTop: '#2c4a63',
      skyBottom: '#8fb6c9',
      hillFar: '#5d7787',
      hillNear: '#44586a',
      ground: '#57604f',
      water: '#2f6d86',
      accent: '#e5e0c8',
      fog: '#b9c8cf',
      vignette: '#16242e',
      lightTint: '#cfe6ef',
    },
    parallaxFar: 10,
    parallaxNear: 24,
    ambient: ['waves', 'wind'],
    exclusiveTarget: 'cliffdasher',
    specialEvent: 'lighthousebeam',
    weatherBase: 'windy',
    windStrength: 60,
    unlockLevel: 3,
    hiddenTotal: 4,
    interactables: [
      { id: 'cliff_lighthouse', kind: 'lighthouse', x: 0.9, y: 0.4, points: 200, chainNext: { id: 'cliff_weathervane', delayMs: 700 }, effect: { type: 'chain' } },
      { id: 'cliff_weathervane', kind: 'weathervane', x: 0.78, y: 0.6, points: 120, chainNext: { id: 'cliff_cans', delayMs: 700 } },
      { id: 'cliff_cans', kind: 'cans', x: 0.66, y: 0.7, points: 70, oneShot: true, chainNext: { id: 'cliff_boat', delayMs: 800 } },
      { id: 'cliff_boat', kind: 'boat', x: 0.5, y: 0.86, hidden: true, points: 140, chainNext: { id: 'cliff_gullnest', delayMs: 900 }, effect: { type: 'scare' } },
      { id: 'cliff_gullnest', kind: 'gullnest', x: 0.34, y: 0.76, points: 160, effect: { type: 'spawnTarget', target: 'cliffdasher' } },
      { id: 'cliff_water', kind: 'water', x: 0.2, y: 0.9, points: 60, effect: { type: 'slowmo' } },
      { id: 'cliff_sign', kind: 'sign', x: 0.58, y: 0.62, points: 80, effect: { type: 'chain' }, chainNext: { id: 'cliff_barrel', delayMs: 700 } },
      { id: 'cliff_barrel', kind: 'barrel', x: 0.72, y: 0.8, hidden: true, points: 90, effect: { type: 'points', value: 90 } },
      { id: 'cliff_lamp', kind: 'lamp', x: 0.1, y: 0.66, hidden: true, points: 110, effect: { type: 'mult' } },
      { id: 'cliff_bottle', kind: 'bottle', x: 0.42, y: 0.92, hidden: true, points: 100, effect: { type: 'bonusTime' } },
      { id: 'cliff_reeds', kind: 'reeds', x: 0.28, y: 0.82, points: 80, effect: { type: 'scare' } },
      { id: 'cliff_feeder', kind: 'feeder', x: 0.04, y: 0.52, points: 120 },
    ],
  },
  moonmire: {
    id: 'moonmire',
    palette: {
      skyTop: '#0e1630',
      skyBottom: '#26304f',
      hillFar: '#2c3a52',
      hillNear: '#20293c',
      ground: '#171f2c',
      water: '#1d3747',
      accent: '#8fd6c8',
      fog: '#5a6f86',
      vignette: '#05080f',
      lightTint: '#a8d8e8',
    },
    parallaxFar: 5,
    parallaxNear: 13,
    ambient: ['nightbirds', 'crickets'],
    exclusiveTarget: 'moonwing',
    specialEvent: 'ghostflock',
    weatherBase: 'misty',
    windStrength: 10,
    unlockLevel: 5,
    hiddenTotal: 6,
    interactables: [
      { id: 'moon_wisp', kind: 'wisp', x: 0.16, y: 0.5, hidden: true, points: 140, chainNext: { id: 'moon_treehollow', delayMs: 800 }, effect: { type: 'chain' } },
      { id: 'moon_treehollow', kind: 'treehollow', x: 0.28, y: 0.68, points: 100, chainNext: { id: 'moon_glowplant', delayMs: 800 }, effect: { type: 'spawnTarget', target: 'moonwing' } },
      { id: 'moon_glowplant', kind: 'glowplant', x: 0.4, y: 0.8, points: 120, chainNext: { id: 'moon_gravestone', delayMs: 800 } },
      { id: 'moon_gravestone', kind: 'gravestone', x: 0.54, y: 0.72, hidden: true, points: 150, chainNext: { id: 'moon_fireflies', delayMs: 900 }, effect: { type: 'spawnTarget', target: 'fogwhisper' } },
      { id: 'moon_fireflies', kind: 'fireflies', x: 0.66, y: 0.58, points: 110, effect: { type: 'mult' } },
      { id: 'moon_lamp', kind: 'lamp', x: 0.76, y: 0.64, points: 110, effect: { type: 'mult' } },
      { id: 'moon_sign', kind: 'sign', x: 0.86, y: 0.7, hidden: true, points: 80 },
      { id: 'moon_water', kind: 'water', x: 0.48, y: 0.9, points: 60, effect: { type: 'slowmo' } },
      { id: 'moon_mushroom', kind: 'mushroom', x: 0.34, y: 0.92, hidden: true, points: 70, effect: { type: 'slowmo' } },
      { id: 'moon_bell', kind: 'bell', x: 0.6, y: 0.44, hidden: true, points: 150, effect: { type: 'bonusTime' } },
      { id: 'moon_scarecrow', kind: 'scarecrow', x: 0.08, y: 0.74, points: 130, effect: { type: 'scare' } },
      { id: 'moon_wagon', kind: 'wagon', x: 0.92, y: 0.8, points: 130 },
      { id: 'moon_campfire', kind: 'campfire', x: 0.72, y: 0.9, hidden: true, points: 100, effect: { type: 'mult' } },
    ],
  },
};

/** Alle Ketten als Startknoten (für Debug & Achievements zählbar). */
export function chainStarts(mapId: MapId): InteractableDef[] {
  const defs = MAP_DEFS[mapId].interactables;
  const linked = new Set(defs.map((d) => d.chainNext?.id).filter(Boolean) as string[]);
  return defs.filter((d) => d.effect?.type === 'chain' || (d.chainNext && !linked.has(d.id)));
}
