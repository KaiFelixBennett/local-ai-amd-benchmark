/**
 * Data-driven spawn rules. Phases describe the dramaturgy of a round
 * (calm intro -> acceleration -> event -> recovery -> climax -> finale).
 * Everything here is pure so tests can replay a full spawn timeline from a
 * seed and prove determinism.
 */

import type { Rng } from "./rng";

export type BirdId =
  | "moorflatterer"
  | "schnellfeder"
  | "korkenzieher"
  | "panzerpelz"
  | "goldschnabel"
  | "nebelfluesterer"
  | "taeuscher"
  | "schwarm"
  | "kurvensegler"
  | "sturmvogel";

export type SpawnSide = "left" | "right" | "top" | "bottom" | "any";

export interface SpawnPhase {
  id: string;
  /** Phase start/end in seconds from round start. */
  from: number;
  to: number;
  /** Base seconds between spawn attempts (scaled by difficulty factor). */
  spawnInterval: number;
  /** Max simultaneously active birds. */
  maxConcurrent: number;
  /** Relative weights per bird id (missing = 0). */
  weights: Partial<Record<BirdId, number>>;
  /** Chance a spawn is a formation (swarm). */
  formationChance: number;
  /** Chance a boss appears when the phase allows it. */
  bossChance: number;
}

export interface SpawnDecision {
  birdId: BirdId;
  /** Formation size (1 = solo). */
  count: number;
  side: SpawnSide;
  /** Extra jitter applied to the timer, in seconds. */
  jitter: number;
  /** True when a mini-boss should appear instead of a bird. */
  boss: boolean;
}

export const BIRD_IDS: BirdId[] = [
  "moorflatterer",
  "schnellfeder",
  "korkenzieher",
  "panzerpelz",
  "goldschnabel",
  "nebelfluesterer",
  "taeuscher",
  "schwarm",
  "kurvensegler",
  "sturmvogel",
];

/** Classic 120 s dramaturgy. Modes can override. */
export function classicPhases(): SpawnPhase[] {
  return [
    {
      id: "einstieg",
      from: 0,
      to: 15,
      spawnInterval: 1.7,
      maxConcurrent: 3,
      weights: { moorflatterer: 10, schnellfeder: 3 },
      formationChance: 0,
      bossChance: 0,
    },
    {
      id: "aufbau",
      from: 15,
      to: 45,
      spawnInterval: 1.25,
      maxConcurrent: 5,
      weights: {
        moorflatterer: 8,
        schnellfeder: 6,
        korkenzieher: 5,
        kurvensegler: 3,
        nebelfluesterer: 2,
        taeuscher: 1,
      },
      formationChance: 0.12,
      bossChance: 0,
    },
    {
      id: "ereignis",
      from: 45,
      to: 70,
      spawnInterval: 1.05,
      maxConcurrent: 6,
      weights: {
        moorflatterer: 6,
        schnellfeder: 7,
        korkenzieher: 6,
        panzerpelz: 4,
        kurvensegler: 4,
        goldschnabel: 1.5,
        taeuscher: 2,
        nebelfluesterer: 3,
      },
      formationChance: 0.2,
      bossChance: 0.35,
    },
    {
      id: "erholung",
      from: 70,
      to: 85,
      spawnInterval: 1.5,
      maxConcurrent: 4,
      weights: { moorflatterer: 8, kurvensegler: 4, goldschnabel: 2, schwarm: 3 },
      formationChance: 0.3,
      bossChance: 0,
    },
    {
      id: "schluss",
      from: 85,
      to: 108,
      spawnInterval: 0.85,
      maxConcurrent: 7,
      weights: {
        schnellfeder: 8,
        korkenzieher: 7,
        panzerpelz: 5,
        moorflatterer: 5,
        goldschnabel: 2,
        taeuscher: 2,
        sturmvogel: 3,
      },
      formationChance: 0.25,
      bossChance: 0.4,
    },
    {
      id: "finale",
      from: 108,
      to: 999,
      spawnInterval: 0.7,
      maxConcurrent: 8,
      weights: {
        schnellfeder: 7,
        korkenzieher: 6,
        schwarm: 5,
        goldschnabel: 3,
        panzerpelz: 4,
        sturmvogel: 4,
      },
      formationChance: 0.35,
      bossChance: 0.5,
    },
  ];
}

export function phaseAt(phases: SpawnPhase[], elapsed: number): SpawnPhase {
  for (const p of phases) {
    if (elapsed >= p.from && elapsed < p.to) return p;
  }
  return phases[phases.length - 1];
}

/** All bird ids with a non-zero weight in a phase. */
export function phaseBirds(phase: SpawnPhase): BirdId[] {
  return BIRD_IDS.filter((id) => (phase.weights[id] ?? 0) > 0);
}

export function decideSpawn(
  rng: Rng,
  phase: SpawnPhase,
  activeCount: number,
  difficultyFactor: number,
  allowBoss: boolean,
): SpawnDecision | null {
  if (activeCount >= phase.maxConcurrent) return null;
  const birds = phaseBirds(phase);
  if (birds.length === 0) return null;

  if (allowBoss && phase.bossChance > 0 && rng.chance(phase.bossChance)) {
    return { birdId: "moorflatterer", count: 0, side: "any", jitter: 0, boss: true };
  }

  const weights = birds.map((id) => phase.weights[id] ?? 0);
  const birdId = rng.weighted(birds, weights);
  if (!birdId) return null;

  let count = 1;
  if (birdId === "schwarm" || rng.chance(phase.formationChance)) {
    count = rng.int(3, birdId === "schwarm" ? 7 : 4);
  }
  const side: SpawnSide = rng.weighted<SpawnSide>(
    ["left", "right", "top", "bottom", "any"],
    [4, 4, 1.5, 1, 2],
  ) ?? "left";

  // Higher difficulty squeezes the jitter (more predictable pressure).
  const jitter = rng.range(0.1, 0.6) / Math.max(difficultyFactor, 0.5);
  return { birdId, count, side, jitter, boss: false };
}