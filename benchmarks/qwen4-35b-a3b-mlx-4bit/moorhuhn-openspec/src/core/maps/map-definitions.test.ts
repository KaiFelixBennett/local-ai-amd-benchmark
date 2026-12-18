import { describe, expect, it } from 'vitest';
import {
  MAP_DEFINITIONS,
  MAP_IDS,
  getMap,
  validateMaps,
  type MapDefinition,
  type MapId,
} from './map-definitions';

describe('map registry', () => {
  it('contains exactly the three required maps', () => {
    expect(MAP_IDS).toEqual(['nebelmoor', 'sturmklippen', 'mondbruch']);
    expect(Object.keys(MAP_DEFINITIONS)).toHaveLength(3);
    for (const id of MAP_IDS) {
      expect(getMap(id).id).toBe(id);
    }
  });

  it('passes bounds validation', () => {
    expect(validateMaps()).toEqual([]);
  });

  it('gives every map a distinct color scheme', () => {
    const palettes = MAP_IDS.map((id) => JSON.stringify(getMap(id).palette));
    expect(new Set(palettes).size).toBe(3);
  });

  it('gives every map at least three parallax layers behind gameplay', () => {
    for (const id of MAP_IDS) {
      const map = getMap(id);
      expect(map.layers.length).toBeGreaterThanOrEqual(3);
      for (const layer of map.layers) {
        expect(layer.depth).toBeLessThan(0);
        expect(layer.factor).toBeGreaterThan(0);
        expect(layer.factor).toBeLessThanOrEqual(1);
      }
    }
  });

  it('assigns each map its own weather and foreground', () => {
    expect(getMap('nebelmoor').weather.kind).toBe('fog');
    expect(getMap('sturmklippen').weather.kind).toBe('rain');
    expect(getMap('mondbruch').weather.kind).toBe('fireflies');
    for (const id of MAP_IDS) {
      expect(getMap(id).foreground.length).toBeGreaterThanOrEqual(1);
      for (const fg of getMap(id).foreground) {
        expect(fg.count).toBeGreaterThanOrEqual(1);
        expect(fg.depth).toBeGreaterThan(55);
      }
    }
  });
});

describe('map validation', () => {
  const valid: MapDefinition = getMap('nebelmoor');

  const registry = (maps: Partial<Record<MapId, MapDefinition>>): Record<string, MapDefinition> => ({
    ...MAP_DEFINITIONS,
    ...maps,
  });

  it('rejects a missing map', () => {
    const { mondbruch: _removed, ...rest } = MAP_DEFINITIONS;
    expect(validateMaps(rest).some((i) => i.message === 'missing map definition')).toBe(true);
  });

  it('rejects an unknown map id', () => {
    const issues = validateMaps(registry({ swamp: valid } as Partial<Record<MapId, MapDefinition>>));
    expect(issues.some((i) => i.id === 'swamp' && i.message === 'unknown map id')).toBe(true);
  });

  it('rejects duplicate ids', () => {
    // Two entries claiming the same id: the second one mismatches its key.
    const issues = validateMaps({ ...MAP_DEFINITIONS, sturmklippen: { ...valid, id: 'mondbruch' } });
    expect(issues.some((i) => i.id === 'sturmklippen' && i.message.includes('mismatch'))).toBe(true);
  });

  it('rejects a missing palette slot', () => {
    const broken: MapDefinition = {
      ...valid,
      id: 'nebelmoor',
      palette: { ...valid.palette, far: Number.NaN },
    };
    const issues = validateMaps({ ...MAP_DEFINITIONS, nebelmoor: broken });
    expect(issues.some((i) => i.message.includes('palette slot "far"'))).toBe(true);
  });

  it('rejects fewer than three layers', () => {
    const broken: MapDefinition = { ...valid, layers: valid.layers.slice(0, 2) };
    const issues = validateMaps({ ...MAP_DEFINITIONS, nebelmoor: broken });
    expect(issues.some((i) => i.message === 'fewer than three parallax layers')).toBe(true);
  });

  it('rejects non-negative layer depths and out-of-range factors', () => {
    const broken: MapDefinition = {
      ...valid,
      layers: [
        { kind: 'hills', depth: 0, factor: 0.5, seed: 1, count: 3 },
        { kind: 'hills', depth: -10, factor: 1.5, seed: 2, count: 3 },
        { kind: 'hills', depth: -20, factor: 0.5, seed: 3, count: 3 },
      ],
    };
    const issues = validateMaps({ ...MAP_DEFINITIONS, nebelmoor: broken });
    expect(issues.some((i) => i.message.includes('not negative'))).toBe(true);
    expect(issues.some((i) => i.message.includes('outside (0, 1]'))).toBe(true);
  });
});