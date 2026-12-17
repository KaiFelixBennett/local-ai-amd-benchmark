/**
 * Dynamic round events. Each event announces itself, changes mechanics /
 * colors / soundscape or flight behavior for a duration.
 */

export type EventId =
  | "fog"
  | "wind"
  | "storm"
  | "goldenswarm"
  | "fullmoon"
  | "reedburst"
  | "balloons"
  | "rainfront"
  | "frogs"
  | "fireflies"
  | "timewarp"
  | "featherstorm";

export interface EventDef {
  id: EventId;
  nameKey: string;
  /** Seconds the event lasts. */
  duration: number;
  /** Score multiplier while active. */
  scoreMultiplier: number;
  /** Spawn interval multiplier while active (<1 = denser). */
  spawnRate: number;
  /** Wind push applied to birds (px/s², sign flips randomly). */
  windPush?: number;
  /** Screen tint applied while active. */
  tint?: number;
  /** Time scale (timewarp). */
  timeScale?: number;
  /** Enables event-only birds. */
  unlocksBird?: "sturmvogel" | "nebelfluesterer";
  /** Grants bonus time on trigger. */
  bonusSeconds?: number;
  /** Ambient audio mix override. */
  ambient?: { wind?: number; water?: number; critters?: number };
  /** Special spawn behavior triggered on start. */
  special?: "swarmBurst" | "goldenFlock" | "balloonRain" | "slowMo" | "featherstorm";
  /** Maps where this event can occur (undefined = all). */
  maps?: ("nebelmoor" | "sturmklippen" | "mondbruch")[];
}

export const EVENTS: Record<EventId, EventDef> = {
  fog: {
    id: "fog",
    nameKey: "event.fog",
    duration: 14,
    scoreMultiplier: 1.2,
    spawnRate: 1.1,
    tint: 0xd8e2e8,
    unlocksBird: "nebelfluesterer",
    ambient: { wind: 0.3, water: 0.4, critters: 0.2 },
  },
  wind: {
    id: "wind",
    nameKey: "event.wind",
    duration: 12,
    scoreMultiplier: 1.15,
    spawnRate: 1,
    windPush: 160,
    ambient: { wind: 1 },
  },
  storm: {
    id: "storm",
    nameKey: "event.storm",
    duration: 16,
    scoreMultiplier: 1.3,
    spawnRate: 1.25,
    windPush: 240,
    tint: 0x6a7a8c,
    unlocksBird: "sturmvogel",
    ambient: { wind: 1, water: 0.6, critters: 0 },
  },
  goldenswarm: {
    id: "goldenswarm",
    nameKey: "event.goldenswarm",
    duration: 10,
    scoreMultiplier: 1.5,
    spawnRate: 0.8,
    special: "goldenFlock",
  },
  fullmoon: {
    id: "fullmoon",
    nameKey: "event.fullmoon",
    duration: 15,
    scoreMultiplier: 1.35,
    spawnRate: 1.1,
    tint: 0xbfd0f2,
    special: "swarmBurst",
    maps: ["mondbruch"],
  },
  reedburst: {
    id: "reedburst",
    nameKey: "event.reedburst",
    duration: 8,
    scoreMultiplier: 1.2,
    spawnRate: 0.55,
    special: "swarmBurst",
    maps: ["nebelmoor"],
  },
  balloons: {
    id: "balloons",
    nameKey: "event.balloons",
    duration: 12,
    scoreMultiplier: 1.1,
    spawnRate: 1,
    special: "balloonRain",
  },
  rainfront: {
    id: "rainfront",
    nameKey: "event.rainfront",
    duration: 14,
    scoreMultiplier: 1.25,
    spawnRate: 1.2,
    windPush: 120,
    tint: 0x8fa3b8,
    unlocksBird: "sturmvogel",
    maps: ["sturmklippen"],
    ambient: { wind: 0.9, water: 0.9 },
  },
  frogs: {
    id: "frogs",
    nameKey: "event.frogs",
    duration: 10,
    scoreMultiplier: 1.1,
    spawnRate: 1,
    ambient: { critters: 1 },
  },
  fireflies: {
    id: "fireflies",
    nameKey: "event.fireflies",
    duration: 15,
    scoreMultiplier: 1.25,
    spawnRate: 1.05,
    tint: 0x2a3560,
    special: "swarmBurst",
    maps: ["mondbruch"],
  },
  timewarp: {
    id: "timewarp",
    nameKey: "event.timewarp",
    duration: 6,
    scoreMultiplier: 1.4,
    spawnRate: 1,
    timeScale: 0.45,
    special: "slowMo",
  },
  featherstorm: {
    id: "featherstorm",
    nameKey: "event.featherstorm",
    duration: 10,
    scoreMultiplier: 1.6,
    spawnRate: 0.45,
    windPush: 200,
    tint: 0xc9a86a,
    special: "featherstorm",
  },
};

/** Events usable as random picks per map. */
export function eventsForMap(mapId: string): EventId[] {
  return (Object.keys(EVENTS) as EventId[]).filter((id) => {
    const def = EVENTS[id];
    return !def.maps || (def.maps as string[]).includes(mapId);
  });
}