# Tasks: add-environment-chains

## 1. Core modules

- [x] 1.1 `src/core/environment/environment-definitions.ts` with the ten
  object types, anchors, hit radii, base scores and humor ids.
- [x] 1.2 `src/core/environment/effects.ts` with the five effect kinds and
  `effectBoundsError`.
- [x] 1.3 `src/core/environment/chain-registry.ts` with the six chains,
  `chainsFor` and `validateChainRegistry`.
- [x] 1.4 Vitest suites: definitions sanity, effect bounds (valid + rejected),
  registry validation, chain lookup, ≥5 chains.

## 2. Phaser layer

- [x] 2.1 `environment-textures.ts`: procedural textures for all ten types.
- [x] 2.2 `EnvironmentObject.ts`: placement, idle animation, hit reaction.
- [x] 2.3 `EnvironmentSystem.ts`: shot resolution, score award, chain
  scheduling, effect dispatch, dispose.

## 3. Wiring

- [x] 3.1 `RoundController.addBonusMs`, `HitSystem.setEventMultiplier`
  (+ public `spawnPopup`), `TargetSpawner.spawnSpecific`/`startleNear`.
- [x] 3.2 `PlayScene`: create EnvironmentSystem with effect callbacks,
  time-slow factor in `update`, dispose in cleanup.

## 4. Verification

- [x] 4.1 `npm run lint`, `npm run test`, `npm run build` all green.
- [x] 4.2 Browser check via `__mmo`: clicking bucket spawns the golden swarm,
  mushroom slows entity movement, water adds bonus time, windmill sets the
  event multiplier, cans startle nearby targets; score popups appear.