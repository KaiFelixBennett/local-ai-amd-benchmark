/** Pure view-model rows for the mode and map selection views. */

import type { SaveGame } from '../save/schema';
import {
  GAME_MODE_IDS,
  GAME_MODES,
  type GameModeId,
} from '../modes/game-modes';
import { MAP_UNLOCK_LEVELS, MODE_UNLOCK_LEVELS } from '../progression/unlocks';
import { MAP_IDS, type MapId } from '../maps/map-definitions';
import { todayKey } from '../modes/daily-seed';

export interface ModeRow {
  id: GameModeId;
  labelKey: string;
  locked: boolean;
  unlockLevel: number;
  /** Today's local daily record; only present for the daily mode. */
  dailyRecord?: number;
}

export interface MapRow {
  id: MapId;
  labelKey: string;
  locked: boolean;
  unlockLevel: number;
}

/** Mode rows in registry order, gated by the save's player level. */
export function modeRows(save: SaveGame, today: Date = new Date()): ModeRow[] {
  const level = save.progress.level;
  const dailyKey = todayKey(today);
  return GAME_MODE_IDS.map((id) => {
    const unlockLevel = MODE_UNLOCK_LEVELS[id];
    const row: ModeRow = {
      id,
      labelKey: GAME_MODES[id].labelKey,
      locked: level < unlockLevel,
      unlockLevel,
    };
    if (GAME_MODES[id].daily) {
      const record = save.daily[dailyKey];
      if (record !== undefined) row.dailyRecord = record;
    }
    return row;
  });
}

/** Map rows in registry order, gated by the save's player level. */
export function mapRows(save: SaveGame): MapRow[] {
  const level = save.progress.level;
  return MAP_IDS.map((id) => {
    const unlockLevel = MAP_UNLOCK_LEVELS[id];
    return {
      id,
      labelKey: `map.${id}`,
      locked: level < unlockLevel,
      unlockLevel,
    };
  });
}