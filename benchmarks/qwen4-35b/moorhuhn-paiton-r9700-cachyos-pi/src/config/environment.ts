/**
 * Interactive environment objects and chain reactions.
 * Objects are placed per map by the scene; hitting them triggers effects.
 * Chains are ordered step lists — completing a chain awards a bonus and
 * counts toward the "chain" achievements.
 */

import type { MapId } from "./maps";

export type EnvKind =
  | "windmill"
  | "lantern"
  | "cans"
  | "sign"
  | "bell"
  | "scarecrow"
  | "pumpkin"
  | "mushroom"
  | "water"
  | "bucket"
  | "rope"
  | "treehole"
  | "reeds"
  | "cart"
  | "weathervane"
  | "bottle"
  | "fireflyCluster"
  | "wisps"
  | "lighthouseLamp"
  | "boat"
  | "cauldron"
  | "balloon";

export type EnvEffect =
  | "points"
  | "slowmo"
  | "bonusTime"
  | "multiplier"
  | "scareBirds"
  | "revealHidden"
  | "chainStart"
  | "summonSwarm"
  | "humor";

export interface EnvObjectDef {
  id: string;
  kind: EnvKind;
  nameKey?: string;
  points: number;
  hp: number;
  effect: EnvEffect;
  /** Effect magnitude (seconds / multiplier / points). */
  magnitude?: number;
  /** Next object id in a chain (activated by this hit). */
  chainNext?: string;
  /** Humor sound/animation tag. */
  humor?: string;
  /** Hidden objects (bottles/wisps) count as found when shot. */
  hidden?: boolean;
}

function obj(
  id: string,
  kind: EnvKind,
  points: number,
  hp: number,
  effect: EnvEffect,
  extra: Partial<EnvObjectDef> = {},
): EnvObjectDef {
  return { id, kind, points, hp, effect, ...extra };
}

/** Objects available on the Mistfen Moss. */
export const NEBELMOOR_OBJECTS: EnvObjectDef[] = [
  obj("wm_rope", "rope", 40, 1, "chainStart", { chainNext: "nm_bucket", humor: "creak" }),
  obj("nm_bucket", "bucket", 60, 1, "chainStart", { chainNext: "nm_bell", humor: "clang" }),
  obj("nm_bell", "bell", 150, 1, "summonSwarm", { humor: "gong" }),
  obj("nm_windmill", "windmill", 80, 2, "points", { humor: "creak" }),
  obj("nm_lantern", "lantern", 50, 1, "points", { humor: "fizz" }),
  obj("nm_cans", "cans", 70, 1, "scareBirds", { humor: "clatter" }),
  obj("nm_sign", "sign", 45, 1, "humor", { humor: "crash" }),
  obj("nm_scarecrow", "scarecrow", 60, 1, "scareBirds", { humor: "flutter" }),
  obj("nm_pumpkin", "pumpkin", 55, 1, "chainStart", { chainNext: "nm_mushroom", humor: "splat" }),
  obj("nm_mushroom", "mushroom", 65, 1, "revealHidden", { humor: "poof" }),
  obj("nm_water", "water", 30, 1, "points", { humor: "splash" }),
  obj("nm_treehole", "treehole", 90, 1, "revealHidden", { humor: "owls" }),
  obj("nm_reeds", "reeds", 25, 1, "points", { humor: "rustle" }),
  obj("nm_cart", "cart", 75, 2, "chainStart", { chainNext: "nm_cans", humor: "rumble" }),
  obj("nm_bottle1", "bottle", 200, 1, "points", { hidden: true, humor: "smash" }),
  obj("nm_bottle2", "bottle", 200, 1, "points", { hidden: true, humor: "smash" }),
];

/** Objects available on the Stormcliffs. */
export const STURMKLIPPEN_OBJECTS: EnvObjectDef[] = [
  obj("sk_lamp", "lighthouseLamp", 120, 2, "scareBirds", { humor: "hum" }),
  obj("sk_vane", "weathervane", 80, 1, "chainStart", { chainNext: "sk_lantern", humor: "spin" }),
  obj("sk_lantern", "lantern", 60, 1, "points", { humor: "fizz" }),
  obj("sk_boat", "boat", 90, 2, "points", { humor: "creak" }),
  obj("sk_cans", "cans", 70, 1, "scareBirds", { humor: "clatter" }),
  obj("sk_sign", "sign", 45, 1, "humor", { humor: "crash" }),
  obj("sk_reeds", "reeds", 25, 1, "points", { humor: "rustle" }),
  obj("sk_water", "water", 35, 1, "points", { humor: "splash" }),
  obj("sk_rope", "rope", 40, 1, "chainStart", { chainNext: "sk_bucket", humor: "creak" }),
  obj("sk_bucket", "bucket", 60, 1, "chainStart", { chainNext: "sk_bell", humor: "clang" }),
  obj("sk_bell", "bell", 150, 1, "summonSwarm", { humor: "gong" }),
  obj("sk_bottle1", "bottle", 200, 1, "points", { hidden: true, humor: "smash" }),
  obj("sk_bottle2", "bottle", 200, 1, "points", { hidden: true, humor: "smash" }),
];

/** Objects available on the Moonbreach. */
export const MONDBRUCH_OBJECTS: EnvObjectDef[] = [
  obj("mb_wisps", "wisps", 100, 1, "multiplier", { magnitude: 1.5, humor: "chime" }),
  obj("mb_fireflies", "fireflyCluster", 70, 1, "points", { humor: "shimmer" }),
  obj("mb_cauldron", "cauldron", 85, 2, "bonusTime", { magnitude: 5, humor: "bubble" }),
  obj("mb_ruins_bell", "bell", 150, 1, "summonSwarm", { humor: "gong" }),
  obj("mb_treehole", "treehole", 90, 1, "revealHidden", { humor: "owls" }),
  obj("mb_reeds", "reeds", 25, 1, "points", { humor: "rustle" }),
  obj("mb_water", "water", 35, 1, "points", { humor: "splash" }),
  obj("mb_lantern", "lantern", 60, 1, "points", { humor: "fizz" }),
  obj("mb_mushroom", "mushroom", 65, 1, "chainStart", { chainNext: "mb_wisps", humor: "poof" }),
  obj("mb_pumpkin", "pumpkin", 55, 1, "points", { humor: "splat" }),
  obj("mb_bottle1", "bottle", 200, 1, "points", { hidden: true, humor: "smash" }),
  obj("mb_bottle2", "bottle", 200, 1, "points", { hidden: true, humor: "smash" }),
  obj("mb_bottle3", "bottle", 200, 1, "points", { hidden: true, humor: "smash" }),
];

export function objectsForMap(mapId: MapId): EnvObjectDef[] {
  switch (mapId) {
    case "nebelmoor":
      return NEBELMOOR_OBJECTS;
    case "sturmklippen":
      return STURMKLIPPEN_OBJECTS;
    case "mondbruch":
      return MONDBRUCH_OBJECTS;
  }
}

/** Hidden-object count per map (bottles / wisps). */
export function hiddenObjectIds(mapId: MapId): string[] {
  return objectsForMap(mapId)
    .filter((o) => o.hidden)
    .map((o) => o.id);
}

/* ------------------------------------------------------------------ */
/* Chains                                                              */
/* ------------------------------------------------------------------ */

export interface ChainDef {
  id: string;
  mapId: MapId;
  /** Ordered object ids; each hit activates the next step. */
  steps: string[];
  /** Bonus awarded when the full chain completes. */
  reward: number;
  nameKey?: string;
}

/** Five real chain reactions across the three maps. */
export const CHAINS: ChainDef[] = [
  {
    id: "bucket_bell_swarm",
    mapId: "nebelmoor",
    steps: ["wm_rope", "nm_bucket", "nm_bell"],
    reward: 500,
  },
  {
    id: "pumpkin_spores_bottle",
    mapId: "nebelmoor",
    steps: ["nm_pumpkin", "nm_mushroom", "nm_bottle1"],
    reward: 450,
  },
  {
    id: "cart_cans_scatter",
    mapId: "nebelmoor",
    steps: ["nm_cart", "nm_cans", "nm_scarecrow"],
    reward: 400,
  },
  {
    id: "vane_lantern_gong",
    mapId: "sturmklippen",
    steps: ["sk_vane", "sk_lantern", "sk_bell"],
    reward: 500,
  },
  {
    id: "rope_bucket_gong",
    mapId: "sturmklippen",
    steps: ["sk_rope", "sk_bucket", "sk_bell"],
    reward: 500,
  },
  {
    id: "spores_wisps_multiplier",
    mapId: "mondbruch",
    steps: ["mb_mushroom", "mb_wisps", "mb_ruins_bell"],
    reward: 550,
  },
];

export function chainsForMap(mapId: MapId): ChainDef[] {
  return CHAINS.filter((c) => c.mapId === mapId);
}