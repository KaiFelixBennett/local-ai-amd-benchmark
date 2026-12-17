import { describe, expect, it } from "vitest";
import {
  RANK_ORDER,
  accuracy,
  computeRank,
  rankThresholdsFor,
  roundFeathers,
  roundXp,
  type RoundSummary,
} from "../src/logic/rank";

function summary(score: number, modeId = "classic"): RoundSummary {
  return {
    score,
    hits: 10,
    misses: 2,
    shots: 12,
    perfectHits: 3,
    bestCombo: 8,
    bestMultiplier: 3,
    averageReactionMs: 420,
    bossKills: 1,
    chainsCompleted: 1,
    modeId,
  };
}

describe("rank thresholds", () => {
  it("differs per mode and falls back to classic", () => {
    expect(rankThresholdsFor("classic").par).toBe(12000);
    expect(rankThresholdsFor("blitz").par).toBe(9000);
    expect(rankThresholdsFor("precision").par).toBe(7000);
    expect(rankThresholdsFor("endless").par).toBe(15000);
    expect(rankThresholdsFor("zen").par).toBe(6000);
    expect(rankThresholdsFor("daily").par).toBe(12000);
    expect(rankThresholdsFor("unknown-mode").par).toBe(12000);
  });
});

describe("computeRank", () => {
  it("maps score bands onto the ladder", () => {
    const par = 12000;
    expect(computeRank(summary(0))).toBe("D");
    expect(computeRank(summary(par * 0.33))).toBe("C");
    expect(computeRank(summary(par * 0.66))).toBe("B");
    expect(computeRank(summary(par * 1.0))).toBe("A");
    expect(computeRank(summary(par * 1.5))).toBe("S");
    expect(computeRank(summary(par * 2.0))).toBe("SS");
    expect(computeRank(summary(par * 3.0))).toBe("SSS");
  });

  it("is monotonic across the whole ladder", () => {
    let prev = -1;
    for (let score = 0; score <= 40000; score += 250) {
      const idx = RANK_ORDER.indexOf(computeRank(summary(score)));
      expect(idx).toBeGreaterThanOrEqual(prev);
      prev = idx;
    }
  });

  it("uses mode pars, not classic, for blitz", () => {
    // 9000 is par for blitz -> A there; for classic it lands in the B band.
    expect(computeRank(summary(9000, "blitz"))).toBe("A");
    expect(computeRank(summary(9000, "classic"))).toBe("B");
  });
});

describe("accuracy", () => {
  it("is hits/shots and safe on zero shots", () => {
    expect(accuracy(summary(0))).toBeCloseTo(10 / 12, 5);
    expect(accuracy({ ...summary(0), shots: 0 })).toBe(0);
  });
});

describe("xp and feathers", () => {
  it("xp grows with hits and rank", () => {
    const s = summary(0);
    const low = roundXp(s, "D");
    const high = roundXp(s, "SSS");
    expect(high).toBeGreaterThan(low);
    expect(roundXp({ ...s, hits: 0 }, "D")).toBe(low - 20);
  });

  it("feathers scale with score and rank bonus", () => {
    const s = summary(5000);
    expect(roundFeathers(s, "D")).toBe(50);
    expect(roundFeathers(s, "SSS")).toBe(100);
    expect(roundFeathers(summary(0), "D")).toBe(0);
  });

  it("never returns negative values", () => {
    const s = summary(0);
    expect(roundXp(s, "D")).toBeGreaterThan(0);
    expect(roundFeathers(s, "D")).toBeGreaterThanOrEqual(0);
  });
});