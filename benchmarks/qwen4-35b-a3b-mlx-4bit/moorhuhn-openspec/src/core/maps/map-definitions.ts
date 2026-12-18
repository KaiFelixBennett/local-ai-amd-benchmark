/** Map definitions: pure data, engine-agnostic, validated like game modes. */

export type MapId = 'nebelmoor' | 'sturmklippen' | 'mondbruch';

/** Per-map color scheme; every slot must be present for a map to validate. */
export interface MapPalette {
  /** Full-screen backdrop fill. */
  sky: number;
  /** Horizon band / distant light. */
  horizon: number;
  /** Distant layer tint. */
  far: number;
  /** Mid layer tint. */
  mid: number;
  /** Near layer tint. */
  near: number;
  /** Ambient light overlay tint. */
  ambient: number;
  /** Highlights: moon glow, lighthouse beam, fireflies. */
  accent: number;
}

export type ParallaxLayerKind =
  | 'hills'
  | 'reeds'
  | 'cliffs'
  | 'forest'
  | 'waves'
  | 'moon'
  | 'dunes';

export interface ParallaxLayerSpec {
  kind: ParallaxLayerKind;
  /** Negative depth: rendered behind all gameplay (targets are 50+). */
  depth: number;
  /** Parallax rate in (0, 1]; larger = nearer = moves more. */
  factor: number;
  /** Deterministic shape layout seed. */
  seed: number;
  /** Number of elements drawn in the layer. */
  count: number;
}

export type WeatherKind = 'fog' | 'rain' | 'fireflies';

export interface WeatherSpec {
  kind: WeatherKind;
  /** Element density in (0, 1]. */
  intensity: number;
  /** Horizontal drift in px/s; negative drifts left. */
  windX: number;
}

export type ForegroundKind = 'reeds' | 'cliff' | 'plants' | 'grass';

export interface ForegroundSpec {
  kind: ForegroundKind;
  /** 70: above targets (50/55), below crosshair (100) and HUD (150+). */
  depth: number;
  /** Number of elements; at least one per spec. */
  count: number;
  /** Deterministic placement seed. */
  seed: number;
}

export interface MapDefinition {
  id: MapId;
  /** i18n key for the localized map label. */
  labelKey: string;
  palette: MapPalette;
  layers: readonly ParallaxLayerSpec[];
  weather: WeatherSpec;
  foreground: readonly ForegroundSpec[];
}

export const MAP_IDS: readonly MapId[] = ['nebelmoor', 'sturmklippen', 'mondbruch'];

export const MAP_DEFINITIONS: Record<MapId, MapDefinition> = {
  nebelmoor: {
    id: 'nebelmoor',
    labelKey: 'map.nebelmoor',
    palette: {
      sky: 0x2a3242,
      horizon: 0xc98d4e,
      far: 0x3a4456,
      mid: 0x46523f,
      near: 0x2e3a2c,
      ambient: 0xe8b06a,
      accent: 0xffd766,
    },
    layers: [
      { kind: 'moon', depth: -90, factor: 0.1, seed: 11, count: 1 },
      { kind: 'hills', depth: -70, factor: 0.25, seed: 22, count: 5 },
      { kind: 'forest', depth: -45, factor: 0.5, seed: 33, count: 9 },
      { kind: 'reeds', depth: -20, factor: 0.8, seed: 44, count: 14 },
    ],
    weather: { kind: 'fog', intensity: 0.7, windX: -12 },
    foreground: [
      { kind: 'reeds', depth: 70, count: 10, seed: 55 },
      { kind: 'grass', depth: 70, count: 12, seed: 66 },
    ],
  },
  sturmklippen: {
    id: 'sturmklippen',
    labelKey: 'map.sturmklippen',
    palette: {
      sky: 0x39434f,
      horizon: 0x8fa3bf,
      far: 0x4a5663,
      mid: 0x37474f,
      near: 0x263238,
      ambient: 0x9fb8cc,
      accent: 0xffe082,
    },
    layers: [
      { kind: 'waves', depth: -90, factor: 0.15, seed: 12, count: 4 },
      { kind: 'cliffs', depth: -65, factor: 0.35, seed: 23, count: 4 },
      { kind: 'cliffs', depth: -40, factor: 0.6, seed: 34, count: 3 },
      { kind: 'reeds', depth: -18, factor: 0.85, seed: 45, count: 12 },
    ],
    weather: { kind: 'rain', intensity: 0.9, windX: -140 },
    foreground: [
      { kind: 'cliff', depth: 70, count: 2, seed: 56 },
      { kind: 'grass', depth: 70, count: 10, seed: 67 },
    ],
  },
  mondbruch: {
    id: 'mondbruch',
    labelKey: 'map.mondbruch',
    palette: {
      sky: 0x0d1320,
      horizon: 0x28355a,
      far: 0x16203a,
      mid: 0x12291f,
      near: 0x0b1a14,
      ambient: 0x7ee7c7,
      accent: 0xb8ff9e,
    },
    layers: [
      { kind: 'moon', depth: -90, factor: 0.08, seed: 13, count: 1 },
      { kind: 'hills', depth: -70, factor: 0.22, seed: 24, count: 4 },
      { kind: 'forest', depth: -45, factor: 0.48, seed: 35, count: 10 },
      { kind: 'dunes', depth: -20, factor: 0.78, seed: 46, count: 6 },
    ],
    weather: { kind: 'fireflies', intensity: 0.8, windX: 18 },
    foreground: [
      { kind: 'plants', depth: 70, count: 8, seed: 57 },
      { kind: 'reeds', depth: 70, count: 8, seed: 68 },
    ],
  },
};

export function getMap(id: MapId): MapDefinition {
  return MAP_DEFINITIONS[id];
}

export interface MapValidationIssue {
  id: string;
  message: string;
}

const PALETTE_SLOTS: (keyof MapPalette)[] = [
  'sky',
  'horizon',
  'far',
  'mid',
  'near',
  'ambient',
  'accent',
];

/**
 * Validates the built-in map registry. Returns one issue per problem; an
 * empty array means the registry is consistent.
 */
export function validateMaps(definitions: Record<string, MapDefinition> = MAP_DEFINITIONS): MapValidationIssue[] {
  const issues: MapValidationIssue[] = [];
  const ids = Object.keys(definitions);

  for (const expected of MAP_IDS) {
    if (!(expected in definitions)) {
      issues.push({ id: expected, message: 'missing map definition' });
    }
  }
  for (const id of ids) {
    if (!MAP_IDS.includes(id as MapId)) {
      issues.push({ id, message: 'unknown map id' });
    }
  }
  if (new Set(ids).size !== ids.length) {
    issues.push({ id: '*', message: 'duplicate map ids' });
  }

  for (const [id, map] of Object.entries(definitions)) {
    if (map.id !== id) {
      issues.push({ id, message: `id mismatch: definition keyed "${id}" but map.id is "${map.id}"` });
    }
    for (const slot of PALETTE_SLOTS) {
      const value = map.palette[slot];
      if (!Number.isFinite(value)) {
        issues.push({ id, message: `missing or invalid palette slot "${slot}"` });
      }
    }
    if (map.layers.length < 3) {
      issues.push({ id, message: 'fewer than three parallax layers' });
    }
    for (const layer of map.layers) {
      if (layer.depth >= 0) {
        issues.push({ id, message: `parallax layer depth ${layer.depth} is not negative` });
      }
      if (!(layer.factor > 0 && layer.factor <= 1)) {
        issues.push({ id, message: `parallax layer factor ${layer.factor} outside (0, 1]` });
      }
    }
    if (!(map.weather.intensity > 0 && map.weather.intensity <= 1)) {
      issues.push({ id, message: `weather intensity ${map.weather.intensity} outside (0, 1]` });
    }
    for (const fg of map.foreground) {
      if (fg.count < 1) {
        issues.push({ id, message: `foreground spec "${fg.kind}" has count < 1` });
      }
    }
  }

  return issues;
}