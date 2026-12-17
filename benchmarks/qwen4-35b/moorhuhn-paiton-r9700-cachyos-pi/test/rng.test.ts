import { describe, expect, it } from "vitest";
import {
  Rng,
  dailySeed,
  hashStringToSeed,
  localDateKey,
} from "../src/logic/rng";

describe("Rng", () => {
  it("is deterministic for the same numeric seed", () => {
    const a = new Rng(12345);
    const b = new Rng(12345);
    const seqA = Array.from({ length: 100 }, () => a.next());
    const seqB = Array.from({ length: 100 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it("diverges for different seeds", () => {
    const a = new Rng(1);
    const b = new Rng(2);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).not.toEqual(seqB);
  });

  it("is deterministic for the same string seed", () => {
    const a = new Rng("moorland");
    const b = new Rng("moorland");
    expect(Array.from({ length: 10 }, () => a.next())).toEqual(
      Array.from({ length: 10 }, () => b.next()),
    );
  });

  it("keeps next() inside [0, 1)", () => {
    const rng = new Rng(99);
    for (let i = 0; i < 500; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("range() respects its bounds", () => {
    const rng = new Rng(5);
    for (let i = 0; i < 500; i++) {
      const v = rng.range(-3, 7);
      expect(v).toBeGreaterThanOrEqual(-3);
      expect(v).toBeLessThan(7);
    }
  });

  it("int() is inclusive on both ends and covers the range", () => {
    const rng = new Rng(42);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const v = rng.int(3, 6);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(6);
      seen.add(v);
    }
    expect(seen.size).toBe(4);
  });

  it("chance(0) never fires and chance(1) always fires", () => {
    const rng = new Rng(7);
    for (let i = 0; i < 100; i++) expect(rng.chance(0)).toBe(false);
    for (let i = 0; i < 100; i++) expect(rng.chance(1)).toBe(true);
  });

  it("pick() returns undefined for empty arrays", () => {
    expect(new Rng(1).pick([])).toBeUndefined();
  });

  it("weighted() never picks zero-weight items", () => {
    const rng = new Rng(11);
    for (let i = 0; i < 200; i++) {
      expect(rng.weighted(["a", "b"], [1, 0])).toBe("a");
    }
  });

  it("weighted() with all-zero weights falls back to uniform pick", () => {
    const rng = new Rng(12);
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) seen.add(rng.weighted(["x", "y"], [0, 0])!);
    expect(seen.size).toBe(2);
  });

  it("fork() is deterministic for equal parent states and labels", () => {
    const seq = (rng: Rng): number[] =>
      Array.from({ length: 10 }, () => rng.next());
    const f1 = new Rng(77).fork("child");
    const f2 = new Rng(77).fork("child");
    expect(seq(f1)).toEqual(seq(f2));
    const f3 = new Rng(77).fork("other");
    const f1b = new Rng(77).fork("child");
    expect(seq(f3)).not.toEqual(seq(f1b));
  });

  it("fork() of a diverged parent diverges", () => {
    const p1 = new Rng(77);
    p1.next();
    const f1 = p1.fork("x");
    const f2 = new Rng(77).fork("x");
    expect(Array.from({ length: 5 }, () => f1.next())).not.toEqual(
      Array.from({ length: 5 }, () => f2.next()),
    );
  });
});

describe("hashStringToSeed", () => {
  it("is stable and a uint32", () => {
    const h1 = hashStringToSeed("daily-2026-12-17");
    const h2 = hashStringToSeed("daily-2026-12-17");
    expect(h1).toBe(h2);
    expect(h1).toBeGreaterThanOrEqual(0);
    expect(h1).toBeLessThanOrEqual(0xffffffff);
  });

  it("distinguishes different strings", () => {
    expect(hashStringToSeed("a")).not.toBe(hashStringToSeed("b"));
  });
});

describe("localDateKey", () => {
  it("formats YYYY-MM-DD with zero padding", () => {
    expect(localDateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(localDateKey(new Date(2026, 11, 17))).toBe("2026-12-17");
  });
});

describe("dailySeed", () => {
  it("is stable per date key and salt", () => {
    expect(dailySeed("2026-12-17")).toBe(dailySeed("2026-12-17"));
  });

  it("differs between dates", () => {
    expect(dailySeed("2026-12-17")).not.toBe(dailySeed("2026-12-18"));
  });

  it("differs between salts", () => {
    expect(dailySeed("2026-12-17", "a")).not.toBe(dailySeed("2026-12-17", "b"));
  });

  it("produces usable seeds (non-zero, uint32)", () => {
    const seed = dailySeed("2026-01-01");
    expect(seed).toBeGreaterThan(0);
    expect(seed).toBeLessThanOrEqual(0xffffffff);
    // A seed must actually drive a deterministic run.
    const r1 = new Rng(seed);
    const r2 = new Rng(seed);
    expect(r1.next()).toBe(r2.next());
  });
});