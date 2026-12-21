/**
 * Round phase lookup for timed (fraction based) and open-ended (cycle based) modes.
 */
import type { ModeConfig, PhaseDef } from '../config/modes';

export interface PhaseInfo {
  phase: PhaseDef;
  index: number;
  /** Completed cycles for open-ended modes. */
  cycle: number;
  /** Progress 0..1 through the round (timed) or current cycle (open). */
  progress: number;
}

const ZEN_CYCLE = 120;

export function cycleLength(mode: ModeConfig): number {
  return mode.timeBank?.cycleLengthSec ?? ZEN_CYCLE;
}

export function phaseAt(mode: ModeConfig, elapsedSec: number, out?: PhaseInfo): PhaseInfo {
  const phases = mode.phases;
  let key: number;
  let cycle = 0;
  let progress: number;
  if (mode.durationSec !== null) {
    progress = Math.min(1, Math.max(0, elapsedSec / mode.durationSec));
    key = progress;
  } else {
    const len = cycleLength(mode);
    cycle = Math.floor(elapsedSec / len);
    key = elapsedSec - cycle * len;
    progress = key / len;
  }
  let index = 0;
  for (let i = 0; i < phases.length; i++) {
    if (key >= phases[i]!.start) index = i;
  }
  const result = out ?? { phase: phases[0]!, index: 0, cycle: 0, progress: 0 };
  result.phase = phases[index]!;
  result.index = index;
  result.cycle = cycle;
  result.progress = progress;
  return result;
}

/** Absolute start second of a phase in a timed mode. */
export function phaseStartSec(mode: ModeConfig, phaseId: PhaseDef['id']): number | null {
  const phase = mode.phases.find((p) => p.id === phaseId);
  if (!phase) return null;
  return mode.durationSec !== null ? phase.start * mode.durationSec : phase.start;
}
