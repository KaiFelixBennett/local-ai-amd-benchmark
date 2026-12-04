import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, CHALLENGES } from '../src/config/challenges';
import { CHAINS } from '../src/config/envObjects';
import { ChainRunner } from '../src/systems/chainRunner';
import { EventDirector } from '../src/systems/eventDirector';
import { Rng } from '../src/core/rng';
import {
  emptyRoundMetrics,
  evaluateGoal,
  goalProgress,
  goalsSatisfied,
  type RoundMetrics,
} from '../src/systems/metrics';
import { computeRewards } from '../src/systems/roundReward';
import { defaultGoals, defaultProgress, defaultStats } from '../src/save/schema';

function metrics(overrides: Partial<RoundMetrics> = {}): RoundMetrics {
  return { ...emptyRoundMetrics(), ...overrides };
}

describe('chain runner', () => {
  it('executes the timeline in order and counts stations', () => {
    const runner = new ChainRunner();
    const started = runner.start('chain.bucketbell');
    expect(started).not.toBeNull();
    const collected: string[] = [];
    let stations = 0;
    for (let i = 0; i < 60; i++) {
      for (const tick of runner.update(0.1)) {
        for (const cmd of tick.commands) collected.push(cmd.action);
        stations = Math.max(stations, tick.stations);
      }
    }
    expect(collected).toContain('hitEnv');
    expect(collected).toContain('spawn');
    expect(collected).toContain('announce');
    expect(stations).toBe(CHAINS['chain.bucketbell'].minStations);
    expect(runner.completed).toBe(1);
    expect(runner.bestStations).toBe(stations);
  });

  it('does not run the same chain twice at once', () => {
    const runner = new ChainRunner();
    expect(runner.start('chain.cansdomino')).not.toBeNull();
    expect(runner.start('chain.cansdomino')).toBeNull();
  });

  it('rejects unknown chain ids', () => {
    const runner = new ChainRunner();
    expect(runner.start('chain.nope')).toBeNull();
  });

  it('records secret chains separately', () => {
    const runner = new ChainRunner();
    runner.start('chain.ghostlantern');
    for (let i = 0; i < 80; i++) runner.update(0.1);
    expect(runner.secretChains).toContain('chain.ghostlantern');
  });

  it('every chain config is well formed and executable', () => {
    for (const def of Object.values(CHAINS)) {
      expect(def.steps.length).toBeGreaterThanOrEqual(4);
      const times = def.steps.map((s) => s.atMs);
      expect([...times].sort((a, b) => a - b)).toEqual(times);
      const runner = new ChainRunner();
      runner.start(def.id);
      let commands = 0;
      for (let i = 0; i < 200; i++) {
        for (const tick of runner.update(0.05)) commands += tick.commands.length;
      }
      expect(commands).toBe(def.steps.length);
      expect(runner.active).toHaveLength(0);
    }
  });

  it('rewards exist for every chain', () => {
    for (const def of Object.values(CHAINS)) {
      expect(def.reward.points).toBeGreaterThan(0);
    }
  });
});

describe('event director', () => {
  it('is deterministic for the same seed', () => {
    const run = (seed: number): string[] => {
      const director = new EventDirector(new Rng(seed), 'classic', 'nebelmoor');
      const ids: string[] = [];
      for (let i = 0; i < 400; i++) {
        const res = director.update(0.5, { progress: i / 400, difficulty: 1.1, combo: 5, bossPending: false });
        if (res.started) ids.push(res.started.def.id);
      }
      return ids;
    };
    const a = run(1234);
    expect(a.length).toBeGreaterThan(1);
    expect(a).toEqual(run(1234));
  });

  it('only offers map legal events', () => {
    const coast = new EventDirector(new Rng(5), 'classic', 'sturmklippen');
    const pool = coast.candidates({ progress: 0.5, difficulty: 1.2, combo: 0, bossPending: false });
    for (const def of pool) {
      if (def.maps) expect(def.maps).toContain('sturmklippen');
    }
    expect(pool.map((p) => p.id)).not.toContain('event.fireflynight');
  });

  it('runs an event for its duration and then clears it', () => {
    const director = new EventDirector(new Rng(3), 'classic', 'nebelmoor');
    const started = director.forceEvent('event.mistbank', {
      progress: 0.5,
      difficulty: 1,
      combo: 0,
      bossPending: false,
    });
    expect(started).not.toBeNull();
    let ended = 0;
    for (let i = 0; i < 200; i++) {
      const res = director.update(0.5, { progress: 0.5, difficulty: 1, combo: 0, bossPending: false });
      if (res.ended) ended += 1;
      if (ended) break;
    }
    expect(ended).toBe(1);
    expect(director.active).toBeNull();
    expect(director.eventsSeen).toBe(1);
  });

  it('applies mechanics only after the announcement finished', () => {
    const director = new EventDirector(new Rng(3), 'classic', 'sturmklippen');
    director.forceEvent('event.stormwind', { progress: 0.5, difficulty: 1, combo: 0, bossPending: false });
    // still announcing: neutral modifiers
    expect(director.modifiers.windX).toBe(0);
    for (let i = 0; i < 8; i++) {
      director.update(0.5, { progress: 0.5, difficulty: 1, combo: 0, bossPending: false });
    }
    expect(director.active?.state).toBe('active');
    const mods = director.modifiers;
    expect(mods.windX).toBeGreaterThan(0);
    expect(mods.extraKinds).toContain('sturmvogel');
  });

  it('announces an event before it takes effect', () => {
    const director = new EventDirector(new Rng(3), 'classic', 'nebelmoor');
    director.forceEvent('event.thunderstorm', { progress: 0.5, difficulty: 1, combo: 0, bossPending: false });
    const first = director.update(0.1, { progress: 0.5, difficulty: 1, combo: 0, bossPending: false });
    expect(first.announcement).not.toBeNull();
    expect(first.announcement?.def.id).toBe('event.thunderstorm');
  });
});

describe('goals and metrics', () => {
  const baseCtx = {
    stats: defaultStats(),
    progress: defaultProgress(),
    goals: defaultGoals(),
  };

  it('evaluates a per-round challenge', () => {
    const goal = CHALLENGES.find((c) => c.id === 'chal.acc80');
    if (!goal) throw new Error('challenge missing');
    expect(evaluateGoal(goal, { ...baseCtx, round: metrics({ accuracy: 0.85 }) })).toBe(true);
    expect(evaluateGoal(goal, { ...baseCtx, round: metrics({ accuracy: 0.79 }) })).toBe(false);
  });

  it('filters challenges by map', () => {
    const moon = CHALLENGES.find((c) => c.id === 'chal.secrets.mondbruch');
    if (!moon) throw new Error('challenge missing');
    const satisfied = goalsSatisfied([moon], { ...baseCtx, round: metrics({ secretsFound: 3 }) }, {
      mode: 'classic',
      map: 'nebelmoor',
    });
    expect(satisfied).toHaveLength(0);
    const onMap = goalsSatisfied([moon], { ...baseCtx, round: metrics({ secretsFound: 3 }) }, {
      mode: 'classic',
      map: 'mondbruch',
    });
    expect(onMap).toHaveLength(1);
  });

  it('achievement goals read lifetime stats, not the single round', () => {
    const goal = ACHIEVEMENTS.find((a) => a.id === 'ach.hunter10');
    if (!goal) throw new Error('achievement missing');
    const stats = { ...defaultStats(), roundsPlayed: 10 };
    expect(evaluateGoal(goal, { stats, progress: defaultProgress(), goals: defaultGoals(), round: metrics() })).toBe(
      true,
    );
    expect(
      evaluateGoal(goal, {
        stats: defaultStats(),
        progress: defaultProgress(),
        goals: defaultGoals(),
        round: metrics(),
      }),
    ).toBe(false);
  });

  it('goal progress is clamped into 0..1', () => {
    const goal = CHALLENGES.find((c) => c.id === 'chal.combo30');
    if (!goal) throw new Error('challenge missing');
    const ctx = { ...baseCtx, round: metrics({ maxCombo: 999 }) };
    expect(goalProgress(goal, ctx)).toBe(1);
    expect(goalProgress(goal, { ...baseCtx, round: metrics({ maxCombo: 15 }) })).toBeCloseTo(0.5);
  });

  it('gold during storm is tracked as its own metric', () => {
    const goal = CHALLENGES.find((c) => c.id === 'chal.goldstorm');
    if (!goal) throw new Error('challenge missing');
    expect(evaluateGoal(goal, { ...baseCtx, round: metrics({ goldDuringStorm: 1 }) })).toBe(true);
    expect(evaluateGoal(goal, { ...baseCtx, round: metrics({ goldDuringStorm: 0 }) })).toBe(false);
  });

  it('every goal has a positive threshold and a known metric', () => {
    for (const goal of [...CHALLENGES, ...ACHIEVEMENTS]) {
      expect(goal.threshold).toBeGreaterThan(0);
      const value = evaluateGoal(goal, { ...baseCtx, round: metrics({ maxCombo: 500, accuracy: 1 }) });
      expect(typeof value).toBe('boolean');
    }
  });
});

describe('round rewards', () => {
  it('scales xp with rank and mode', () => {
    const base = computeRewards({
      metrics: metrics({ hits: 50, perfectHits: 10, score: 12000, multikillMax: 3 }),
      rank: 'B',
      modeXpScale: 1,
      chainsCompleted: 0,
      chainRewards: 0,
      miniBosses: 0,
      eventsSurvived: 0,
    });
    const better = computeRewards({
      metrics: metrics({ hits: 50, perfectHits: 10, score: 12000, multikillMax: 3 }),
      rank: 'SSS',
      modeXpScale: 1,
      chainsCompleted: 0,
      chainRewards: 0,
      miniBosses: 0,
      eventsSurvived: 0,
    });
    expect(better.xp).toBeGreaterThan(base.xp);
    expect(base.coins).toBeGreaterThan(0);
  });

  it('chains and bosses add their own reward lines', () => {
    const r = computeRewards({
      metrics: metrics({ hits: 10 }),
      rank: 'A',
      modeXpScale: 1,
      chainsCompleted: 2,
      chainRewards: 1000,
      miniBosses: 1,
      eventsSurvived: 3,
    });
    expect(r.xp).toBeGreaterThan(0);
    expect(r.coins).toBeGreaterThan(0);
    const bossLine = r.breakdown.find((b) => b.key === 'results.bossesDefeated');
    expect(bossLine?.value).toBeGreaterThan(0);
  });

  it('never produces negative values', () => {
    const r = computeRewards({
      metrics: metrics(),
      rank: 'D',
      modeXpScale: 0,
      chainsCompleted: 0,
      chainRewards: 0,
      miniBosses: 0,
      eventsSurvived: 0,
    });
    expect(r.xp).toBe(0);
    expect(r.coins).toBeGreaterThanOrEqual(0);
  });
});
