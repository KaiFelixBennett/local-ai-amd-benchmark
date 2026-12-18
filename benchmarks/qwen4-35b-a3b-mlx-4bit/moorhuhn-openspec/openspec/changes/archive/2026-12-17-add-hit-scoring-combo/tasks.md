# Tasks: add-hit-scoring-combo

## 1. Core logic (test-first)

- [x] 1.1 Implement `src/core/scoring/hit-detection.ts` (nearest hitbox pick, precision, perfect region) with tests
- [x] 1.2 Implement `src/core/scoring/combo.ts` (combo counter, multiplier tiers, decaying window, streaks) with tests
- [x] 1.3 Implement `src/core/scoring/kill-tracker.ts` (multikill + swarm detection) with tests
- [x] 1.4 Implement `src/core/scoring/score.ts` (multi-factor score + breakdown) with tests

## 2. Game integration

- [x] 2.1 Expose `hitRadius` on `TargetEntity`
- [x] 2.2 Implement `src/game/scoring/HitSystem.ts` (shot resolution, miss flee, popups, score/combo HUD) and wire it into `PlayScene`
- [x] 2.3 Add DE/EN score/combo/bonus dictionary keys
- [x] 2.4 Verify in browser: hits pop scores, perfect label on center shots, combo builds and decays, miss resets combo and nearby targets flee

## 3. Workflow follow-up

- [x] 3.1 Run lint, typecheck, tests, build; all green
- [x] 3.2 Archive the change