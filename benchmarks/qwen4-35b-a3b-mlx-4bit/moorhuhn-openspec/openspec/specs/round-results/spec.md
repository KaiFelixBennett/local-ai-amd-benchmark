# round-results Specification

## Purpose

TBD - created by archiving change add-round-results. Update Purpose after archive.

## Requirements

### Requirement: ~120 second round with dramaturgic phases

A round SHALL run for 120 seconds. The elapsed time SHALL map onto the spawn
director's phases (intro, buildup, event, recovery, finale) so the round grows
progressively more hectic, and the spawn director SHALL follow that schedule.
When the duration expires the round SHALL end and no further hits SHALL score.

#### Scenario: Phases advance over the round

- **WHEN** the round progresses from start to finish
- **THEN** the spawn phase passes through intro, buildup, event, recovery and finale in order

#### Scenario: Round ends at the duration

- **WHEN** the round timer reaches 120 seconds
- **THEN** the round ends and the results screen is shown

### Requirement: HUD shows remaining time

The in-game HUD SHALL display the remaining round time (minutes:seconds)
alongside score, combo and ammo, and SHALL stop counting while paused.

#### Scenario: Time counts down

- **WHEN** the round runs
- **THEN** the HUD shows the remaining time decreasing from 2:00

#### Scenario: Time freezes while paused

- **WHEN** the player pauses the game
- **THEN** the remaining time does not decrease

### Requirement: Round statistics aggregation

The round SHALL aggregate statistics: shots fired, hits, misses, perfect hits,
highest combo, most valuable single hit, average reaction time (time from a
target's spawn to its kill), and hit counts per target type.

#### Scenario: Stats reflect the played round

- **WHEN** a round with known shots and hits ends
- **THEN** the aggregated statistics match the played round exactly

### Requirement: D–SSS rank evaluation

The round score SHALL map to a rank from D to SSS using fixed score
thresholds.

#### Scenario: High score reaches top rank

- **WHEN** the final score is at or above the SSS threshold
- **THEN** the rank is SSS

#### Scenario: Low score yields the base rank

- **WHEN** the final score is below the C threshold
- **THEN** the rank is D

### Requirement: Results screen with full breakdown

The results screen SHALL show total score, hits, misses, shots fired,
accuracy, perfect hits, best combo, most valuable hit, average reaction time,
hit target types, event bonuses (zero until events exist), the personal record
and the rank, with an animated count-up of the score. The screen SHALL
provide navigation exits: restart the round with the same mode and map, go
to the main menu, and open the highscore view.

#### Scenario: Breakdown lists all fields

- **WHEN** the results screen opens
- **THEN** every listed field is visible with its value

#### Scenario: New record is flagged

- **WHEN** the round score beats the previous personal best
- **THEN** the results screen shows the new-record indication

#### Scenario: Exit to main menu

- **WHEN** the player activates the menu exit on the results screen
- **THEN** the main menu is shown

#### Scenario: Exit to highscores

- **WHEN** the player activates the highscore exit on the results screen
- **THEN** the highscore view is shown

### Requirement: Highscore and stats persistence

The round result SHALL be persisted: a highscore entry (score, date, accuracy)
for mode `classic` in LocalStorage, plus lifetime stats (rounds played, best
score, totals, per-type hits). Entries SHALL survive a page reload.

#### Scenario: Result survives reload

- **WHEN** a round ends and the page is reloaded
- **THEN** the highscore entry and updated stats are still present

### Requirement: Remaining-time score factor

Hits SHALL be scored with a time factor derived from the remaining round
fraction (`1 + 0.3 * remainingFraction`), so early-round hits are worth more.

#### Scenario: Early hit outscores late hit

- **WHEN** identical hits land early and late in the round
- **THEN** the early hit scores more
