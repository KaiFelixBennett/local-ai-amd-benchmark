# Proposal: add-hit-scoring-combo

## Why

Targets fly and can be hit at the entity level (`TargetEntity.registerHit`), but
nothing yet decides *whether* a shot connects, *what* it is worth, or gives the
player feedback. `prompt.md` ("Treffer- und Punktesystem") requires hit
detection with per-target hitboxes, Perfect Hits, a multi-factor score, a combo
counter with a slowly decaying window, streak/multikill/swarm/longshot bonuses
and visible score breakdowns.

## What changes

- New pure core modules under `src/core/scoring/`:
  - `hit-detection.ts` — circular hitbox pick (nearest target containing the
    aim point), precision ratio, Perfect-Hit inner region.
  - `combo.ts` — `ComboTracker`: combo counter, multiplier tiers, decaying
    window, perfect-streak and no-miss-streak bookkeeping.
  - `kill-tracker.ts` — multikill and swarm-bonus detection from recent kills.
  - `score.ts` — `computeShotScore`: deterministic multi-factor score
    (base, speed, depth, size, precision, combo multiplier, bonuses,
    remaining-time factor, event multiplier).
- New game system `src/game/scoring/HitSystem.ts`: listens for fired shots,
  resolves hits against live targets, applies armor hits, triggers miss
  consequences (combo reset, nearby targets flee), spawns score popups with
  breakdowns and renders the running score + combo HUD.
- New DE/EN dictionary keys for score/combo/perfect/bonus labels.

## Out of scope

- Round timer and end-of-round results (slice 7) — the scoring input already
  carries a `timeFactor`, supplied as 1 until a round exists.
- Event multipliers from dynamic events (slice 10) and trickshot bonuses from
  environment chains (slice 9) — `ScoreInput` carries both fields, unused.
- Full HUD layout (slice 7); this change adds only score + combo readouts.

## Impact

- Affected specs: new capability `hit-scoring-combo`.
- Affected code: `src/core/scoring/*` (new), `src/game/scoring/HitSystem.ts`
  (new), `src/game/scenes/PlayScene.ts` (wire HitSystem), `src/game/targets/
  TargetEntity.ts` (expose hit radius), `src/core/i18n/dictionaries.ts`.