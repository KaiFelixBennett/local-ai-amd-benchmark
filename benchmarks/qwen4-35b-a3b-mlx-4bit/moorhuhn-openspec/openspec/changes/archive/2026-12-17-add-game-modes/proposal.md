# Proposal: add-game-modes

## Why

`prompt.md` requires six game modes (Classic Hunt, Blitz, Precision, Endless,
Daily Challenge, Zen Hunt) with clearly different rules: round length, spawn
rate, combo behaviour, ammo rules, penalty severity, and a reproducible daily
seed with a local daily record. Today the round is hard-wired to the Classic
rules: `RoundController` uses the fixed 120 s schedule, the weapon always
auto-reloads, the combo window is fixed at 4 s, the spawner has no mode-driven
rate scale, highscores are stored under a hard-coded `'classic'` key, and the
`daily` record slot in the save schema is never written. Without a mode seam,
every future feature (menus, progression, README) would have to special-case
round rules ad hoc.

## What changes

- New pure core module `src/core/modes/`:
  - `game-modes.ts`: six data-driven `GameModeDefinition`s (id, label key,
    duration or `null` for endless, spawn-interval scale, combo window/step,
    perfect-score scale, auto-reload flag, miss-penalty flag, endless/daily
    flags) plus bounds validation.
  - `daily-seed.ts`: local-date key (`YYYY-MM-DD`) and a deterministic
    FNV-1a-derived uint32 seed so the Daily Challenge reproduces identical
    spawns for the same calendar day.
- Core tuning seams (small, backward-compatible options):
  - `WeaponController` gains `autoReload: false` (Precision: manual reload
    only).
  - `ComboTracker` gains `missResetsCombo: false` (Zen: reduced penalties).
  - `round-timeline` phase/remaining helpers generalized so Endless can cycle
    phases and run without a fixed duration.
- Phaser layer:
  - `RoundController` accepts `durationMs: number | null` + endless flag:
    countdown HUD for timed modes, count-up HUD and cycling phases plus a
    bounded pressure ramp getter for Endless, no round end for Endless.
  - `PlayScene` folds the mode's spawn-interval scale and the Endless ramp
    into the difficulty modifiers before pushing them to the spawner (the
    director's existing `spawnIntervalScale` modifier carries them).
  - `HitSystem` applies the mode's perfect-score scale and combo options.
- `PlayScene` reads `{ mode }` from scene init data (default `classic`),
  derives all subsystem seeds from the mode (daily seed for Daily Challenge),
  wires every modifier, stores highscores per mode id, and writes the daily
  record on round end. `ResultsScene` carries the mode through the restart.
- DE/EN labels for the six modes.

## Out of scope

- Mode/map select UI (slice 16 `add-menus-ui`); modes are selected via scene
  data and the dev hook in this slice.
- Zen "calm music" and mode ambience (slice 15 `add-audio` hooks only).
- Mode unlocks/progression (slice 14 `add-progression`).
- Map-exclusive mode variants (slice 13 `add-maps`).

## Impact

- Affected code: new `src/core/modes/`, `weapon-controller.ts`,
  `combo.ts`, `round-timeline.ts`, `RoundController.ts`, `HitSystem.ts`,
  `PlayScene.ts`, `ResultsScene.ts`, `dictionaries.ts`.
- Affected specs: new capability `game-modes`; minor additions to `weapon`
  (manual-reload-only option) and `hit-scoring-combo` (combo options).
- Risk: low — all changes are additive options with Classic-identical
  defaults; Classic behaviour is regression-verified in the browser.