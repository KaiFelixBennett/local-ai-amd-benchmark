import { describe, expect, it } from 'vitest';
import { RoundSim } from '../src/core/round';
import { Rng } from '../src/core/rng';
import { dailySeed } from '../src/core/daily';
import type { EventId } from '../src/core/types';
import { at } from '../src/core/safe';

function step(sim: RoundSim, seconds: number, dtMs = 16): void {
  const steps = Math.ceil((seconds * 1000) / dtMs);
  for (let i = 0; i < steps; i++) sim.update(dtMs);
}

describe('RoundSim', () => {
  it('eine Standardrunde endet nach 120 s', () => {
    const sim = new RoundSim(
      { mode: 'classic', map: 'mistmoor', seed: 1, width: 1920, height: 1080 },
      new Rng(1),
    );
    step(sim, 125);
    expect(sim.over).toBe(true);
    expect(sim.endReason).toBe('time');
    expect(sim.elapsedSec).toBeGreaterThanOrEqual(120);
  });

  it('Blitz dauert 60 s, Zen startet mit 8 Schuss', () => {
    const blitz = new RoundSim(
      { mode: 'blitz', map: 'mistmoor', seed: 1, width: 1920, height: 1080 },
      new Rng(1),
    );
    step(blitz, 65);
    expect(blitz.over).toBe(true);
    const zen = new RoundSim(
      { mode: 'zen', map: 'mistmoor', seed: 1, width: 1920, height: 1080 },
      new Rng(1),
    );
    expect(zen.weapon.magazine).toBe(8);
  });

  it('Precision endet, wenn die Munition aufgebraucht ist', () => {
    const sim = new RoundSim(
      { mode: 'precision', map: 'mistmoor', seed: 1, width: 1920, height: 1080 },
      new Rng(1),
    );
    let shots = 0;
    while (!sim.over && shots < 100) {
      const res = sim.fire(10, 1000);
      if (res.fired) {
        shots++;
        if (!res.hitTarget) sim.registerMiss(10, 1000);
      } else sim.reload();
      step(sim, 0.1);
    }
    expect(sim.over).toBe(true);
    expect(sim.endReason).toBe('ammo');
    expect(sim.weapon.shots).toBe(48);
    expect(sim.misses).toBe(48);
  });

  it('Fehlschüsse beenden die Combo, Treffer erhöhen sie', () => {
    const sim = new RoundSim(
      { mode: 'classic', map: 'mistmoor', seed: 3, width: 1920, height: 1080 },
      new Rng(3),
    );
    step(sim, 3);
    const t = sim.targets[0];
    expect(t).toBeDefined();
    const res = sim.fire(t!.x, t!.y);
    expect(res.fired).toBe(true);
    expect(res.hitTarget).toBe(t);
    expect(sim.hits).toBe(1);
    expect(sim.combo.combo).toBe(1);
    expect(sim.score).toBeGreaterThan(0);
    sim.fire(5, 5);
    sim.registerMiss(5, 5);
    expect(sim.misses).toBe(1);
    expect(sim.combo.combo).toBe(0);
  });

  it('Rüstung braucht mehrere Treffer und zerbricht stufenweise', () => {
    const sim = new RoundSim(
      { mode: 'classic', map: 'mistmoor', seed: 1, width: 1920, height: 1080 },
      new Rng(1),
    );
    // Ziel künstlich injizieren über Spawner-Entscheidung
    const dec = sim.spawner.single(
      'armorplume',
      {
        phase: sim.phase,
        phaseIndex: 2,
        difficulty: 1,
        activeCount: 0,
        elapsedSec: 0,
        event: null,
      },
      null,
    );
    (sim as unknown as { applyDecision: (d: typeof dec) => void }).applyDecision(dec);
    step(sim, 0.05);
    const t = sim.targets.find((x) => x.kind === 'armorplume')!;
    expect(t.armorStage).toBe(3);
    sim.fire(t.x, t.y);
    step(sim, 0.1);
    expect(sim.hits).toBe(0);
    expect(t.armorStage).toBe(2);
    sim.fire(t.x, t.y);
    sim.fire(t.x, t.y);
    step(sim, 0.1);
    expect(t.armorStage).toBe(0);
    expect(t.alive).toBe(true);
    sim.fire(t.x, t.y);
    expect(t.alive).toBe(false);
    expect(sim.hits).toBe(1);
  });

  it('Täuscher ziehen Punkte ab und halbieren die Combo', () => {
    const sim = new RoundSim(
      { mode: 'classic', map: 'moonmarsh', seed: 1, width: 1920, height: 1080 },
      new Rng(1),
    );
    sim.score = 1000;
    sim.combo.combo = 10;
    const dec = sim.spawner.single(
      'trickster',
      {
        phase: sim.phase,
        phaseIndex: 2,
        difficulty: 1,
        activeCount: 0,
        elapsedSec: 0,
        event: null,
      },
      null,
    );
    (sim as unknown as { applyDecision: (d: typeof dec) => void }).applyDecision(dec);
    step(sim, 0.05);
    const t = sim.targets[0]!;
    sim.fire(t.x, t.y);
    expect(sim.score).toBe(850);
    expect(sim.combo.combo).toBe(5);
    expect(sim.trickstersHit).toBe(1);
  });

  it('Score fällt nie unter 0', () => {
    const sim = new RoundSim(
      { mode: 'classic', map: 'mistmoor', seed: 1, width: 1920, height: 1080 },
      new Rng(1),
    );
    sim.addScore(-50, 0, 0, 'test');
    expect(sim.score).toBe(0);
  });

  it('Event-System: Nebel startet und endet wieder', () => {
    const sim = new RoundSim(
      { mode: 'classic', map: 'mistmoor', seed: 1, width: 1920, height: 1080 },
      new Rng(1),
    );
    const started: string[] = [];
    const ended: string[] = [];
    sim.bus.on('eventStarted', (e) => started.push(e.id));
    sim.bus.on('eventEnded', (e) => ended.push(e.id));
    sim.startEvent('fog');
    expect(sim.event?.def.id).toBe('fog');
    step(sim, 19);
    expect(sim.event).toBeNull();
    expect(started).toContain('fog');
    expect(ended).toContain('fog');
  });

  it('Mini-Boss erscheint, hat Phasen und eine Belohnung', () => {
    const sim = new RoundSim(
      { mode: 'classic', map: 'mistmoor', seed: 1, width: 1920, height: 1080 },
      new Rng(1),
    );
    const defeated: number[] = [];
    sim.bus.on('bossDefeated', (e) => defeated.push(e.reward));
    sim.startEvent('miniBoss');
    step(sim, 0.1);
    const boss = sim.targets.find((t) => t.def.traits.includes('boss'))!;
    expect(boss).toBeDefined();
    expect(sim.boss?.maxHp).toBe(boss.maxHp);
    let guard = 0;
    while (boss.alive && guard++ < 60) {
      sim.fire(boss.x, boss.y);
      step(sim, 0.15);
    }
    expect(boss.alive).toBe(false);
    expect(defeated).toHaveLength(1);
    expect(defeated[0]).toBeGreaterThanOrEqual(2200);
    expect(sim.bossesDefeated).toBe(1);
    expect(sim.boss).toBeNull();
  });

  it('Daily: gleicher Seed erzeugt identische Spawn-Sequenz', () => {
    const run = (seed: number) => {
      const sim = new RoundSim(
        { mode: 'daily', map: 'mistmoor', seed, width: 1920, height: 1080 },
        new Rng(seed),
      );
      const log: string[] = [];
      sim.bus.on('targetSpawned', (e) =>
        log.push(
          `${Math.round(sim.elapsedSec * 1000)}:${e.kind}:${Math.round(sim.targets[sim.targets.length - 1]!.x)}:${Math.round(sim.targets[sim.targets.length - 1]!.y)}`,
        ),
      );
      sim.bus.on('eventStarted', (e) => log.push(`E:${e.id}@${Math.round(sim.elapsedSec * 1000)}`));
      step(sim, 60);
      return log;
    };
    const seed = dailySeed(new Date(2026, 0, 15));
    expect(run(seed)).toEqual(run(seed));
    expect(run(seed)).not.toEqual(run(seed + 1));
  });

  it('Endlos läuft weit über 120 s mit steigender Schwierigkeit', () => {
    const sim = new RoundSim(
      { mode: 'endless', map: 'mistmoor', seed: 1, width: 1920, height: 1080 },
      new Rng(1),
    );
    step(sim, 200);
    expect(sim.over).toBe(false);
    expect(sim.timeLeftSec).toBe(Infinity);
    expect(sim.difficulty.base).toBeGreaterThan(1);
    sim.quit();
    expect(sim.over).toBe(true);
    expect(sim.endReason).toBe('quit');
  });

  it('Nachladen über reload() und Auto-Reload bei leerem Magazin', () => {
    const sim = new RoundSim(
      { mode: 'classic', map: 'mistmoor', seed: 1, width: 1920, height: 1080 },
      new Rng(1),
    );
    for (let i = 0; i < 6; i++) expect(sim.fire(3000, 3000).fired).toBe(true);
    expect(sim.weapon.state).toBe('reloading');
    expect(sim.fire(3000, 3000).fired).toBe(false);
    step(sim, 1.4);
    expect(sim.weapon.ammo).toBe(6);
    sim.fire(3000, 3000);
    expect(sim.reload()).toBe(true);
    expect(sim.weapon.state).toBe('reloading');
    // Schuss mit Restmunition bricht Nachladen ab
    expect(sim.fire(3000, 3000).fired).toBe(true);
    expect(sim.weapon.state).toBe('ready');
  });

  it('Vogelscheuche lässt alle Ziele fliehen', () => {
    const sim = new RoundSim(
      { mode: 'classic', map: 'mistmoor', seed: 2, width: 1920, height: 1080 },
      new Rng(2),
    );
    step(sim, 4);
    expect(sim.targets.length).toBeGreaterThan(0);
    sim.scareAll(960, 540);
    expect(sim.targets.every((t) => t.fleeing)).toBe(true);
  });

  it('Umgebungstreffer zählen für die Trefferquote, aber nicht als Vogeltreffer', () => {
    const sim = new RoundSim(
      { mode: 'classic', map: 'mistmoor', seed: 2, width: 1920, height: 1080 },
      new Rng(2),
    );
    sim.fire(10, 10);
    sim.registerEnvHit(25, 10, 10, 'cans');
    for (let i = 0; i < 5; i++) {
      sim.fire(20 + i, 20);
      sim.registerMiss(20, 20);
    }
    expect(sim.envHits).toBe(1);
    expect(sim.hits).toBe(0);
    expect(sim.score).toBe(25);
    expect(sim.metrics().accuracy).toBeCloseTo(1 / 6);
  });
});

describe('RoundSim Erweiterungen', () => {
  it('untimed (Tutorial) endet nicht durch Zeitablauf', () => {
    const sim = new RoundSim(
      { mode: 'classic', map: 'mistmoor', seed: 3, width: 1920, height: 1080, untimed: true },
      new Rng(3),
    );
    step(sim, 200);
    expect(sim.over).toBe(false);
    expect(sim.snapshot().timeLeftSec).toBe(999);
    sim.quit();
    expect(sim.over).toBe(true);
    expect(sim.endReason).toBe('quit');
  });

  it('eventBias verschiebt die Auswahl exklusiver Kartenevents deterministisch', () => {
    const run = (bias: Partial<Record<EventId, number>>): string | null => {
      const sim = new RoundSim(
        {
          mode: 'classic',
          map: 'moonmarsh',
          seed: 7,
          width: 1920,
          height: 1080,
          eventBias: bias,
        },
        new Rng(7),
      );
      // Ereignisplan liegt nach dem Konstruktor fest (mitte der Runde).
      const ev = (sim as unknown as { eventSchedule: { at: number; id: string }[] }).eventSchedule;
      return ev[0]?.id ?? null;
    };
    const first = run({});
    const forced = run({ [first ?? 'fog']: 1000 } as Partial<Record<EventId, number>>);
    expect(first).not.toBeNull();
    expect(forced).toBe(first);
  });

  it('spawnBurst erzeugt mehrere lebende Ziele mit Tag', () => {
    const sim = new RoundSim(
      { mode: 'zen', map: 'mistmoor', seed: 5, width: 1920, height: 1080 },
      new Rng(5),
    );
    sim.spawnBurst('flockling', 5, { x: 900, y: 300 }, 'test');
    const tagged = sim.targets.filter((t) => t.tag === 'test');
    expect(tagged.length).toBe(5);
    expect(tagged.every((t) => t.kind === 'flockling' && t.alive)).toBe(true);
  });

  it('triggerEvent startet ein bekanntes Ereignis und liefert false bei Unbekannten', () => {
    const sim = new RoundSim(
      { mode: 'zen', map: 'mistmoor', seed: 9, width: 1920, height: 1080 },
      new Rng(9),
    );
    expect(sim.triggerEvent('fog')).toBe(true);
    expect(sim.event?.def.id).toBe('fog');
    expect(sim.triggerEvent('gibtEsNicht' as EventId)).toBe(false);
  });
});

describe('safe.at', () => {
  it('gibt Werte zurück und wirft bei ungültigem Index', () => {
    const arr = ['a', 'b', 'c'] as const;
    expect(at(arr, 1)).toBe('b');
    expect(() => at(arr, 3)).toThrow();
    expect(() => at([], 0)).toThrow();
  });
});
