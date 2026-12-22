/** Map definitions: palette, weather, exclusive targets/objects, special event. */

export interface InteractiveObjectConfig {
  id: string;
  nameKey: string;
  /** Normalized anchor position on the playfield. */
  x: number;
  y: number;
  kind:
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
    | 'cart'
    | 'weathervane'
    | 'bottle'
    | 'fireflies'
    | 'ghostlight';
  points: number;
  /** Chain: after being triggered, schedule these steps (delay ms → effect). */
  chain?: { delayMs: number; effect: ChainEffect }[];
  /** Hidden: only appears/counts when hit/found. */
  hidden?: boolean;
  cooldownSec: number;
  layer: 'back' | 'mid' | 'front';
}

export type ChainEffect =
  | { kind: 'spawnFlock'; typeId: string; count: number }
  | { kind: 'ring' }
  | { kind: 'fall' }
  | { kind: 'sporeCloud' }
  | { kind: 'splash' }
  | { kind: 'lightUp' }
  | { kind: 'slowmo'; durationMs: number }
  | { kind: 'bonusTime'; seconds: number }
  | { kind: 'multiplierBurst'; mult: number; durationMs: number }
  | { kind: 'scare'; radius: number }
  | { kind: 'spawnRare'; typeId: string; boss?: boolean }
  | { kind: 'confetti' };

export interface MapConfig {
  id: string;
  nameKey: string;
  /** Palette (all hex numbers). */
  skyTop: number;
  skyBottom: number;
  sun: number;
  fogColor: number;
  water: number;
  vegetation: number;
  accentLight: number;
  weather: 'none' | 'fog' | 'rain' | 'wind' | 'fireflies';
  ambientIds: string[];
  /** Targets that only or extra spawn here. */
  exclusiveTargets: string[];
  specialEvent: string;
  objects: InteractiveObjectConfig[];
  /** Number of parallax layers to render. */
  parallaxLayers: number;
  unlockLevel: number;
}

export const MAPS: Record<string, MapConfig> = {
  nebelfenn: {
    id: 'nebelfenn',
    nameKey: 'map.nebelfenn',
    skyTop: 0x2c3e50,
    skyBottom: 0xc97f3d,
    sun: 0xffb45e,
    fogColor: 0xb9c4b1,
    water: 0x33505a,
    vegetation: 0x4a5d43,
    accentLight: 0xffc978,
    weather: 'fog',
    ambientIds: ['wind_soft', 'water_drips', 'frog_distant'],
    exclusiveTargets: ['nebelfluisterer'],
    specialEvent: 'fogBank',
    unlockLevel: 1,
    parallaxLayers: 4,
    objects: [
      {
        id: 'windmill',
        nameKey: 'obj.windmill',
        x: 0.16,
        y: 0.34,
        kind: 'windmill',
        points: 120,
        chain: [
          { delayMs: 400, effect: { kind: 'scare', radius: 0.35 } },
          { delayMs: 900, effect: { kind: 'spawnFlock', typeId: 'swarm', count: 6 } },
        ],
        cooldownSec: 14,
        layer: 'mid',
      },
      {
        id: 'lantern1',
        nameKey: 'obj.lantern',
        x: 0.78,
        y: 0.52,
        kind: 'lantern',
        points: 80,
        chain: [{ delayMs: 200, effect: { kind: 'lightUp' } }],
        cooldownSec: 10,
        layer: 'mid',
      },
      {
        id: 'fenceCans',
        nameKey: 'obj.cans',
        x: 0.62,
        y: 0.72,
        kind: 'cans',
        points: 60,
        chain: [
          { delayMs: 300, effect: { kind: 'ring' } },
          { delayMs: 900, effect: { kind: 'spawnRare', typeId: 'goldschnabel' } },
        ],
        cooldownSec: 12,
        layer: 'front',
      },
      {
        id: 'rottenSign',
        nameKey: 'obj.sign',
        x: 0.3,
        y: 0.78,
        kind: 'sign',
        points: 50,
        chain: [
          { delayMs: 250, effect: { kind: 'fall' } },
          { delayMs: 700, effect: { kind: 'spawnFlock', typeId: 'moorflatterer', count: 3 } },
        ],
        cooldownSec: 10,
        layer: 'front',
      },
      {
        id: 'bell',
        nameKey: 'obj.bell',
        x: 0.88,
        y: 0.3,
        kind: 'bell',
        points: 100,
        chain: [
          { delayMs: 300, effect: { kind: 'ring' } },
          { delayMs: 1100, effect: { kind: 'spawnRare', typeId: 'nebelfluisterer' } },
        ],
        hidden: true,
        cooldownSec: 15,
        layer: 'mid',
      },
      {
        id: 'mushroomPatch',
        nameKey: 'obj.mushroom',
        x: 0.44,
        y: 0.86,
        kind: 'mushroom',
        points: 70,
        chain: [{ delayMs: 200, effect: { kind: 'sporeCloud' } }],
        hidden: true,
        cooldownSec: 8,
        layer: 'front',
      },
      {
        id: 'scarecrow',
        nameKey: 'obj.scarecrow',
        x: 0.7,
        y: 0.62,
        kind: 'scarecrow',
        points: 90,
        chain: [
          { delayMs: 350, effect: { kind: 'scare', radius: 0.5 } },
          { delayMs: 800, effect: { kind: 'spawnFlock', typeId: 'fastfeather', count: 4 } },
        ],
        cooldownSec: 14,
        layer: 'mid',
      },
      {
        id: 'pumpkin1',
        nameKey: 'obj.pumpkin',
        x: 0.52,
        y: 0.9,
        kind: 'pumpkin',
        points: 55,
        chain: [{ delayMs: 150, effect: { kind: 'confetti' } }],
        hidden: true,
        cooldownSec: 6,
        layer: 'front',
      },
      {
        id: 'reeds1',
        nameKey: 'obj.reeds',
        x: 0.24,
        y: 0.66,
        kind: 'reeds',
        points: 40,
        chain: [{ delayMs: 250, effect: { kind: 'splash' } }],
        cooldownSec: 8,
        layer: 'front',
      },
      {
        id: 'bucketRope',
        nameKey: 'obj.bucket',
        x: 0.84,
        y: 0.7,
        kind: 'bucket',
        points: 70,
        chain: [
          { delayMs: 250, effect: { kind: 'fall' } },
          { delayMs: 600, effect: { kind: 'ring' } },
          { delayMs: 1300, effect: { kind: 'spawnRare', typeId: 'goldschnabel' } },
        ],
        hidden: true,
        cooldownSec: 16,
        layer: 'front',
      },
    ],
  },
  sturmklippen: {
    id: 'sturmklippen',
    nameKey: 'map.sturmklippen',
    skyTop: 0x16283c,
    skyBottom: 0x51657a,
    sun: 0xdfe9f2,
    fogColor: 0x8fa3b8,
    water: 0x1d3a52,
    vegetation: 0x3c5648,
    accentLight: 0x9fd0ff,
    weather: 'wind',
    ambientIds: ['wind_strong', 'waves', 'gulls'],
    exclusiveTargets: ['sturmvogel'],
    specialEvent: 'rainFront',
    unlockLevel: 4,
    parallaxLayers: 4,
    objects: [
      {
        id: 'lighthouse',
        nameKey: 'obj.lighthouse',
        x: 0.9,
        y: 0.26,
        kind: 'lantern',
        points: 150,
        chain: [
          { delayMs: 300, effect: { kind: 'lightUp' } },
          { delayMs: 1000, effect: { kind: 'multiplierBurst', mult: 2, durationMs: 12000 } },
        ],
        hidden: true,
        cooldownSec: 20,
        layer: 'mid',
      },
      {
        id: 'weathervane',
        nameKey: 'obj.weathervane',
        x: 0.12,
        y: 0.4,
        kind: 'weathervane',
        points: 90,
        chain: [
          { delayMs: 250, effect: { kind: 'ring' } },
          { delayMs: 800, effect: { kind: 'spawnFlock', typeId: 'sturmvogel', count: 4 } },
        ],
        cooldownSec: 12,
        layer: 'mid',
      },
      {
        id: 'buoyBell',
        nameKey: 'obj.buoyBell',
        x: 0.5,
        y: 0.8,
        kind: 'bell',
        points: 100,
        chain: [
          { delayMs: 300, effect: { kind: 'ring' } },
          { delayMs: 900, effect: { kind: 'splash' } },
          { delayMs: 1500, effect: { kind: 'spawnRare', typeId: 'kurvensegler' } },
        ],
        cooldownSec: 14,
        layer: 'front',
      },
      {
        id: 'crateCans',
        nameKey: 'obj.cans',
        x: 0.36,
        y: 0.74,
        kind: 'cans',
        points: 60,
        chain: [{ delayMs: 300, effect: { kind: 'spawnFlock', typeId: 'fastfeather', count: 5 } }],
        cooldownSec: 12,
        layer: 'front',
      },
      {
        id: 'signalLantern',
        nameKey: 'obj.signalLantern',
        x: 0.66,
        y: 0.58,
        kind: 'lantern',
        points: 80,
        chain: [{ delayMs: 250, effect: { kind: 'lightUp' } }],
        hidden: true,
        cooldownSec: 10,
        layer: 'mid',
      },
      {
        id: 'gullPerch',
        nameKey: 'obj.gullPerch',
        x: 0.78,
        y: 0.34,
        kind: 'treehollow',
        points: 85,
        chain: [{ delayMs: 300, effect: { kind: 'spawnFlock', typeId: 'sturmvogel', count: 3 } }],
        cooldownSec: 12,
        layer: 'mid',
      },
    ],
  },
  mondbbruch: {
    id: 'mondbbruch',
    nameKey: 'map.mondbbruch',
    skyTop: 0x0c1230,
    skyBottom: 0x28324f,
    sun: 0xe8ecff,
    fogColor: 0x6c7ba0,
    water: 0x16233f,
    vegetation: 0x2f4438,
    accentLight: 0x9fe8c9,
    weather: 'fireflies',
    ambientIds: ['wind_soft', 'night_crickets', 'owl_hoots'],
    exclusiveTargets: ['nebelfluisterer'],
    specialEvent: 'fireflyNight',
    unlockLevel: 7,
    parallaxLayers: 5,
    objects: [
      {
        id: 'ghostlight1',
        nameKey: 'obj.ghostlight',
        x: 0.3,
        y: 0.5,
        kind: 'ghostlight',
        points: 140,
        chain: [
          { delayMs: 400, effect: { kind: 'spawnRare', typeId: 'nebelfluisterer' } },
          { delayMs: 1000, effect: { kind: 'slowmo', durationMs: 2500 } },
        ],
        hidden: true,
        cooldownSec: 18,
        layer: 'mid',
      },
      {
        id: 'glowShroom',
        nameKey: 'obj.glowShroom',
        x: 0.58,
        y: 0.84,
        kind: 'mushroom',
        points: 80,
        chain: [
          { delayMs: 250, effect: { kind: 'sporeCloud' } },
          { delayMs: 800, effect: { kind: 'bonusTime', seconds: 5 } },
        ],
        hidden: true,
        cooldownSec: 12,
        layer: 'front',
      },
      {
        id: 'hollowOwl',
        nameKey: 'obj.hollowOwl',
        x: 0.12,
        y: 0.44,
        kind: 'treehollow',
        points: 100,
        chain: [
          { delayMs: 350, effect: { kind: 'ring' } },
          { delayMs: 950, effect: { kind: 'spawnRare', typeId: 'bossNight', boss: true } },
        ],
        hidden: true,
        cooldownSec: 25,
        layer: 'mid',
      },
      {
        id: 'fireflyCluster',
        nameKey: 'obj.fireflies',
        x: 0.74,
        y: 0.66,
        kind: 'fireflies',
        points: 70,
        chain: [{ delayMs: 200, effect: { kind: 'confetti' } }],
        hidden: true,
        cooldownSec: 8,
        layer: 'front',
      },
      {
        id: 'monolithBell',
        nameKey: 'obj.monolithBell',
        x: 0.86,
        y: 0.4,
        kind: 'bell',
        points: 120,
        chain: [
          { delayMs: 300, effect: { kind: 'ring' } },
          { delayMs: 1000, effect: { kind: 'multiplierBurst', mult: 2, durationMs: 10000 } },
        ],
        cooldownSec: 16,
        layer: 'mid',
      },
    ],
  },
};
