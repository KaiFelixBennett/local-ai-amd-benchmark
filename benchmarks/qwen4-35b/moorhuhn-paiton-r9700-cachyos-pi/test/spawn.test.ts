import { describe, expect, it } from "vitest";
import { Rng } from "../src/logic/rng";
import {
  BIRD_IDS,
  classicPhases,
  decideSpawn,
  phaseAt,
  phaseBirds,
  type SpawnPhase,
} from "../src/logic/spawn";

describe("classicPhases", () => {
  const phases = classicPhases();

  it("covers the classic round without gaps", () => {
    expect(phases.length).toBeGreaterThanOrEqual(4);
    expect(phases[0].from).toBe(0);
    for (let i = 1; i < phases.length; i++) {
      expect(phases[i].from).toBe(phases[i - 1].to);
    }
    expect(phases[phases.length - 1].to).toBeGreaterThanOrEqual(120);
  });

  it("every phase has usable weights and sane limits", () => {
    for (const p of phases) {
      expect(p.from).toBeLessThan(p.to);
      expect(p.spawnInterval).toBeGreaterThan(0);
      expect(p.maxConcurrent).toBeGreaterThanOrEqual(1);
      expect(Object.keys(p.weights).length).toBeGreaterThan(0);
      for (const id of Object.keys(p.weights)) {
        expect(BIRD_IDS).toContain(id);
        expect(p.weights[id as keyof typeof p.weights]).toBeGreaterThanOrEqual(0);
      }
      expect(p.formationChance).toBeGreaterThanOrEqual(0);
      expect(p.formationChance).toBeLessThanOrEqual(1);
      expect(p.bossChance).toBeGreaterThanOrEqual(0);
      expect(p.bossChance).toBeLessThanOrEqual(1);
    }
  });

  it("late phases allow bosses, early phases do not spawn them", () => {
    expect(phases[0].bossChance).toBe(0);
    expect(phases[phases.length - 1].bossChance).toBeGreaterThan(0);
  });
});

describe("phaseAt", () => {
  const phases = classicPhases();

  it("selects the phase containing the timestamp", () => {
    for (const p of phases) {
      const mid = (p.from + p.to) / 2;
      expect(phaseAt(phases, mid).id).toBe(p.id);
    }
  });

  it("handles the exact boundary from-inclusive", () => {
    expect(phaseAt(phases, phases[1].from).id).toBe(phases[1].id);
  });

  it("clamps beyond the last phase", () => {
    expect(phaseAt(phases, 1e6).id).toBe(phases[phases.length - 1].id);
  });
});

describe("phaseBirds", () => {
  it("lists only birds with positive weight", () => {
    const phase = classicPhases()[0];
    const birds = phaseBirds(phase);
    expect(birds.length).toBeGreaterThan(0);
    for (const id of birds) expect(phase.weights[id] ?? 0).toBeGreaterThan(0);
    for (const id of BIRD_IDS) {
      if ((phase.weights[id] ?? 0) === 0) expect(birds).not.toContain(id);
    }
  });
});

describe("decideSpawn", () => {
  const phase: SpawnPhase = {
    ...classicPhases()[0],
    bossChance: 1,
    formationChance: 0,
  };

  it("refuses to exceed maxConcurrent", () => {
    const rng = new Rng(1);
    for (let i = 0; i < 20; i++) {
      expect(decideSpawn(rng, phase, phase.maxConcurrent, 1, true)).toBeNull();
    }
  });

  it("never spawns a boss when not allowed", () => {
    const rng = new Rng(2);
    for (let i = 0; i < 100; i++) {
      const d = decideSpawn(rng, phase, 0, 1, false);
      expect(d?.boss ?? false).toBe(false);
    }
  });

  it("spawns a boss when the chance fires", () => {
    const rng = new Rng(3);
    const d = decideSpawn(rng, phase, 0, 1, true);
    expect(d?.boss).toBe(true);
  });

  it("swarm birds always come in formations", () => {
    const swarmPhase: SpawnPhase = {
      ...classicPhases()[0],
      weights: { schwarm: 1 },
      bossChance: 0,
      formationChance: 0,
    };
    const rng = new Rng(4);
    for (let i = 0; i < 30; i++) {
      const d = decideSpawn(rng, swarmPhase, 0, 1, false);
      expect(d?.birdId).toBe("schwarm");
      expect(d?.count).toBeGreaterThanOrEqual(3);
    }
  });

  it("is deterministic for the same seed", () => {
    const a = new Rng(42);
    const b = new Rng(42);
    for (let i = 0; i < 50; i++) {
      const da = decideSpawn(a, phase, 0, 1.2, true);
      const db = decideSpawn(b, phase, 0, 1.2, true);
      expect(da).toEqual(db);
    }
  });

  it("jitter shrinks as difficulty rises", () => {
    const phaseNoBoss: SpawnPhase = { ...phase, bossChance: 0 };
    const slow = new Rng(9);
    const fast = new Rng(9);
    const dSlow = decideSpawn(slow, phaseNoBoss, 0, 0.5, false);
    const dFast = decideSpawn(fast, phaseNoBoss, 0, 2, false);
    expect(dSlow).not.toBeNull();
    expect(dFast!.jitter).toBeLessThan(dSlow!.jitter);
  });

  it("returns null for a phase without any bird weight", () => {
    const empty: SpawnPhase = { ...phase, weights: {} };
    expect(decideSpawn(new Rng(5), empty, 0, 1, false)).toBeNull();
  });
});