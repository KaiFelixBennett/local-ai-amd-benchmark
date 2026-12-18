# dynamic-events Specification

## Purpose

TBD - created by archiving change add-dynamic-events. Update Purpose after archive.

## Requirements

### Requirement: Data-driven event definitions

The system SHALL define at least six dynamic event types (fog, side wind,
thunderstorm, golden swarm, mass start, time rift) as data, each with an id,
a localized label key, a duration range, an announcement lead time and a list
of bounded effect descriptors.

#### Scenario: Six events defined

- **WHEN** the event definition registry is read
- **THEN** it contains at least six event types with unique ids and label keys

#### Scenario: Effect bounds validated

- **WHEN** every effect descriptor of every event is checked against the
  bounds validator
- **THEN** no descriptor reports a bounds error

### Requirement: Events are announced before they act

Every event activation SHALL be visibly announced with its label at least
2000 ms before its effects change gameplay.

#### Scenario: Announcement lead

- **WHEN** the director enters the announcing state for an event
- **THEN** the announcement is shown for at least 2000 ms before the event
  becomes active

#### Scenario: No unannounced activation

- **WHEN** an event becomes active
- **THEN** an announcement for that event preceded it

### Requirement: Deterministic event scheduling

The event director SHALL schedule events from a seeded RNG such that the same
seed and the same elapsed-time sequence produce the same schedule, at most one
event is active at a time, activations are at least 8000 ms apart, and no
event activates during the first 10000 ms of a round.

#### Scenario: Same seed, same schedule

- **WHEN** two directors are created with the same seed and fed identical
  elapsed-time updates
- **THEN** their announced and active event sequences are identical

#### Scenario: Calm entry and cooldown

- **WHEN** a round is simulated from 0 ms to its full duration
- **THEN** no event activates before 10000 ms and consecutive activations are
  at least 8000 ms apart

#### Scenario: No overlapping events

- **WHEN** events are simulated across a full round
- **THEN** at no point are two events active simultaneously

### Requirement: Event effects change gameplay within bounds

While an event is active the system SHALL apply its effects within their
declared bounds — fog overlay alpha, horizontal wind drift on flying targets,
thunderstorm speed boost and lightning flashes, golden-swarm spawn, mass-start
burst spawn, time-rift slow motion — and SHALL remove all of them when the
event ends.

#### Scenario: Fog overlay lifecycle

- **WHEN** the fog event activates and later ends
- **THEN** the fog overlay is visible while active and fully hidden afterwards

#### Scenario: Wind drift bounded

- **WHEN** the side-wind event is active
- **THEN** flying targets drift horizontally by at most 120 px/s

#### Scenario: Golden swarm spawn

- **WHEN** the golden-swarm event activates
- **THEN** a group of goldschnabel targets spawns

#### Scenario: Effects removed on end

- **WHEN** any event ends
- **THEN** its overlay, drift, speed boost and slow motion are reset to
  their neutral values
