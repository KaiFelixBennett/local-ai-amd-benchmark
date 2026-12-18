import { describe, expect, it } from 'vitest';
import { SFX_CATALOG, SFX_IDS, type SfxFamily } from './catalog';
import { TARGET_DEFINITIONS, TARGET_IDS } from '../targets/definitions';
import { MAP_IDS } from '../maps/map-definitions';

const FAMILIES: readonly SfxFamily[] = [
  'shot',
  'reload',
  'hit',
  'perfect',
  'combo',
  'rare',
  'boss',
  'chain',
  'event',
  'object',
  'ambient',
  'menu',
  'results',
];

describe('sound catalog', () => {
  it('covers every target sfxId', () => {
    for (const id of TARGET_IDS) {
      const sfxId = TARGET_DEFINITIONS[id].sfxId;
      expect(SFX_CATALOG[sfxId], `missing catalog entry for ${sfxId}`).toBeDefined();
      expect(SFX_CATALOG[sfxId]?.family).toBe('hit');
    }
  });

  it('ships an ambience bed for every map', () => {
    for (const mapId of MAP_IDS) {
      expect(SFX_CATALOG[`sfx:ambient.${mapId}`]).toBeDefined();
    }
  });

  it('has unique, well-formed entries', () => {
    expect(new Set(SFX_IDS).size).toBe(SFX_IDS.length);
    for (const id of SFX_IDS) {
      const entry = SFX_CATALOG[id];
      expect(entry).toBeDefined();
      expect(FAMILIES).toContain(entry!.family);
      expect(entry!.durationMs).toBeGreaterThan(0);
      expect(entry!.baseFreq).toBeGreaterThan(0);
      expect(entry!.pitchSpread).toBeGreaterThanOrEqual(0);
      expect(entry!.pitchSpread).toBeLessThanOrEqual(1);
    }
  });

  it('covers weapon, feedback, boss, world and UI sounds', () => {
    for (const id of [
      'sfx:shot',
      'sfx:empty',
      'sfx:reload',
      'sfx:reload-done',
      'sfx:perfect',
      'sfx:combo',
      'sfx:rare',
      'sfx:boss-announce',
      'sfx:boss-phase',
      'sfx:boss-defeat',
      'sfx:boss-escape',
      'sfx:chain',
      'sfx:event-announce',
      'sfx:object',
      'sfx:menu',
      'sfx:results-sting',
      'sfx:hit.boss',
    ]) {
      expect(SFX_CATALOG[id], `missing ${id}`).toBeDefined();
    }
    expect(SFX_CATALOG['sfx:shot']?.variants).toBe(3);
  });
});