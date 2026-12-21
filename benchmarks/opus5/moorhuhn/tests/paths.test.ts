import { describe, expect, it } from 'vitest';
import { MAP_IDS } from '../src/game/config/maps';
import { Rng } from '../src/game/core/rng';
import { buildPath, type PathRequest } from '../src/game/paths/pathFactory';
import {
  blankPath,
  createSamplePoint,
  pathDuration,
  samplePath,
  type PathSpec,
} from '../src/game/paths/trajectory';
import type { MapId, PathKind } from '../src/game/types';

const KINDS: readonly PathKind[] = [
  'linear',
  'bezier',
  'sine',
  'spiral',
  'dive',
  'zigzag',
  'hover',
  'depthSwing',
  'wind',
  'hop',
  'blink',
  'loop',
  'float',
];

const req = (kind: PathKind, map: MapId = 'nebelmoor', o: Partial<PathRequest> = {}): PathRequest => ({
  kind,
  speed: 300,
  depthMin: 0.1,
  depthMax: 0.7,
  map,
  ...o,
});

function linearSpec(o: Partial<PathSpec> = {}): PathSpec {
  return { ...blankPath('linear'), x0: 0, y0: 50, x1: 100, y1: 150, travelSec: 2, ...o };
}

describe('samplePath basics', () => {
  it('linear paths start at x0/y0 and end at x1/y1', () => {
    const spec = linearSpec();
    const p = createSamplePoint();
    expect(samplePath(spec, 0, p)).toBe(true);
    expect(p.x).toBe(0);
    expect(p.y).toBe(50);
    expect(p.u).toBe(0);
    samplePath(spec, 1, p);
    expect(p.x).toBeCloseTo(50);
    expect(p.y).toBeCloseTo(100);
    samplePath(spec, 2, p);
    expect(p.x).toBe(100);
    expect(p.y).toBe(150);
    expect(p.u).toBe(1);
  });

  it('returns false once pathDuration has elapsed', () => {
    const spec = linearSpec({ stops: [{ at: 0.5, duration: 1 }] });
    expect(pathDuration(spec)).toBe(3);
    const p = createSamplePoint();
    expect(samplePath(spec, 2.999, p)).toBe(true);
    expect(samplePath(spec, 3, p)).toBe(false);
    expect(samplePath(spec, 10, p)).toBe(false);
    expect(p.x).toBe(100);
  });

  it('interpolates depth between depth0 and depth1', () => {
    const spec = linearSpec({ depth0: 0.2, depth1: 0.6 });
    const p = createSamplePoint();
    samplePath(spec, 1, p);
    expect(p.depth).toBeCloseTo(0.4);
  });

  it('stops pause travel and keep the position constant', () => {
    const spec = linearSpec({ stops: [{ at: 0.5, duration: 1 }] });
    const p = createSamplePoint();
    samplePath(spec, 0.9, p);
    expect(p.stopped).toBe(false);
    for (const t of [1.05, 1.4, 1.95]) {
      samplePath(spec, t, p);
      expect(p.stopped).toBe(true);
      expect(p.u).toBe(0.5);
      expect(p.x).toBe(50);
      expect(p.y).toBe(100);
    }
    samplePath(spec, 2.5, p);
    expect(p.stopped).toBe(false);
    expect(p.u).toBeCloseTo(0.75);
    expect(p.x).toBeCloseTo(75);
  });

  it('handles several stops in sequence', () => {
    const spec = linearSpec({
      travelSec: 4,
      stops: [
        { at: 0.25, duration: 1 },
        { at: 0.75, duration: 2 },
      ],
    });
    const p = createSamplePoint();
    samplePath(spec, 1.5, p); // in first stop
    expect(p.stopped).toBe(true);
    expect(p.u).toBe(0.25);
    samplePath(spec, 3, p); // travelled 2 s
    expect(p.stopped).toBe(false);
    expect(p.u).toBeCloseTo(0.5);
    samplePath(spec, 5, p); // in second stop
    expect(p.stopped).toBe(true);
    expect(p.u).toBe(0.75);
    expect(samplePath(spec, 6.99, p)).toBe(true);
    expect(samplePath(spec, 7, p)).toBe(false);
  });

  it('applies formation offsets after sampling', () => {
    const plain = createSamplePoint();
    const shifted = createSamplePoint();
    samplePath(linearSpec(), 0.7, plain);
    samplePath(linearSpec({ offsetX: -46, offsetY: 30 }), 0.7, shifted);
    expect(shifted.x - plain.x).toBeCloseTo(-46);
    expect(shifted.y - plain.y).toBeCloseTo(30);
    expect(shifted.depth).toBe(plain.depth);
  });

  it('hover paths from the factory keep x and u fixed while stopped', () => {
    let tested = 0;
    for (let seed = 1; seed < 30 && tested < 5; seed++) {
      const spec = buildPath(new Rng(seed), req('hover'));
      if (spec.stops.length === 0) continue;
      const stop = spec.stops[0]!;
      const tStart = stop.at * spec.travelSec + 0.01;
      const p = createSamplePoint();
      samplePath(spec, tStart, p);
      const { x, u } = p;
      const y = p.y;
      for (let k = 1; k < 10; k++) {
        samplePath(spec, tStart + (stop.duration - 0.02) * (k / 10), p);
        expect(p.stopped).toBe(true);
        expect(p.x).toBeCloseTo(x, 9);
        expect(p.u).toBe(u);
        expect(Math.abs(p.y - y)).toBeLessThanOrEqual(12.0001);
      }
      tested++;
    }
    expect(tested).toBeGreaterThan(0);
  });
});

describe('buildPath', () => {
  it('is deterministic for equal seeds for every kind', () => {
    for (const kind of KINDS) {
      for (const seed of [1, 99, 123456]) {
        expect(buildPath(new Rng(seed), req(kind))).toEqual(buildPath(new Rng(seed), req(kind)));
        expect(buildPath(new Rng(seed), req(kind, 'mondbruch', { fromBottom: true }))).toEqual(
          buildPath(new Rng(seed), req(kind, 'mondbruch', { fromBottom: true })),
        );
      }
    }
  });

  it('differs for different seeds', () => {
    for (const kind of KINDS) {
      expect(buildPath(new Rng(1), req(kind))).not.toEqual(buildPath(new Rng(2), req(kind)));
    }
  });

  it('keeps depth inside the requested range and travel time positive', () => {
    for (const kind of KINDS) {
      for (let seed = 0; seed < 20; seed++) {
        const s = buildPath(new Rng(seed), req(kind));
        expect(s.depth0).toBeGreaterThanOrEqual(0.1);
        expect(s.depth0).toBeLessThanOrEqual(0.7);
        expect(s.depth1).toBeGreaterThanOrEqual(0.1);
        expect(s.depth1).toBeLessThanOrEqual(0.7);
        expect(s.travelSec).toBeGreaterThan(0);
        expect(Number.isFinite(pathDuration(s))).toBe(true);
      }
    }
  });

  it('honours originX for chain spawns', () => {
    for (const kind of ['linear', 'dive', 'hop', 'blink'] as const) {
      const s = buildPath(new Rng(4), req(kind, 'nebelmoor', { originX: 777 }));
      const startX = kind === 'hop' || kind === 'blink' ? s.points[0] : s.x0;
      expect(startX).toBe(777);
    }
  });

  it('fromBottom turns non-float/hop paths into a bezier from below the screen', () => {
    const s = buildPath(new Rng(5), req('sine', 'nebelmoor', { fromBottom: true }));
    expect(s.kind).toBe('bezier');
    expect(s.y0).toBeGreaterThan(1000);
    expect(s.stops).toEqual([]);
  });

  it('produces finite positions over the whole duration for all kinds and maps', () => {
    const p = createSamplePoint();
    for (const map of MAP_IDS) {
      for (const kind of KINDS) {
        for (const fromBottom of [false, true]) {
          for (let seed = 0; seed < 8; seed++) {
            const spec = buildPath(new Rng(seed * 7919 + 1), req(kind, map, { fromBottom }));
            const dur = pathDuration(spec);
            const steps = 60;
            for (let i = 0; i <= steps; i++) {
              // exact end time for the last sample (avoid float drift of dur * steps / steps)
              const t = i === steps ? dur : (dur * i) / steps;
              const alive = samplePath(spec, t, p);
              expect(alive).toBe(i < steps);
              const ok =
                Number.isFinite(p.x) &&
                Number.isFinite(p.y) &&
                Number.isFinite(p.depth) &&
                Number.isFinite(p.alpha);
              if (!ok) throw new Error(`non-finite sample for ${kind} on ${map} (seed ${seed}, t=${t})`);
              expect(p.alpha).toBeGreaterThanOrEqual(0);
              expect(p.alpha).toBeLessThanOrEqual(1);
              expect(p.u).toBeGreaterThanOrEqual(0);
              expect(p.u).toBeLessThanOrEqual(1);
            }
          }
        }
      }
    }
  });
});
