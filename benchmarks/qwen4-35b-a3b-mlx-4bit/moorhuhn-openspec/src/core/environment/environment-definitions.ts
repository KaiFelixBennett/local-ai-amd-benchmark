/**
 * Data-driven interactive environment objects. Anchors are fractions of the
 * scene width/height so layouts scale with the 16:9 canvas.
 */
import type { MapId } from '../maps/map-definitions';

export type EnvironmentTypeId =
  | 'windmill'
  | 'lantern'
  | 'cans'
  | 'bell'
  | 'scarecrow'
  | 'mushroom'
  | 'water'
  | 'bucket'
  | 'weathervane'
  | 'bottle'
  | 'holzkasten'
  | 'leuchtturm'
  | 'lichtpflanze';

export type EnvironmentHumorId =
  | 'clatter'
  | 'flicker'
  | 'rattle'
  | 'ding'
  | 'collapse'
  | 'spore-pop'
  | 'splash'
  | 'drop'
  | 'spin'
  | 'shatter';

export interface EnvironmentDefinition {
  id: EnvironmentTypeId;
  label: string;
  hitRadius: number;
  baseScore: number;
  humor: EnvironmentHumorId;
  /** 0..1 anchor position on the scene. */
  anchor: { x: number; y: number };
  /** Maps this object belongs to; omitted means available everywhere. */
  maps?: readonly MapId[];
}

export const ENVIRONMENT_IDS: readonly EnvironmentTypeId[] = [
  'windmill',
  'lantern',
  'cans',
  'bell',
  'scarecrow',
  'mushroom',
  'water',
  'bucket',
  'weathervane',
  'bottle',
  'holzkasten',
  'leuchtturm',
  'lichtpflanze',
];

export const ENVIRONMENT_DEFINITIONS: Record<EnvironmentTypeId, EnvironmentDefinition> = {
  windmill: {
    id: 'windmill',
    label: 'Windrad',
    hitRadius: 46,
    baseScore: 60,
    humor: 'spin',
    anchor: { x: 0.84, y: 0.26 },
  },
  lantern: {
    id: 'lantern',
    label: 'Laterne',
    hitRadius: 26,
    baseScore: 40,
    humor: 'flicker',
    anchor: { x: 0.12, y: 0.4 },
  },
  cans: {
    id: 'cans',
    label: 'Dosen',
    hitRadius: 30,
    baseScore: 35,
    humor: 'rattle',
    anchor: { x: 0.3, y: 0.78 },
  },
  bell: {
    id: 'bell',
    label: 'Glocke',
    hitRadius: 28,
    baseScore: 70,
    humor: 'ding',
    anchor: { x: 0.62, y: 0.2 },
  },
  scarecrow: {
    id: 'scarecrow',
    label: 'Vogelscheuche',
    hitRadius: 38,
    baseScore: 50,
    humor: 'collapse',
    anchor: { x: 0.45, y: 0.6 },
  },
  mushroom: {
    id: 'mushroom',
    label: 'Pilz',
    hitRadius: 24,
    baseScore: 30,
    humor: 'spore-pop',
    anchor: { x: 0.2, y: 0.86 },
  },
  water: {
    id: 'water',
    label: 'Wasserfläche',
    hitRadius: 44,
    baseScore: 25,
    humor: 'splash',
    anchor: { x: 0.7, y: 0.88 },
  },
  bucket: {
    id: 'bucket',
    label: 'Eimer',
    hitRadius: 24,
    baseScore: 45,
    humor: 'drop',
    anchor: { x: 0.55, y: 0.38 },
  },
  weathervane: {
    id: 'weathervane',
    label: 'Wetterfahne',
    hitRadius: 22,
    baseScore: 55,
    humor: 'spin',
    anchor: { x: 0.84, y: 0.1 },
  },
  bottle: {
    id: 'bottle',
    label: 'Flasche',
    hitRadius: 18,
    baseScore: 65,
    humor: 'shatter',
    anchor: { x: 0.08, y: 0.8 },
  },
  // Nebelmoor exclusive: rotten moor timber that collapses into spores.
  holzkasten: {
    id: 'holzkasten',
    label: 'Holzkasten',
    hitRadius: 30,
    baseScore: 45,
    humor: 'collapse',
    anchor: { x: 0.36, y: 0.62 },
    maps: ['nebelmoor'],
  },
  // Sturmklippen exclusive: the coast lighthouse, its beam scares gulls.
  leuchtturm: {
    id: 'leuchtturm',
    label: 'Leuchtturm',
    hitRadius: 40,
    baseScore: 80,
    humor: 'flicker',
    anchor: { x: 0.05, y: 0.32 },
    maps: ['sturmklippen'],
  },
  // Mondbruch exclusive: glowing plant whose bulbs lure wisps.
  lichtpflanze: {
    id: 'lichtpflanze',
    label: 'Lichtpflanze',
    hitRadius: 26,
    baseScore: 55,
    humor: 'spore-pop',
    anchor: { x: 0.33, y: 0.88 },
    maps: ['mondbruch'],
  },
};