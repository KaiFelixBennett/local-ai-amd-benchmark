# miniboss-encounters Specification

## Purpose

TBD - created by archiving change add-minibosses. Update Purpose after archive.

## Requirements

### Requirement: Three rare mini-boss definitions

The system SHALL define at least three data-driven mini-boss types — a large
armored Moor bird, an extremely fast acrobat bird, and a mysterious night
bird with illusions — each with a unique id, a localized label key, hit
points, a hitbox radius, a base score, an intro duration, a reward bonus
time, and at least two phases. Each phase SHALL declare a bounded speed
scale and a movement pattern; the night bird's phases SHALL enable illusion
decoys.

#### Scenario: Three bosses defined

- **WHEN** the mini-boss definition registry is read
- **THEN** it contains at least three bosses with unique ids and label keys,
  including one armored, one fast and one illusion boss

#### Scenario: Phase tables valid

- **WHEN** every phase of every mini-boss is checked against the bounds
  validator
- **THEN** no phase reports a bounds error, every boss has at least two
  phases, and every speed scale is within the bounded maximum

### Requirement: Rare deterministic encounter scheduling

The mini-boss director SHALL schedule at most one encounter per round from a
seeded RNG, never before a calm-entry window of at least 25000 ms, with an
announcement lead of at least 2000 ms, and SHALL end the encounter when the
boss is defeated or when the fight times out after at most 24000 ms with the
boss escaping. The same seed and elapsed-time sequence SHALL produce the same
schedule.

#### Scenario: No encounter during calm entry

- **WHEN** the director is updated with elapsed time below 25000 ms
- **THEN** no announcement or activation is emitted

#### Scenario: Announced before it acts

- **WHEN** the director emits the announced transition
- **THEN** the started transition follows no earlier than 2000 ms later

#### Scenario: Timeout escape

- **WHEN** the active fight exceeds the maximum fight duration without the
  boss being defeated
- **THEN** the director emits an ended transition with the escaped outcome
  and no further encounter is scheduled in that round

#### Scenario: Same seed, same schedule

- **WHEN** two directors are created with the same seed and advanced with
  the same elapsed-time sequence
- **THEN** both emit identical transitions

### Requirement: Phases and clear hit reactions

A mini-boss SHALL track its hit points; its phase index SHALL be derived
from the remaining HP fraction such that crossing a phase boundary changes
the boss's speed scale and movement pattern. Every hit SHALL produce a
clearly visible reaction (flash and knockback) and SHALL update the visible
health bar fraction.

#### Scenario: Phase transition at threshold

- **WHEN** the boss's remaining HP fraction drops to or below a phase
  boundary
- **THEN** the fight state reports a phase change to the next phase and the
  entity applies the new phase's speed scale and pattern

#### Scenario: Health bar tracks HP

- **WHEN** the boss takes a hit
- **THEN** the health bar fill width equals the remaining HP fraction of the
  bar's full width

#### Scenario: Hit reaction visible

- **WHEN** the boss is hit
- **THEN** the boss body flashes and is knocked back before resuming its
  pattern

### Requirement: Own movement patterns without unfair attacks

Each mini-boss SHALL move according to its own pattern per phase (sweep with
periodic dives for the armored bird, fast zigzag for the acrobat bird, slow
drift with illusion decoys for the night bird). Movement SHALL stay within
the play bounds and mini-bosses SHALL never deal damage to the player or
perform unavoidable attacks.

#### Scenario: Movement stays on screen

- **WHEN** the boss moves for any duration in any phase
- **THEN** its position remains within the play bounds

#### Scenario: No player damage

- **WHEN** a mini-boss encounter runs to completion
- **THEN** no effect reduces the player's resources other than the round
  timer continuing normally

### Requirement: Illusion decoys for the night bird

While the night bird is in an illusion phase, it SHALL be accompanied by up
to two decoy images. A shot at a decoy SHALL NOT damage the boss, SHALL
remove the decoy with a puff, and decoys SHALL respawn after a short delay
while the boss remains alive in an illusion phase. All decoys SHALL vanish
when the boss is hit or defeated.

#### Scenario: Decoy absorbs the shot

- **WHEN** a shot hits a decoy while the boss is alive
- **THEN** the boss's HP is unchanged and the decoy disappears

#### Scenario: Decoys vanish on boss hit

- **WHEN** the boss takes a hit during an illusion phase
- **THEN** all current decoys disappear

### Requirement: Spectacular intro and satisfying completion

Each mini-boss encounter SHALL begin with a short spectacular intro of at
least 1200 ms during which the boss flies in and cannot be hit, and SHALL
end with a satisfying completion event: a particle burst, a score popup with
reward breakdown, and bonus round time.

#### Scenario: Intro is invulnerable

- **WHEN** the boss is shot during its intro
- **THEN** the shot does not reduce the boss's HP

#### Scenario: Completion rewards

- **WHEN** the boss is defeated
- **THEN** a burst plays, the reward score is added with a breakdown popup,
  and bonus time is added to the round

### Requirement: High-value rewards

Defeating a mini-boss SHALL award a reward score of at least the boss's base
score, plus a bonus for each phase survived and a larger bonus when the boss
is defeated without any missed shot during the fight, plus bonus round time.

#### Scenario: Reward scales with the fight

- **WHEN** the fight state computes its reward after a full fight
- **THEN** the reward score equals base score plus phase bonus plus no-miss
  bonus when applicable, and the bonus lines describe each part

#### Scenario: No-miss bonus

- **WHEN** the boss is defeated with zero missed shots during the fight
- **THEN** the reward includes the no-miss bonus and extra bonus time
