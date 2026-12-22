import type { RoundPhaseInfo } from '../../core/types';
import { clamp } from './scoring';

const PHASE_LABELS: Record<RoundPhaseInfo['id'], string> = {
  calm: 'phase.calm',
  build: 'phase.build',
  event: 'phase.event',
  breather: 'phase.breather',
  intense: 'phase.intense',
  finale: 'phase.finale',
};

interface PhaseBand {
  id: RoundPhaseInfo['id'];
  end: number;
  spawnRate: number;
  baseDifficulty: number;
  bossWindow: boolean;
}

const BANDS: readonly PhaseBand[] = [
  { id: 'calm', end: 0.11, spawnRate: 0.62, baseDifficulty: 0.76, bossWindow: false },
  { id: 'build', end: 0.34, spawnRate: 0.95, baseDifficulty: 0.94, bossWindow: false },
  { id: 'event', end: 0.53, spawnRate: 1.06, baseDifficulty: 1.04, bossWindow: false },
  { id: 'breather', end: 0.64, spawnRate: 0.66, baseDifficulty: 0.9, bossWindow: false },
  { id: 'intense', end: 0.89, spawnRate: 1.25, baseDifficulty: 1.22, bossWindow: true },
  { id: 'finale', end: 1, spawnRate: 1.5, baseDifficulty: 1.38, bossWindow: false },
];

export function phaseInfoFor(elapsedMs: number, durationMs: number | null, endless = false): RoundPhaseInfo {
  const safeElapsed = Math.max(0, elapsedMs);
  let progress: number;
  let extraDifficulty = 0;
  if (durationMs === null || endless) {
    const cycleLength = 54_000;
    const cycle = safeElapsed % cycleLength;
    progress = cycle / cycleLength;
    extraDifficulty = Math.min(0.28, safeElapsed / 480_000);
  } else {
    progress = clamp(safeElapsed / Math.max(1, durationMs), 0, 1);
  }
  const band = BANDS.find((candidate) => progress < candidate.end) ?? BANDS[BANDS.length - 1]!;
  return {
    id: band.id,
    labelKey: PHASE_LABELS[band.id],
    progress,
    spawnRate: band.spawnRate,
    baseDifficulty: clamp(band.baseDifficulty + extraDifficulty, 0.7, 1.48),
    bossWindow: band.bossWindow,
  };
}
