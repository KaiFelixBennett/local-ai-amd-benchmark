# Tasks: add-game-modes

## 1. Core modes module

- [x] 1.1 Create `src/core/modes/game-modes.ts` with `GameModeId`,
  `GameModeDefinition`, the six mode records (values per design decision 1),
  `getGameMode`, `GAME_MODE_IDS` and `validateGameModes()`; add
  `src/core/modes/game-modes.test.ts` covering registry size, bounds, and
  per-mode rule values (Blitz/precision/endless/zen assertions).
- [x] 1.2 Create `src/core/modes/daily-seed.ts` with `todayKey(date)`
  (local `YYYY-MM-DD`) and `dailySeedFor(key)` (FNV-1a uint32); add
  `src/core/modes/daily-seed.test.ts` covering format, determinism, and
  differing keys producing differing seeds.
- [x] 1.3 Add `autoReload?: boolean` (default true) to `WeaponController`;
  when false the empty state persists until a manual reload; extend
  `weapon-controller.test.ts`.
- [x] 1.4 Add `missResetsCombo?: boolean` (default true) to `ComboTracker`;
  when false `registerMiss` leaves the combo counter untouched; extend
  `combo.test.ts`.
- [x] 1.5 Generalize `round-timeline.ts`: `phaseAt(elapsedMs, schedule?,
  totalMs?)` and `remainingFraction(elapsedMs, totalMs?)` with Classic
  defaults; add `ENDLESS_SCHEDULE` + `ENDLESS_CYCLE_MS`; extend
  `round-timeline.test.ts` (cycling wrap, custom totals).

## 2. Phaser layer

- [x] 2.1 `RoundController`: accept `durationMs: number | null` and
  `endless: boolean`; countdown HUD for timed modes, count-up HUD, cycling
  phases and `endlessPressure` getter for endless; `remainingFraction`
  returns 1 and `isEnded` stays false for endless; `addBonusMs` still works
  for timed modes.
- [x] 2.2 Add optional `perfectStreakScale` (default 1) to `ScoreInput` in
  `score.ts`, multiplied into the perfect-streak bonus part; extend
  `score.test.ts`. `HitSystem`: accept `perfectScoreScale` and combo options
  (`windowMs`, `comboStep`, `missResetsCombo`) and apply them to
  `computeShotScore` and the `ComboTracker` construction.

## 3. Integration

- [x] 3.1 `PlayScene`: `init(data)` reads `mode` (default `classic`);
  derive base seed (daily seed for `daily`, else 20261217) with the existing
  per-subsystem offsets; construct weapon controller, combo options,
  RoundController and HitSystem from the mode; fold
  `mode.spawnIntervalScale * (endless ? 1 - 0.4 * endlessPressure : 1)`
  into the difficulty modifiers in `updateDifficulty`; store highscores
  under the mode id; write the daily record on round end for `daily`;
  pass `mode` into the Results payload.
- [x] 3.2 `ResultsScene`: read `mode` from init data, show the localized
  mode label in the header, and pass `mode` back when restarting Play.
- [x] 3.3 Add DE/EN i18n keys `mode.classic`, `mode.blitz`,
  `mode.precision`, `mode.endless`, `mode.daily`, `mode.zen` to
  `dictionaries.ts`.

## 4. Verification

- [x] 4.1 `npm run lint`, `npm run typecheck`, `npm run test`,
  `npm run build` all green.
- [x] 4.2 Browser-verify: Blitz HUD starts at 1:00 with a short combo
  window; Precision stays `empty` past the auto-reload delay and refills on
  manual reload; Endless shows count-up HUD, never ends past 120 s, phases
  cycle and the ramp factor decreases; Daily Challenge produces identical
  first spawns across two reloads and writes the daily record after a round
  end; Classic regression (2:00 countdown, auto-reload, `'classic'`
  highscore key).