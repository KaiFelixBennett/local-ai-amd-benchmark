# Tasks: add-targets-spawning

## 1. Core logic (test-first)

- [x] 1.1 Implement `src/core/rng/seeded-rng.ts` (mulberry32 + helpers) with determinism/divergence/distribution tests
- [x] 1.2 Implement `src/core/targets/definitions.ts` with all 10 types and validation tests (fields present and sane)
- [x] 1.3 Implement `src/core/targets/flight-path.ts` (line, bezier, sine, spiral, dive, zigzag, hover; depth tracks; formation offsets) with bounds/continuity/shape tests
- [x] 1.4 Implement `src/core/targets/spawn-director.ts` (phases, weather gating, rarity, formations) with determinism and phase-density tests

## 2. Phaser integration

- [x] 2.1 Add procedural per-type textures in `src/game/targets/target-textures.ts`, generated from BootScene; verify distinct silhouettes in browser
- [x] 2.2 Implement `TargetEntity` (path following, flap animation, depth scale, armor stages, fog cycle, humor reactions, escape) and `TargetSpawner` (director consumption, formation spawn, recycling)
- [x] 2.3 Wire spawner into PlayScene; verify in browser that targets fly, formations appear, depth scales visibly, armor breaks on hits, fog target fades

## 3. Workflow follow-up

- [x] 3.1 Run lint, typecheck, tests, build; all green
- [x] 3.2 Archive the change