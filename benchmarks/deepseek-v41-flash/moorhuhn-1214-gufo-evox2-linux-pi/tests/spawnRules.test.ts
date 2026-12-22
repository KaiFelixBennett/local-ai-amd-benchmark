import { describe, expect, it } from 'vitest';
import { SeededRng } from '../src/core/rng';
import { MODE_CONFIGS } from '../src/config/modes';
import { EVENT_CONFIGS } from '../src/config/events';
import { TARGET_IDS, type TargetTypeId } from '../src/config/targets';
import { computeDifficulty } from '../src/game/logic/difficulty';
import {
  chooseTargetType,
  effectiveWeights,
  emptyWeightTable,
  isStormWeatherEvent,
  maxActiveTargetsFor,
  nextSpawnDelayMs,
  spawnRateForEvent,
} from '../src/game/logic/spawnRules';

const difficulty = computeDifficulty({
  base: 1,
  accuracy: 0.5,
  combo: 0,
  reactionMs: 900,
  remainingRatio: 0.7,
  recentMisses: 0,
  score: 0,
  elapsedSec: 30,
  deterministic: false,
});

describe('Spawnregeln', () => {
  it('hält Karten-exklusive Ziele aus anderen Karten heraus', () => {
    const neb = effectiveWeights('nebelmoor');
    const cliffs = effectiveWeights('sturmklippen');
    const moon = effectiveWeights('mondbruch');
    expect(neb.schnellfeder).toBe(0);
    expect(neb.kurvensegler).toBe(0);
    expect(neb.taeuscher).toBe(0);
    expect(cliffs.panzerpelz).toBe(0);
    expect(cliffs.nebelfluesterer).toBe(0);
    expect(cliffs.taeuscher).toBe(0);
    expect(moon.schnellfeder).toBe(0);
    expect(moon.kurvensegler).toBe(0);
    expect(moon.taeuscher).toBeGreaterThan(0);
    expect(moon.panzerpelz).toBe(0);
    expect(moon.nebelfluesterer).toBe(0);
  });

  it('aktiviert Sturmvögel nur bei Wetterevents auf den Sturmklippen', () => {
    expect(effectiveWeights('sturmklippen', null).sturmvogel).toBe(0);
    expect(effectiveWeights('sturmklippen', 'goldenSwarm').sturmvogel).toBe(0);
    expect(effectiveWeights('sturmklippen', 'thunderstorm').sturmvogel).toBeGreaterThan(0);
    expect(effectiveWeights('sturmklippen', 'rainFront').sturmvogel).toBeGreaterThan(0);
    expect(effectiveWeights('mondbruch', 'thunderstorm').sturmvogel).toBe(0);
    expect(effectiveWeights('nebelmoor', 'crosswind').sturmvogel).toBe(0);
    expect(isStormWeatherEvent('thunderstorm')).toBe(true);
    expect(isStormWeatherEvent('fog')).toBe(false);
    expect(isStormWeatherEvent(null)).toBe(false);
  });

  it('wendet Event-Overrides an', () => {
    const storm = effectiveWeights('sturmklippen', 'thunderstorm');
    expect(storm.sturmvogel).toBe(EVENT_CONFIGS.thunderstorm.spawnOverride.sturmvogel);
    const gold = effectiveWeights('mondbruch', 'goldenSwarm');
    expect(gold.goldschnabel).toBe(24);
    expect(gold.moorflatterer).toBeGreaterThan(0);
  });

  it('wählt deterministisch und respektiert Gewichte', () => {
    const weights = emptyWeightTable();
    weights.goldschnabel = 1;
    const a = new SeededRng(555);
    const b = new SeededRng(555);
    const seqA = Array.from({ length: 10 }, () => chooseTargetType(a, weights, 0));
    const seqB = Array.from({ length: 10 }, () => chooseTargetType(b, weights, 0));
    expect(seqA).toEqual(seqB);
    expect(new Set(seqA)).toEqual(new Set<TargetTypeId>(['goldschnabel']));

    const mixed = emptyWeightTable();
    mixed.moorflatterer = 1;
    mixed.schnellfeder = 0;
    const rng = new SeededRng(8);
    for (let i = 0; i < 20; i++) expect(chooseTargetType(rng, mixed)).toBe('moorflatterer');
  });

  it('bevorzugt bei specialChance seltene Ziele, aber nur wenn vorhanden', () => {
    const weights = effectiveWeights('nebelmoor');
    const seen = new Set<TargetTypeId>();
    const rng = new SeededRng(31337);
    for (let i = 0; i < 120; i++) seen.add(chooseTargetType(rng, weights, 1));
    expect(seen.has('moorflatterer')).toBe(false);
    expect(seen.size).toBeGreaterThan(0);
    for (const id of seen) {
      expect(['goldschnabel', 'panzerpelz', 'taeuscher', 'kurvensegler', 'sturmvogel']).toContain(id);
    }
  });

  it('erzeugt Spawn-Delays innerhalb der Grenzen und beschleunigt bei höherem Druck', () => {
    const rngA = new SeededRng(101);
    const rngB = new SeededRng(101);
    const mode = MODE_CONFIGS.classic;
    const normal: number[] = [];
    for (let i = 0; i < 20; i++) {
      normal.push(
        nextSpawnDelayMs({ rng: rngA, mode, difficulty, phaseRate: 1, eventRate: 1 }),
      );
    }
    expect(normal.every((ms) => ms >= 170 && ms <= 3400)).toBe(true);
    const fastDifficulty = computeDifficulty({
      base: 1.45,
      accuracy: 0.9,
      combo: 15,
      reactionMs: 400,
      remainingRatio: 0.5,
      recentMisses: 0,
      score: 6000,
      elapsedSec: 30,
      deterministic: false,
    });
    const fast = nextSpawnDelayMs({
      rng: rngB,
      mode,
      difficulty: fastDifficulty,
      phaseRate: 1.5,
      eventRate: 1.22,
    });
    expect(fast).toBeLessThan(normal[0]!);
    expect(nextSpawnDelayMs({ rng: rngB, mode, difficulty, phaseRate: 1, eventRate: 1, bossActive: true })).toBeLessThanOrEqual(3400);
  });

  it('berechnet Ziel-Limits und Event-Spawnrate', () => {
    expect(maxActiveTargetsFor(MODE_CONFIGS.blitz, difficulty)).toBe(14);
    expect(maxActiveTargetsFor(MODE_CONFIGS.zen, { ...difficulty, maxTargetsBonus: 2 })).toBe(8);
    expect(spawnRateForEvent(true)).toBeGreaterThan(spawnRateForEvent(false));
    expect(TARGET_IDS).toHaveLength(10);
  });
});
