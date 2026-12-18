import type { SpawnPhase } from '../targets/definitions';

/** Everything the music model looks at; all inputs are optional signals. */
export interface MusicIntensityInput {
  /** Current dramaturgic round phase, if a round is running. */
  phase: SpawnPhase | null;
  /** Live combo counter. */
  combo: number;
  /** A mini-boss fight is active. */
  bossActive: boolean;
  /** A dynamic event is active. */
  eventActive: boolean;
}

const PHASE_BASE: Record<SpawnPhase, number> = {
  intro: 0.25,
  buildup: 0.45,
  event: 0.6,
  recovery: 0.3,
  finale: 0.85,
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/**
 * Pure music intensity in 0..1: phase sets the base, combo adds up to 0.3,
 * boss fights +0.25 and active events +0.1. Monotone in combo, bounded.
 */
export function musicIntensity(input: MusicIntensityInput): number {
  const base = input.phase === null ? 0.2 : PHASE_BASE[input.phase];
  const comboBoost = Math.min(input.combo / 20, 0.3);
  const bossBoost = input.bossActive ? 0.25 : 0;
  const eventBoost = input.eventActive ? 0.1 : 0;
  return clamp01(base + comboBoost + bossBoost + eventBoost);
}

/** Thresholds at which the engine adds music layers. */
export const MUSIC_ARPEGGIO_THRESHOLD = 0.45;
export const MUSIC_PERCUSSION_THRESHOLD = 0.7;