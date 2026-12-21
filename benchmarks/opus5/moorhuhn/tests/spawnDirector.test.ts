import { describe, expect, it } from 'vitest';
import { SPAWN, type SpawnConfig } from '../src/game/config/balance';
import { STANDARD_PHASES } from '../src/game/config/modes';
import { TARGET_IDS, TARGETS } from '../src/game/config/targets';
import { Rng } from '../src/game/core/rng';
import { SpawnDirector, type SpawnContext, type SpawnOrder } from '../src/game/systems/spawnDirector';
import type { EventId, MapId, TargetTypeId } from '../src/game/types';

const RAMP = STANDARD_PHASES[1]!;
const STEP = 1 / 60;

function makeCtx(o: Partial<SpawnContext> = {}): SpawnContext {
  return {
    time: 0,
    map: 'nebelmoor',
    phase: RAMP,
    difficulty: 1,
    activeEvents: new Set<EventId>(),
    spawnRateMul: 1,
    speedMul: 1,
    typeWeights: {},
    ...o,
  };
}

function only(type: TargetTypeId): Partial<Record<TargetTypeId, number>> {
  const w: Partial<Record<TargetTypeId, number>> = {};
  for (const id of TARGET_IDS) w[id] = id === type ? 1 : 0;
  return w;
}

interface SimResult {
  orders: SpawnOrder[];
  times: number[];
}

function simulate(director: SpawnDirector, base: SpawnContext, seconds: number): SimResult {
  const orders: SpawnOrder[] = [];
  const times: number[] = [];
  const ctx: SpawnContext = { ...base };
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i <= steps; i++) {
    ctx.time = base.time + i * STEP;
    const before = orders.length;
    director.update(ctx, orders);
    for (let k = before; k < orders.length; k++) times.push(ctx.time);
  }
  return { orders, times };
}

const signature = (o: SpawnOrder): string =>
  [o.type, o.variant, o.path.kind, o.path.x0, o.path.y0, o.path.x1, o.path.y1, o.speed, o.groupSize].join(
    '|',
  );

describe('SpawnDirector.isEligible', () => {
  it('allows the basic target from the start', () => {
    expect(new SpawnDirector(1, SPAWN).isEligible('moorflatterer', makeCtx())).toBe(true);
  });

  it('respects minRoundTime', () => {
    const d = new SpawnDirector(1, SPAWN);
    const min = TARGETS.schnellfeder.spawn.minRoundTime;
    expect(d.isEligible('schnellfeder', makeCtx({ time: min - 0.01 }))).toBe(false);
    expect(d.isEligible('schnellfeder', makeCtx({ time: min }))).toBe(true);
  });

  it('respects minDifficulty', () => {
    const d = new SpawnDirector(1, SPAWN);
    const min = TARGETS.panzerpelz.spawn.minDifficulty;
    expect(d.isEligible('panzerpelz', makeCtx({ time: 60, difficulty: min - 0.01 }))).toBe(false);
    expect(d.isEligible('panzerpelz', makeCtx({ time: 60, difficulty: min }))).toBe(true);
  });

  it('restricts map exclusive targets to their map', () => {
    const d = new SpawnDirector(1, SPAWN);
    const exclusive: [TargetTypeId, MapId][] = [
      ['schilfhuepfer', 'nebelmoor'],
      ['klippenmoewe', 'sturmklippen'],
      ['irrlichteule', 'mondbruch'],
    ];
    const maps: MapId[] = ['nebelmoor', 'sturmklippen', 'mondbruch'];
    for (const [type, home] of exclusive) {
      for (const map of maps) {
        expect(d.isEligible(type, makeCtx({ time: 60, map }))).toBe(map === home);
      }
    }
  });

  it('sturmvogel requires one of its weather events', () => {
    const d = new SpawnDirector(1, SPAWN);
    expect(d.isEligible('sturmvogel', makeCtx({ time: 60 }))).toBe(false);
    expect(
      d.isEligible('sturmvogel', makeCtx({ time: 60, activeEvents: new Set<EventId>(['fog', 'balloons']) })),
    ).toBe(false);
    for (const ev of ['thunderstorm', 'crosswind', 'rainFront', 'featherstorm'] as const) {
      expect(d.isEligible('sturmvogel', makeCtx({ time: 60, activeEvents: new Set<EventId>([ev]) }))).toBe(
        true,
      );
    }
  });

  it('never allows scriptedOnly targets in the regular table', () => {
    const d = new SpawnDirector(1, SPAWN);
    const all = new Set<EventId>(['balloons', 'thunderstorm', 'featherstorm']);
    for (const map of ['nebelmoor', 'sturmklippen', 'mondbruch'] as const) {
      const ctx = makeCtx({ time: 100, map, difficulty: 2, activeEvents: all });
      expect(d.isEligible('bonusballon', ctx)).toBe(false);
      expect(d.eligibleTypes(ctx)).not.toContain('bonusballon');
    }
  });

  it('enforces maxConcurrent through scheduled bookkeeping', () => {
    const cfg: SpawnConfig = { ...SPAWN, maxActive: 10000 };
    const d = new SpawnDirector(5, cfg);
    const max = TARGETS.korkenzieher.spawn.maxConcurrent;
    const base = makeCtx({ time: 6, spawnRateMul: 50, typeWeights: only('korkenzieher') });
    const { orders } = simulate(d, base, 3);
    expect(orders.length).toBe(max);
    expect(orders.every((o) => o.type === 'korkenzieher')).toBe(true);
    expect(d.scheduledCount(9, 'korkenzieher')).toBe(max);
    expect(d.isEligible('korkenzieher', makeCtx({ time: 9 }))).toBe(false);
    // other types are unaffected
    expect(d.isEligible('moorflatterer', makeCtx({ time: 9 }))).toBe(true);
    // once every scheduled path has finished, the type is eligible again
    expect(d.isEligible('korkenzieher', makeCtx({ time: 1000 }))).toBe(true);
    expect(d.scheduledCount(1000)).toBe(0);
  });
});

describe('SpawnDirector.update determinism', () => {
  const run = (seed: number): string[] =>
    simulate(new SpawnDirector(seed, SPAWN), makeCtx(), 120).orders.map(signature);

  it('produces identical orders for the same seed and context sequence', () => {
    const a = run(424242);
    const b = run(424242);
    expect(a.length).toBeGreaterThan(50);
    expect(a).toEqual(b);
  });

  it('produces different orders for a different seed', () => {
    expect(run(424242)).not.toEqual(run(1337));
  });

  it('only spawns types eligible for the context', () => {
    const { orders } = simulate(new SpawnDirector(7, SPAWN), makeCtx(), 120);
    const types = new Set(orders.map((o) => o.type));
    for (const banned of ['bonusballon', 'sturmvogel', 'klippenmoewe', 'irrlichteule'] as const) {
      expect(types.has(banned)).toBe(false);
    }
    expect(orders.every((o) => !o.scripted)).toBe(true);
    // orderIndex is a running counter
    expect(orders.map((o) => o.orderIndex)).toEqual(orders.map((_, i) => i));
  });

  it('does not spawn before firstSpawnAt', () => {
    const d = new SpawnDirector(3, SPAWN, 2);
    const { times } = simulate(d, makeCtx(), 5);
    expect(times.length).toBeGreaterThan(0);
    expect(Math.min(...times)).toBeGreaterThanOrEqual(2);
  });
});

describe('SpawnDirector formations', () => {
  it('creates groupSize orders sharing a groupId with V offsets', () => {
    const d = new SpawnDirector(99, SPAWN);
    const base = makeCtx({
      time: TARGETS.schwarmvogel.spawn.minRoundTime,
      typeWeights: only('schwarmvogel'),
    });
    const { orders, times } = simulate(d, base, 40);
    expect(orders.length).toBeGreaterThan(0);

    const groups = new Map<number, { orders: SpawnOrder[]; time: number }>();
    orders.forEach((o, i) => {
      expect(o.type).toBe('schwarmvogel');
      expect(o.groupId).toBeGreaterThan(0);
      const g = groups.get(o.groupId) ?? { orders: [], time: times[i]! };
      g.orders.push(o);
      groups.set(o.groupId, g);
    });

    const rule = TARGETS.schwarmvogel.spawn.group!;
    const groupTimes: number[] = [];
    for (const { orders: members, time } of groups.values()) {
      groupTimes.push(time);
      const size = members[0]!.groupSize;
      expect(size).toBeGreaterThanOrEqual(rule.min);
      expect(size).toBeLessThanOrEqual(rule.max);
      expect(members.length).toBe(size);
      const leader = members[0]!.path;
      expect(leader.offsetX).toBe(0);
      expect(leader.offsetY).toBe(0);
      const dir = leader.x1 >= leader.x0 ? 1 : -1;
      members.forEach((m, i) => {
        expect(m.groupSize).toBe(size);
        expect(m.path.x0).toBe(leader.x0);
        expect(m.path.y1).toBe(leader.y1);
        if (i > 0) {
          const row = Math.ceil(i / 2);
          expect(m.path.offsetX).toBe(-dir * row * 46);
          expect(m.path.offsetY).toBe((i % 2 === 0 ? 1 : -1) * row * 30);
        }
      });
      // members have distinct offsets
      expect(new Set(members.map((m) => `${m.path.offsetX},${m.path.offsetY}`)).size).toBe(size);
    }
    for (let i = 1; i < groupTimes.length; i++) {
      expect(groupTimes[i]! - groupTimes[i - 1]!).toBeGreaterThanOrEqual(SPAWN.groupCooldownSec - STEP);
    }
  });

  it('non-group types have groupId 0 and groupSize 1', () => {
    const { orders } = simulate(
      new SpawnDirector(1, SPAWN),
      makeCtx({ typeWeights: only('moorflatterer') }),
      20,
    );
    expect(orders.length).toBeGreaterThan(0);
    expect(orders.every((o) => o.groupId === 0 && o.groupSize === 1)).toBe(true);
  });
});

describe('SpawnDirector intervals', () => {
  it('never schedules regular spawns closer than minIntervalSec', () => {
    const cfg: SpawnConfig = { ...SPAWN, maxActive: 10000 };
    const d = new SpawnDirector(11, cfg);
    const ctx = makeCtx({ spawnRateMul: 100, difficulty: 1.4 });
    let prev = d.nextSpawnAt;
    let changes = 0;
    const out: SpawnOrder[] = [];
    let lastSpawnTime = -Infinity;
    for (let i = 0; i < 60 * 30; i++) {
      ctx.time = i * STEP;
      const before = out.length;
      d.update(ctx, out);
      if (d.nextSpawnAt !== prev) {
        expect(d.nextSpawnAt - prev).toBeGreaterThanOrEqual(cfg.minIntervalSec - 1e-9);
        prev = d.nextSpawnAt;
        changes++;
      }
      if (out.length > before) {
        expect(ctx.time - lastSpawnTime).toBeGreaterThanOrEqual(cfg.minIntervalSec - STEP);
        lastSpawnTime = ctx.time;
      }
    }
    expect(changes).toBeGreaterThan(50);
  });

  it('intervalFor stays within the jitter band of base / rate and respects the minimum', () => {
    const d = new SpawnDirector(1, SPAWN);
    const rng = new Rng(5);
    for (let i = 0; i < 500; i++) {
      const v = d.intervalFor(makeCtx(), rng);
      expect(v).toBeGreaterThanOrEqual(SPAWN.baseIntervalSec * (1 - SPAWN.intervalJitter) - 1e-9);
      expect(v).toBeLessThanOrEqual(SPAWN.baseIntervalSec * (1 + SPAWN.intervalJitter) + 1e-9);
      expect(d.intervalFor(makeCtx({ spawnRateMul: 1000 }), rng)).toBe(SPAWN.minIntervalSec);
    }
  });
});

describe('SpawnDirector.scripted', () => {
  it('creates formation orders without touching the regular sequence', () => {
    const plain = simulate(new SpawnDirector(8, SPAWN), makeCtx(), 30).orders.map(signature);

    const d = new SpawnDirector(8, SPAWN);
    const scriptedOut: SpawnOrder[] = [];
    d.scripted(
      { type: 'schwarmvogel', count: 6, interval: 0, delay: 0, variant: 1, formation: true },
      makeCtx(),
      'goldenSwarm:1:0',
      scriptedOut,
    );
    expect(scriptedOut).toHaveLength(6);
    expect(scriptedOut.every((o) => o.scripted && o.variant === 1 && o.groupSize === 6)).toBe(true);
    expect(new Set(scriptedOut.map((o) => o.groupId)).size).toBe(1);

    const withScripted = simulate(d, makeCtx(), 30).orders.map(signature);
    expect(withScripted).toEqual(plain);
  });
});
