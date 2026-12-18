/** Game mode rule sets: pure data, engine-agnostic. */

export type GameModeId =
  | 'classic'
  | 'blitz'
  | 'precision'
  | 'endless'
  | 'daily'
  | 'zen';

export interface GameModeDefinition {
  id: GameModeId;
  /** i18n key for the localized mode label. */
  labelKey: string;
  /** Round duration in ms; `null` means the round never ends (Endless). */
  durationMs: number | null;
  /** Multiplies the spawn interval (lower = more targets). */
  spawnIntervalScale: number;
  /** Time without a hit after which the combo resets. */
  comboWindowMs: number;
  /** Combo hits per multiplier step. */
  comboStep: number;
  /** Multiplier applied to the perfect-streak score bonus. */
  perfectScoreScale: number;
  /** Whether an empty magazine reloads automatically. */
  autoReload: boolean;
  /** Whether a miss resets the combo counter. */
  missResetsCombo: boolean;
  /** Round runs without an end and ramps difficulty over time. */
  endless: boolean;
  /** Seed derives from the local calendar date; stores a daily record. */
  daily: boolean;
}

export const GAME_MODE_IDS: readonly GameModeId[] = [
  'classic',
  'blitz',
  'precision',
  'endless',
  'daily',
  'zen',
];

export const GAME_MODES: Record<GameModeId, GameModeDefinition> = {
  classic: {
    id: 'classic',
    labelKey: 'mode.classic',
    durationMs: 120_000,
    spawnIntervalScale: 1,
    comboWindowMs: 4000,
    comboStep: 4,
    perfectScoreScale: 1,
    autoReload: true,
    missResetsCombo: true,
    endless: false,
    daily: false,
  },
  blitz: {
    id: 'blitz',
    labelKey: 'mode.blitz',
    durationMs: 60_000,
    spawnIntervalScale: 0.55,
    comboWindowMs: 1500,
    comboStep: 2,
    perfectScoreScale: 1,
    autoReload: true,
    missResetsCombo: true,
    endless: false,
    daily: false,
  },
  precision: {
    id: 'precision',
    labelKey: 'mode.precision',
    durationMs: 120_000,
    spawnIntervalScale: 1,
    comboWindowMs: 4000,
    comboStep: 4,
    perfectScoreScale: 1.5,
    autoReload: false,
    missResetsCombo: true,
    endless: false,
    daily: false,
  },
  endless: {
    id: 'endless',
    labelKey: 'mode.endless',
    durationMs: null,
    spawnIntervalScale: 1,
    comboWindowMs: 4000,
    comboStep: 4,
    perfectScoreScale: 1,
    autoReload: true,
    missResetsCombo: true,
    endless: true,
    daily: false,
  },
  daily: {
    id: 'daily',
    labelKey: 'mode.daily',
    durationMs: 120_000,
    spawnIntervalScale: 1,
    comboWindowMs: 4000,
    comboStep: 4,
    perfectScoreScale: 1,
    autoReload: true,
    missResetsCombo: true,
    endless: false,
    daily: true,
  },
  zen: {
    id: 'zen',
    labelKey: 'mode.zen',
    durationMs: 240_000,
    spawnIntervalScale: 0.85,
    comboWindowMs: 6000,
    comboStep: 4,
    perfectScoreScale: 1,
    autoReload: true,
    missResetsCombo: false,
    endless: false,
    daily: false,
  },
};

export function getGameMode(id: GameModeId): GameModeDefinition {
  return GAME_MODES[id];
}

export interface ModeIssue {
  id: GameModeId;
  message: string;
}

/** Validates the mode table bounds; returns an empty list when healthy. */
export function validateGameModes(): ModeIssue[] {
  const issues: ModeIssue[] = [];
  const push = (id: GameModeId, message: string): void => {
    issues.push({ id, message });
  };
  for (const id of GAME_MODE_IDS) {
    const mode = GAME_MODES[id];
    if (mode.id !== id) push(id, 'id mismatch');
    if (mode.durationMs !== null && mode.durationMs <= 0) {
      push(id, 'durationMs must be positive or null');
    }
    if (mode.endless !== (mode.durationMs === null)) {
      push(id, 'endless flag must match null duration');
    }
    if (!(mode.spawnIntervalScale > 0 && mode.spawnIntervalScale <= 2)) {
      push(id, 'spawnIntervalScale out of (0, 2]');
    }
    if (mode.comboWindowMs < 500) push(id, 'comboWindowMs below 500');
    if (mode.comboStep < 1) push(id, 'comboStep below 1');
    if (!(mode.perfectScoreScale >= 1 && mode.perfectScoreScale <= 3)) {
      push(id, 'perfectScoreScale out of [1, 3]');
    }
    if (!mode.labelKey.startsWith('mode.')) push(id, 'labelKey must be a mode key');
  }
  return issues;
}