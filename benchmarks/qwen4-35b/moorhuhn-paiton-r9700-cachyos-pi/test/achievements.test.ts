import { describe, expect, it } from "vitest";
import { AchievementEngine } from "../src/logic/achievements";
import { ACHIEVEMENTS } from "../src/config/achievements";

function engine() {
  return new AchievementEngine(ACHIEVEMENTS);
}

describe("AchievementEngine", () => {
  it("starts with every definition tracked", () => {
    const state = engine().getState();
    for (const def of ACHIEVEMENTS) {
      expect(state[def.id]).toBeDefined();
      expect(state[def.id].progress).toBe(0);
      expect(state[def.id].unlocked).toBe(false);
    }
  });

  it("unlocks the rounds achievement after enough rounds", () => {
    const eng = engine();
    let unlocked: string[] = [];
    for (let i = 0; i < 9; i++) unlocked = eng.apply({ type: "roundStarted" });
    expect(unlocked).not.toContain("ach_rounds_10");
    unlocked = eng.apply({ type: "roundStarted" });
    expect(unlocked).toContain("ach_rounds_10");
    expect(eng.getState()["ach_rounds_10"].unlocked).toBe(true);
  });

  it("no-miss streak breaks on a miss", () => {
    const eng = engine();
    for (let i = 0; i < 10; i++) eng.apply({ type: "hit", birdId: "moorflatterer", perfect: false });
    eng.apply({ type: "miss" });
    let unlocked: string[] = [];
    for (let i = 0; i < 19; i++) unlocked = eng.apply({ type: "hit", birdId: "moorflatterer", perfect: false });
    expect(unlocked).not.toContain("ach_no_miss_20");
    unlocked = eng.apply({ type: "hit", birdId: "moorflatterer", perfect: false });
    expect(unlocked).toContain("ach_no_miss_20");
  });

  it("perfect streak resets on a non-perfect hit", () => {
    const eng = engine();
    for (let i = 0; i < 4; i++) eng.apply({ type: "hit", birdId: "moorflatterer", perfect: true });
    eng.apply({ type: "hit", birdId: "moorflatterer", perfect: false });
    let unlocked: string[] = [];
    for (let i = 0; i < 4; i++) unlocked = eng.apply({ type: "hit", birdId: "moorflatterer", perfect: true });
    expect(unlocked).not.toContain("ach_perfect_5");
    unlocked = eng.apply({ type: "hit", birdId: "moorflatterer", perfect: true });
    expect(unlocked).toContain("ach_perfect_5");
  });

  it("chain achievement needs the station count", () => {
    const eng = engine();
    expect(eng.apply({ type: "chain", stations: 3 })).not.toContain("ach_chain_5");
    expect(eng.apply({ type: "chain", stations: 5 })).toContain("ach_chain_5");
  });

  it("boss achievement only on miss-free kills", () => {
    const eng = engine();
    expect(eng.apply({ type: "bossKilled", missFree: false })).not.toContain("ach_boss_clean");
    expect(eng.apply({ type: "bossKilled", missFree: true })).toContain("ach_boss_clean");
  });

  it("swarm achievement needs a fast full clear", () => {
    const eng = engine();
    expect(
      eng.apply({ type: "swarmCleared", total: 6, killed: 6, durationMs: 5000 }),
    ).not.toContain("ach_swarm_3s");
    expect(
      eng.apply({ type: "swarmCleared", total: 6, killed: 6, durationMs: 2000 }),
    ).toContain("ach_swarm_3s");
    expect(
      eng.apply({ type: "swarmCleared", total: 6, killed: 3, durationMs: 1000 }),
    ).not.toContain("ach_swarm_fast2");
  });

  it("accuracy achievement needs hits and accuracy", () => {
    const eng = engine();
    expect(
      eng.apply({ type: "roundEnded", hits: 10, accuracy: 0.95, score: 1000 }),
    ).not.toContain("ach_accuracy_80");
    expect(
      eng.apply({ type: "roundEnded", hits: 20, accuracy: 0.5, score: 1000 }),
    ).not.toContain("ach_accuracy_80");
    expect(
      eng.apply({ type: "roundEnded", hits: 20, accuracy: 0.85, score: 1000 }),
    ).toContain("ach_accuracy_80");
  });

  it("unlocks never fire twice", () => {
    const eng = engine();
    for (let i = 0; i < 12; i++) eng.apply({ type: "roundStarted" });
    const again = eng.apply({ type: "roundStarted" });
    expect(again).not.toContain("ach_rounds_10");
  });

  it("merges persisted progress without re-unlocking", () => {
    const eng = engine();
    eng.apply({ type: "roundStarted" });
    const persisted = eng.getState();
    const fresh = new AchievementEngine(ACHIEVEMENTS, persisted);
    expect(fresh.getState()["ach_rounds_10"].progress).toBe(1);
    expect(fresh.apply({ type: "roundStarted" })).not.toContain("ach_rounds_10");
  });
});