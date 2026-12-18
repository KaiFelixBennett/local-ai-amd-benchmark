import { describe, expect, it } from 'vitest';
import { TARGET_DEFINITIONS, TARGET_IDS } from './definitions';

const REQUIRED = [
  'moorflatterer',
  'schnellfeder',
  'korkenzieher',
  'panzerpelz',
  'goldschnabel',
  'nebelfluesterer',
  'taeuscher',
  'schwarmvoegel',
  'kurvensegler',
  'sturmvogel',
];

describe('target definitions', () => {
  it('defines at least the ten required types', () => {
    expect(TARGET_IDS.length).toBeGreaterThanOrEqual(10);
    for (const id of REQUIRED) expect(TARGET_IDS).toContain(id);
    for (const id of TARGET_IDS) expect(TARGET_DEFINITIONS[id]).toBeDefined();
  });

  it('scopes the map-exclusive variants to their own map', () => {
    expect(TARGET_DEFINITIONS.schilfschleicher.maps).toEqual(['nebelmoor']);
    expect(TARGET_DEFINITIONS.klippentaucher.maps).toEqual(['sturmklippen']);
    expect(TARGET_DEFINITIONS.irlewicht.maps).toEqual(['mondbruch']);
    expect(TARGET_DEFINITIONS.moorflatterer.maps).toBeUndefined();
  });

  it('every definition carries valid parameters', () => {
    for (const id of TARGET_IDS) {
      const d = TARGET_DEFINITIONS[id];
      expect(d.id).toBe(id);
      expect(d.label.length).toBeGreaterThan(0);
      expect(d.baseScore).toBeGreaterThan(0);
      expect(d.hitboxRadius).toBeGreaterThan(0);
      expect(d.maxHits).toBeGreaterThanOrEqual(1);
      expect(d.speed.min).toBeGreaterThan(0);
      expect(d.speed.max).toBeGreaterThan(d.speed.min);
      expect(d.depth.min).toBeGreaterThan(0);
      expect(d.depth.max).toBeGreaterThan(d.depth.min);
      expect(d.pathKinds.length).toBeGreaterThan(0);
      expect(d.size).toBeGreaterThan(0);
      expect(d.humor).toBeTruthy();
      expect(d.sfxId).toBeTruthy();
      expect(d.spawn.weight).toBeGreaterThan(0);
      if (d.spawn.formation) {
        expect(d.spawn.formation.min).toBeGreaterThanOrEqual(1);
        expect(d.spawn.formation.max).toBeGreaterThanOrEqual(d.spawn.formation.min);
      }
      if (d.spawn.phases) expect(d.spawn.phases.length).toBeGreaterThan(0);
    }
  });

  it('bonus target is rarer than common targets', () => {
    expect(TARGET_DEFINITIONS.goldschnabel.spawn.weight).toBeLessThan(
      TARGET_DEFINITIONS.moorflatterer.spawn.weight,
    );
  });

  it('only the storm bird is weather gated', () => {
    expect(TARGET_DEFINITIONS.sturmvogel.spawn.requiresWeather).toBe(true);
    for (const id of TARGET_IDS) {
      if (id !== 'sturmvogel') expect(TARGET_DEFINITIONS[id].spawn.requiresWeather).not.toBe(true);
    }
  });

  it('deceiver shares the bonus palette family but keeps a tell', () => {
    const deceiver = TARGET_DEFINITIONS.taeuscher;
    const bonus = TARGET_DEFINITIONS.goldschnabel;
    // Same gold family (looks valuable at a glance)…
    expect(Math.abs(deceiver.palette.body - bonus.palette.body)).toBeLessThan(0.15 * 0xffffff);
    // …but a different accent gives the tell away.
    expect(deceiver.palette.accent).not.toBe(bonus.palette.accent);
  });
});