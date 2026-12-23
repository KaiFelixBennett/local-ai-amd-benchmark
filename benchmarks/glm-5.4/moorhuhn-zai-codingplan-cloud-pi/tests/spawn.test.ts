import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { createPath, formationOffsets, fleeVelocity } from '../src/core/paths';
import { SpawnDirector, MAP_WEIGHTS } from '../src/core/spawn';
import { EVENTS, MODES, PHASES, TARGETS } from '../src/core/config';
import type { PathKind } from '../src/core/types';

const W = 1920;
const H = 1080;

describe('Flugbahnen', () => {
  const kinds: PathKind[] = [
    'linear',
    'bezier',
    'sine',
    'spiral',
    'dive',
    'zigzag',
    'hover',
    'depth',
    'formation',
  ];

  for (const kind of kinds) {
    it(`${kind}: liefert gültige Samples über t in [0,1]`, () => {
      const rng = new Rng(`path-${kind}`);
      const p = createPath(kind, { width: W, height: H, speed: 300, depth: 1, rng });
      expect(p.durationSec).toBeGreaterThan(0);
      for (let i = 0; i <= 20; i++) {
        const s = p.sample(i / 20);
        expect(Number.isFinite(s.x)).toBe(true);
        expect(Number.isFinite(s.y)).toBe(true);
        expect(Number.isFinite(s.angle)).toBe(true);
        expect(s.depth).toBeGreaterThan(0.4);
        expect(s.depth).toBeLessThan(1.5);
      }
    });
  }

  it('linear beginnt außerhalb und endet außerhalb des Bildschirms', () => {
    const p = createPath('linear', {
      width: W,
      height: H,
      speed: 300,
      depth: 1,
      rng: new Rng(1),
      fromEdge: 'left',
    });
    const a = p.sample(0);
    const b = p.sample(1);
    expect(a.x).toBeLessThan(0);
    expect(b.x).toBeGreaterThan(W);
    expect(p.endEdge).toBe('right');
  });

  it('ist deterministisch für denselben Seed', () => {
    const mk = () =>
      createPath('bezier', { width: W, height: H, speed: 300, depth: 1, rng: new Rng(99) });
    const a = mk();
    const b = mk();
    expect(a.sample(0.37).x).toBeCloseTo(b.sample(0.37).x, 5);
  });

  it('spiral rollt um die eigene Achse', () => {
    const p = createPath('spiral', { width: W, height: H, speed: 300, depth: 1, rng: new Rng(5) });
    expect(Math.abs(p.sample(0.8).roll)).toBeGreaterThan(0.5);
    const l = createPath('linear', { width: W, height: H, speed: 300, depth: 1, rng: new Rng(5) });
    expect(l.sample(0.8).roll).toBe(0);
  });

  it('depth wechselt die Tiefe von hinten nach vorn (oder umgekehrt)', () => {
    const p = createPath('depth', { width: W, height: H, speed: 300, depth: 1, rng: new Rng(3) });
    const d0 = p.sample(0).depth;
    const d1 = p.sample(1).depth;
    expect(Math.abs(d1 - d0)).toBeGreaterThan(0.5);
  });

  it('Formation-Offsets bilden eine V-Form', () => {
    const o = formationOffsets(5);
    expect(o).toHaveLength(5);
    expect(o[0]).toEqual({ x: 0, y: 0 });
    expect(o[1]?.y).toBeLessThan(0);
    expect(o[2]?.y).toBeGreaterThan(0);
    expect(o[4]?.x).toBeLessThan(o[2]?.x ?? 0);
  });

  it('Fluchtgeschwindigkeit zeigt vom Schusspunkt weg', () => {
    const v = fleeVelocity({ x: 500, y: 500 }, { x: 400, y: 500 }, 300);
    expect(v.x).toBeCloseTo(300);
    expect(v.y).toBeCloseTo(0);
  });
});

describe('Spawn Director', () => {
  function ctx(phaseIndex: number, event: Parameters<SpawnDirector['update']>[1]['event'] = null) {
    const phase = PHASES[phaseIndex] ?? PHASES[0];
    return { phase: phase!, phaseIndex, difficulty: 1, activeCount: 0, elapsedSec: 0, event };
  }

  it('spawnt in der Intro-Phase nur Ziele mit minPhase 0', () => {
    const d = new SpawnDirector({
      mode: MODES.classic,
      map: 'mistmoor',
      mapWeights: MAP_WEIGHTS.mistmoor,
      rng: new Rng('intro'),
      width: W,
      height: H,
    });
    const ids = d.weightsFor({ phaseIndex: 0, event: null }).ids;
    expect(ids).toEqual(['moorflatter']);
  });

  it('Sturmvögel erscheinen nur während Wind-/Sturm-Events', () => {
    const d = new SpawnDirector({
      mode: MODES.classic,
      map: 'stormcliffs',
      mapWeights: MAP_WEIGHTS.stormcliffs,
      rng: new Rng('storm'),
      width: W,
      height: H,
    });
    expect(d.weightsFor({ phaseIndex: 3, event: null }).ids).not.toContain('stormbird');
    expect(d.weightsFor({ phaseIndex: 3, event: EVENTS.storm }).ids).toContain('stormbird');
    // Und tatsächlich häufig:
    let count = 0;
    for (let i = 0; i < 200; i++)
      if (d.pickTarget({ phaseIndex: 3, event: EVENTS.storm }) === 'stormbird') count++;
    expect(count).toBeGreaterThan(40);
  });

  it('Bosse und Ballons werden nie zufällig gespawnt', () => {
    const d = new SpawnDirector({
      mode: MODES.classic,
      map: 'moonmarsh',
      mapWeights: MAP_WEIGHTS.moonmarsh,
      rng: new Rng('boss'),
      width: W,
      height: H,
    });
    const ids = d.weightsFor({ phaseIndex: 5, event: EVENTS.goldSwarm }).ids;
    expect(ids).not.toContain('bossIronmoor');
    expect(ids).not.toContain('balloon');
  });

  it('ist mit gleichem Seed deterministisch', () => {
    const run = () => {
      const d = new SpawnDirector({
        mode: MODES.classic,
        map: 'mistmoor',
        mapWeights: MAP_WEIGHTS.mistmoor,
        rng: new Rng(1234),
        width: W,
        height: H,
      });
      const out: string[] = [];
      for (let i = 0; i < 40; i++) out.push(d.decide(ctx(3)).target);
      return out;
    };
    expect(run()).toEqual(run());
  });

  it('respektiert das Limit aktiver Ziele', () => {
    const d = new SpawnDirector({
      mode: MODES.classic,
      map: 'mistmoor',
      mapWeights: MAP_WEIGHTS.mistmoor,
      rng: new Rng(1),
      width: W,
      height: H,
    });
    const c = { ...ctx(0), activeCount: 99 };
    expect(d.update(10, c)).toBeNull();
  });

  it('Bildung: Formationen erzeugen mehrere Pfade mit unterschiedlichen Startpunkten', () => {
    const d = new SpawnDirector({
      mode: MODES.classic,
      map: 'mistmoor',
      mapWeights: MAP_WEIGHTS.mistmoor,
      rng: new Rng(8),
      width: W,
      height: H,
    });
    const dec = d.formation(ctx(3), 'flockling');
    expect(dec.paths.length).toBeGreaterThanOrEqual(5);
    const first = dec.paths.map((p) => p.sample(0));
    expect(new Set(first.map((s) => `${Math.round(s.x)}:${Math.round(s.y)}`)).size).toBe(
      dec.paths.length,
    );
  });

  it('Event-Specials liefern die erwartete Anzahl', () => {
    const d = new SpawnDirector({
      mode: MODES.classic,
      map: 'mistmoor',
      mapWeights: MAP_WEIGHTS.mistmoor,
      rng: new Rng(9),
      width: W,
      height: H,
    });
    expect(d.eventSpecials('goldSwarm', ctx(2)).every((s) => s.target === 'goldbeak')).toBe(true);
    expect(d.eventSpecials('balloons', ctx(2)).every((s) => s.target === 'balloon')).toBe(true);
    expect(
      d
        .eventSpecials('reedRush', ctx(2))
        .some((s) => s.target === 'moorflatter' && s.paths[0]?.startEdge === 'bottom'),
    ).toBe(true);
  });

  it('intervall sinkt mit steigender Schwierigkeit und in späteren Phasen', () => {
    const d = new SpawnDirector({
      mode: MODES.classic,
      map: 'mistmoor',
      mapWeights: MAP_WEIGHTS.mistmoor,
      rng: new Rng(1),
      width: W,
      height: H,
    });
    const easy = d.intervalFor(ctx(0));
    const hard = d.intervalFor({ ...ctx(5), difficulty: 1.6 });
    expect(hard).toBeLessThan(easy);
  });

  it('alle Ziele besitzen gültige Konfigurationen', () => {
    for (const t of Object.values(TARGETS)) {
      expect(t.hitRadius).toBeGreaterThan(10);
      expect(t.speed[0]).toBeLessThanOrEqual(t.speed[1]);
      expect(t.paths.length).toBeGreaterThan(0);
      expect(t.colors.body).toMatch(/^#[0-9a-f]{6}$/i);
      expect(t.perfectFraction).toBeGreaterThan(0);
    }
  });
});
