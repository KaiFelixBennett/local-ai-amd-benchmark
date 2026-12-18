# Tasks: add-map-content

## 1. Core registries and content

- [x] 1.1 Add optional `maps?: readonly MapId[]` scope to `TargetDefinition`,
  `EnvironmentDefinition`, `EventDefinition` and `ChainDefinition`.
- [x] 1.2 Add the exclusive content from design §2: targets
  `schilfschleicher`/`klippentaucher`/`irlewicht`, objects
  `holzkasten`/`leuchtturm`/`lichtpflanze`, events `nebelueberfall`/
  `sturmfront`/`geisterstunde`, chains `crate-spore-cache`/
  `lighthouse-gale-startle`/`glowplant-wisp-ritual`.
- [x] 1.3 Create `src/core/maps/map-content.ts` with `targetsForMap`,
  `environmentsForMap`, `eventsForMap`, `chainsForMap`, `chainAvailable`
  and `validateMapContent` (design §3).
- [x] 1.4 Add unit tests: per-map filtering (global + exclusive), exclusivity
  validation on the built-in registry, and violations for a registry missing
  an exclusive category or referencing unavailable objects.

## 2. Phaser systems

- [x] 2.1 `SpawnDirector`/`TargetSpawner`: optional active map filters the
  weighted spawn pool through `targetsForMap`.
- [x] 2.2 `EnvironmentSystem`: optional active map restricts instantiated
  objects to `environmentsForMap` and chain resolution to `chainAvailable`.
- [x] 2.3 `EventDirector`/`EventSystem`: optional active map restricts
  scheduled events to `eventsForMap`; forced ids bypass the filter.
- [x] 2.4 `environment-textures.ts`: procedural textures for `holzkasten`,
  `leuchtturm`, `lichtpflanze`.

## 3. Integration

- [x] 3.1 `PlayScene` passes the active map id to `TargetSpawner`,
  `EnvironmentSystem` and `EventSystem`.
- [x] 3.2 Add `event.nebelueberfall`, `event.sturmfront`,
  `event.geisterstunde` keys to both DE and EN dictionaries.

## 4. Verification

- [x] 4.1 `npm run typecheck`, `npm run lint`, `npm run test`,
  `npm run build` all pass.
- [x] 4.2 Browser check: each map spawns only its exclusive targets over a
  seeded sequence; only the active map's exclusive object exists; a forced
  map event announces; a secret chain fires on its map and stays inert on
  another; no console errors.