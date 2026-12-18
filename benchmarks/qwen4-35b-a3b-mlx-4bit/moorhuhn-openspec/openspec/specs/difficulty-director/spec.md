# difficulty-director Specification

## Purpose

TBD - created by archiving change add-difficulty-director. Update Purpose after archive.

## Requirements

### Requirement: Difficulty reacts to player performance

The difficulty director SHALL compute a pressure value in the range 0..1 from
the round signals accuracy, current combo, average reaction time, score so
far, remaining round time and miss count, and SHALL map that pressure to
bounded spawn modifiers.

#### Scenario: Strong performance raises pressure

- **WHEN** a player combines high accuracy, a long combo, fast reaction times
  and a high score
- **THEN** the pressure rises toward its upper bound and the modifiers make
  spawns faster, targets quicker and rare targets more frequent

#### Scenario: Weak performance lowers pressure

- **WHEN** a player has low accuracy and accumulates misses
- **THEN** the pressure stays near its lower bound and spawns stay slower

#### Scenario: Late round adds pressure

- **WHEN** all other signals are equal and the remaining round fraction
  decreases
- **THEN** the pressure contribution of the time signal grows, raising
  difficulty towards the finale

### Requirement: Modifiers are bounded

All difficulty modifiers SHALL stay within fixed bounds for any input:
`spawnIntervalScale` in [0.8, 1.25], `speedScale` in [0.9, 1.2] and
`rareWeightScale` in [1.0, 1.5].

#### Scenario: Extreme inputs stay in bounds

- **WHEN** the director is fed extreme signal values (perfect accuracy, huge
  combos, zero reaction time, maximum score, many misses)
- **THEN** every returned modifier remains within its bounds

### Requirement: New-player grace

While fewer than 8 shots have been fired in the round, the pressure SHALL be
capped at 0.25 so new players are not overloaded before they have learned the
controls.

#### Scenario: Skilled stats with few shots stay gentle

- **WHEN** strong signal values are reported but fewer than 8 shots were fired
- **THEN** the pressure never exceeds 0.25 and spawn intervals are not
  shortened below the neutral baseline

### Requirement: Miss mercy

Accumulated misses SHALL pull the pressure down: the mercy factor is
`clamp(misses / 12, 0, 1)` and the target pressure is multiplied by
`1 - 0.6 * mercy`.

#### Scenario: Misses reduce pressure

- **WHEN** two otherwise identical rounds differ only in miss count
- **THEN** the round with more misses ends with equal or lower pressure

### Requirement: Smooth and deterministic adaptation

The shown pressure SHALL move towards the target pressure exponentially with a
2000 ms time constant, and identical input sequences SHALL produce identical
modifier sequences.

#### Scenario: No sudden jumps

- **WHEN** the target pressure jumps from 0 to 0.9 in one update
- **THEN** the shown pressure after that update is far below 0.9 and converges
  over subsequent updates

#### Scenario: Deterministic replay

- **WHEN** two director instances receive the same input sequence
- **THEN** their snapshots match at every step

### Requirement: Spawner applies difficulty modifiers

The spawn director SHALL scale its phase spawn intervals by
`spawnIntervalScale`, scale rare target spawn weights by `rareWeightScale`,
and the spawner SHALL scale spawned entity flight speed by `speedScale`.

#### Scenario: Faster spawns for strong players

- **WHEN** the modifiers report `spawnIntervalScale` 0.8
- **THEN** spawn intervals are 20 % shorter than the phase baseline

#### Scenario: Rare targets favored for strong players

- **WHEN** the modifiers report `rareWeightScale` 1.5
- **THEN** target types flagged rare receive 1.5× their base spawn weight

### Requirement: Adjustments are comprehensible

The director SHALL expose an `explain()` snapshot listing each signal's
pressure contribution (accuracy, combo, reaction, score, time, mercy, grace)
alongside the shown pressure and modifiers.

#### Scenario: Debug readout explains pressure

- **WHEN** `explain()` is called after any updates
- **THEN** it returns the per-signal contributions, the mercy factor, the
  grace cap state, the shown pressure and the current modifiers
