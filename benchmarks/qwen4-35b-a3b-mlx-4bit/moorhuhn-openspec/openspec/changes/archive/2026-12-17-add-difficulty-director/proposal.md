# Proposal: add-difficulty-director

## Why

`prompt.md` requires a Difficulty Director that reacts during the round to
accuracy, current combo, reaction time, remaining time, miss count and score so
far. It must challenge good players more strongly without unfairly overwhelming
new players, and the adjustment must be bounded and comprehensible
("Die Anpassung muss begrenzt und nachvollziehbar sein"). Today spawning is
driven only by the static phase schedule in `SpawnDirector`; player skill has
no influence on difficulty at all.

## What changes

- New pure module `src/core/round/difficulty-director.ts`: converts round
  signals (shots, hits, misses, accuracy, combo, average reaction time, score,
  remaining time fraction) into a bounded pressure value 0..1, smoothed over
  time, and maps it to bounded modifiers:
  - `spawnIntervalScale` — multiplies spawn intervals (< 1 = faster spawns)
  - `speedScale` — multiplies target flight speed
  - `rareWeightScale` — boosts spawn weight of rare target types
- New-player grace: while fewer than a fixed number of shots have been fired,
  pressure is capped low so beginners are not overloaded.
- Miss mercy: accumulated misses pull pressure down.
- `SpawnDirector` accepts modifiers (interval scale, rare-weight scale);
  `TargetSpawner` applies the speed scale when spawning entities.
- `PlayScene` feeds live signals from `RoundStats`, `HitSystem` (score, combo)
  and `RoundController` (remaining fraction) each frame and pushes the
  resulting modifiers to the spawner.
- `explain()` exposes per-signal pressure contributions for the debug mode
  (comprehensibility requirement).

## Scope

One subsystem: the difficulty feedback loop. No new UI, no new target types,
no changes to scoring math or spawn phase schedule.

## Impact

- Affected code: `src/core/round/` (new), `src/core/targets/spawn-director.ts`,
  `src/core/targets/definitions.ts` (rare flag), `src/game/targets/TargetSpawner.ts`,
  `src/game/scenes/PlayScene.ts`.
- Affected specs: new capability `difficulty-director`.
- Tests: new Vitest suite for pressure bounds, grace, mercy, smoothing,
  determinism and signal reactions.