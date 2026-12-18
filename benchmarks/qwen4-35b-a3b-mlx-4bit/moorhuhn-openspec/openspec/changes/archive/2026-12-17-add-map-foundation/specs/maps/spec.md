# Delta spec: maps

## ADDED Requirements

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