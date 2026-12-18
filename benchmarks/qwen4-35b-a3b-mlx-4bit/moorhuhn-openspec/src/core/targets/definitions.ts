/**
 * Data-driven target definitions. Runtime systems read target parameters only
 * from these records — no hardcoded per-type values elsewhere.
 */
import type { MapId } from '../maps/map-definitions';

export type TargetTypeId =
  | 'moorflatterer'
  | 'schnellfeder'
  | 'korkenzieher'
  | 'panzerpelz'
  | 'goldschnabel'
  | 'nebelfluesterer'
  | 'taeuscher'
  | 'schwarmvoegel'
  | 'kurvensegler'
  | 'sturmvogel'
  | 'schilfschleicher'
  | 'klippentaucher'
  | 'irlewicht';

export type PathKind = 'line' | 'bezier' | 'sine' | 'spiral' | 'dive' | 'zigzag' | 'hover';

export type HumorReactionId =
  | 'feather-burst'
  | 'spin-out'
  | 'loop-de-loop'
  | 'armor-shatter'
  | 'sparkle-burst'
  | 'fog-vanish'
  | 'honk-wobble'
  | 'swarm-scatter'
  | 'depth-dive'
  | 'wind-stumble';

export type SpawnPhase = 'intro' | 'buildup' | 'event' | 'recovery' | 'finale';

export interface TargetDefinition {
  id: TargetTypeId;
  label: string;
  baseScore: number;
  hitboxRadius: number;
  /** Hits required to destroy; armor stages = maxHits - 1. */
  maxHits: number;
  /** Travel speed in px/s at depth 1. */
  speed: { min: number; max: number };
  /** Rendered scale range (foreground/background). */
  depth: { min: number; max: number };
  pathKinds: readonly PathKind[];
  /** Base texture scale. */
  size: number;
  palette: { body: number; wing: number; accent: number };
  humor: HumorReactionId;
  sfxId: string;
  /** Maps this target belongs to; omitted means available everywhere. */
  maps?: readonly MapId[];
  spawn: {
    weight: number;
    formation?: { min: number; max: number };
    /** Eligible phases; omitted means all phases. */
    phases?: readonly SpawnPhase[];
    requiresWeather?: boolean;
    /** Rare types get their weight boosted by the difficulty director. */
    rare?: boolean;
  };
}

export const TARGET_IDS: readonly TargetTypeId[] = [
  'moorflatterer',
  'schnellfeder',
  'korkenzieher',
  'panzerpelz',
  'goldschnabel',
  'nebelfluesterer',
  'taeuscher',
  'schwarmvoegel',
  'kurvensegler',
  'sturmvogel',
  'schilfschleicher',
  'klippentaucher',
  'irlewicht',
];

export const TARGET_DEFINITIONS: Record<TargetTypeId, TargetDefinition> = {
  moorflatterer: {
    id: 'moorflatterer',
    label: 'Moorflatterer',
    baseScore: 100,
    hitboxRadius: 26,
    maxHits: 1,
    speed: { min: 90, max: 140 },
    depth: { min: 0.8, max: 1.2 },
    pathKinds: ['line', 'sine', 'hover'],
    size: 1,
    palette: { body: 0x8a6f4d, wing: 0x6b5238, accent: 0xe8d9b0 },
    humor: 'feather-burst',
    sfxId: 'sfx:hit.moorflatterer',
    spawn: { weight: 30 },
  },
  schnellfeder: {
    id: 'schnellfeder',
    label: 'Schnellfeder',
    baseScore: 250,
    hitboxRadius: 14,
    maxHits: 1,
    speed: { min: 260, max: 340 },
    depth: { min: 0.7, max: 1.1 },
    pathKinds: ['zigzag', 'line'],
    size: 0.7,
    palette: { body: 0xb0c4de, wing: 0x8fa3bf, accent: 0xffffff },
    humor: 'spin-out',
    sfxId: 'sfx:hit.schnellfeder',
    spawn: { weight: 18 },
  },
  korkenzieher: {
    id: 'korkenzieher',
    label: 'Korkenzieher',
    baseScore: 200,
    hitboxRadius: 20,
    maxHits: 1,
    speed: { min: 130, max: 180 },
    depth: { min: 0.8, max: 1.2 },
    pathKinds: ['spiral', 'sine', 'bezier'],
    size: 0.9,
    palette: { body: 0x7a9e7e, wing: 0x5c7d5f, accent: 0xd7e8d0 },
    humor: 'loop-de-loop',
    sfxId: 'sfx:hit.korkenzieher',
    spawn: { weight: 14 },
  },
  panzerpelz: {
    id: 'panzerpelz',
    label: 'Panzerpelz',
    baseScore: 400,
    hitboxRadius: 30,
    maxHits: 3,
    speed: { min: 70, max: 100 },
    depth: { min: 0.9, max: 1.2 },
    pathKinds: ['line', 'hover'],
    size: 1.2,
    palette: { body: 0x6d6d75, wing: 0x4e4e56, accent: 0xc9c9d4 },
    humor: 'armor-shatter',
    sfxId: 'sfx:hit.panzerpelz',
    spawn: { weight: 10, phases: ['buildup', 'event', 'finale'] },
  },
  goldschnabel: {
    id: 'goldschnabel',
    label: 'Goldschnabel',
    baseScore: 800,
    hitboxRadius: 18,
    maxHits: 1,
    speed: { min: 200, max: 260 },
    depth: { min: 0.7, max: 1 },
    pathKinds: ['bezier', 'dive'],
    size: 0.85,
    palette: { body: 0xd4af37, wing: 0xb8952f, accent: 0xfff3b0 },
    humor: 'sparkle-burst',
    sfxId: 'sfx:hit.goldschnabel',
    spawn: { weight: 3, rare: true },
  },
  nebelfluesterer: {
    id: 'nebelfluesterer',
    label: 'Nebelflüsterer',
    baseScore: 300,
    hitboxRadius: 22,
    maxHits: 1,
    speed: { min: 100, max: 150 },
    depth: { min: 0.6, max: 1 },
    pathKinds: ['sine', 'line'],
    size: 1,
    palette: { body: 0xa8b6c0, wing: 0x8d9ba6, accent: 0xe6edf2 },
    humor: 'fog-vanish',
    sfxId: 'sfx:hit.nebelfluesterer',
    spawn: { weight: 12 },
  },
  taeuscher: {
    id: 'taeuscher',
    label: 'Täuscher',
    baseScore: 150,
    hitboxRadius: 18,
    maxHits: 1,
    speed: { min: 180, max: 240 },
    depth: { min: 0.8, max: 1.1 },
    pathKinds: ['bezier', 'zigzag'],
    size: 0.85,
    // Looks like the bonus target; the violet tell gives it away.
    palette: { body: 0xc9a227, wing: 0xa88620, accent: 0xb07ee0 },
    humor: 'honk-wobble',
    sfxId: 'sfx:hit.taeuscher',
    spawn: { weight: 8 },
  },
  schwarmvoegel: {
    id: 'schwarmvoegel',
    label: 'Schwarmvögel',
    baseScore: 120,
    hitboxRadius: 15,
    maxHits: 1,
    speed: { min: 170, max: 220 },
    depth: { min: 0.8, max: 1.1 },
    pathKinds: ['line', 'sine'],
    size: 0.65,
    palette: { body: 0x9c8f7f, wing: 0x7d7264, accent: 0xd9d2c7 },
    humor: 'swarm-scatter',
    sfxId: 'sfx:hit.schwarmvoegel',
    spawn: { weight: 16, formation: { min: 4, max: 6 } },
  },
  kurvensegler: {
    id: 'kurvensegler',
    label: 'Kurvensegler',
    baseScore: 220,
    hitboxRadius: 24,
    maxHits: 1,
    speed: { min: 120, max: 170 },
    depth: { min: 0.5, max: 1.6 },
    pathKinds: ['bezier', 'sine'],
    size: 1.1,
    palette: { body: 0x7d8ca3, wing: 0x5f6d82, accent: 0xcfd8e3 },
    humor: 'depth-dive',
    sfxId: 'sfx:hit.kurvensegler',
    spawn: { weight: 12 },
  },
  sturmvogel: {
    id: 'sturmvogel',
    label: 'Sturmvogel',
    baseScore: 350,
    hitboxRadius: 22,
    maxHits: 1,
    speed: { min: 220, max: 300 },
    depth: { min: 0.8, max: 1.2 },
    pathKinds: ['line', 'dive', 'zigzag'],
    size: 1,
    palette: { body: 0x4a5568, wing: 0x353d4d, accent: 0x9fb3c8 },
    humor: 'wind-stumble',
    sfxId: 'sfx:hit.sturmvogel',
    spawn: { weight: 10, requiresWeather: true, rare: true },
  },
  // Nebelmoor exclusive: slips between the reeds, pops up out of hover.
  schilfschleicher: {
    id: 'schilfschleicher',
    label: 'Schilfschleicher',
    baseScore: 280,
    hitboxRadius: 20,
    maxHits: 1,
    speed: { min: 110, max: 160 },
    depth: { min: 0.7, max: 1.1 },
    pathKinds: ['sine', 'hover'],
    size: 0.9,
    palette: { body: 0x6f7d4e, wing: 0x55633a, accent: 0xd7e8b0 },
    humor: 'honk-wobble',
    sfxId: 'sfx:hit.schilfschleicher',
    maps: ['nebelmoor'],
    spawn: { weight: 12, rare: true },
  },
  // Sturmklippen exclusive: rides the gale in steep dives.
  klippentaucher: {
    id: 'klippentaucher',
    label: 'Klippentaucher',
    baseScore: 320,
    hitboxRadius: 18,
    maxHits: 1,
    speed: { min: 240, max: 320 },
    depth: { min: 0.7, max: 1.2 },
    pathKinds: ['dive', 'zigzag'],
    size: 0.8,
    palette: { body: 0x5c6b7a, wing: 0x414d59, accent: 0xcfe0ee },
    humor: 'depth-dive',
    sfxId: 'sfx:hit.klippentaucher',
    maps: ['sturmklippen'],
    spawn: { weight: 10, rare: true },
  },
  // Mondbruch exclusive: a ghostly wisp that vanishes like fog.
  irlewicht: {
    id: 'irlewicht',
    label: 'Irlewicht',
    baseScore: 450,
    hitboxRadius: 16,
    maxHits: 1,
    speed: { min: 150, max: 210 },
    depth: { min: 0.6, max: 1.1 },
    pathKinds: ['sine', 'spiral'],
    size: 0.85,
    palette: { body: 0x7ee7c7, wing: 0x4fb89a, accent: 0xb8ff9e },
    humor: 'fog-vanish',
    sfxId: 'sfx:hit.irlewicht',
    maps: ['mondbruch'],
    spawn: { weight: 6, rare: true },
  },
};