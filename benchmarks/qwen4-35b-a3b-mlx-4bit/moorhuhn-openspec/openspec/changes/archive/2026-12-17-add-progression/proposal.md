# Proposal: add-progression

## Why

`prompt.md` ("Fortschritt & Belohnung") requires a persistent progression
system: XP and player levels, unlockable maps and game modes, cosmetic
crosshairs / HUD designs / weapon skins (no pay-to-win, in-game currency
only), badges, the eight listed challenges, achievements, and persistent
statistics. The save schema already carries `Progress` and `Stats`
skeletons and `PlayScene.handleRoundEnd` persists raw round statistics, but
nothing computes XP, levels, unlocks, awards, or challenge completion, and
the in-round signals most challenges need (hit/miss streaks, swarm speed,
clean boss fights, hidden objects, chain length, storm hits) are not
collected anywhere.

## What changes

- New pure core module `src/core/progression/`:
  - `xp.ts` — XP-per-round formula, level curve, `levelForXp`.
  - `unlocks.ts` — level-gated catalogs for maps and game modes.
  - `cosmetics.ts` — crosshair / HUD-design / weapon-skin catalogs with
    level and feather-cost gates; pure unlock/purchase/equip helpers.
  - `awards.ts` — badge, achievement, and challenge definitions with pure
    check functions over a `RoundOutcome` plus cumulative stats.
  - `apply-round-result.ts` — `applyRoundResult(save, outcome)` folds a
    finished round into `save.stats` and `save.progress` and returns the
    progression events (XP gained, level-ups, unlocks, feathers, awards).
- `RoundStats` gains `bestNoMissStreak` and `bestPerfectStreak` tracking.
- Save schema version 2: `Progress.feathers` (in-game currency) and
  `Progress.equipped` cosmetics; migration fills defaults for v1 saves.
- New five-step global chain reaction (`grand-cascade`) so the
  "chain with five stations" challenge is achievable on every map.
- Game wiring: `HitSystem` exposes optional `onHit`/`onMiss` callbacks;
  `TargetSpawner` records formation group sizes and `TargetEntity` carries
  its group id; `MiniBossSystem` gains an `onSpawned` effect;
  `EnvironmentEffects` gains `onObjectTriggered` and `onChain`;
  `PlayScene` collects a `RoundOutcome` during the round and delegates
  stat/progression persistence at round end to `applyRoundResult`.
- DE/EN label keys for challenges, badges, achievements, and cosmetics.

## Out of scope (later slices)

- Menus, stats pages, unlock/enforce selection UI, HUD challenge progress
  display, and cosmetic rendering (slice 17 `add-menus-ui`, slice 18).
- Real-money purchases or any monetization — explicitly forbidden by
  `prompt.md`; feathers are earned in play only.

## Impact

- Affected specs: new `progression` capability; `save` capability gains
  schema-version-2 requirements.
- Affected code: `src/core/progression/*` (new), `src/core/round/
  round-stats.ts`, `src/core/save/schema.ts`, `src/core/save/migrate.ts`,
  `src/core/environment/chain-registry.ts`, `src/game/scoring/HitSystem.ts`,
  `src/game/targets/TargetSpawner.ts`, `src/game/targets/TargetEntity.ts`,
  `src/game/miniboss/MiniBossSystem.ts`, `src/game/environment/
  EnvironmentSystem.ts`, `src/game/scenes/PlayScene.ts`,
  `src/core/i18n/dictionaries.ts`.
- Existing save data migrates forward automatically; no behavior regressions
  expected for rounds, since stat accumulation moves verbatim into
  `applyRoundResult`.