# Design: targets and spawning

## Core / game split

Pure logic (Vitest-testable, no Phaser) lives in `src/core`:

- `rng/seeded-rng.ts` — `createRng(seed)` returns an `Rng` with `next()`,
  `range(a, b)`, `int(a, b)`, `pick(list)`, `chance(p)`, `fork()` (child stream
  for formations). Mulberry32: fast, deterministic, adequate quality.
- `targets/definitions.ts` — `TargetDefinition` data + `TARGET_DEFINITIONS`
  record keyed by `TargetTypeId` (10 entries) + `TARGET_IDS` array. Runtime
  systems read parameters only from here (no hardcoded per-type values).
- `targets/flight-path.ts` — `buildPath(kind, rng, bounds, opts)` returns
  `Path { sample(progress): { x, y } }` with `progress ∈ [0, 1]` mapped to
  travel time. Kinds: `line`, `bezier`, `sine`, `spiral`, `dive`, `zigzag`,
  `hover`. Entry edge chosen per kind from all four edges; exit opposite or
  same edge for spirals/hovers that leave sideways. `buildDepthTrack(rng,
  def)` returns `z(progress) ∈ [def.depth.min, def.depth.max]` (scale factor).
  `formationOffsets(rng, size)` returns lateral offsets sharing one path.
- `targets/spawn-director.ts` — `SpawnDirector` with `setPhase(phase)`,
  `setWeatherActive(bool)`, `update(dtMs, onSpawn)`. Emits
  `SpawnDecision { definitionId, pathKind, entryEdge, depth, formationSize,
  offsets }`. Interval per phase from a bounded table; weights/rarity from
  definitions; Sturmvogel only when weather active; Goldschnabel low weight.

Phaser side (`src/game/targets`):

- `target-textures.ts` — draws each type with `Phaser.GameObjects.Graphics`
  into its own texture key `target-<id>`: distinct body/wing/silhouette shapes
  and palettes from the definition (round vs slim vs curled-tail vs bulky vs
  sparkling-beak vs wispy vs lookalike vs small-flock vs broad-wing vs
  sharp-wing). Called from `BootScene.create()`.
- `TargetEntity.ts` — container with body image + wing image; `update(dt)`
  advances progress by `speed * depthFactor`, samples path + depth track,
  applies scale = depth, rotation from path tangent, wing flap = sine of time;
  armor plates (Panzerpelz) are child images removed stepwise by
  `registerHit()`; fog alpha cycle for Nebelflüsterer; `registerHit()` returns
  `{ destroyed, armorStage }` and triggers the definition's humor reaction
  (feather burst particles, spin, sparkle, honk wobble, …); `startEscape()`
  switches to a flee vector away from the current heading. Emits scene events
  `target:hit` / `target:destroyed` with definition id and hit info so slice 6
  can attach scoring without touching movement.
- `TargetSpawner.ts` — owns the `SpawnDirector`, creates entities from
  decisions (formation = N entities sharing path seed + offsets), updates and
  recycles entities that finish their path or escape off-screen.

## Decisions

- **Progress-based paths, not velocity integration**: keeps paths bounded and
  testable; escape/depth modify progress rate and add an offset vector.
- **One texture per type**: silhouettes stay distinct and cheap; animation via
  transforms (flap, spin, scale), not per-frame redraws.
- **Director is synchronous and tick-driven**: deterministic replay requires
  that all randomness comes from the injected `Rng`, never `Math.random`.
- **Weather gating now, events in slice 10**: `setWeatherActive` is the hook;
  Sturmvogel stays dormant until then.

## Alternatives considered

- **Physics-based flight (arcade bodies)**: less reproducible, harder to test
  deterministically; rejected.
- **Sprite sheets**: forbidden by the no-runtime-assets constraint; procedural
  textures instead.