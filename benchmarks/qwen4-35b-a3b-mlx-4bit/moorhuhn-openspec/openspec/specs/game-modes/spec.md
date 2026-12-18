# game-modes Specification

## Purpose

TBD - created by archiving change add-game-modes. Update Purpose after archive.

## Requirements

### Requirement: Six distinct game modes

The system SHALL provide exactly six game modes — Classic Hunt, Blitz,
Precision, Endless, Daily Challenge and Zen Hunt — as data-driven
definitions with bounded rule modifiers (round duration or endless flag,
spawn-interval scale, combo window, combo step, perfect-score scale,
auto-reload flag, miss-penalty flag). Classic Hunt SHALL keep the current
balanced 120 s round as the default mode.

#### Scenario: Mode registry

- **WHEN** the mode registry is inspected
- **THEN** it contains exactly the ids `classic`, `blitz`, `precision`,
  `endless`, `daily` and `zen`, each with a localized label key and bounded
  modifiers (durations positive or null, scales within (0, 2], combo window
  at least 500 ms)
- **AND** the Classic definition uses a 120000 ms duration with neutral
  scales (interval 1, combo window 4000 ms, combo step 4, auto-reload on,
  miss resets combo)

### Requirement: Blitz rules

Blitz SHALL run a 60 s round with a higher spawn rate (interval scale below
1), a very short combo window (at most 2000 ms) and a faster-rising combo
multiplier (fewer combo hits per multiplier step than Classic).

#### Scenario: Blitz modifiers

- **WHEN** the Blitz definition is inspected
- **THEN** its duration is 60000 ms, its spawn-interval scale is below 1,
  its combo window is at most 2000 ms and its combo step is smaller than
  Classic's

### Requirement: Precision rules

Precision SHALL disable automatic reloads (the empty magazine stays empty
until the player reloads manually) and SHALL emphasize accuracy and perfect
hits through a perfect-score scale above 1.

#### Scenario: Manual reload only

- **WHEN** a Precision round fires all magazine shots and the auto-reload
  delay elapses
- **THEN** the weapon state remains `empty`
- **AND** a manual reload refills the magazine to full

#### Scenario: Perfect emphasis

- **WHEN** the Precision definition is inspected
- **THEN** its perfect-score scale is greater than 1

### Requirement: Endless rules

Endless SHALL run without a round end: the HUD counts elapsed time up
instead of counting down, spawn phases cycle through the dramaturgic
schedule repeatedly, and difficulty rises steadily with elapsed time up to a
bounded maximum spawn-rate increase.

#### Scenario: No round end

- **WHEN** an Endless round passes the Classic 120 s mark
- **THEN** the round is still running and the HUD shows elapsed time

#### Scenario: Rising difficulty

- **WHEN** Endless elapsed time grows toward the ramp horizon
- **THEN** the endless ramp factor applied on top of the mode's spawn
  interval scale decreases monotonically and never drops below 0.6

### Requirement: Daily Challenge reproducibility and record

The Daily Challenge SHALL derive its seed deterministically from the local
calendar date so that all seeded subsystems (spawns, events, mini-bosses)
produce identical rounds for the same day, and SHALL store the best score
per date key in the save's daily record.

#### Scenario: Same day, same round

- **WHEN** two runs use the same date key
- **THEN** the derived seeds are identical and the first spawned targets
  appear at identical positions

#### Scenario: Daily record

- **WHEN** a Daily Challenge round ends with a score higher than the stored
  record for today
- **THEN** the save's daily record for today's key equals the new score
- **AND** a lower score leaves the record unchanged

### Requirement: Zen Hunt rules

Zen Hunt SHALL remove hard time pressure (a duration longer than Classic)
and reduce penalties: a miss SHALL NOT reset the combo, and the combo
window SHALL be longer than Classic's.

#### Scenario: Miss keeps the combo

- **WHEN** a Zen round registers a miss after a combo hit
- **THEN** the combo counter survives the miss

### Requirement: Mode selection and per-mode persistence

The play scene SHALL select its mode from scene init data, defaulting to
Classic when no mode is given, SHALL store highscores under the mode id,
and the results scene SHALL carry the selected mode into the next round so
restarting keeps the mode.

#### Scenario: Default and explicit selection

- **WHEN** the play scene starts without init data
- **THEN** it runs Classic rules
- **AND** when started with `{ mode: 'blitz' }` it runs Blitz rules

#### Scenario: Mode survives results

- **WHEN** a Blitz round ends and the player restarts from the results
  scene
- **THEN** the next round runs Blitz rules again
- **AND** the Blitz highscore list is updated, not the Classic one
