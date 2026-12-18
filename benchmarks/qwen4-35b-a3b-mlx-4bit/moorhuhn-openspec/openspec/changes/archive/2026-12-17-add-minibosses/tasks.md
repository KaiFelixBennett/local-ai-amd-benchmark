# Tasks: add-minibosses

## 1. Core mini-boss module

- [x] 1.1 Add `src/core/miniboss/miniboss-definitions.ts` with three boss
  definitions, phase tables, `MINIBOSS_BOUNDS` and
  `validateMiniBossDefinitions()`.
- [x] 1.2 Add `src/core/miniboss/miniboss-state.ts` with HP/phase/miss
  tracking and reward computation.
- [x] 1.3 Add `src/core/miniboss/miniboss-director.ts` with deterministic
  rare scheduling, calm entry, announcement lead, timeout escape and
  `forceNext`.
- [x] 1.4 Add `src/core/miniboss/miniboss.test.ts` covering registry
  validation, determinism, calm entry, announce lead, timeout escape, phase
  thresholds, hit reactions data and reward scaling.

## 2. Phaser mini-boss layer

- [x] 2.1 Add `src/game/miniboss/miniboss-textures.ts` generating the three
  boss body and wing textures.
- [x] 2.2 Add `src/game/miniboss/MiniBossEntity.ts`: intro fly-in
  (invulnerable), per-phase pattern movement clamped to bounds, health bar,
  hit reactions, phase-change pulse, decoys for illusion phases, defeat
  burst and timeout escape.
- [x] 2.3 Add `src/game/miniboss/MiniBossSystem.ts`: director + banner +
  entity, transition handling, effects and `MiniBossEvents` emissions.
- [x] 2.4 Add `MiniBossEvents` registry to `src/game/scenes/SceneKey.ts`.

## 3. Integration

- [x] 3.1 Extend `HitSystem` with the optional boss candidate path
  (decoy-aware), boss miss tracking and `bonusLines` on
  `addEnvironmentScore`.
- [x] 3.2 Widen `RoundStats` hit ids to `TargetTypeId | MiniBossId` and
  resolve mini-boss labels in `ResultsScene`.
- [x] 3.3 Wire `MiniBossSystem` into `PlayScene` (creation, update,
  rewards, dispose, `forceMiniboss` dev helper).
- [x] 3.4 Add DE/EN i18n keys for boss labels, banner prefix, reward lines
  and defeat/escape messages.

## 4. Verification

- [x] 4.1 `npm run lint`, `npm run typecheck`, `npm test` and
  `npm run build` all pass.
- [x] 4.2 Browser-verify: forced boss intro + banner + health bar, phase
  change on HP threshold, decoy absorb for the night bird, defeat reward
  popup + bonus time, timeout escape.