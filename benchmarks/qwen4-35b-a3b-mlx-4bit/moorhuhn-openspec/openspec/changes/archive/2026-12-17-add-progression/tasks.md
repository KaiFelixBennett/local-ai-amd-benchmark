# Tasks: add-progression

## 1. Core progression module

- [x] 1.1 Create `src/core/progression/xp.ts` (xpForRound, xpToReachLevel, levelForXp) with `xp.test.ts`
- [x] 1.2 Create `src/core/progression/unlocks.ts` (MAP/MODE unlock levels, unlocksForLevel) with `unlocks.test.ts`
- [x] 1.3 Create `src/core/progression/cosmetics.ts` (catalogs, isCosmeticUnlocked, purchaseCosmetic, equipCosmetic) with `cosmetics.test.ts`
- [x] 1.4 Create `src/core/progression/outcome.ts` (RoundOutcome, emptyOutcome)
- [x] 1.5 Create `src/core/progression/awards.ts` (badges, achievements, the eight challenges) with `awards.test.ts`
- [x] 1.6 Create `src/core/progression/apply-round-result.ts` (applyRoundResult + ProgressionEvents) with `apply-round-result.test.ts`
- [x] 1.7 Add `src/core/progression/index.ts` barrel export

## 2. Round statistics streaks

- [x] 2.1 Extend `RoundStats` with bestNoMissStreak / bestPerfectStreak tracking and snapshot fields; extend `round-stats.test.ts`

## 3. Save schema v2

- [x] 3.1 Add `Progress.feathers`, `Progress.equipped`, `Stats.mapsPlayed` to `schema.ts` with defaults
- [x] 3.2 Bump `CURRENT_SAVE_VERSION` to 2, add `migrateV1ToV2`, deep-merge `equipped`; extend `migrate.test.ts` (v1→v2, round-trip, partial equipped)

## 4. Chain registry

- [x] 4.1 Add the global five-step `grand-cascade` chain to `chain-registry.ts`; update registry validation tests

## 5. Game wiring

- [x] 5.1 `HitSystem`: optional `onHit` (carrying spawnGroupId) / `onMiss` callbacks
- [x] 5.2 `TargetSpawner`: record formation group sizes; `TargetEntity`: carry `spawnGroupId`
- [x] 5.3 `MiniBossSystem`: `onSpawned` effect
- [x] 5.4 `EnvironmentSystem`: `onObjectTriggered` and `onChain` effects
- [x] 5.5 `PlayScene`: collect RoundOutcome during the round; delegate stat/progression persistence in `handleRoundEnd` to `applyRoundResult`; expose events via dev hook

## 6. Localization

- [x] 6.1 Add DE/EN label keys for challenges, badges, achievements, and cosmetics to `dictionaries.ts`

## 7. Verification

- [x] 7.1 `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` all pass
- [x] 7.2 Browser check: play a round, confirm XP/feathers/awards persist in the save and survive reload; confirm no console errors