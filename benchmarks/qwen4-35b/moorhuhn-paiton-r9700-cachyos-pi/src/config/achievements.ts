/**
 * Achievement + challenge definitions. Pure data consumed by the
 * AchievementEngine and by the progress menu.
 */

import type { AchievementDef } from "../logic/achievements";

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "ach_no_miss_20", track: "noMissStreak", target: 20 },
  { id: "ach_perfect_5", track: "perfectStreak", target: 5 },
  { id: "ach_swarm_3s", track: "swarmClear", target: 1 },
  { id: "ach_boss_clean", track: "bossNoMiss", target: 1 },
  { id: "ach_chain_5", track: "chainStations", target: 5 },
  { id: "ach_chain_3", track: "chainStations", target: 3 },
  { id: "ach_gold_storm", track: "goldDuringStorm", target: 1 },
  { id: "ach_accuracy_80", track: "accuracy80", target: 1 },
  { id: "ach_hidden_all", track: "hiddenFound", target: 6 },
  { id: "ach_score_20k", track: "totalScore", target: 20000 },
  { id: "ach_rounds_10", track: "roundsPlayed", target: 10 },
];

/** Short labels shown under the achievement name (i18n key suffix). */
export const ACHIEVEMENT_TEXT: Record<string, { de: string; en: string }> = {
  ach_no_miss_20: {
    de: "20 Treffer ohne Fehlschuss",
    en: "20 hits without a miss",
  },
  ach_perfect_5: {
    de: "5 Perfect Hits hintereinander",
    en: "5 perfect hits in a row",
  },
  ach_swarm_3s: {
    de: "Kompletten Schwarm in 3 Sekunden",
    en: "Wipe a whole swarm in 3 seconds",
  },
  ach_boss_clean: {
    de: "Mini-Boss ohne Fehlschuss",
    en: "Mini-boss without a miss",
  },
  ach_chain_5: {
    de: "Kettenreaktion mit 5 Stationen",
    en: "Chain reaction with 5 stations",
  },
  ach_chain_3: {
    de: "Kettenreaktion mit 3 Stationen",
    en: "Chain reaction with 3 stations",
  },
  ach_gold_storm: {
    de: "Goldschnabel während eines Gewitters",
    en: "Goldbeak during a thunderstorm",
  },
  ach_accuracy_80: {
    de: "Runde mit mind. 80 % Trefferquote",
    en: "Round with at least 80% accuracy",
  },
  ach_hidden_all: {
    de: "Alle versteckten Objekte einer Karte finden",
    en: "Find all hidden objects of a map",
  },
  ach_score_20k: {
    de: "20.000 Punkte in einer Runde",
    en: "20,000 points in one round",
  },
  ach_rounds_10: {
    de: "10 Runden spielen",
    en: "Play 10 rounds",
  },
};

export interface ChallengeDef {
  id: string;
  textKey: string;
  /** Reward feathers. */
  reward: number;
}

/** Rotating short-term challenges shown in the HUD. */
export const CHALLENGES: ChallengeDef[] = [
  { id: "ch_hits_10", textKey: "ch.hits10", reward: 10 },
  { id: "ch_perfect_3", textKey: "ch.perfect3", reward: 15 },
  { id: "ch_chain_1", textKey: "ch.chain1", reward: 20 },
  { id: "ch_gold", textKey: "ch.gold", reward: 25 },
];