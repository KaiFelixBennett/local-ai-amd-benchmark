# Proposal: add-map-content

## Why

`prompt.md` (Schauplätze) requires every map to have, beyond the shared
backdrop delivered by `add-map-foundation`:

- exclusive target variants (exklusive Zielvarianten)
- exclusive interactive objects (exklusive interaktive Objekte)
- at least one own special event (mindestens ein eigenes Spezialereignis)
- at least one secret chain reaction (mindestens eine geheime Kettenreaktion)

Today all content is global: the ten target types, ten environment objects,
six events and six chains appear identically on every map, so the three
maps differ only visually. This change makes content map-scoped and adds one
exclusive set per map.

## What changes

- **Core (`src/core/`)**: optional `maps?: readonly MapId[]` scope on
  `TargetDefinition`, `EnvironmentDefinition`, `EventDefinition` and
  `ChainDefinition`; new pure helpers in `src/core/maps/map-content.ts`
  (`targetsForMap`, `environmentsForMap`, `eventsForMap`, `chainsForMap`,
  `validateMapContent`); new exclusive content: targets `schilfschleicher`
  (Nebelmoor), `klippentaucher` (Sturmklippen), `irlewicht` (Mondbruch);
  objects `holzkasten`, `leuchtturm`, `lichtpflanze`; events `nebelueberfall`,
  `sturmfront`, `geisterstunde`; secret chains `crate-spore-cache`,
  `lighthouse-gale-startle`, `glowplant-wisp-ritual`.
- **Spawn pool**: `SpawnDirector`/`TargetSpawner` accept the active map and
  filter the target pool through `targetsForMap`.
- **Environment**: `EnvironmentSystem` instantiates only the active map's
  objects and resolves chains through the map-filtered registry; new
  procedural textures for the three new objects.
- **Events**: `EventDirector`/`EventSystem` schedule only events available on
  the active map.
- **Integration**: `PlayScene` passes the active map id to spawner,
  environment and event systems; i18n gains `event.*` keys for the three new
  events in DE/EN.

## Out of scope

- Map ambience sounds (audio slice, `add-audio`).
- Map unlocks/progression gating (progression slice, `add-progression`);
  all three maps remain selectable.
- Map select UI (menus slice, `add-menus-ui`).

## Impact

- Main spec `maps` gains five requirements (map-scoped registry, exclusive
  targets/objects/events/chains, content validation).
- Existing global content is untouched: definitions without `maps` stay
  available everywhere, so all previous scenarios keep holding.
- Determinism is preserved: map filtering happens before weighted picks, so
  a given seed + map still yields the same schedule.