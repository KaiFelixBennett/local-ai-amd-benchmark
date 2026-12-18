import { describe, expect, it } from 'vitest';
import { MAP_DEFINITIONS } from '../maps/map-definitions';
import { GAME_MODES } from '../modes/game-modes';
import { MAP_UNLOCK_LEVELS, MODE_UNLOCK_LEVELS, unlocksForLevel } from './unlocks';

describe('unlocks', () => {
  it('covers every map and mode exactly once', () => {
    expect(Object.keys(MAP_UNLOCK_LEVELS).sort()).toEqual(Object.keys(MAP_DEFINITIONS).sort());
    expect(Object.keys(MODE_UNLOCK_LEVELS).sort()).toEqual(Object.keys(GAME_MODES).sort());
  });

  it('unlocks the level-2 content when reaching level 2', () => {
    const { maps, modes } = unlocksForLevel(2, ['nebelmoor'], ['classic']);
    expect(maps).toEqual(['sturmklippen']);
    expect(modes).toEqual(['blitz', 'daily']);
  });

  it('unlocks the level-4 content when reaching level 4', () => {
    const { maps, modes } = unlocksForLevel(4, ['nebelmoor', 'sturmklippen'], ['classic', 'blitz', 'daily']);
    expect(maps).toEqual(['mondbruch']);
    expect(modes).toEqual(['precision', 'endless', 'zen']);
  });

  it('never reports an already-unlocked id twice', () => {
    const allMaps = Object.keys(MAP_DEFINITIONS);
    const allModes = Object.keys(GAME_MODES);
    const { maps, modes } = unlocksForLevel(9, allMaps, allModes);
    expect(maps).toEqual([]);
    expect(modes).toEqual([]);
  });
});