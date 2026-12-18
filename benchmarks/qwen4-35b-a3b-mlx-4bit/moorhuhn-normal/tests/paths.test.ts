import { describe, expect, it } from 'vitest';
import { FlightPath, edgePoint } from '../src/core/paths';
import type { PathKind } from '../src/core/types';

const ALL_KINDS: PathKind[] = [
  'line',
  'bezier',
  'sine',
  'spiral',
  'dive',
  'hover',
  'flee',
  'formation',
  'depth_sweep',
];

function fullParams() {
  return {
    start: { x: 0, y: 300 },
    end: { x: 1280, y: 200 },
    controls: [
      { x: 400, y: 100 },
      { x: 900, y: 500 },
    ],
    amplitude: 60,
    frequency: 3,
    turns: 2,
    radius: 100,
    hoverAt: 0.5,
    hoverSpan: 0.3,
    depthStart: 0.2,
    depthEnd: 0.8,
    offset: { x: 30, y: -20 },
  };
}

describe('FlightPath', () => {
  it('samples finite values with valid depth for every path kind', () => {
    for (const kind of ALL_KINDS) {
      const path = new FlightPath(kind, fullParams());
      for (let i = 0; i <= 20; i++) {
        const s = path.sample(i / 20);
        expect(Number.isFinite(s.x), `${kind} x`).toBe(true);
        expect(Number.isFinite(s.y), `${kind} y`).toBe(true);
        expect(Number.isFinite(s.depth), `${kind} depth`).toBe(true);
        expect(s.depth).toBeGreaterThanOrEqual(0.2);
        expect(s.depth).toBeLessThanOrEqual(0.8);
      }
    }
  });

  it('line paths start and end exactly at their endpoints', () => {
    const path = new FlightPath('line', { start: { x: 10, y: 20 }, end: { x: 110, y: 220 } });
    const s0 = path.sample(0);
    const s1 = path.sample(1);
    expect(s0.x).toBeCloseTo(10);
    expect(s0.y).toBeCloseTo(20);
    expect(s1.x).toBeCloseTo(110);
    expect(s1.y).toBeCloseTo(220);
  });

  it('clamps t outside [0, 1]', () => {
    const path = new FlightPath('line', { start: { x: 0, y: 0 }, end: { x: 100, y: 0 } });
    expect(path.sample(-5)).toEqual(path.sample(0));
    expect(path.sample(9)).toEqual(path.sample(1));
  });

  it('x is monotonic for a straight left-to-right line', () => {
    const path = new FlightPath('line', { start: { x: 0, y: 100 }, end: { x: 1000, y: 100 } });
    let prev = -Infinity;
    for (let i = 0; i <= 50; i++) {
      const { x } = path.sample(i / 50);
      expect(x).toBeGreaterThanOrEqual(prev);
      prev = x;
    }
  });

  it('estimateLength is accurate for straight lines', () => {
    const path = new FlightPath('line', { start: { x: 0, y: 0 }, end: { x: 300, y: 400 } });
    expect(path.estimateLength()).toBeCloseTo(500, 0);
  });

  it('durationAtSpeed converts px/s into milliseconds', () => {
    const path = new FlightPath('line', { start: { x: 0, y: 0 }, end: { x: 200, y: 0 } });
    expect(path.durationAtSpeed(100)).toBeCloseTo(2000, 0);
  });

  it('sine paths deviate from their baseline', () => {
    const straight = new FlightPath('line', { start: { x: 0, y: 300 }, end: { x: 1000, y: 300 } });
    const wavy = new FlightPath('sine', {
      start: { x: 0, y: 300 },
      end: { x: 1000, y: 300 },
      amplitude: 80,
      frequency: 2,
    });
    let maxDev = 0;
    for (let i = 1; i < 20; i++) {
      const t = i / 20;
      maxDev = Math.max(maxDev, Math.abs(wavy.sample(t).y - straight.sample(t).y));
    }
    expect(maxDev).toBeGreaterThan(20);
  });

  it('dive easing accelerates: slow start, fast end', () => {
    const path = new FlightPath('dive', {
      start: { x: 640, y: 0 },
      end: { x: 640, y: 700 },
      ease: 'dive',
    });
    const early = path.sample(0.25).y;
    const late = path.sample(0.75).y;
    expect(early).toBeLessThan(700 * 0.2);
    expect(late).toBeGreaterThan(700 * 0.45);
  });

  it('hover paths pause near hoverAt', () => {
    const path = new FlightPath('hover', {
      start: { x: 0, y: 300 },
      end: { x: 1000, y: 300 },
      hoverAt: 0.5,
      hoverSpan: 0.2,
    });
    const a = path.sample(0.45);
    const b = path.sample(0.55);
    // While hovering, x barely moves.
    expect(Math.abs(b.x - a.x)).toBeLessThan(30);
  });

  it('formation paths apply the slot offset', () => {
    const leader = new FlightPath('formation', { start: { x: 0, y: 300 }, end: { x: 1000, y: 300 } });
    const wing = new FlightPath('formation', {
      start: { x: 0, y: 300 },
      end: { x: 1000, y: 300 },
      offset: { x: -40, y: 25 },
    });
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const l = leader.sample(t);
      const w = wing.sample(t);
      expect(w.x).toBeCloseTo(l.x - 40);
      expect(w.y).toBeCloseTo(l.y + 25);
    }
  });
});

describe('edgePoint', () => {
  it('places points just outside the given edge', () => {
    expect(edgePoint('left', 0.5, 1280, 720).x).toBeLessThan(0);
    expect(edgePoint('right', 0.5, 1280, 720).x).toBeGreaterThan(1280);
    expect(edgePoint('top', 0.5, 1280, 720).y).toBeLessThan(0);
    expect(edgePoint('bottom', 0.5, 1280, 720).y).toBeGreaterThan(720);
  });

  it('along controls the position along the edge', () => {
    expect(edgePoint('left', 0.25, 1280, 720).y).toBeCloseTo(180);
    expect(edgePoint('top', 0.75, 1280, 720).x).toBeCloseTo(960);
  });
});