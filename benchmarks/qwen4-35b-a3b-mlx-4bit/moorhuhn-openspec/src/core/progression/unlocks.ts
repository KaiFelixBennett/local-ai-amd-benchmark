import type { MapId } from '../maps/map-definitions';
import type { GameModeId } from '../modes/game-modes';

/** Player level at which each map becomes playable. */
export const MAP_UNLOCK_LEVELS: Readonly<Record<MapId, number>> = {
  nebelmoor: 1,
  sturmklippen: 2,
  mondbruch: 4,
};

/** Player level at which each game mode becomes playable. */
export const MODE_UNLOCK_LEVELS: Readonly<Record<GameModeId, number>> = {
  classic: 1,
  blitz: 2,
  daily: 2,
  precision: 3,
  endless: 3,
  zen: 4,
};

/**
 * Maps and modes unlocked at `level` that are not already unlocked.
 * The set difference guarantees ids are never reported twice.
 */
export function unlocksForLevel(
  level: number,
  previousMaps: readonly string[],
  previousModes: readonly string[],
): { maps: MapId[]; modes: GameModeId[] } {
  const maps = (Object.entries(MAP_UNLOCK_LEVELS) as [MapId, number][])
    .filter(([id, unlockLevel]) => unlockLevel <= level && !previousMaps.includes(id))
    .map(([id]) => id);
  const modes = (Object.entries(MODE_UNLOCK_LEVELS) as [GameModeId, number][])
    .filter(([id, unlockLevel]) => unlockLevel <= level && !previousModes.includes(id))
    .map(([id]) => id);
  return { maps, modes };
}