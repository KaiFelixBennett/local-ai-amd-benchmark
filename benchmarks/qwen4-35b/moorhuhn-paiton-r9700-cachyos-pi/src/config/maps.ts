/**
 * Location definitions: palettes, parallax content, weather, ambience mix,
 * exclusive targets, special event and hidden-object count.
 */

import type { BirdId } from "../logic/spawn";
import type { EventId } from "./events";

export type MapId = "nebelmoor" | "sturmklippen" | "mondbruch";

export interface MapPalette {
  skyTop: number;
  skyBottom: number;
  farHill: number;
  midHill: number;
  nearHill: number;
  ground: number;
  fog: number;
  accent: number;
  sun: number;
}

export interface MapLayerDef {
  /** Parallax speed factor (0 = static, 1 = camera speed). */
  speed: number;
  kind: "hills" | "trees" | "reeds" | "water" | "cliffs" | "lighthouse" | "ruins" | "glowplants" | "moon";
}

export interface MapDef {
  id: MapId;
  nameKey: string;
  descKey: string;
  unlockLevel: number;
  palette: MapPalette;
  layers: MapLayerDef[];
  weather: "fog" | "rain" | "fireflies";
  /** Ambience audio mix 0..1. */
  ambient: { wind: number; water: number; critters: number };
  /** Target variants exclusive to this map (added to spawn weights). */
  exclusiveBirds: Partial<Record<BirdId, number>>;
  specialEvent: EventId;
  /** Hidden objects (bottles/wisps) to find. */
  hiddenCount: number;
}

export const MAPS: Record<MapId, MapDef> = {
  nebelmoor: {
    id: "nebelmoor",
    nameKey: "map.nebelmoor.name",
    descKey: "map.nebelmoor.desc",
    unlockLevel: 1,
    palette: {
      skyTop: 0xf7b267,
      skyBottom: 0xf4845f,
      farHill: 0x9c6455,
      midHill: 0x7c4a3a,
      nearHill: 0x5a3527,
      ground: 0x4a2e1f,
      fog: 0xf2d9b8,
      accent: 0xffd166,
      sun: 0xffe08a,
    },
    layers: [
      { speed: 0.1, kind: "hills" },
      { speed: 0.25, kind: "trees" },
      { speed: 0.45, kind: "reeds" },
      { speed: 0.6, kind: "water" },
    ],
    weather: "fog",
    ambient: { wind: 0.5, water: 0.6, critters: 0.4 },
    exclusiveBirds: { nebelfluesterer: 3 },
    specialEvent: "reedburst",
    hiddenCount: 5,
  },
  sturmklippen: {
    id: "sturmklippen",
    nameKey: "map.sturmklippen.name",
    descKey: "map.sturmklippen.desc",
    unlockLevel: 3,
    palette: {
      skyTop: 0x51677f,
      skyBottom: 0x8fa3b8,
      farHill: 0x4a5a6b,
      midHill: 0x3a4a5a,
      nearHill: 0x2c3947,
      ground: 0x24303c,
      fog: 0xc3d3e0,
      accent: 0xf2d24b,
      sun: 0xdfe8f0,
    },
    layers: [
      { speed: 0.1, kind: "hills" },
      { speed: 0.2, kind: "cliffs" },
      { speed: 0.35, kind: "lighthouse" },
      { speed: 0.55, kind: "water" },
    ],
    weather: "rain",
    ambient: { wind: 0.9, water: 0.8, critters: 0.15 },
    exclusiveBirds: { sturmvogel: 4 },
    specialEvent: "rainfront",
    hiddenCount: 4,
  },
  mondbruch: {
    id: "mondbruch",
    nameKey: "map.mondbruch.name",
    descKey: "map.mondbruch.desc",
    unlockLevel: 6,
    palette: {
      skyTop: 0x1b2140,
      skyBottom: 0x2e3a63,
      farHill: 0x252c4d,
      midHill: 0x1c2340,
      nearHill: 0x151a33,
      ground: 0x10142a,
      fog: 0x9fb4e8,
      accent: 0x9df2c8,
      sun: 0xf2ecd0,
    },
    layers: [
      { speed: 0.08, kind: "moon" },
      { speed: 0.18, kind: "hills" },
      { speed: 0.35, kind: "ruins" },
      { speed: 0.55, kind: "glowplants" },
    ],
    weather: "fireflies",
    ambient: { wind: 0.3, water: 0.3, critters: 0.8 },
    exclusiveBirds: { nebelfluesterer: 2, kurvensegler: 2 },
    specialEvent: "fullmoon",
    hiddenCount: 6,
  },
};

export const MAP_ORDER: MapId[] = ["nebelmoor", "sturmklippen", "mondbruch"];

export function isMapUnlocked(mapId: MapId, level: number): boolean {
  return level >= MAPS[mapId].unlockLevel;
}