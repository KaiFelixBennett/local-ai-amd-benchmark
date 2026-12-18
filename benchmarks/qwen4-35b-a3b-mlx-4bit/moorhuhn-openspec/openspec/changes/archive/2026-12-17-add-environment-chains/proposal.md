# Proposal: add-environment-chains

## Why

`prompt.md` ("Interaktive Umgebung") requires the map to be more than
background: numerous clickable/shootable environment objects (windmill,
lanterns, cans, bell, scarecrow, mushrooms, water, buckets, …) that can give
points, trigger chain reactions, reveal hidden targets, slow time, grant bonus
time, start multipliers and scare animals. At least five **real** chain
reactions are required. Today the Play scene contains only flying targets; the
environment is a static backdrop.

## What changes

- New pure core modules under `src/core/environment/`:
  - `environment-definitions.ts`: data-driven object types (10 types) with
    hit radius, base score and humor reaction id.
  - `effects.ts`: effect kinds (timeSlow, bonusTime, multiplier, hiddenSpawn,
    startle) with typed payloads.
  - `chain-registry.ts`: chain definitions (trigger object → ordered steps of
    object activations and effects), `chainsFor(trigger)`, and a validation
    helper guaranteeing every chain is well-formed.
- New Phaser layer `src/game/environment/`:
  - `EnvironmentObject.ts`: procedural texture per type, idle animation, hit
    flash and humor reaction.
  - `EnvironmentSystem.ts`: places objects per map layout, resolves shots
    against object hitboxes, awards points, and walks chain steps on a scene
    timer, applying effects through injected callbacks.
- Effect wiring in existing systems:
  - `RoundController.addBonusMs(ms)` for bonus time.
  - `HitSystem.setEventMultiplier(x, ms)` with expiry for multipliers.
  - `TargetSpawner.spawnSpecific(id)` and `startleNear(x, y, radius)`.
  - `PlayScene` time-slow factor applied to entity/spawner delta.
- Six chain reactions (≥5 required): bucket→bell→rare swarm,
  lantern→scarecrow→hidden cache, cans rattle→startle, mushroom→spores→time
  slow, water→splash→bonus time, windmill→gust→multiplier.

## Scope

One subsystem: the interactive environment layer and its chain/effect wiring.
No new target types, no map art beyond procedural environment props, no UI.

## Impact

- Affected code: `src/core/environment/` (new), `src/game/environment/` (new),
  `src/game/round/RoundController.ts`, `src/game/scoring/HitSystem.ts`,
  `src/game/targets/TargetSpawner.ts`, `src/game/scenes/PlayScene.ts`.
- Affected specs: new capability `environment-chains`.
- Tests: new Vitest suites for definitions, effects and chain registry.