/**
 * Round-end persistence: merges the round result into the save game
 * (stats, XP, feathers, achievements, daily best) and returns the enriched
 * result for the result screen.
 */

import type { RoundResult } from "../logic/rank";
import { localDateKey } from "../logic/rng";
import { store } from "../core/store";
import { bus } from "../core/bus";
import type { RoundOptions } from "../game/launcher";
import { levelFromXp } from "../core/save";

export function finishRoundPersistence(
  result: RoundResult,
  options: RoundOptions | null,
): RoundResult {
  const save = store.save;
  const stats = save.stats;

  stats.roundsPlayed += 1;
  stats.shots += result.shots;
  stats.hits += result.hits;
  stats.misses += result.misses;
  stats.perfect += result.perfectHits;
  stats.bestCombo = Math.max(stats.bestCombo, result.bestCombo);
  stats.playTimeSeconds += result.roundSeconds;
  stats.bossKills += result.bossKills;
  stats.chains += result.chainsCompleted;
  for (const [birdId, count] of Object.entries(result.birdsHit)) {
    stats.birdsHit[birdId] = (stats.birdsHit[birdId] ?? 0) + count;
  }

  // Mode + daily bests.
  const modeId = options?.mode ?? "classic";
  const prevModeBest = stats.modeBest[modeId] ?? 0;
  if (result.score > prevModeBest) stats.modeBest[modeId] = result.score;
  if (modeId === "daily") {
    const key = localDateKey();
    const prevDaily = stats.dailyBest[key] ?? 0;
    if (result.score > prevDaily) stats.dailyBest[key] = result.score;
  }
  const isNewRecord = result.score > (prevModeBest || 0) && result.shots > 0;
  if (result.score > (stats.bestScore || 0)) {
    stats.bestScore = result.score;
    stats.bestRank = result.rank;
  }

  // XP + feathers + level.
  const xpBefore = save.progress.xp;
  const levelBefore = levelFromXp(xpBefore);
  save.progress.xp += result.xpGained;
  save.progress.feathers += result.feathersGained;
  const levelAfter = levelFromXp(save.progress.xp);

  // Achievement persistence (engine already tracked progress in-round).
  save.progress.achievements = result.achievementsState ?? save.progress.achievements;

  // Mode unlocks by level.
  if (levelAfter > levelBefore) {
    bus.emit("toast", { key: "toast.levelup", params: [levelAfter] });
  }
  if (isNewRecord) {
    bus.emit("toast", { key: "toast.newrecord" });
  }

  store.persist();

  return {
    ...result,
    isNewRecord: isNewRecord || result.isNewRecord,
    previousBest: prevModeBest,
    newLevel: levelAfter > levelBefore ? levelAfter : null,
  };
}