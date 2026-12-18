# Proposal: add-round-results

## Why

Rounds currently run forever: no timer, no end state, no results, no rank and
no highscores. `prompt.md` requires a ~120 s round with increasingly hectic
dramaturgic phases, a HUD showing remaining time, and an end-of-round results
screen with total score, hits, misses, shots fired, accuracy, perfect hits,
best combo, most valuable hit, reaction time, hit target types, event bonuses,
personal record, a D–SSS rank and a comparison with the previous best.

## What changes

- New pure core modules under `src/core/round/`:
  - `round-timeline.ts` — 120 s duration, phase schedule mapped onto the
    existing spawn phases (intro/buildup/event/recovery/finale), remaining
    fraction for the score time factor.
  - `round-stats.ts` — `RoundStats`: shots, hits, misses, perfects, max combo,
    best hit, reaction-time samples, per-type hit counts, accuracy.
  - `rank.ts` — D–SSS rank from score thresholds.
- `RoundController` (game): advances the round, drives `TargetSpawner.setPhase`,
  renders the HUD time readout, ends the round and hands stats to the results
  screen.
- `HitSystem` feeds `RoundStats` (shot/hit/miss/perfect/reaction) and uses the
  remaining-time factor for scores; `TargetEntity` records its spawn time.
- New `ResultsScene`: animated breakdown, rank letter, personal-best
  comparison, new-record flag, feather burst on S+ ranks, restart action.
- Highscore entry (mode `classic`) and lifetime stats persisted through the
  existing save storage; schema already provides `Highscores` and `Stats`.

## Out of scope

- Event bonuses in the results list (slice 10) — rendered as zero/none.
- Mode and map selection (slice 11/12) — rounds always run `classic` on the
  current scene.
- Menus and navigation (slice 15) — results offers restart only.
- Full confetti polish (slice 16) — a simple feather burst on S+ is included.

## Impact

- Affected specs: new capability `round-results`.
- Affected code: `src/core/round/*` (new), `src/game/scenes/ResultsScene.ts`
  (new), `src/game/scenes/PlayScene.ts`, `src/game/scenes/SceneKey.ts`,
  `src/game/scoring/HitSystem.ts`, `src/game/targets/TargetEntity.ts`,
  `src/core/i18n/dictionaries.ts`.