/**
 * Hunting-ground definitions: parallax layers, palette, ground profile, weather,
 * interactive object placements, decor and chain reactions.
 *
 * Coordinates: near layer = world space (0..WORLD_W x 0..VIEW_H). Objects on the
 * mid layer use that layer's own texture coordinates (0..layerWidth('mid')).
 */
import type { EventId, MapId, TargetTypeId } from '../types';
import type { EnvArtKind } from './envArt';
import type { LayerId } from './world';

export type EnvBehaviorKind =
  | 'windmill'
  | 'lantern'
  | 'canFence'
  | 'sign'
  | 'ropeBucket'
  | 'bell'
  | 'scarecrow'
  | 'pumpkin'
  | 'mushroom'
  | 'pond'
  | 'deadTree'
  | 'reeds'
  | 'cart'
  | 'bottle'
  | 'lighthouse'
  | 'weathervane'
  | 'buoyBell'
  | 'ropeTrap'
  | 'crate'
  | 'flag'
  | 'crab'
  | 'wisp'
  | 'fireflies'
  | 'runestone'
  | 'chapelBell';

export interface EnvObjectPlacement {
  id: string;
  kind: EnvBehaviorKind;
  x: number;
  /** Ground contact / anchor y. Omit to snap to the ground profile. */
  y?: number;
  layer: Extract<LayerId, 'mid' | 'near'>;
  scale?: number;
  /** Art frame variant. */
  variant?: number;
  /** Ids of objects this one triggers (chain reaction links). */
  links?: readonly string[];
  /** Width/height for invisible zones (pond, fireflies). */
  zone?: { w: number; h: number };
  flipX?: boolean;
}

export interface DecorPlacement {
  kind: EnvArtKind;
  x: number;
  y: number;
  layer: LayerId;
  frame?: number;
  scale?: number;
  sway?: number;
  alpha?: number;
  flipX?: boolean;
}

export interface ChainDef {
  id: string;
  /** Number of stations when fully completed. */
  stations: number;
  secret: boolean;
  /** Object id that starts the chain. */
  starter: string;
}

export interface MapPalette {
  skyTop: number;
  skyBottom: number;
  fog: number;
  ambientTint: number;
  light: number;
  accent: number;
  /** CSS colour used for UI accents on this map. */
  uiAccent: string;
  water: number;
}

export interface MapWeather {
  /** Base wind in px/s pushing targets horizontally. */
  baseWind: number;
  clouds: number;
  fogBanks: number;
  rain: number;
  leaves: boolean;
  fireflies: boolean;
  spray: boolean;
  night: boolean;
}

export interface MapConfig {
  id: MapId;
  /** Required player level to unlock. */
  unlockLevel: number;
  palette: MapPalette;
  /** [x, y] polyline of the near-layer ground surface, sorted by x. */
  groundProfile: readonly (readonly [number, number])[];
  /** Ground line of the mid layer (in mid-layer coordinates). */
  midGroundProfile: readonly (readonly [number, number])[];
  water: readonly { x0: number; x1: number; y: number }[];
  weather: MapWeather;
  objects: readonly EnvObjectPlacement[];
  decor: readonly DecorPlacement[];
  chains: readonly ChainDef[];
  /** Event pool for the mid-round event slot. */
  eventPool: readonly EventId[];
  /** Map specific special event(s). */
  specialEvents: readonly EventId[];
  exclusiveTargets: readonly TargetTypeId[];
  /** Short description of the painted scenery, used by the art painters. */
  artBrief: string;
}

export const MAPS: Record<MapId, MapConfig> = {
  nebelmoor: {
    id: 'nebelmoor',
    unlockLevel: 1,
    palette: {
      skyTop: 0x3d4f7a,
      skyBottom: 0xf3b26b,
      fog: 0xf6dcc0,
      ambientTint: 0xffe2c4,
      light: 0xffc27a,
      accent: 0xe89a3c,
      uiAccent: '#f0a84a',
      water: 0x5a6f6a,
    },
    groundProfile: [
      [0, 800],
      [300, 812],
      [520, 862],
      [900, 880],
      [1200, 896],
      [1250, 905],
      [1770, 905],
      [1820, 890],
      [2100, 870],
      [2500, 852],
      [2880, 836],
    ],
    midGroundProfile: [
      [0, 790],
      [500, 760],
      [1100, 780],
      [1700, 740],
      [2000, 770],
      [2448, 780],
    ],
    water: [{ x0: 1235, x1: 1770, y: 905 }],
    weather: {
      baseWind: 12,
      clouds: 5,
      fogBanks: 4,
      rain: 0,
      leaves: true,
      fireflies: false,
      spray: false,
      night: false,
    },
    objects: [
      { id: 'windmill', kind: 'windmill', x: 1840, layer: 'mid', scale: 0.85 },
      { id: 'cart', kind: 'cart', x: 235, layer: 'near', links: ['fence'] },
      { id: 'fence', kind: 'canFence', x: 610, layer: 'near', links: ['pond'] },
      { id: 'sign', kind: 'sign', x: 935, layer: 'near', links: ['reedsWest'] },
      { id: 'scarecrow', kind: 'scarecrow', x: 1070, layer: 'near' },
      { id: 'pumpkinA', kind: 'pumpkin', x: 1140, layer: 'near', variant: 0 },
      { id: 'pumpkinB', kind: 'pumpkin', x: 2650, layer: 'near', variant: 0, scale: 1.1 },
      { id: 'mushroomA', kind: 'mushroom', x: 1000, layer: 'near', variant: 0 },
      { id: 'mushroomB', kind: 'mushroom', x: 2470, layer: 'near', variant: 0 },
      { id: 'reedsWest', kind: 'reeds', x: 1215, layer: 'near' },
      { id: 'reedsEast', kind: 'reeds', x: 1800, layer: 'near', flipX: true },
      { id: 'pond', kind: 'pond', x: 1500, y: 935, layer: 'near', zone: { w: 520, h: 90 }, links: ['frogs'] },
      { id: 'lanternA', kind: 'lantern', x: 1345, y: 912, layer: 'near', variant: 0 },
      { id: 'lanternB', kind: 'lantern', x: 1505, y: 912, layer: 'near', variant: 0 },
      { id: 'lanternC', kind: 'lantern', x: 1665, y: 912, layer: 'near', variant: 0 },
      { id: 'tree', kind: 'deadTree', x: 2150, layer: 'near', variant: 0 },
      { id: 'rope', kind: 'ropeBucket', x: 2330, y: 400, layer: 'near', links: ['bell'] },
      { id: 'bell', kind: 'bell', x: 2330, layer: 'near', links: ['lanternA', 'lanternB', 'lanternC'] },
      { id: 'bottleA', kind: 'bottle', x: 1232, y: 902, layer: 'near', variant: 0, scale: 0.8 },
      { id: 'bottleB', kind: 'bottle', x: 2098, y: 874, layer: 'near', variant: 0, scale: 0.8 },
      { id: 'bottleC', kind: 'bottle', x: 468, y: 856, layer: 'near', variant: 1, scale: 0.8 },
    ],
    decor: [
      { kind: 'reedTuft', x: 140, y: 1100, layer: 'front', frame: 0, sway: 1, scale: 1.2 },
      { kind: 'reedTuft', x: 820, y: 1110, layer: 'front', frame: 1, sway: 1.2, scale: 1.1 },
      { kind: 'reedTuft', x: 1760, y: 1100, layer: 'front', frame: 2, sway: 0.9, scale: 1.3 },
      { kind: 'reedTuft', x: 2620, y: 1110, layer: 'front', frame: 0, sway: 1.1, scale: 1.15, flipX: true },
      { kind: 'reedTuft', x: 3050, y: 1100, layer: 'front', frame: 1, sway: 1, scale: 1.2 },
      { kind: 'reedTuft', x: 1290, y: 930, layer: 'near', frame: 2, sway: 0.8, scale: 0.6 },
      { kind: 'reedTuft', x: 1720, y: 930, layer: 'near', frame: 1, sway: 0.8, scale: 0.55 },
      { kind: 'reedTuft', x: 2020, y: 885, layer: 'near', frame: 0, sway: 0.7, scale: 0.5 },
    ],
    chains: [
      { id: 'bellChain', stations: 5, secret: false, starter: 'rope' },
      { id: 'cartChain', stations: 5, secret: true, starter: 'cart' },
      { id: 'reedChain', stations: 3, secret: false, starter: 'sign' },
    ],
    eventPool: ['fog', 'goldenSwarm', 'balloons', 'crosswind', 'timeRift'],
    specialEvents: ['frogConcert', 'reedRush'],
    exclusiveTargets: ['schilfhuepfer'],
    artBrief:
      'Nebelmoor: warm late-evening moor. Sky: deep blue-violet top to glowing apricot/orange horizon, low sun disc behind far hills. Far: soft hazy violet hills and a line of distant birch silhouettes. Mid: rolling heath with purple heather, a few gnarled trees and peat stacks, ground line per midGroundProfile. Near: boggy grass ground following groundProfile, a rickety plank boardwalk crossing the pond (x 1235-1770, top y≈900), wet mud patches, stones, tussocks, lily pads on the pond. Front: dark foreground grass mounds along the bottom edge (y>980) with gaps, transparent above.',
  },
  sturmklippen: {
    id: 'sturmklippen',
    unlockLevel: 2,
    palette: {
      skyTop: 0x4a6784,
      skyBottom: 0xc9d8de,
      fog: 0xdfe8ec,
      ambientTint: 0xe4f0f6,
      light: 0xfff4d6,
      accent: 0x3fa7b5,
      uiAccent: '#5cc3cf',
      water: 0x2f6d86,
    },
    groundProfile: [
      [0, 930],
      [1520, 928],
      [1600, 900],
      [1700, 872],
      [1860, 800],
      [2050, 762],
      [2400, 748],
      [2880, 740],
    ],
    midGroundProfile: [
      [0, 820],
      [700, 815],
      [1300, 700],
      [1700, 660],
      [2100, 700],
      [2448, 690],
    ],
    water: [{ x0: 0, x1: 1640, y: 925 }],
    weather: {
      baseWind: 70,
      clouds: 8,
      fogBanks: 1,
      rain: 0.25,
      leaves: false,
      fireflies: false,
      spray: true,
      night: false,
    },
    objects: [
      { id: 'lighthouse', kind: 'lighthouse', x: 2540, layer: 'near', scale: 1, links: ['stormSignal'] },
      { id: 'vane', kind: 'weathervane', x: 2160, layer: 'near', links: ['lighthouse'] },
      { id: 'flag', kind: 'flag', x: 700, y: 892, layer: 'near', links: ['vane'] },
      { id: 'crane', kind: 'ropeTrap', x: 1150, y: 892, layer: 'near', links: ['sea'] },
      { id: 'sea', kind: 'pond', x: 1000, y: 960, layer: 'near', zone: { w: 1900, h: 80 }, links: ['gulls'] },
      { id: 'crateA', kind: 'crate', x: 900, y: 892, layer: 'near' },
      { id: 'crateB', kind: 'crate', x: 1010, y: 892, layer: 'near', scale: 0.9 },
      { id: 'buoy', kind: 'buoyBell', x: 320, y: 935, layer: 'near' },
      { id: 'crab', kind: 'crab', x: 1610, y: 902, layer: 'near' },
      { id: 'lanternA', kind: 'lantern', x: 560, y: 896, layer: 'near', variant: 1 },
      { id: 'lanternB', kind: 'lantern', x: 1300, y: 896, layer: 'near', variant: 1 },
      { id: 'bottleA', kind: 'bottle', x: 1575, y: 910, layer: 'near', variant: 1, scale: 0.8 },
      { id: 'bottleB', kind: 'bottle', x: 140, y: 945, layer: 'near', variant: 1, scale: 0.8 },
      { id: 'bottleC', kind: 'bottle', x: 2760, y: 744, layer: 'near', variant: 0, scale: 0.8 },
    ],
    decor: [
      { kind: 'grassTuft', x: 200, y: 1100, layer: 'front', frame: 0, sway: 1.4, scale: 1.2 },
      { kind: 'grassTuft', x: 1100, y: 1110, layer: 'front', frame: 1, sway: 1.5, scale: 1.1 },
      { kind: 'grassTuft', x: 2100, y: 1100, layer: 'front', frame: 2, sway: 1.3, scale: 1.3 },
      { kind: 'grassTuft', x: 2950, y: 1110, layer: 'front', frame: 0, sway: 1.4, scale: 1.2, flipX: true },
      { kind: 'grassTuft', x: 1950, y: 790, layer: 'near', frame: 1, sway: 1.2, scale: 0.6 },
      { kind: 'grassTuft', x: 2300, y: 755, layer: 'near', frame: 2, sway: 1.2, scale: 0.55 },
      { kind: 'grassTuft', x: 2820, y: 745, layer: 'near', frame: 0, sway: 1.2, scale: 0.5 },
    ],
    chains: [
      { id: 'trapChain', stations: 5, secret: false, starter: 'crane' },
      { id: 'stormChain', stations: 5, secret: true, starter: 'flag' },
      { id: 'buoyChain', stations: 2, secret: false, starter: 'buoy' },
    ],
    eventPool: ['crosswind', 'rainFront', 'balloons', 'goldenSwarm', 'fog'],
    specialEvents: ['spotlight', 'thunderstorm'],
    exclusiveTargets: ['klippenmoewe'],
    artBrief:
      'Sturmklippen: blustery coast by day. Sky: dramatic slate-blue with bright breaks, torn clouds. Far: distant sea horizon (y≈620) with faint islands and sea stacks, a tiny ship. Mid: grey-green headland cliffs rising toward the right per midGroundProfile, crashing surf at their foot. Near: open sea on the left (x 0-1640, surface y≈925, darker teal with foam lines) with a long wooden pier (x 480-1330, deck top y≈892, posts into the water); rocky shore x 1560-1720; grassy cliff top on the right following groundProfile, cliff face dropping into the sea. Front: dune grass and dark rocks along the bottom edge.',
  },
  mondbruch: {
    id: 'mondbruch',
    unlockLevel: 3,
    palette: {
      skyTop: 0x0b1030,
      skyBottom: 0x2d3a6b,
      fog: 0x7f93c9,
      ambientTint: 0x9fb4ff,
      light: 0xd9f1ff,
      accent: 0x7fe3c6,
      uiAccent: '#7fe3c6',
      water: 0x1d2f55,
    },
    groundProfile: [
      [0, 862],
      [400, 880],
      [800, 872],
      [1060, 900],
      [1080, 906],
      [1620, 906],
      [1650, 898],
      [1900, 880],
      [2300, 862],
      [2880, 876],
    ],
    midGroundProfile: [
      [0, 770],
      [600, 790],
      [1200, 750],
      [1800, 790],
      [2448, 760],
    ],
    water: [{ x0: 1080, x1: 1620, y: 906 }],
    weather: {
      baseWind: 8,
      clouds: 3,
      fogBanks: 3,
      rain: 0,
      leaves: false,
      fireflies: true,
      spray: false,
      night: true,
    },
    objects: [
      { id: 'chapel', kind: 'chapelBell', x: 400, layer: 'near', links: ['tree'] },
      { id: 'tree', kind: 'deadTree', x: 2380, layer: 'near', variant: 1, links: ['firefliesB'] },
      { id: 'runeA', kind: 'runestone', x: 760, layer: 'near', variant: 0, links: ['eclipse'] },
      { id: 'runeB', kind: 'runestone', x: 1790, layer: 'near', variant: 1, links: ['eclipse'] },
      { id: 'runeC', kind: 'runestone', x: 2080, layer: 'near', variant: 2, links: ['eclipse'], scale: 0.9 },
      { id: 'runeD', kind: 'runestone', x: 2640, layer: 'near', variant: 3, links: ['eclipse'] },
      { id: 'mushA', kind: 'mushroom', x: 950, layer: 'near', variant: 1 },
      { id: 'mushB', kind: 'mushroom', x: 1930, layer: 'near', variant: 1 },
      { id: 'mushC', kind: 'mushroom', x: 2470, layer: 'near', variant: 1, scale: 0.9 },
      { id: 'jackA', kind: 'pumpkin', x: 620, layer: 'near', variant: 1 },
      { id: 'jackB', kind: 'pumpkin', x: 2230, layer: 'near', variant: 1 },
      { id: 'jackC', kind: 'pumpkin', x: 2760, layer: 'near', variant: 1, scale: 0.9 },
      { id: 'wispA', kind: 'wisp', x: 700, y: 520, layer: 'near', links: ['timeRift'] },
      { id: 'wispB', kind: 'wisp', x: 1250, y: 640, layer: 'near', links: ['timeRift'] },
      { id: 'wispC', kind: 'wisp', x: 1520, y: 560, layer: 'near', links: ['timeRift'] },
      { id: 'wispD', kind: 'wisp', x: 2050, y: 480, layer: 'near', links: ['timeRift'] },
      { id: 'firefliesA', kind: 'fireflies', x: 1350, y: 760, layer: 'near', zone: { w: 220, h: 160 } },
      { id: 'firefliesB', kind: 'fireflies', x: 2600, y: 700, layer: 'near', zone: { w: 220, h: 160 } },
      { id: 'pond', kind: 'pond', x: 1350, y: 936, layer: 'near', zone: { w: 520, h: 80 } },
      { id: 'reedsWest', kind: 'reeds', x: 1080, layer: 'near', scale: 0.85 },
      { id: 'reedsEast', kind: 'reeds', x: 1630, layer: 'near', scale: 0.85, flipX: true },
      { id: 'lanternA', kind: 'lantern', x: 1150, y: 912, layer: 'near', variant: 2 },
      { id: 'lanternB', kind: 'lantern', x: 1560, y: 912, layer: 'near', variant: 2 },
      { id: 'bottleA', kind: 'bottle', x: 300, y: 876, layer: 'near', variant: 2, scale: 0.8 },
      { id: 'bottleB', kind: 'bottle', x: 1648, y: 900, layer: 'near', variant: 2, scale: 0.8 },
      { id: 'bottleC', kind: 'bottle', x: 2710, y: 874, layer: 'near', variant: 2, scale: 0.8 },
    ],
    decor: [
      { kind: 'glowPlant', x: 160, y: 1100, layer: 'front', frame: 0, sway: 0.8, scale: 1.3 },
      { kind: 'glowPlant', x: 980, y: 1110, layer: 'front', frame: 1, sway: 0.9, scale: 1.2 },
      { kind: 'glowPlant', x: 1900, y: 1100, layer: 'front', frame: 2, sway: 0.8, scale: 1.35 },
      { kind: 'glowPlant', x: 2900, y: 1110, layer: 'front', frame: 0, sway: 0.9, scale: 1.25, flipX: true },
      { kind: 'glowPlant', x: 880, y: 874, layer: 'near', frame: 1, sway: 0.6, scale: 0.55 },
      { kind: 'glowPlant', x: 1700, y: 894, layer: 'near', frame: 2, sway: 0.6, scale: 0.5 },
      { kind: 'glowPlant', x: 2540, y: 868, layer: 'near', frame: 0, sway: 0.6, scale: 0.55 },
    ],
    chains: [
      { id: 'eclipseChain', stations: 6, secret: true, starter: 'runeA' },
      { id: 'wispChain', stations: 4, secret: false, starter: 'wispA' },
      { id: 'chapelChain', stations: 3, secret: false, starter: 'chapel' },
    ],
    eventPool: ['fog', 'fullMoon', 'balloons', 'goldenSwarm', 'timeRift'],
    specialEvents: ['fireflyNight', 'eclipse'],
    exclusiveTargets: ['irrlichteule'],
    artBrief:
      'Mondbruch: mystical moonlit bog at night. Sky: deep indigo to navy with many stars, a huge pale full moon (radius ~150) at about (1300, 230) in sky-layer coordinates with a soft halo, faint aurora-like teal wisps. Far: dark blue-violet mountain silhouettes with a faint mist line. Mid: silhouetted crooked forest and a distant stone circle on a hill per midGroundProfile, faint glowing specks. Near: dark bluish moss ground following groundProfile, a moon-reflecting pond (x 1080-1620, surface y≈906) with a moon reflection, glowing teal moss patches, small stones, ruins rubble near x 300-500. Front: dark ferns and roots along the bottom edge with a few glowing spores.',
  },
};

export const MAP_IDS = Object.keys(MAPS) as MapId[];

/** Linear interpolation on a ground polyline. */
export function groundYAt(profile: readonly (readonly [number, number])[], x: number): number {
  if (profile.length === 0) return 900;
  const first = profile[0]!;
  if (x <= first[0]) return first[1];
  for (let i = 1; i < profile.length; i++) {
    const b = profile[i]!;
    if (x <= b[0]) {
      const a = profile[i - 1]!;
      const t = (x - a[0]) / Math.max(1, b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * t;
    }
  }
  return profile[profile.length - 1]![1];
}
