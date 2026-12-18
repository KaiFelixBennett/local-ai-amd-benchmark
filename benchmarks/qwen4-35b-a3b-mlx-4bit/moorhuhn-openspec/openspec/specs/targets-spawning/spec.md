# targets-spawning Specification

## Purpose

TBD - created by archiving change add-targets-spawning. Update Purpose after archive.

## Requirements

### Requirement: Data-driven target definitions
The game SHALL define at least the ten target types Moorflatterer,
Schnellfeder, Korkenzieher, Panzerpelz, Goldschnabel, Nebelflüsterer,
Täuscher, Schwarmvögel, Kurvensegler and Sturmvogel as data records carrying
base score, hitbox, hit count, speed range, depth range, allowed path kinds,
spawn rules (weight, rarity, formation size, phase gating, weather gating),
humor reaction, sound id, palette and size. Runtime systems SHALL read target
parameters only from these definitions.

#### Scenario: All types defined
- **WHEN** the definitions are loaded
- **THEN** exactly the ten required types exist, each with valid positive
  scores, hitboxes, speeds and at least one path kind and humor reaction

#### Scenario: Runtime reads data only
- **WHEN** a target spawns or moves
- **THEN** its parameters come from its definition record, not from hardcoded
  per-type values in movement or spawn code

### Requirement: Seeded deterministic randomness
All spawn and flight randomness SHALL be drawn from a seeded random number
generator. The same seed with the same inputs SHALL produce an identical
sequence of spawn decisions and paths; different seeds SHALL differ.

#### Scenario: Reproducible sequence
- **WHEN** two directors run with the same seed and phase timeline
- **THEN** they emit identical spawn decisions

#### Scenario: Different seeds diverge
- **WHEN** two directors run with different seeds
- **THEN** their spawn sequences differ

### Requirement: Flight path system
Targets SHALL move along parametric flight paths supporting straight lines,
bezier curves, sine/wave motion, spirals, dive flights, abrupt direction
changes, short hover stops, formation flight with shared paths and offsets,
foreground/background depth changes, and entry and exit at all screen edges.

#### Scenario: Paths stay in bounds
- **WHEN** any path kind is sampled across its full progress
- **THEN** all sample points lie inside the game bounds (with a small margin)

#### Scenario: Kinds are distinguishable
- **WHEN** a sine path and a spiral path are sampled
- **THEN** their trajectories differ measurably (oscillation vs growing radius)

#### Scenario: Depth changes scale
- **WHEN** a target's depth track moves from far to near
- **THEN** its rendered scale changes proportionally and its speed factor follows

### Requirement: Phase-based spawn director
The spawn director SHALL emit spawn decisions per round phase (intro, buildup,
event, recovery, finale) with bounded spawn intervals, SHALL respect target
rarity and formation sizes, SHALL gate weather-dependent targets (Sturmvogel)
on an active weather flag, and SHALL be deterministic for a given seed.

#### Scenario: Phase changes density
- **WHEN** the director moves from intro to finale
- **THEN** spawn intervals shrink and more target types become eligible

#### Scenario: Weather gating
- **WHEN** weather is not active
- **THEN** Sturmvogel is never spawned; when active it becomes eligible

#### Scenario: Rare bonus target
- **WHEN** many spawn decisions are generated
- **THEN** Goldschnabel appears far less often than common targets

### Requirement: Target entity behavior
Target entities SHALL animate wing flaps, scale with depth, show armor stages
that break visibly stepwise (Panzerpelz), cycle fog occlusion (Nebelflüsterer),
play their humor reaction when hit or destroyed, and flee when an escape is
triggered.

#### Scenario: Armor breaks stepwise
- **WHEN** Panzerpelz is hit repeatedly
- **THEN** armor plates disappear one stage at a time and the entity is
  destroyed only after its final hit

#### Scenario: Escape movement
- **WHEN** an escape is triggered on a flying entity
- **THEN** it leaves its path along a flee vector and exits off-screen

### Requirement: Logic helpers are unit tested
Seeded RNG, flight paths, target definitions and the spawn director SHALL be
implemented as pure logic with Vitest coverage.

#### Scenario: Run tests
- **WHEN** `npm run test` runs
- **THEN** the new helper tests pass
