# maps Specification

## Purpose

TBD - created by archiving change add-map-foundation. Update Purpose after archive.

## Requirements

### Requirement: Map registry

The system SHALL provide a data-driven registry of exactly three maps —
`nebelmoor`, `sturmklippen` and `mondbruch` — each defined by an id, a
localization label key, a color palette, a parallax layer specification, a
weather specification and a foreground element specification. The registry
SHALL expose lookup by id and a validation function that rejects unknown
ids, duplicate ids, palettes missing required color slots, and layer or
foreground specs with non-positive counts.

#### Scenario: Registry lookup

- **WHEN** the registry is queried for `sturmklippen`
- **THEN** it returns the Sturmklippen definition with its palette, parallax
  layers, weather and foreground specs
- **AND** querying an unknown id returns nothing

#### Scenario: Validation rejects malformed definitions

- **WHEN** a map definition lacks a palette color slot or declares zero
  parallax layers
- **THEN** validation reports it as invalid with a message naming the map

### Requirement: Distinct color schemes

Each map SHALL render its own color scheme: the sky/backdrop colors, layer
tints and ambient light colors come from the map palette, and no two maps
SHALL share the same palette.

#### Scenario: Nebelmoor warm evening light

- **WHEN** the Nebelmoor map renders
- **THEN** its backdrop and layers use the warm evening palette defined for
  Nebelmoor

#### Scenario: Mondbruch night palette

- **WHEN** the Mondbruch map renders
- **THEN** its backdrop and layers use the dark night palette with a moon
  glow color, distinct from Nebelmoor and Sturmklippen

### Requirement: Parallax layers

Each map SHALL render at least three parallax layers behind gameplay. Layers
SHALL shift horizontally (and vertically where specified) at different rates
proportional to their layer factor when the pointer moves, with nearer
layers moving more than distant ones. All parallax content SHALL stay behind
targets and HUD.

#### Scenario: Layers move at different rates

- **WHEN** the pointer moves from the left edge to the right edge of the
  play field
- **THEN** every parallax layer offsets by `factor × pointer delta`
- **AND** a layer with a larger factor offsets more than one with a smaller
  factor

#### Scenario: Parallax stays behind gameplay

- **WHEN** targets and HUD elements render
- **THEN** all parallax layers have a lower depth than targets

### Requirement: Animated vegetation

Each map SHALL include vegetation elements that animate continuously (sway
or drift) independent of pointer input.

#### Scenario: Vegetation sways

- **WHEN** the map renders and time advances
- **THEN** its vegetation elements change rotation or offset over time
  without any pointer movement

### Requirement: Per-map weather

Each map SHALL run its own weather effect as animated visuals: Nebelmoor
drifting fog banks, Sturmklippen rain streaks with gusting wind lines,
Mondbruch fireflies and moon glow. Weather visuals SHALL update every frame
and SHALL be removed when the scene shuts down.

#### Scenario: Sturmklippen rain

- **WHEN** the Sturmklippen map is active
- **THEN** rain streak particles move downward with a horizontal wind
  component each frame

#### Scenario: Weather disposed on shutdown

- **WHEN** the play scene shuts down
- **THEN** all weather objects are destroyed and no updates continue

### Requirement: Foreground occlusion

Each map SHALL render foreground elements (for example reed clumps, cliff
edges, glowing plants) at a depth above targets, so targets flying through
those regions are partially hidden behind the foreground.

#### Scenario: Target hidden behind foreground

- **WHEN** a target's position overlaps a foreground element region
- **THEN** the foreground element renders above the target

#### Scenario: Foreground below HUD

- **WHEN** foreground elements and HUD/crosshair render
- **THEN** foreground depth is lower than crosshair and HUD depth

### Requirement: Map selection

The play scene SHALL accept a `map` id via scene data, defaulting to
`nebelmoor`, and SHALL fall back to the default for unknown ids. The results
scene SHALL carry the active map id into the next round's scene data so a
restart chain stays on one map.

#### Scenario: Default map

- **WHEN** the play scene starts without map data
- **THEN** it renders the Nebelmoor map

#### Scenario: Restart keeps the map

- **WHEN** a Sturmklippen round ends and the player restarts from results
- **THEN** the next round renders Sturmklippen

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
