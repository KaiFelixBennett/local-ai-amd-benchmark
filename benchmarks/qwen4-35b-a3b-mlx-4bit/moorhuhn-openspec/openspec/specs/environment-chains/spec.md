# environment-chains Specification

## Purpose

TBD - created by archiving change add-environment-chains. Update Purpose after archive.

## Requirements

### Requirement: Shootable environment objects

The Play scene SHALL place data-driven environment objects (at least ten
types: windmill, lantern, cans, bell, scarecrow, mushroom, water, bucket,
weathervane, bottle) with procedural textures and idle animations. Shots
resolved against an object hitbox SHALL award the object's base score and
trigger its reaction.

#### Scenario: Object hit awards points

- **WHEN** a shot is resolved inside an environment object's hitbox
- **THEN** the object flashes, plays its reaction and the score is added with
  a popup

#### Scenario: Missed object does not trigger

- **WHEN** a shot misses every object hitbox
- **THEN** no object reaction and no chain step start

### Requirement: Chain reactions

The environment SHALL define at least five chain reactions as ordered step
lists (trigger object → delayed object activations and effects). Triggering a
chain SHALL execute its steps on the scene timer in order.

#### Scenario: Bucket-bell-swarm chain

- **WHEN** the bucket object is hit
- **THEN** the bucket falls, the bell rings and a rare golden swarm spawns

#### Scenario: Mushroom spore chain slows time

- **WHEN** the mushroom object is hit
- **THEN** a spore cloud plays and entity movement is slowed for a bounded
  duration

#### Scenario: Unknown trigger starts nothing

- **WHEN** a chain is requested for an object without a chain definition
- **THEN** no steps are scheduled

### Requirement: Environment effects

Environment chains SHALL be able to apply four bounded effect kinds: time slow
(factor and duration), bonus time (seconds added to the round), score
multiplier (factor and duration with expiry), hidden spawn (one specific
target type) and startle (nearby targets flee).

#### Scenario: Bonus time extends the round

- **WHEN** a bonus-time effect fires
- **THEN** the round's remaining time grows by the effect's seconds

#### Scenario: Multiplier expires

- **WHEN** a multiplier effect's duration elapses
- **THEN** shot scoring returns to the neutral multiplier

#### Scenario: Startle scares nearby targets

- **WHEN** a startle effect fires
- **THEN** live targets within the effect radius begin escaping

### Requirement: Chain registry is well-formed

Every chain definition SHALL reference existing environment object types and
existing effect kinds, with non-negative, non-decreasing step delays.

#### Scenario: Validation catches broken chains

- **WHEN** the registry validation runs over all chain definitions
- **THEN** it reports zero errors for the shipped chains
