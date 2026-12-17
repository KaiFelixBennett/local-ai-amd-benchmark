/**
 * Target type definitions. Every bird has its own look (palette + silhouette
 * params), movement pattern, hitbox, sounds and humor reaction. Values are
 * balance knobs — tweak here, not in the scene code.
 */

import type { BirdId } from "../logic/spawn";

export type FlightPattern =
  | "straight"
  | "bezier"
  | "sine"
  | "spiral"
  | "dive"
  | "dart"
  | "hover"
  | "flee"
  | "formation"
  | "depth"
  | "wind";

export interface BirdPalette {
  body: number;
  wing: number;
  accent: number;
  beak: number;
  belly: number;
}

export interface BirdDef {
  id: BirdId;
  /** Name key (i18n). */
  nameKey: string;
  basePoints: number;
  /** Render scale at spawn. */
  scale: number;
  /** Hitbox radii in px at scale 1; perfect zone fraction of radius. */
  hitbox: { halfW: number; halfH: number; perfectRadius: number };
  /** Speed range px/s. */
  speed: [number, number];
  pattern: FlightPattern;
  palette: BirdPalette;
  /** Silhouette tweaks used by the procedural sprite generator. */
  shape: {
    bodyRound: number; // 0..1 — roundness of the body blob
    wingSize: number; // wing span multiplier
    tail: "short" | "long" | "fan" | "none";
    crest: boolean;
    beakLength: number;
    goggles?: boolean;
    armor?: number; // 0 = none, else armor plates (panzerpelz/boss)
    glow?: number; // emissive glow strength
  };
  /** Extra hits needed to kill (armor). */
  hp: number;
  /** Humor reaction id played on death. */
  humor: "spin" | "poof" | "featherBurst" | "topple" | "sparkle" | "ghost";
  /** Sound variation tag. */
  sound: "flap" | "squeak" | "whistle" | "clank" | "chime" | "giggle";
  /** Spawn rarity floor (difficulty may push it). */
  rare?: boolean;
  /** Only during specific events. */
  eventOnly?: "storm" | "fog" | "night";
  /** Depth bias: -1 background, 0 mid, 1 foreground. */
  depthBias?: number;
}

export const BIRDS: Record<BirdId, BirdDef> = {
  moorflatterer: {
    id: "moorflatterer",
    nameKey: "bird.moorflatterer",
    basePoints: 100,
    scale: 1,
    hitbox: { halfW: 34, halfH: 26, perfectRadius: 0.35 },
    speed: [90, 150],
    pattern: "straight",
    palette: { body: 0x8a5a33, wing: 0x6d4426, accent: 0xd9a45f, beak: 0xe8b23f, belly: 0xc9995f },
    shape: { bodyRound: 0.6, wingSize: 1, tail: "short", crest: false, beakLength: 1 },
    hp: 1,
    humor: "featherBurst",
    sound: "flap",
  },
  schnellfeder: {
    id: "schnellfeder",
    nameKey: "bird.schnellfeder",
    basePoints: 250,
    scale: 0.7,
    hitbox: { halfW: 24, halfH: 18, perfectRadius: 0.3 },
    speed: [260, 380],
    pattern: "dart",
    palette: { body: 0x4fa3c7, wing: 0x2f7ea3, accent: 0xbfe8f5, beak: 0xf2d24b, belly: 0xd6eef7 },
    shape: { bodyRound: 0.45, wingSize: 1.25, tail: "long", crest: true, beakLength: 0.8 },
    hp: 1,
    humor: "spin",
    sound: "squeak",
  },
  korkenzieher: {
    id: "korkenzieher",
    nameKey: "bird.korkenzieher",
    basePoints: 200,
    scale: 0.85,
    hitbox: { halfW: 28, halfH: 22, perfectRadius: 0.32 },
    speed: [140, 210],
    pattern: "spiral",
    palette: { body: 0x9a6fb8, wing: 0x7a4f99, accent: 0xe3c1f2, beak: 0xf0a03c, belly: 0xd9b8e8 },
    shape: { bodyRound: 0.55, wingSize: 0.9, tail: "fan", crest: true, beakLength: 1.2 },
    hp: 1,
    humor: "spin",
    sound: "whistle",
  },
  panzerpelz: {
    id: "panzerpelz",
    nameKey: "bird.panzerpelz",
    basePoints: 350,
    scale: 1.1,
    hitbox: { halfW: 38, halfH: 30, perfectRadius: 0.3 },
    speed: [80, 130],
    pattern: "straight",
    palette: { body: 0x777d85, wing: 0x565c64, accent: 0xb8bec6, beak: 0xd8a53f, belly: 0x9aa1a9 },
    shape: {
      bodyRound: 0.65,
      wingSize: 0.85,
      tail: "short",
      crest: false,
      beakLength: 1,
      armor: 3,
    },
    hp: 4, // 3 armor plates + 1 body hit
    humor: "topple",
    sound: "clank",
  },
  goldschnabel: {
    id: "goldschnabel",
    nameKey: "bird.goldschnabel",
    basePoints: 800,
    scale: 0.9,
    hitbox: { halfW: 30, halfH: 24, perfectRadius: 0.33 },
    speed: [200, 280],
    pattern: "bezier",
    palette: { body: 0xf2c14e, wing: 0xd99a2b, accent: 0xfff1b8, beak: 0xffe07a, belly: 0xfae3a1 },
    shape: { bodyRound: 0.6, wingSize: 1.05, tail: "fan", crest: true, beakLength: 1.1, glow: 0.6 },
    hp: 1,
    humor: "sparkle",
    sound: "chime",
    rare: true,
  },
  nebelfluesterer: {
    id: "nebelfluesterer",
    nameKey: "bird.nebelfluesterer",
    basePoints: 300,
    scale: 0.95,
    hitbox: { halfW: 32, halfH: 24, perfectRadius: 0.32 },
    speed: [110, 170],
    pattern: "sine",
    palette: { body: 0x9fb4c2, wing: 0x7d94a5, accent: 0xe6f0f5, beak: 0xc9d6de, belly: 0xc2d2dc },
    shape: { bodyRound: 0.7, wingSize: 1.15, tail: "short", crest: false, beakLength: 0.9 },
    hp: 1,
    humor: "poof",
    sound: "whistle",
    eventOnly: "fog",
  },
  taeuscher: {
    id: "taeuscher",
    nameKey: "bird.taeuscher",
    basePoints: 500, // lures you in — hitting it backfires
    scale: 0.95,
    hitbox: { halfW: 31, halfH: 25, perfectRadius: 0.33 },
    speed: [150, 220],
    pattern: "bezier",
    palette: { body: 0xe0b64f, wing: 0xc79433, accent: 0xfff0c0, beak: 0xf5cf5a, belly: 0xf3dd9a },
    shape: { bodyRound: 0.62, wingSize: 1, tail: "fan", crest: true, beakLength: 1.1, glow: 0.35 },
    hp: 1,
    humor: "poof",
    sound: "giggle",
    rare: true,
  },
  schwarm: {
    id: "schwarm",
    nameKey: "bird.schwarm",
    basePoints: 80,
    scale: 0.6,
    hitbox: { halfW: 20, halfH: 15, perfectRadius: 0.35 },
    speed: [180, 260],
    pattern: "formation",
    palette: { body: 0x5d6f52, wing: 0x46543d, accent: 0x9fb08a, beak: 0xe0c04a, belly: 0x8a9a76 },
    shape: { bodyRound: 0.5, wingSize: 1.3, tail: "short", crest: false, beakLength: 0.7 },
    hp: 1,
    humor: "featherBurst",
    sound: "squeak",
  },
  kurvensegler: {
    id: "kurvensegler",
    nameKey: "bird.kurvensegler",
    basePoints: 180,
    scale: 1,
    hitbox: { halfW: 30, halfH: 22, perfectRadius: 0.32 },
    speed: [120, 320], // scales with depth
    pattern: "depth",
    palette: { body: 0xb0563f, wing: 0x8c3f2c, accent: 0xf0b08a, beak: 0xf2cf5a, belly: 0xd98a63 },
    shape: { bodyRound: 0.55, wingSize: 1.2, tail: "long", crest: true, beakLength: 1 },
    hp: 1,
    humor: "spin",
    sound: "flap",
  },
  sturmvogel: {
    id: "sturmvogel",
    nameKey: "bird.sturmvogel",
    basePoints: 220,
    scale: 0.9,
    hitbox: { halfW: 30, halfH: 22, perfectRadius: 0.32 },
    speed: [200, 300],
    pattern: "wind",
    palette: { body: 0x4a5d78, wing: 0x35455c, accent: 0x9db4d6, beak: 0xf0e068, belly: 0x7288a5 },
    shape: { bodyRound: 0.5, wingSize: 1.35, tail: "fan", crest: true, beakLength: 1.1 },
    hp: 1,
    humor: "spin",
    sound: "whistle",
    eventOnly: "storm",
  },
};

export type BossId = "panzerkippe" | "fadenfluegel" | "schattenkiez";

export interface BossDef {
  id: BossId;
  nameKey: string;
  /** Total HP across phases. */
  hp: number;
  phases: number;
  basePoints: number;
  scale: number;
  hitbox: { halfW: number; halfH: number; perfectRadius: number };
  palette: BirdPalette;
  shape: BirdDef["shape"];
  /** Seconds between phase transitions of dramatic pause. */
  introSeconds: number;
  reward: number;
}

export const BOSSES: Record<BossId, BossDef> = {
  panzerkippe: {
    id: "panzerkippe",
    nameKey: "bird.boss1",
    hp: 12,
    phases: 3,
    basePoints: 1500,
    scale: 2.4,
    hitbox: { halfW: 90, halfH: 70, perfectRadius: 0.3 },
    palette: { body: 0x6e7a63, wing: 0x525c49, accent: 0xa8b394, beak: 0xd8a53f, belly: 0x8d987c },
    shape: { bodyRound: 0.7, wingSize: 1.1, tail: "fan", crest: true, beakLength: 1.3, armor: 3 },
    introSeconds: 1.6,
    reward: 2500,
  },
  fadenfluegel: {
    id: "fadenfluegel",
    nameKey: "bird.boss2",
    hp: 8,
    phases: 2,
    basePoints: 1800,
    scale: 1.9,
    hitbox: { halfW: 70, halfH: 55, perfectRadius: 0.28 },
    palette: { body: 0x59c2d8, wing: 0x3a93ab, accent: 0xd8f6fb, beak: 0xf2d24b, belly: 0xa8e2ee },
    shape: { bodyRound: 0.4, wingSize: 1.5, tail: "long", crest: true, beakLength: 0.8 },
    introSeconds: 1.2,
    reward: 3000,
  },
  schattenkiez: {
    id: "schattenkiez",
    nameKey: "bird.boss3",
    hp: 10,
    phases: 3,
    basePoints: 2000,
    scale: 2.1,
    hitbox: { halfW: 80, halfH: 62, perfectRadius: 0.3 },
    palette: { body: 0x3d3552, wing: 0x2a2440, accent: 0x8f7fd8, beak: 0xc9b8f2, belly: 0x5a4f78 },
    shape: { bodyRound: 0.65, wingSize: 1.2, tail: "fan", crest: true, beakLength: 1.2, glow: 0.5 },
    introSeconds: 1.8,
    reward: 3500,
  },
};

/** Quick lookup helper. */
export function birdDef(id: BirdId): BirdDef {
  return BIRDS[id];
}