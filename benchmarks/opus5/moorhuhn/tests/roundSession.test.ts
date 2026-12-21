import { describe, expect, it } from 'vitest';
import { TARGETS } from '../src/game/config/targets';
import { Rng } from '../src/game/core/rng';
import { dailySetup } from '../src/game/systems/daily';
import { RoundSession, type HitReport } from '../src/game/systems/roundSession';
import type { RoundSummary } from '../src/game/systems/summary';
import type { TargetTypeId } from '../src/game/types';

function report(type: TargetTypeId, o: Partial<HitReport> = {}): HitReport {
  return {
    uid: 1,
    type,
    bossId: null,
    speed: 200,
    depth: 0,
    size: 46,
    precision: 1,
    perfect: false,
    killed: true,
    armorHit: false,
    groupId: 0,
    groupSize: 1,
    reactionSec: null,
    spotlight: false,
    trickshot: false,
    x: 100,
    y: 200,
    ...o,
  };
}

interface DailyRun {
  orders: string[];
  announces: string[];
  ended: boolean;
}

function runDaily(date: Date, seconds = 125): DailyRun {
  const setup = dailySetup(date);
  const session = new RoundSession({
    mode: 'daily',
    map: setup.map,
    seed: setup.seed,
    daily: setup,
    hiddenTotal: 3,
  });
  const announces: string[] = [];
  session.events.on('eventAnnounce', ({ event }) => {
    announces.push(
      `${event.def.id}@${event.announcedAt.toFixed(6)}|${event.bossId ?? '-'}|${event.windSign}|${event.source}`,
    );
  });
  const orders: string[] = [];
  // A fixed but irregular frame-time sequence (identical for every run).
  const dtRng = new Rng(2024);
  const dts = [1 / 60, 1 / 30, 1 / 144, 1 / 50, 1 / 75];
  let now = 0;
  let t = 0;
  while (t < seconds && session.state !== 'ended') {
    const dt = dts[Math.floor(dtRng.next() * dts.length)]!;
    t += dt;
    now += dt * 1000;
    session.update(dt, now);
    for (const o of session.orders.splice(0)) {
      const p = o.path;
      orders.push([o.type, o.variant, p.x0, p.y0, p.x1, p.y1, p.kind, o.groupId, o.scripted].join('|'));
    }
  }
  return { orders, announces, ended: session.state === 'ended' };
}

describe('RoundSession daily reproducibility', () => {
  const date = new Date(2026, 8, 15, 10, 30);

  it('two daily sessions with the same seed produce identical spawns and events', () => {
    const a = runDaily(date);
    const b = runDaily(new Date(2026, 8, 15, 22, 0));
    expect(a.orders.length).toBeGreaterThan(50);
    expect(a.announces.length).toBeGreaterThan(0);
    expect(a.announces.some((s) => s.startsWith('featherstorm@'))).toBe(true);
    expect(a.orders).toEqual(b.orders);
    expect(a.announces).toEqual(b.announces);
    expect(a.ended).toBe(true);
  });

  it('a different day produces a different spawn sequence', () => {
    expect(runDaily(new Date(2026, 8, 16), 40).orders).not.toEqual(runDaily(date, 40).orders);
  });

  it('carries the daily key and modifier into the summary', () => {
    const setup = dailySetup(date);
    const s = new RoundSession({
      mode: 'daily',
      map: setup.map,
      seed: setup.seed,
      daily: setup,
      hiddenTotal: 3,
    });
    const summary = s.buildSummary();
    expect(summary.mode).toBe('daily');
    expect(summary.dailyKey).toBe('2026-09-15');
    expect(summary.dailyModifier).toBe(setup.modifier.id);
  });
});

function classic(seed = 42): RoundSession {
  return new RoundSession({ mode: 'classic', map: 'sturmklippen', seed, daily: null, hiddenTotal: 3 });
}

describe('RoundSession timed classic round', () => {
  it('ends after ~120 s with an ended event carrying mode and map', () => {
    const s = classic();
    const summaries: RoundSummary[] = [];
    const reasons: string[] = [];
    s.events.on('ended', ({ summary }) => summaries.push(summary));
    s.events.on('ending', ({ reason }) => reasons.push(reason));
    let now = 0;
    let endingAt = -1;
    for (let i = 0; i < 60 * 130; i++) {
      now += 1000 / 60;
      s.update(1 / 60, now);
      if (endingAt < 0 && s.state === 'ending') endingAt = i / 60;
    }
    expect(endingAt).toBeGreaterThan(119.5);
    expect(endingAt).toBeLessThan(120.5);
    expect(s.state).toBe('ended');
    expect(reasons).toEqual(['time']);
    expect(summaries).toHaveLength(1);
    const sum = summaries[0]!;
    expect(sum.mode).toBe('classic');
    expect(sum.map).toBe('sturmklippen');
    expect(sum.seed).toBe(42);
    expect(sum.dailyKey).toBeNull();
    expect(sum.durationSec).toBeCloseTo(120, 1);
    expect(sum.shots).toBe(0);
    expect(s.timeLeft).toBe(0);
  });

  it('emits timeWarning once per second for the last 10 seconds', () => {
    const s = classic();
    const warnings: number[] = [];
    s.events.on('timeWarning', ({ secondsLeft }) => warnings.push(secondsLeft));
    let now = 0;
    for (let i = 0; i < 60 * 122; i++) {
      now += 1000 / 60;
      s.update(1 / 60, now);
      if (i === 60 * 105) expect(warnings).toEqual([]);
    }
    expect(warnings).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  });

  it('ignores updates after the round ended', () => {
    const s = classic();
    s.beginEnd('quit');
    expect(s.state).toBe('ended');
    const elapsed = s.elapsed;
    s.update(1, 1000);
    expect(s.elapsed).toBe(elapsed);
    expect(s.fire(5000)).toEqual({ kind: 'cooldown' });
  });
});

describe('RoundSession shot resolution', () => {
  it('a shot without reports counts as a miss', () => {
    const s = classic();
    const misses: { x: number; y: number; comboLost: number }[] = [];
    s.events.on('miss', (m) => misses.push(m));
    expect(s.fire(0).kind).toBe('fired');
    expect(s.resolveShot([], false, 10, 20)).toEqual([]);
    expect(s.shots).toBe(1);
    expect(s.misses).toBe(1);
    expect(s.accuracy).toBe(0);
    expect(misses).toEqual([{ x: 10, y: 20, comboLost: 0 }]);
    expect(s.flawlessSoFar).toBe(false);
  });

  it('a shot absorbed by the environment is neither hit nor miss', () => {
    const s = classic();
    s.fire(0);
    s.resolveShot([], true, 0, 0);
    expect(s.misses).toBe(0);
    expect(s.hits).toBe(0);
    expect(s.accuracy).toBe(1);
  });

  it('a hit report increases score, hits and combo', () => {
    const s = classic();
    let hitEvents = 0;
    s.events.on('hit', () => hitEvents++);
    s.fire(0);
    const scored = s.resolveShot([report('moorflatterer')], false, 100, 200);
    expect(scored).toHaveLength(1);
    expect(scored[0]!.result.total).toBe(TARGETS.moorflatterer.baseScore);
    expect(s.score).toBe(TARGETS.moorflatterer.baseScore);
    expect(s.hits).toBe(1);
    expect(s.combo.count).toBe(1);
    expect(s.streak).toBe(1);
    expect(s.accuracy).toBe(1);
    expect(hitEvents).toBe(1);
    expect(s.buildSummary().typesHit.moorflatterer).toBe(1);
  });

  it('a miss after hits breaks the streak and damages the combo', () => {
    const s = classic();
    for (let i = 0; i < 6; i++) s.resolveShot([report('moorflatterer')], false, 0, 0);
    expect(s.combo.count).toBe(6);
    s.resolveShot([], false, 0, 0);
    expect(s.streak).toBe(0);
    expect(s.combo.count).toBe(3); // classic uses 'halve'
  });

  it('several kills with one shot award a multikill bonus once', () => {
    const s = classic();
    const scored = s.resolveShot(
      [report('moorflatterer', { uid: 1 }), report('moorflatterer', { uid: 2 })],
      false,
      0,
      0,
    );
    expect(scored).toHaveLength(2);
    expect(scored[0]!.result.lines.some((l) => l.key === 'multikill')).toBe(true);
    expect(scored[1]!.result.lines.some((l) => l.key === 'multikill')).toBe(false);
    expect(s.shotsHit).toBe(1);
    expect(s.hits).toBe(2);
  });

  it('hitting the trickster applies the score, combo and time penalty', () => {
    const s = classic();
    for (let i = 0; i < 4; i++) s.resolveShot([report('goldschnabel')], false, 0, 0);
    const scoreBefore = s.score;
    const comboBefore = s.combo.count;
    const timeBefore = s.timeLeft;
    const penalties: { timeSec: number; comboLost: number; score: number }[] = [];
    s.events.on('penalty', (p) => penalties.push(p));

    const pen = TARGETS.taeuscher.penalty!;
    const scored = s.resolveShot([report('taeuscher')], false, 0, 0);
    expect(scored).toEqual([]);
    expect(penalties).toHaveLength(1);
    expect(penalties[0]!.score).toBe(pen.scorePenalty);
    expect(penalties[0]!.timeSec).toBe(pen.timeSec);
    expect(s.score).toBe(scoreBefore - pen.scorePenalty);
    expect(s.combo.count).toBe(Math.floor(comboBefore * pen.comboFactor));
    expect(penalties[0]!.comboLost).toBe(comboBefore - s.combo.count);
    expect(s.timeLeft).toBeCloseTo(timeBefore - pen.timeSec);
    expect(s.buildSummary().flags.tricksterHit).toBe(true);
  });

  it('the trickster penalty never makes the score negative', () => {
    const s = classic();
    s.resolveShot([report('taeuscher')], false, 0, 0);
    expect(s.score).toBe(0);
  });
});
