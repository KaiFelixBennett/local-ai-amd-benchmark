import { describe, expect, it } from 'vitest';
import { EVENTS } from '../src/game/config/events';
import { MAPS } from '../src/game/config/maps';
import { MODES } from '../src/game/config/modes';
import { Rng } from '../src/game/core/rng';
import {
  combineEffects,
  makeActiveEvent,
  neutralEffects,
  pickBoss,
  pickEvent,
  planRoundEvents,
  type ActiveEvent,
} from '../src/game/systems/eventDirector';
import type { EventId } from '../src/game/types';

/** Active event spanning [startsAt, endsAt) with a fixed wind sign. */
function active(id: EventId, startsAt: number, endsAt: number, windSign: 1 | -1 = 1): ActiveEvent {
  return { ...makeActiveEvent(id, 0, new Rng(1), 'plan'), startsAt, endsAt, windSign, announcedAt: startsAt };
}

describe('planRoundEvents', () => {
  it('is deterministic for a seed', () => {
    for (let seed = 0; seed < 30; seed++) {
      expect(planRoundEvents(MODES.classic, 'nebelmoor', new Rng(seed))).toEqual(
        planRoundEvents(MODES.classic, 'nebelmoor', new Rng(seed)),
      );
    }
  });

  it('classic: mid event, boss-or-event slot and a featherstorm finale ending with the round', () => {
    const mids = new Set<EventId>();
    let bosses = 0;
    for (let seed = 0; seed < 60; seed++) {
      const plan = planRoundEvents(MODES.classic, 'sturmklippen', new Rng(seed));
      expect(plan).toHaveLength(3);
      // sorted by time
      for (let i = 1; i < plan.length; i++) expect(plan[i]!.at).toBeGreaterThanOrEqual(plan[i - 1]!.at);

      const [mid, second, finale] = plan;
      expect(mid!.at).toBeGreaterThanOrEqual(0.37 * 120);
      expect(mid!.at).toBeLessThanOrEqual(0.37 * 120 + 2.5);
      mids.add(mid!.id);
      const pool = [...MAPS.sturmklippen.eventPool, ...MAPS.sturmklippen.specialEvents];
      expect(pool).toContain(mid!.id);

      expect(second!.at).toBeGreaterThanOrEqual(0.64 * 120);
      if (second!.id === 'miniBoss') {
        bosses++;
        expect(second!.bossId).toBeDefined();
      } else {
        expect(second!.id).not.toBe(mid!.id);
      }

      expect(finale!.id).toBe('featherstorm');
      const fs = EVENTS.featherstorm;
      expect(finale!.at + fs.leadInSec + fs.durationSec).toBeCloseTo(120);
    }
    expect(mids.size).toBeGreaterThan(1);
    expect(bosses).toBeGreaterThan(0);
    expect(bosses).toBeLessThan(60);
  });

  it('never plans the eclipse event', () => {
    for (let seed = 0; seed < 100; seed++) {
      expect(planRoundEvents(MODES.classic, 'mondbruch', new Rng(seed)).map((p) => p.id)).not.toContain(
        'eclipse',
      );
    }
  });

  it('plans nothing for open-ended modes (zen, endless)', () => {
    expect(planRoundEvents(MODES.zen, 'nebelmoor', new Rng(1))).toEqual([]);
    expect(planRoundEvents(MODES.endless, 'nebelmoor', new Rng(1))).toEqual([]);
  });
});

describe('pickEvent / pickBoss', () => {
  it('calmOnly only returns calm events and exclude is honoured', () => {
    const rng = new Rng(3);
    for (let i = 0; i < 200; i++) {
      expect(EVENTS[pickEvent(rng, 'sturmklippen', true)].calm).toBe(true);
      expect(pickEvent(rng, 'nebelmoor', false, ['fog', 'goldenSwarm'])).not.toMatch(/^(fog|goldenSwarm)$/);
    }
  });

  it('pickBoss returns a known boss', () => {
    const rng = new Rng(4);
    for (let i = 0; i < 50; i++)
      expect(['eisenbart', 'loopington', 'mondmaske']).toContain(pickBoss(rng, 'mondbruch'));
  });
});

describe('makeActiveEvent', () => {
  it('derives timings from the definition', () => {
    const ev = makeActiveEvent('thunderstorm', 10, new Rng(1), 'random');
    expect(ev.announcedAt).toBe(10);
    expect(ev.startsAt).toBe(10 + EVENTS.thunderstorm.leadInSec);
    expect(ev.endsAt).toBe(10 + EVENTS.thunderstorm.leadInSec + EVENTS.thunderstorm.durationSec);
    expect(ev.started).toBe(false);
    expect(ev.source).toBe('random');
  });
});

describe('combineEffects', () => {
  it('returns neutral values without active events', () => {
    expect(combineEffects([], 5, neutralEffects())).toEqual(neutralEffects());
  });

  it('multiplies multipliers, maxes intensities and sums wind', () => {
    const evs = [
      active('thunderstorm', 0, 100, 1),
      active('featherstorm', 0, 100, -1),
      active('fog', 0, 100, 1),
      active('timeRift', 0, 100),
    ];
    const out = combineEffects(evs, 50, neutralEffects());
    const t = EVENTS.thunderstorm.effects;
    const f = EVENTS.featherstorm.effects;
    const g = EVENTS.fog.effects;
    const r = EVENTS.timeRift.effects;
    expect(out.scoreMultiplier).toBeCloseTo(
      t.scoreMultiplier * f.scoreMultiplier * g.scoreMultiplier * r.scoreMultiplier,
    );
    expect(out.spawnRateMul).toBeCloseTo(f.spawnRateMul);
    expect(out.speedMul).toBeCloseTo(f.speedMul * g.speedMul);
    expect(out.wind).toBeCloseTo(t.wind - f.wind);
    expect(out.fog).toBeCloseTo(g.fog);
    expect(out.darkness).toBeCloseTo(t.darkness);
    expect(out.rain).toBeCloseTo(t.rain);
    expect(out.lightning).toBe(true);
    expect(out.gusts).toBe(true);
    expect(out.feathers).toBe(true);
    expect(out.timeScale).toBe(r.timeScale);
    expect(out.musicBoost).toBe(Math.max(t.musicBoost, f.musicBoost));
    expect(out.typeWeights.goldschnabel).toBeCloseTo(1.3 * 2 * 1.4);
    expect(out.typeWeights.sturmvogel).toBeCloseTo(1.5 * 0.8);
    expect(out.typeWeights.nebelfluesterer).toBeCloseTo(4);
    expect(out.weather.storm).toBe(1);
    expect(out.weather.wind).toBeCloseTo(Math.max(0.7, 0.8, 0.2));
  });

  it('ignores events that have not started yet or already ended', () => {
    const evs = [active('thunderstorm', 60, 100), active('goldenSwarm', 0, 50), active('fog', 0, 100)];
    const out = combineEffects(evs, 50, neutralEffects());
    expect(out.scoreMultiplier).toBe(1);
    expect(out.lightning).toBe(false);
    expect(out.darkness).toBe(0);
    expect(out.typeWeights.sturmvogel).toBeUndefined();
    expect(out.fog).toBeCloseTo(EVENTS.fog.effects.fog);
  });

  it('fades continuous values in and out over one second', () => {
    const ev = [active('fog', 10, 20)];
    expect(combineEffects(ev, 10.5, neutralEffects()).fog).toBeCloseTo(EVENTS.fog.effects.fog * 0.5);
    expect(combineEffects(ev, 19.75, neutralEffects()).fog).toBeCloseTo(EVENTS.fog.effects.fog * 0.25);
    // multipliers are not faded
    expect(combineEffects(ev, 10.1, neutralEffects()).speedMul).toBeCloseTo(EVENTS.fog.effects.speedMul);
  });

  it('resets a reused output object', () => {
    const out = neutralEffects();
    combineEffects([active('thunderstorm', 0, 100), active('fog', 0, 100)], 50, out);
    expect(out.lightning).toBe(true);
    combineEffects([], 50, out);
    expect(out).toEqual(neutralEffects());
  });
});
