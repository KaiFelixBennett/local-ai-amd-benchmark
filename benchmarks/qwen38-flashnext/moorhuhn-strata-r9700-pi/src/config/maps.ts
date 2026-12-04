/** Location (map) definitions: palette, parallax recipe, weather, exclusive content. */

import type { MapId, TargetKindId } from '../core/types';

export interface SkyStop {
  at: number;
  color: string;
}

export interface MapPalette {
  accent: string;
  water: string;
  waterLight: string;
  reed: string;
  reedDark: string;
  wood: string;
  woodDark: string;
  stone: string;
  grass: string;
  grassDark: string;
  silhouetteFar: string;
  silhouetteMid: string;
  silhouetteNear: string;
  haze: string;
  light: string;
  ground: string;
  groundDark: string;
}

export interface MapLighting {
  ambient: string;
  key: string;
  fill: string;
  vignette: string;
  bloomStrength: number;
}

export interface MapDef {
  id: MapId;
  nameKey: string;
  blurbKey: string;
  timeOfDay: 'dusk' | 'storm' | 'night';
  sky: {
    stops: SkyStop[];
    orb: { kind: 'sun' | 'moon'; x: number; y: number; r: number; color: string; glow: string };
    stars: number;
    clouds: { color: string; count: number; speed: number };
  };
  fog: { color: string; density: number; bands: number };
  weather: { rain: 'none' | 'light' | 'heavy'; wind: number; lightning: boolean; gusts: boolean };
  water: { enabled: boolean; y: number; height: number; rippleColor: string };
  palette: MapPalette;
  lighting: MapLighting;
  ambientBeds: string[];
  exclusiveTargets: TargetKindId[];
  exclusiveEnv: string[];
  specialEvent: string;
  secretChain: string;
  unlockLevel: number;
  icon: string;
  /** normalized placements of interactable scenery for this map */
  scenery: { id: string; x: number; y: number; depth: number; flip?: boolean }[];
}

export const MAPS: Record<MapId, MapDef> = {
  nebelmoor: {
    id: 'nebelmoor',
    nameKey: 'map.nebelmoor',
    blurbKey: 'map.nebelmoor.blurb',
    timeOfDay: 'dusk',
    sky: {
      stops: [
        { at: 0, color: '#2c3f63' },
        { at: 0.32, color: '#6b6a90' },
        { at: 0.55, color: '#c98a63' },
        { at: 0.72, color: '#f0b46a' },
        { at: 1, color: '#f8d79b' },
      ],
      orb: { kind: 'sun', x: 0.7, y: 0.34, r: 92, color: '#ffe6a8', glow: '#ffbd63' },
      stars: 0,
      clouds: { color: '#f3c9a0', count: 7, speed: 6 },
    },
    fog: { color: '#e8d9c2', density: 0.34, bands: 4 },
    weather: { rain: 'none', wind: 22, lightning: false, gusts: false },
    water: { enabled: true, y: 0.74, height: 0.26, rippleColor: '#ffe2b0' },
    palette: {
      accent: '#f3c14e',
      water: '#3f5f78',
      waterLight: '#8fb6c9',
      reed: '#7d8f4a',
      reedDark: '#4d5c2c',
      wood: '#8a6a44',
      woodDark: '#4d3722',
      stone: '#8d8a83',
      grass: '#6f8a3f',
      grassDark: '#3f5324',
      silhouetteFar: '#6a6b85',
      silhouetteMid: '#464a5c',
      silhouetteNear: '#242833',
      haze: '#f5d9a8',
      light: '#ffd9a0',
      ground: '#5d6a35',
      groundDark: '#39421f',
    },
    lighting: {
      ambient: '#f3cfa0',
      key: '#ffd18a',
      fill: '#7f90b8',
      vignette: 'rgba(40,24,10,0.55)',
      bloomStrength: 0.5,
    },
    ambientBeds: ['wind', 'water', 'insects'],
    exclusiveTargets: ['nebelfluesterer'],
    exclusiveEnv: ['windmill', 'lantern', 'cans', 'sign', 'bell', 'bucket', 'mushrooms', 'water', 'wagon'],
    specialEvent: 'event.mistbank',
    secretChain: 'chain.bucketbell',
    unlockLevel: 1,
    icon: '🌾',
    scenery: [
      { id: 'windmill', x: 0.165, y: 0.5, depth: 0.44 },
      { id: 'lantern', x: 0.085, y: 0.66, depth: 0.3 },
      { id: 'cans', x: 0.34, y: 0.79, depth: 0.18 },
      { id: 'sign', x: 0.62, y: 0.76, depth: 0.24 },
      { id: 'bell', x: 0.83, y: 0.52, depth: 0.5 },
      { id: 'bucket', x: 0.72, y: 0.36, depth: 0.55 },
      { id: 'mushrooms', x: 0.46, y: 0.86, depth: 0.12 },
      { id: 'water', x: 0.55, y: 0.8, depth: 0.1 },
      { id: 'wagon', x: 0.9, y: 0.74, depth: 0.3 },
      { id: 'treehollow', x: 0.052, y: 0.52, depth: 0.38 },
      { id: 'reeds', x: 0.28, y: 0.84, depth: 0.08 },
    ],
  },
  sturmklippen: {
    id: 'sturmklippen',
    nameKey: 'map.sturmklippen',
    blurbKey: 'map.sturmklippen.blurb',
    timeOfDay: 'storm',
    sky: {
      stops: [
        { at: 0, color: '#17222f' },
        { at: 0.3, color: '#33485c' },
        { at: 0.58, color: '#5f7c8f' },
        { at: 0.78, color: '#8fa8b4' },
        { at: 1, color: '#c3d3d6' },
      ],
      orb: { kind: 'sun', x: 0.24, y: 0.3, r: 60, color: '#e7f0f2', glow: '#a8c6cf' },
      stars: 0,
      clouds: { color: '#7f95a4', count: 12, speed: 46 },
    },
    fog: { color: '#c8d6dd', density: 0.22, bands: 3 },
    weather: { rain: 'heavy', wind: 110, lightning: true, gusts: true },
    water: { enabled: true, y: 0.66, height: 0.34, rippleColor: '#dff0f5' },
    palette: {
      accent: '#6fd3e8',
      water: '#26465c',
      waterLight: '#7fb2c6',
      reed: '#5f7a6a',
      reedDark: '#374a41',
      wood: '#6c5a48',
      woodDark: '#3a2e22',
      stone: '#77808a',
      grass: '#4f7a5c',
      grassDark: '#2d4a38',
      silhouetteFar: '#44586a',
      silhouetteMid: '#2c3d4c',
      silhouetteNear: '#182430',
      haze: '#b7ccd6',
      light: '#dceef5',
      ground: '#40614c',
      groundDark: '#26402f',
    },
    lighting: {
      ambient: '#a9c3d2',
      key: '#dbeef7',
      fill: '#4f6b80',
      vignette: 'rgba(10,22,32,0.6)',
      bloomStrength: 0.42,
    },
    ambientBeds: ['wind', 'sea', 'rain', 'gulls'],
    exclusiveTargets: ['sturmvogel'],
    exclusiveEnv: ['lighthouse', 'weathervane', 'crate', 'buoy', 'rope', 'kelp', 'lantern'],
    specialEvent: 'event.rainfront',
    secretChain: 'chain.lighthousebeam',
    unlockLevel: 3,
    icon: '🌊',
    scenery: [
      { id: 'lighthouse', x: 0.86, y: 0.3, depth: 0.72 },
      { id: 'weathervane', x: 0.14, y: 0.42, depth: 0.58 },
      { id: 'lantern', x: 0.08, y: 0.6, depth: 0.28 },
      { id: 'crate', x: 0.4, y: 0.8, depth: 0.16 },
      { id: 'buoy', x: 0.66, y: 0.78, depth: 0.2 },
      { id: 'rope', x: 0.52, y: 0.44, depth: 0.5 },
      { id: 'kelp', x: 0.24, y: 0.86, depth: 0.08 },
      { id: 'water', x: 0.55, y: 0.76, depth: 0.06 },
      { id: 'cans', x: 0.74, y: 0.82, depth: 0.14 },
    ],
  },
  mondbruch: {
    id: 'mondbruch',
    nameKey: 'map.mondbruch',
    blurbKey: 'map.mondbruch.blurb',
    timeOfDay: 'night',
    sky: {
      stops: [
        { at: 0, color: '#0a1024' },
        { at: 0.34, color: '#182547' },
        { at: 0.6, color: '#2c3d63' },
        { at: 0.82, color: '#4a5c7e' },
        { at: 1, color: '#7f8fa8' },
      ],
      orb: { kind: 'moon', x: 0.28, y: 0.22, r: 84, color: '#f2f6ff', glow: '#9fc2ff' },
      stars: 160,
      clouds: { color: '#33456b', count: 6, speed: 10 },
    },
    fog: { color: '#9fb6d6', density: 0.3, bands: 4 },
    weather: { rain: 'none', wind: 30, lightning: false, gusts: false },
    water: { enabled: true, y: 0.76, height: 0.24, rippleColor: '#bcd6ff' },
    palette: {
      accent: '#b78cff',
      water: '#1c2c4a',
      waterLight: '#6f8fc0',
      reed: '#3d5a4f',
      reedDark: '#22332c',
      wood: '#4b4257',
      woodDark: '#2a2433',
      stone: '#5f6270',
      grass: '#3c5a48',
      grassDark: '#243a2c',
      silhouetteFar: '#33405e',
      silhouetteMid: '#232c44',
      silhouetteNear: '#111627',
      haze: '#8ea8d8',
      light: '#bcd2ff',
      ground: '#2f4a3a',
      groundDark: '#1b2c22',
    },
    lighting: {
      ambient: '#7f96c8',
      key: '#cfe0ff',
      fill: '#39496e',
      vignette: 'rgba(6,10,22,0.62)',
      bloomStrength: 0.62,
    },
    ambientBeds: ['wind', 'frogs', 'owls', 'insects'],
    exclusiveTargets: ['gluehwuermchen'],
    exclusiveEnv: ['ghostlights', 'fireflies', 'glowplants', 'stones', 'scarecrow', 'pumpkins', 'treehollow'],
    specialEvent: 'event.timetear',
    secretChain: 'chain.ghostlantern',
    unlockLevel: 6,
    icon: '🌙',
    scenery: [
      { id: 'ghostlights', x: 0.68, y: 0.56, depth: 0.48 },
      { id: 'fireflies', x: 0.42, y: 0.6, depth: 0.36 },
      { id: 'glowplants', x: 0.2, y: 0.85, depth: 0.1 },
      { id: 'stones', x: 0.58, y: 0.8, depth: 0.18 },
      { id: 'scarecrow', x: 0.1, y: 0.6, depth: 0.4 },
      { id: 'pumpkins', x: 0.78, y: 0.84, depth: 0.12 },
      { id: 'treehollow', x: 0.9, y: 0.5, depth: 0.44 },
      { id: 'lantern', x: 0.34, y: 0.7, depth: 0.26 },
      { id: 'water', x: 0.5, y: 0.82, depth: 0.06 },
      { id: 'reeds', x: 0.62, y: 0.86, depth: 0.08 },
    ],
  },
};

export const MAP_IDS = Object.keys(MAPS) as MapId[];

export function getMapDef(id: MapId): MapDef {
  return MAPS[id];
}
