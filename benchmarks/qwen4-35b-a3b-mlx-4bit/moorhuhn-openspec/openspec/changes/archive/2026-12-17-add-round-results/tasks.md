# Tasks: add-round-results

## 1. Core logic (test-first)

- [x] 1.1 Implement `src/core/round/round-timeline.ts` (duration, phase schedule, remaining fraction) with tests
- [x] 1.2 Implement `src/core/round/round-stats.ts` (aggregation, accuracy, reaction, best hit, per-type counts) with tests
- [x] 1.3 Implement `src/core/round/rank.ts` (D–SSS thresholds) with tests

## 2. Game integration

- [x] 2.1 Implement `RoundController` (timer, phase wiring, HUD time readout, end event)
- [x] 2.2 Feed `RoundStats` from `HitSystem`; add `spawnedAtMs` to `TargetEntity`; wire time factor into scores
- [x] 2.3 Implement `ResultsScene` (breakdown, rank, count-up, feather burst on S+, restart)
- [x] 2.4 Persist highscore entry and lifetime stats on round end
- [x] 2.5 Add DE/EN result keys
- [x] 2.6 Verify in browser: timer counts down and pauses, phases advance, results screen lists all fields with rank, record flag, persistence across reload

## 3. Workflow follow-up

- [x] 3.1 Run lint, typecheck, tests, build; all green
- [x] 3.2 Archive the change