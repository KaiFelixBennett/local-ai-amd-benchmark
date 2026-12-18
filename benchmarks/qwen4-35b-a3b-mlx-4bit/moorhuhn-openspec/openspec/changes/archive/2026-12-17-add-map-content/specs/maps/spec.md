# Delta spec: maps — map-exclusive content

## ADDED Requirements

### Requirement: Map-scoped content registry

Content definitions (targets, environment objects, events, chains) SHALL
carry an optional `maps` scope listing the `MapId`s they belong to. A
definition without a scope SHALL be available on every map. Pure helpers
SHALL filter each registry by the active map: `targetsForMap`,
`environmentsForMap`, `eventsForMap` and `chainsForMap` return the global
definitions plus the definitions scoped to the given map.

#### Scenario: Global content stays available everywhere

- **WHEN** the active map is any of the three maps
- **THEN** `targetsForMap` includes every definition without a `maps` scope
  (e.g. `moorflatterer`), and the same for environments, events and chains.

#### Scenario: Scoped content appears only on its map

- **WHEN** `targetsForMap('mondbruch')` is called
- **THEN** it includes `irlewicht` and excludes `schilfschleicher` and
  `klippentaucher`, which are scoped to other maps.

### Requirement: Exclusive target variants

Each map SHALL provide at least one target type that spawns only on that
map. The spawn director SHALL restrict its weighted pool to
`targetsForMap(activeMap)` so exclusive targets never appear elsewhere.

#### Scenario: Exclusive target spawns on its map

- **WHEN** a round runs on Nebelmoor and the spawner picks targets over a
  seeded sequence
- **THEN** `schilfschleicher` can be picked and `klippentaucher`/`irlewicht`
  are never picked.

#### Scenario: Exclusive target never spawns elsewhere

- **WHEN** a round runs on Sturmklippen
- **THEN** the spawned target ids never include `schilfschleicher` or
  `irlewicht`.

### Requirement: Exclusive interactive objects

Each map SHALL provide at least one interactive environment object that
exists only on that map. The environment system SHALL instantiate only the
objects of the active map and generate their procedural textures.

#### Scenario: Only the active map's objects exist

- **WHEN** the Play scene starts on Mondbruch
- **THEN** `lichtpflanze` is present in the environment system and
  `holzkasten`/`leuchtturm` are not, while global objects (e.g. `lantern`)
  are present.

### Requirement: Exclusive special events

Each map SHALL provide at least one dynamic event that is scheduled only on
that map. The event director SHALL pick announcements exclusively from
`eventsForMap(activeMap)`.

#### Scenario: Map event is announced on its map

- **WHEN** a round runs on Sturmklippen long enough for events to schedule
- **THEN** `sturmfront` is among the possible announcements and
  `nebelueberfall`/`geisterstunde` are not.

#### Scenario: Forced event still works for verification

- **WHEN** a dev helper forces a map-exclusive event on a round of that map
- **THEN** the event announces and applies its effects normally.

### Requirement: Secret chain reactions

Each map SHALL provide at least one chain reaction that is active only on
that map. Chains SHALL resolve only when their trigger object exists on the
active map and the chain's scope includes that map.

#### Scenario: Secret chain fires on its map

- **WHEN** the player hits `leuchtturm` on Sturmklippen
- **THEN** the `lighthouse-gale-startle` chain steps run (object re-activation,
  startle radius, hidden spawn of `klippentaucher`).

#### Scenario: Same trigger inert on other maps

- **WHEN** a chain's trigger object is hit on a map outside the chain's scope
- **THEN** no chain steps run for that chain.

### Requirement: Map content validation

A pure `validateMapContent()` SHALL report a violation when any map lacks an
exclusive target, environment object, event or chain, when a scoped
definition references unknown ids, or when a chain's trigger/activated
objects or an event's spawn effects are not available on the chain's/event's
scoped maps. The built-in registry SHALL validate clean.

#### Scenario: Built-in registry validates

- **WHEN** `validateMapContent()` runs against the shipped registries
- **THEN** it returns an empty list.

#### Scenario: Missing exclusivity is reported

- **WHEN** validation runs on a registry where Mondbruch has no exclusive
  event
- **THEN** the result contains a violation naming Mondbruch and the missing
  category.