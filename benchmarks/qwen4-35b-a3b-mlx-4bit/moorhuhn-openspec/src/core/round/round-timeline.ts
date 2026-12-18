import type { SpawnPhase } from '../targets/definitions';

/** Standard round duration (ms). */
export const ROUND_DURATION_MS = 120_000;

export interface PhaseScheduleEntry {
  phase: SpawnPhase;
  untilMs: number;
}

/** Dramaturgic phase schedule mapped onto the spawn director phases. */
export const PHASE_SCHEDULE: readonly PhaseScheduleEntry[] = [
  { phase: 'intro', untilMs: 18_000 },
  { phase: 'buildup', untilMs: 48_000 },
  { phase: 'event', untilMs: 62_000 },
  { phase: 'recovery', untilMs: 72_000 },
  { phase: 'finale', untilMs: ROUND_DURATION_MS },
];

/** Shorter schedule Endless cycles through, one cycle = ENDLESS_CYCLE_MS. */
export const ENDLESS_SCHEDULE: readonly PhaseScheduleEntry[] = [
  { phase: 'intro', untilMs: 12_000 },
  { phase: 'buildup', untilMs: 24_000 },
  { phase: 'event', untilMs: 36_000 },
  { phase: 'recovery', untilMs: 45_000 },
  { phase: 'finale', untilMs: 60_000 },
];

export const ENDLESS_CYCLE_MS = 60_000;

/** Spawn phase active at the given elapsed time within the schedule. */
export function phaseAt(
  elapsedMs: number,
  schedule: readonly PhaseScheduleEntry[] = PHASE_SCHEDULE,
): SpawnPhase {
  for (const entry of schedule) {
    if (elapsedMs < entry.untilMs) return entry.phase;
  }
  return schedule[schedule.length - 1]?.phase ?? 'finale';
}

/** 1 at round start, 0 at round end. */
export function remainingFraction(
  elapsedMs: number,
  totalMs: number = ROUND_DURATION_MS,
): number {
  const left = 1 - elapsedMs / totalMs;
  return Math.max(0, Math.min(1, left));
}