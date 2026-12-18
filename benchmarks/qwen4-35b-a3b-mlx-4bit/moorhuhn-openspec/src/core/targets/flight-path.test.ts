import { describe, expect, it } from 'vitest';
import { createRng } from '../rng/seeded-rng';
import { TARGET_DEFINITIONS, TARGET_IDS, type PathKind } from './definitions';
import {
  ENTRY_EDGES,
  buildDepthTrack,
  buildPath,
  formationOffsets,
  type Bounds,
} from './flight-path';

const BOUNDS: Bounds = { width: 1280, height: 720, margin: 40 };
const KINDS: readonly PathKind[] = ['line', 'bezier', 'sine', 'spiral', 'dive', 'zigzag', 'hover'];

describe('flight paths', () => {
  it('samples stay inside bounds for every kind, edge and seed', () => {
    for (const kind of KINDS) {
      for (const edge of ENTRY_EDGES) {
        for (let seed = 1; seed <= 6; seed += 1) {
          const path = buildPath(kind, createRng(seed * 97), BOUNDS, edge);
          for (let i = 0; i <= 200; i += 1) {
            const p = path.sample(i / 200);
            expect(p.x).toBeGreaterThanOrEqual(BOUNDS.margin - 1e-6);
            expect(p.x).toBeLessThanOrEqual(BOUNDS.width - BOUNDS.margin + 1e-6);
            expect(p.y).toBeGreaterThanOrEqual(BOUNDS.margin - 1e-6);
            expect(p.y).toBeLessThanOrEqual(BOUNDS.height - BOUNDS.margin + 1e-6);
          }
        }
      }
    }
  });

  it('paths are continuous (no teleporting samples)', () => {
    for (const kind of KINDS) {
      for (let seed = 1; seed <= 6; seed += 1) {
        const path = buildPath(kind, createRng(seed * 131), BOUNDS);
        let prev = path.sample(0);
        for (let i = 1; i <= 200; i += 1) {
          const p = path.sample(i / 200);
          expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThan(60);
          prev = p;
        }
      }
    }
  });

  it('sine oscillates while spiral grows radially', () => {
    const sine = buildPath('sine', createRng(3), BOUNDS, 'left');
    const spiral = buildPath('spiral', createRng(3), BOUNDS, 'left');
    const sinePts = Array.from({ length: 201 }, (_, i) => sine.sample(i / 200));
    const meanY = sinePts.reduce((s, p) => s + p.y, 0) / sinePts.length;
    let changes = 0;
    let last: number | null = null;
    for (const p of sinePts) {
      const s = Math.sign(p.y - meanY);
      if (s !== 0) {
        if (last !== null && s !== last) changes += 1;
        last = s;
      }
    }
    expect(changes).toBeGreaterThanOrEqual(2);

    const spiralPts = Array.from({ length: 201 }, (_, i) => spiral.sample(i / 200));
    const cx = spiralPts.reduce((s, p) => s + p.x, 0) / spiralPts.length;
    const cy = spiralPts.reduce((s, p) => s + p.y, 0) / spiralPts.length;
    const firstThird =
      spiralPts.slice(0, 67).reduce((s, p) => s + Math.hypot(p.x - cx, p.y - cy), 0) / 67;
    const lastThird =
      spiralPts.slice(134).reduce((s, p) => s + Math.hypot(p.x - cx, p.y - cy), 0) / 67;
    expect(lastThird).toBeGreaterThan(firstThird);
  });

  it('hover stalls mid-flight', () => {
    const path = buildPath('hover', createRng(8), BOUNDS, 'left');
    const a = path.sample(0.45);
    const b = path.sample(0.55);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(2);
  });

  it('every definition path kind builds with sane length', () => {
    for (const id of TARGET_IDS) {
      for (const kind of TARGET_DEFINITIONS[id].pathKinds) {
        const path = buildPath(kind, createRng(55), BOUNDS);
        expect(path.length).toBeGreaterThan(100);
      }
    }
  });

  it('depth tracks stay within the definition range', () => {
    for (const id of TARGET_IDS) {
      const def = TARGET_DEFINITIONS[id];
      const track = buildDepthTrack(createRng(id.length * 7 + 1), def);
      for (let i = 0; i <= 50; i += 1) {
        const z = track(i / 50);
        expect(z).toBeGreaterThanOrEqual(def.depth.min - 1e-6);
        expect(z).toBeLessThanOrEqual(def.depth.max + 1e-6);
      }
    }
  });

  it('kurvensegler depth track uses most of its range', () => {
    const kurven = buildDepthTrack(createRng(21), TARGET_DEFINITIONS.kurvensegler);
    const zs = Array.from({ length: 101 }, (_, i) => kurven(i / 100));
    const span = Math.max(...zs) - Math.min(...zs);
    const range = TARGET_DEFINITIONS.kurvensegler.depth.max - TARGET_DEFINITIONS.kurvensegler.depth.min;
    expect(span).toBeGreaterThan(range * 0.8);
  });

  it('formation offsets match size with a centered lead', () => {
    const offsets = formationOffsets(createRng(4), 5);
    expect(offsets).toHaveLength(5);
    expect(offsets[0]?.dx).toBe(0);
    expect(offsets[0]?.dy).toBe(0);
    expect(offsets.slice(1).every((o) => o.dx !== 0 || o.dy !== 0)).toBe(true);
  });
});

