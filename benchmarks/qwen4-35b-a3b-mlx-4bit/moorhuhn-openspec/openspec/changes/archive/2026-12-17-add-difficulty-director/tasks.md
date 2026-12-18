# Tasks: add-difficulty-director

## 1. Core module

- [x] 1.1 Implement `src/core/round/difficulty-director.ts` with signal
  shapes, pressure weights, mercy, grace cap, exponential smoothing, bounded
  modifier mapping and `explain()`.
- [x] 1.2 Add `src/core/round/difficulty-director.test.ts`: bounds fuzz over
  extreme and random inputs, grace cap, miss mercy, smoothing (no jumps,
  convergence), determinism, per-signal reactions (accuracy, combo, reaction,
  score, remaining time).
- [x] 1.3 Flag `goldschnabel` and `sturmvogel` as `rare` in target
  definitions.

## 2. Integration

- [x] 2.1 `SpawnDirector.setModifiers`: scale phase intervals by
  `spawnIntervalScale`, scale rare weights by `rareWeightScale`.
- [x] 2.2 `TargetSpawner`: apply `speedScale` to spawned entity speed; expose
  `setDifficultyModifiers`.
- [x] 2.3 `PlayScene`: build signals from RoundStats/HitSystem/RoundController
  each frame, update the director, push modifiers to the spawner; expose the
  director on the dev-only `__mmo` hook.

## 3. Verification

- [x] 3.1 `npm run lint`, `npm run test`, `npm run build` all green.
- [x] 3.2 Browser check via `__mmo`: strong-play simulation raises pressure and
  shortens spawn intervals; miss-heavy simulation lowers it; `explain()`
  returns per-signal contributions.