import { describe, expect, it } from 'vitest';
import { MAPS, MODES } from '../src/core/config';
import { Rng } from '../src/core/rng';
import { TARGETS } from '../src/game/data/targets';
import { EVENTS } from '../src/game/data/events';
import {
  bossSchedule,
  buildSpawnPlan,
  eligibleTargets,
  maxTargetsFor,
  phaseFor,
  spawnIntervalMs,
  targetSpeed,
  type SpawnContext,
} from '../src/game/systems/spawnDirector';

const map = MAPS.find((entry) => entry.id === 'sturmklippen')!;
const mode = MODES.classic;

function context(overrides: Partial<SpawnContext> = {}): SpawnContext {
  return {
    map,
    mode,
    difficulty: 0.5,
    activeEvent: null,
    timeLeft: 60,
    duration: 120,
    targetsAlive: 4,
    score: 1000,
    rng: new Rng(1),
    ...overrides,
  };
}

describe('spawn director', () => {
  it('maps round progress onto the six announced phases', () => {
    expect(phaseFor(0).id).toBe('intro');
    expect(phaseFor(0.12).id).toBe('ramp');
    expect(phaseFor(0.38).id).toBe('event');
    expect(phaseFor(0.62).id).toBe('relief');
    expect(phaseFor(0.78).id).toBe('intense');
    expect(phaseFor(0.93).id).toBe('finale');
    expect(phaseFor(1).id).toBe('finale');
  });

  it('keeps storm birds on the event path instead of the random pool', () => {
    const without = eligibleTargets(context({ activeEvent: null }));
    expect(without.some((entry) => entry.kind === 'storm')).toBe(false);

    const withThunder = eligibleTargets(context({ activeEvent: 'thunder' }));
    expect(withThunder.some((entry) => entry.kind === 'storm')).toBe(false);
    expect(EVENTS.thunder.modifiers.spawnKinds).toContain('storm');
  });

  it('keeps golden beaks out of the opening at low difficulty', () => {
    const intro = context({ timeLeft: 120, difficulty: 0.1 });
    expect(eligibleTargets(intro).some((entry) => entry.kind === 'golden')).toBe(false);

    const warmedUp = context({ timeLeft: 60, difficulty: 0.4 });
    expect(eligibleTargets(warmedUp).some((entry) => entry.kind === 'golden')).toBe(true);
  });

  it('shortens the spawn interval as difficulty rises but never below the floor', () => {
    const calm = spawnIntervalMs(context({ difficulty: 0.18, rng: new Rng(7) }));
    const frantic = spawnIntervalMs(context({ difficulty: 1, rng: new Rng(7) }));
    expect(calm).toBeGreaterThan(frantic);
    expect(calm).toBeGreaterThanOrEqual(180);
    expect(frantic).toBeGreaterThanOrEqual(180);
  });

  it('builds a valid plan and uses five-bird formations for swarms', () => {
    let swarmPlan = null as ReturnType<typeof buildSpawnPlan> | null;
    for (let seed = 1; seed <= 500 && !swarmPlan; seed += 1) {
      const plan = buildSpawnPlan(context({ rng: new Rng(seed) }));
      if (plan.kind === 'swarm') swarmPlan = plan;
    }
    expect(swarmPlan).not.toBeNull();
    expect(swarmPlan!.count).toBe(5);
    expect(swarmPlan!.formation).toBe(true);
    expect(swarmPlan!.delayMs).toBeGreaterThanOrEqual(180);
    expect(TARGETS.swarm.special).toBe('swarm');
  });

  it('scales target speed with the difficulty multiplier', () => {
    const spec = TARGETS.flatterer;
    const slow = targetSpeed(spec, 0.2, new Rng(11));
    const fast = targetSpeed(spec, 1, new Rng(11));
    expect(fast).toBeGreaterThan(slow);
    expect(slow).toBeGreaterThanOrEqual(spec.speedMin * 0.8);
  });

  it('schedules the right boss for each map and skips short rounds', () => {
    expect(bossSchedule('nebelfog', 30)).toBeNull();
    expect(bossSchedule('nebelfog', 120)).toEqual({ kind: 'ironbeak', atProgress: 0.52 });
    expect(bossSchedule('sturmklippen', 60)).toEqual({ kind: 'whirlwing', atProgress: 0.6 });
    expect(bossSchedule('mondbruch', 120)).toEqual({ kind: 'nightveil', atProgress: 0.52 });
  });

  it('caps live targets by quality and difficulty', () => {
    const low = maxTargetsFor(0.5, 'low');
    const medium = maxTargetsFor(0.5, 'medium');
    const high = maxTargetsFor(0.5, 'high');
    expect(low).toBe(19);
    expect(medium).toBe(27);
    expect(high).toBe(33);
    expect(maxTargetsFor(1, 'low')).toBeLessThan(maxTargetsFor(1, 'high'));
  });
});
