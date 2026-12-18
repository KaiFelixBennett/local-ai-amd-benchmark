/**
 * Difficulty Director — pure, bounded, explainable.
 *
 * Reacts to accuracy, combo, reaction time, misses, remaining time and score.
 * Good players get pushed harder; beginners are protected by a level-based
 * soft cap. The output is always clamped to [0, 1] and the spawn interval to
 * [min, max] so the adjustment can never spiral out of control.
 */

import { DIRECTOR } from '../config/balance';
import type { TargetId } from '../core/types';

export interface DirectorStats {
  shots: number;
  hits: number;
  misses: number;
  perfects: number;
  combo: number;
  bestCombo: number;
  score: number;
  elapsedMs: number;
  /** null for untimed modes. */
  timeLeftMs: number | null;
  /** Rolling average reaction time (spawn → hit) in ms; 0 when unknown. */
  avgReactionMs: number;
  playerLevel: number;
}

export interface DirectorOutput {
  /** Smoothed difficulty 0..1. */
  intensity: number;
  /** Spawn interval in ms (before phase/mode multipliers). */
  spawnIntervalMs: number;
  /** Per-target weight bias multipliers (1 = neutral). */
  weightBias: Partial<Record<TargetId, number>>;
  /** 0..1 — how strongly events should be pushed right now. */
  eventBoost: number;
  /** Debug/explanation string for the debug overlay. */
  reason: string;
}

function softCapForLevel(level: number): number {
  for (const entry of DIRECTOR.levelSoftCap) {
    if (level <= entry.maxLevel) return entry.cap;
  }
  return 1;
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

export class DifficultyDirector {
  private intensity = 0;
  private missStreak = 0;
  private lastStats: DirectorStats | null = null;

  constructor(private playerLevel = 1) {}

  /** Override the level used for the soft cap (stats.playerLevel wins once set). */
  setPlayerLevel(level: number): void {
    this.playerLevel = level;
  }

  /**
   * Feed the latest stats; returns the new director output.
   * `phaseIntensity` is the baseline floor from the round's phase plan.
   */
  update(stats: DirectorStats, phaseIntensity: number, phaseSpawnMul: number): DirectorOutput {
    const prevMisses = this.lastStats?.misses ?? 0;
    this.lastStats = stats;

    // --- raw difficulty signal -------------------------------------------
    const accuracy = stats.shots > 0 ? stats.hits / stats.shots : 0.5;
    let raw = phaseIntensity;

    // Accuracy: above target → push up, below → relax.
    const accDelta = (accuracy - DIRECTOR.targetAccuracy) * 0.9;
    raw += accDelta;

    // Combo: high combos mean the player is in flow → raise intensity.
    if (stats.combo >= 10) raw += 0.12;
    if (stats.combo >= 20) raw += 0.1;
    if (stats.combo >= 35) raw += 0.08;

    // Reaction time: fast reactions → more pressure.
    if (stats.avgReactionMs > 0) {
      if (stats.avgReactionMs < DIRECTOR.fastReactionMs) raw += 0.1;
      else if (stats.avgReactionMs > DIRECTOR.slowReactionMs) raw -= 0.08;
    }

    // Miss streak: repeated misses relax the game (fairness valve).
    if (stats.misses > 0 && accuracy < 0.4) raw -= 0.15;

    // Late round: slight ramp so the finale feels earned.
    if (stats.timeLeftMs !== null && stats.timeLeftMs < 20_000) raw += 0.08;

    // Score pressure: very high scores get a gentle push.
    if (stats.score > 20_000) raw += 0.05;

    // Beginner protection.
    if (stats.playerLevel > 0) this.playerLevel = stats.playerLevel;
    raw = Math.min(raw, softCapForLevel(this.playerLevel));
    raw = clamp(raw, 0, 1);

    // Smoothing: move toward the raw signal, never jump.
    this.intensity += (raw - this.intensity) * DIRECTOR.smoothing;
    this.intensity = clamp(this.intensity, 0, 1);

    // Miss streak tracking for the relax valve.
    if (stats.misses > prevMisses) {
      this.missStreak += 1;
    } else {
      this.missStreak = 0;
    }
    if (this.missStreak >= DIRECTOR.missRelaxThreshold) {
      this.intensity = clamp(this.intensity - 0.1, 0, 1);
    }

    // --- outputs ----------------------------------------------------------
    const t = this.intensity;
    const baseInterval =
      DIRECTOR.baseIntervalMs - t * (DIRECTOR.baseIntervalMs - DIRECTOR.minIntervalMs);
    const spawnIntervalMs = clamp(
      baseInterval / Math.max(0.2, phaseSpawnMul),
      DIRECTOR.minIntervalMs,
      DIRECTOR.maxIntervalMs,
    );

    // Weight bias: harder phases favour fast/armored/rare targets.
    const weightBias: Partial<Record<TargetId, number>> = {};
    const fastBias = 1 + t * 0.6;
    const heavyBias = 1 + t * 0.5;
    const rareBias = 1 + t * 0.8;
    weightBias['schnellfeder'] = fastBias;
    weightBias['kurvensegler'] = fastBias;
    weightBias['panzerpelz'] = heavyBias;
    weightBias['goldschnabel'] = rareBias;
    weightBias['sturmvogel'] = rareBias;

    const eventBoost = clamp(t * 0.8 + (stats.combo >= 15 ? 0.2 : 0), 0, 1);

    const reason =
      `acc=${accuracy.toFixed(2)} combo=${stats.combo} ` +
      `react=${Math.round(stats.avgReactionMs)}ms missStreak=${this.missStreak} ` +
      `cap=${softCapForLevel(this.playerLevel).toFixed(2)}`;

    return { intensity: this.intensity, spawnIntervalMs, weightBias, eventBoost, reason };
  }

  getIntensity(): number {
    return this.intensity;
  }

  getLastStats(): DirectorStats | null {
    return this.lastStats;
  }
}