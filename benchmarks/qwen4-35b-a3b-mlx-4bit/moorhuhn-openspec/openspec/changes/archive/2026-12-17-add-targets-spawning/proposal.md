# Add data-driven targets and spawning

## Why

The game currently has a playable shell (scene, input, save, weapon) but no
targets to shoot. `prompt.md` requires at least 10 distinct target types, a
data-driven flight-path and spawn system with seeded randomness, and a spawn
director that follows the round's dramaturgy. This is the first gameplay
subsystem after the weapon.

## What changes

- `src/core/rng/seeded-rng.ts`: deterministic seeded RNG (mulberry32-style)
  with helpers (`next`, `range`, `int`, `pick`, `chance`); all gameplay
  randomness must flow through it so daily seeds stay reproducible.
- `src/core/targets/definitions.ts`: the 10 target types (Moorflatterer,
  Schnellfeder, Korkenzieher, Panzerpelz, Goldschnabel, Nebelflüsterer,
  Täuscher, Schwarmvögel, Kurvensegler, Sturmvogel) as pure data: base score,
  hitbox, hit count, speed/depth ranges, allowed path kinds, spawn rules
  (weight, rarity, formation size, phase gating, weather gating), humor
  reaction id, sound id, palette, size.
- `src/core/targets/flight-path.ts`: parametric path builders (line, bezier,
  sine, spiral, dive, zigzag, hover-stop) plus formation offsets and depth
  tracks; entry/exit at all screen edges; samples stay in bounds.
- `src/core/targets/spawn-director.ts`: phase-based director (intro, buildup,
  event, recovery, finale) emitting deterministic spawn decisions; respects
  rarity, formation sizes, phase and weather gating.
- `src/game/targets/target-textures.ts`: procedural per-type textures with
  distinct silhouettes, generated in BootScene.
- `src/game/targets/TargetEntity.ts`: Phaser entity — follows a path, wing-flap
  animation, depth scaling, armor stages that break visibly (Panzerpelz), fog
  occlusion cycle (Nebelflüsterer), humor reaction on hit/death, escape
  movement when triggered.
- `src/game/targets/TargetSpawner.ts`: consumes director decisions, creates and
  updates entities, recycles them off-screen.

## Impact

- New capability spec: `targets-spawning`.
- Affected code: new `src/core/rng`, `src/core/targets`, `src/game/targets`;
  `BootScene` (textures), `PlayScene` (spawner wiring).
- No save/schema changes; no scoring yet (slice 6 consumes hit events).