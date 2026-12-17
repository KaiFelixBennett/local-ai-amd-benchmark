import { describe, expect, it } from "vitest";
import {
  DEFAULT_AMMO,
  PRECISION_AMMO,
  createAmmo,
  fire,
  isDry,
  reload,
  tickAmmo,
} from "../src/logic/ammo";

describe("default ammo (classic)", () => {
  it("starts with a full magazine", () => {
    const m = createAmmo(DEFAULT_AMMO);
    expect(m.rounds).toBe(DEFAULT_AMMO.magazineSize);
    expect(m.state).toBe("ready");
    expect(m.reserve).toBe(Infinity);
  });

  it("fires until dry, then auto-reloads", () => {
    let m = createAmmo(DEFAULT_AMMO);
    for (let i = 0; i < DEFAULT_AMMO.magazineSize; i++) {
      const res = fire(m, DEFAULT_AMMO);
      expect(res.result.fired).toBe(true);
      m = res.model;
    }
    expect(m.rounds).toBe(0);
    expect(m.state).toBe("reloading"); // auto reload kicked in
  });

  it("reload completes after reloadSeconds", () => {
    let m = createAmmo(DEFAULT_AMMO);
    m = fire(m, DEFAULT_AMMO).model;
    for (let i = 0; i < 5; i++) m = fire(m, DEFAULT_AMMO).model;
    expect(m.state).toBe("reloading");
    const early = tickAmmo(m, DEFAULT_AMMO.reloadSeconds * 0.5, DEFAULT_AMMO);
    expect(early.finished).toBe(false);
    const done = tickAmmo(early.model, DEFAULT_AMMO.reloadSeconds, DEFAULT_AMMO);
    expect(done.finished).toBe(true);
    expect(done.model.state).toBe("ready");
    expect(done.model.rounds).toBe(DEFAULT_AMMO.magazineSize);
  });

  it("tactical cancel: fire inside the cancel window aborts the reload", () => {
    let m = createAmmo(DEFAULT_AMMO);
    for (let i = 0; i < 6; i++) m = fire(m, DEFAULT_AMMO).model;
    expect(m.state).toBe("reloading");
    const cancelled = fire(m, DEFAULT_AMMO);
    expect(cancelled.result.reason).toBe("cancelled-reload");
    expect(cancelled.model.state).toBe("ready");
    expect(cancelled.model.rounds).toBe(0);
  });

  it("fire after the cancel window is blocked while reloading", () => {
    let m = createAmmo(DEFAULT_AMMO);
    for (let i = 0; i < 6; i++) m = fire(m, DEFAULT_AMMO).model;
    m = tickAmmo(m, DEFAULT_AMMO.cancelWindow + 0.1, DEFAULT_AMMO).model;
    const res = fire(m, DEFAULT_AMMO);
    expect(res.result.reason).toBe("reloading");
    expect(res.result.fired).toBe(false);
  });

  it("manual reload tops the magazine up and is a no-op when full", () => {
    let m = createAmmo(DEFAULT_AMMO);
    m = fire(m, DEFAULT_AMMO).model;
    const reloaded = reload(m, DEFAULT_AMMO);
    expect(reloaded.result.reason).toBe("ok");
    const finished = tickAmmo(reloaded.model, DEFAULT_AMMO.reloadSeconds + 1, DEFAULT_AMMO);
    expect(finished.model.rounds).toBe(DEFAULT_AMMO.magazineSize);

    const full = reload(finished.model, DEFAULT_AMMO);
    expect(full.result.reason).toBe("empty"); // nothing to load
  });
});

describe("precision ammo", () => {
  it("has a finite reserve and no auto reload", () => {
    let m = createAmmo(PRECISION_AMMO);
    for (let i = 0; i < PRECISION_AMMO.magazineSize; i++) {
      m = fire(m, PRECISION_AMMO).model;
    }
    expect(m.state).toBe("empty"); // dry but NOT auto reloading
    expect(m.reserve).toBe(PRECISION_AMMO.totalAmmo - PRECISION_AMMO.magazineSize);
  });

  it("respects the finite pool until it runs out", () => {
    let m = createAmmo(PRECISION_AMMO);
    let shots = 0;
    for (let i = 0; i < 200; i++) {
      const res = fire(m, PRECISION_AMMO);
      if (res.result.fired) shots += 1;
      m = res.model;
      if (m.state === "reloading") {
        m = tickAmmo(m, PRECISION_AMMO.reloadSeconds + 1, PRECISION_AMMO).model;
      } else if (m.state === "empty") {
        // No auto reload here: top up manually from the reserve.
        const reloaded = reload(m, PRECISION_AMMO);
        m = tickAmmo(reloaded.model, PRECISION_AMMO.reloadSeconds + 1, PRECISION_AMMO).model;
      }
      if (isDry(m)) break;
    }
    expect(shots).toBe(PRECISION_AMMO.totalAmmo);
    expect(m.reserve).toBe(0);
    expect(isDry(m)).toBe(true);
  });

  it("cannot reload beyond the reserve", () => {
    let m = createAmmo(PRECISION_AMMO);
    m = { ...m, reserve: 2, rounds: 0, state: "empty" };
    const res = reload(m, PRECISION_AMMO);
    const finished = tickAmmo(res.model, PRECISION_AMMO.reloadSeconds + 1, PRECISION_AMMO);
    expect(finished.model.rounds).toBe(2);
  });

  it("isDry() means the whole pool is exhausted", () => {
    expect(isDry(createAmmo(PRECISION_AMMO))).toBe(false);
    const dry = { ...createAmmo(PRECISION_AMMO), state: "empty" as const, reserve: 0 };
    expect(isDry(dry)).toBe(true);
    // Unlimited reserve is never "dry" even with an empty magazine.
    expect(isDry({ ...createAmmo(DEFAULT_AMMO), state: "empty" as const })).toBe(false);
  });
});