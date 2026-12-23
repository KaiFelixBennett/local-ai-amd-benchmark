import { describe, expect, it } from 'vitest';
import { ComboSystem } from '../src/core/combo';
import { rankFor, nextRankThreshold } from '../src/core/rank';
import { DifficultyDirector } from '../src/core/difficulty';
import { DIFFICULTY, TARGETS } from '../src/core/config';
import { computeHitScore, type HitContext } from '../src/core/scoring';

describe('ComboSystem', () => {
  const opts = {
    windowSec: 3,
    windowMinSec: 1.6,
    step: 5,
    maxCombo: 99,
    missPenalty: 'reset' as const,
  };

  it('erhöht Combo und Multiplikator in Schritten', () => {
    const c = new ComboSystem(opts);
    for (let i = 1; i <= 5; i++) c.registerHit(false);
    expect(c.combo).toBe(5);
    expect(c.multiplier).toBe(1.5);
    for (let i = 0; i < 5; i++) c.registerHit(false);
    expect(c.multiplier).toBe(2);
    expect(c.bestCombo).toBe(10);
  });

  it('meldet Meilensteine nur bei Multiplikatorwechsel', () => {
    const c = new ComboSystem(opts);
    expect(c.registerHit(false).milestone).toBe(false);
    for (let i = 0; i < 3; i++) c.registerHit(false);
    expect(c.registerHit(false).milestone).toBe(true);
    expect(c.registerHit(false).milestone).toBe(false);
  });

  it('setzt bei Fehlschuss (reset) und meldet Verlust', () => {
    const c = new ComboSystem(opts);
    for (let i = 0; i < 7; i++) c.registerHit(false);
    const res = c.registerMiss();
    expect(res.broke).toBe(true);
    expect(c.combo).toBe(0);
    expect(c.multiplier).toBe(1);
  });

  it('halbiert bei Fehlschuss (halve) und beschädigt sanft (soft)', () => {
    const h = new ComboSystem({ ...opts, missPenalty: 'halve' });
    for (let i = 0; i < 8; i++) h.registerHit(false);
    h.registerMiss();
    expect(h.combo).toBe(4);
    const s = new ComboSystem({ ...opts, missPenalty: 'soft' });
    for (let i = 0; i < 8; i++) s.registerHit(false);
    const r = s.registerMiss();
    expect(s.combo).toBe(6);
    expect(r.broke).toBe(false);
    s.registerMiss();
    s.registerMiss();
    s.registerMiss();
    expect(s.combo).toBe(0);
  });

  it('läuft das Fenster ab, zerfällt die Combo langsam', () => {
    const c = new ComboSystem(opts);
    c.registerHit(false);
    c.registerHit(false);
    c.registerHit(false);
    c.update(3.1);
    expect(c.combo).toBe(3);
    c.update(0.36);
    expect(c.combo).toBe(2);
    c.update(0.36);
    expect(c.combo).toBe(1);
    // Ein Treffer stoppt den Zerfall
    c.registerHit(false);
    expect(c.combo).toBe(2);
    expect(c.windowRemaining).toBeGreaterThan(2);
  });

  it('verfolgt Perfect-Serien und Treffer ohne Fehlschuss', () => {
    const c = new ComboSystem(opts);
    c.registerHit(true);
    c.registerHit(true);
    c.registerHit(false);
    expect(c.bestPerfectStreak).toBe(2);
    expect(c.perfectStreak).toBe(0);
    expect(c.bestStreakNoMiss).toBe(3);
  });

  it('begrenzt den Multiplikator auf 8', () => {
    expect(ComboSystem.multiplierFor(200, 5)).toBe(8);
  });
});

describe('Rang', () => {
  it('ordnet Verhältnisse den Rängen zu', () => {
    expect(rankFor(0, 1000).id).toBe('D');
    expect(rankFor(299, 1000).id).toBe('D');
    expect(rankFor(300, 1000).id).toBe('C');
    expect(rankFor(550, 1000).id).toBe('B');
    expect(rankFor(850, 1000).id).toBe('A');
    expect(rankFor(1150, 1000).id).toBe('S');
    expect(rankFor(1500, 1000).id).toBe('SS');
    expect(rankFor(2000, 1000).id).toBe('SSS');
    expect(rankFor(99999, 1000).id).toBe('SSS');
  });

  it('findet die nächste Schwelle', () => {
    const next = nextRankThreshold(3200, 3200);
    expect(next?.id).toBe('S');
    expect(nextRankThreshold(99999, 1000)).toBeNull();
  });
});

describe('DifficultyDirector', () => {
  it('startet am Basiswert und bleibt in den Grenzen', () => {
    const d = new DifficultyDirector(1);
    expect(d.value).toBe(1);
    for (let i = 0; i < 600; i++) {
      d.update(0.1, {
        accuracy: 1,
        combo: 50,
        avgReactionMs: 300,
        misses: 20,
        timeLeftRatio: 0,
        scoreRatio: 3,
      });
    }
    expect(d.value).toBeLessThanOrEqual(DIFFICULTY.max);
    for (let i = 0; i < 600; i++) {
      d.update(0.1, {
        accuracy: 0,
        combo: 0,
        avgReactionMs: 3000,
        misses: 0,
        timeLeftRatio: 1,
        scoreRatio: 0,
      });
    }
    expect(d.value).toBeGreaterThanOrEqual(DIFFICULTY.min);
  });

  it('ändert sich pro Sekunde höchstens um slewPerSec', () => {
    const d = new DifficultyDirector(1);
    const before = d.value;
    d.update(1, {
      accuracy: 1,
      combo: 50,
      avgReactionMs: 200,
      misses: 20,
      timeLeftRatio: 0,
      scoreRatio: 3,
    });
    expect(d.value - before).toBeLessThanOrEqual(DIFFICULTY.slewPerSec + 1e-9);
  });

  it('gute Spieler werden stärker gefordert, schwache entlastet', () => {
    const good = new DifficultyDirector(1);
    const bad = new DifficultyDirector(1);
    for (let i = 0; i < 200; i++) {
      good.update(0.05, {
        accuracy: 0.95,
        combo: 20,
        avgReactionMs: 400,
        misses: 0,
        timeLeftRatio: 0.5,
        scoreRatio: 1.5,
      });
      bad.update(0.05, {
        accuracy: 0.2,
        combo: 0,
        avgReactionMs: 2000,
        misses: 10,
        timeLeftRatio: 0.5,
        scoreRatio: 0.3,
      });
    }
    expect(good.value).toBeGreaterThan(1);
    expect(bad.value).toBeLessThan(1);
  });

  it('bump erhöht dauerhaft', () => {
    const d = new DifficultyDirector(1);
    d.bump(0.2);
    expect(d.value).toBeCloseTo(1.2);
    expect(d.base).toBeCloseTo(1.2);
  });
});

describe('Punktberechnung', () => {
  const base: HitContext = {
    target: TARGETS.moorflatter,
    speed: 300,
    depth: 1,
    proximity: 1,
    perfect: false,
    comboMultiplier: 1,
    timeLeftSec: 60,
    eventMul: 1,
    phaseMul: 1,
    modeMul: 1,
    perfectMul: 1.5,
    armorHit: false,
    reactionMs: 800,
    longshot: false,
    trickshot: false,
    multiKillExtra: 0,
    streakNoMiss: 0,
  };

  it('gibt für einen normalen Treffer den Basiswert zurück', () => {
    const r = computeHitScore(base);
    expect(r.total).toBe(50);
    expect(r.base).toBe(50);
  });

  it('Perfect Hit multipliziert mit perfectMul', () => {
    const r = computeHitScore({ ...base, perfect: true, proximity: 0 });
    expect(r.total).toBe(75);
  });

  it('schnellere und weiter entfernte Ziele geben mehr Punkte', () => {
    const fast = computeHitScore({ ...base, speed: 600 });
    const far = computeHitScore({ ...base, target: TARGETS.curvesailer, depth: 0.55 });
    expect(fast.total).toBeGreaterThan(base.target.baseScore);
    expect(far.total).toBeGreaterThan(TARGETS.curvesailer.baseScore);
    expect(far.depth).toBeCloseTo(TARGETS.curvesailer.depthBonus, 2);
  });

  it('Kurvensegler in der Tiefe erhält depthBonus', () => {
    const r = computeHitScore({ ...base, target: TARGETS.curvesailer, depth: 0.55 });
    expect(r.depth).toBeCloseTo(1.4, 2);
  });

  it('kleine Ziele geben mehr, große weniger (size)', () => {
    const small = computeHitScore({ ...base, target: TARGETS.swiftfeather, proximity: 1 });
    expect(small.size).toBeGreaterThan(1);
    const big = computeHitScore({ ...base, target: TARGETS.bossIronmoor, proximity: 1 });
    expect(big.size).toBe(0.9);
  });

  it('Combo-Multiplikator, Event- und Phasenmultiplikator wirken multiplikativ', () => {
    const r = computeHitScore({
      ...base,
      comboMultiplier: 2,
      eventMul: 1.5,
      phaseMul: 2,
      modeMul: 1,
    });
    expect(r.total).toBe(300);
    expect(r.event).toBeCloseTo(3, 2);
  });

  it('Zeitbonus in den letzten Sekunden', () => {
    const r = computeHitScore({ ...base, timeLeftSec: 10 });
    expect(r.time).toBe(1.25);
    expect(r.total).toBe(Math.round(50 * 1.25));
  });

  it('Boni: Longshot, Trickshot, Multikill, Serie, Quickdraw', () => {
    const r = computeHitScore(
      {
        ...base,
        longshot: true,
        trickshot: true,
        multiKillExtra: 2,
        streakNoMiss: 10,
        reactionMs: 400,
      },
      { extraBonuses: [{ label: 'swarm', value: 300 }] },
    );
    expect(r.bonuses.map((b) => b.label)).toEqual([
      'longshot',
      'trickshot',
      'multikill',
      'streak',
      'quickdraw',
      'swarm',
    ]);
    expect(r.total).toBe(50 + 60 + 80 + 80 + 25 + 30 + 300);
  });

  it('Rüstungstreffer geben feste kleine Punkte', () => {
    const r = computeHitScore({ ...base, armorHit: true, comboMultiplier: 3 });
    expect(r.total).toBe(45);
  });

  it('Täuscher ziehen Punkte ab, unabhängig von Multiplikatoren', () => {
    const r = computeHitScore({
      ...base,
      target: TARGETS.trickster,
      comboMultiplier: 4,
      eventMul: 2,
    });
    expect(r.total).toBe(-150);
  });
});
