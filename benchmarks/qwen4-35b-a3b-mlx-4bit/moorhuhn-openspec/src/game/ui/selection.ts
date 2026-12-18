/**
 * Module-level store for the mode/map chosen in the selection views and
 * consumed by PlayScene. Not persisted: a fresh boot always starts unselected.
 */
import type { GameModeId } from '../../core/modes/game-modes';
import type { MapId } from '../../core/maps/map-definitions';

export interface RoundSelection {
  mode: GameModeId;
  map: MapId;
}

let selected: RoundSelection | null = null;
let selectedMode: GameModeId | null = null;

export function setSelection(mode: GameModeId, map: MapId): void {
  selected = { mode, map };
}

export function getSelection(): RoundSelection | null {
  return selected;
}

/** Mode chosen in the mode view; completed to a pair by the map view. */
export function setSelectedMode(mode: GameModeId): void {
  selectedMode = mode;
}

export function getSelectedMode(): GameModeId | null {
  return selectedMode;
}

export function clearSelection(): void {
  selected = null;
  selectedMode = null;
}