# hit-scoring-combo Specification

## Purpose

TBD - created by archiving change add-hit-scoring-combo. Update Purpose after archive.

## Requirements

### Requirement: Shot hit detection against per-target hitboxes

A fired shot SHALL resolve against live targets using circular hitboxes: each
target exposes its current center and a hitbox radius equal to its definition's
`hitboxRadius` multiplied by its current depth scale. The shot SHALL hit the
nearest target whose hitbox contains the aim point; shots resolving while the
weapon is empty or reloading SHALL NOT register hits.

#### Scenario: Shot inside a hitbox connects

- **WHEN** a fired shot's aim point lies within a live target's hitbox radius
- **THEN** that target receives a hit (`registerHit`) and the shot is not a miss

#### Scenario: Shot outside every hitbox misses

- **WHEN** a fired shot's aim point lies outside all live hitboxes
- **THEN** no target is hit and the shot counts as a miss

#### Scenario: Empty weapon does not hit

- **WHEN** the trigger is pulled while the magazine is empty
- **THEN** no hit detection runs and no combo state changes

### Requirement: Perfect Hits in the inner hit region

A hit whose distance from the target center is at most 40 % of the hitbox
radius SHALL count as a Perfect Hit and receive distinct feedback (popup label
and perfect-streak bookkeeping).

#### Scenario: Center shot is perfect

- **WHEN** a hit lands within 40 % of the hitbox radius from center
- **THEN** the hit is flagged perfect and the perfect streak advances

#### Scenario: Edge shot is not perfect

- **WHEN** a hit lands beyond 40 % of the hitbox radius from center
- **THEN** the hit is not perfect and the perfect streak resets

### Requirement: Multi-factor shot score

The score of a hit SHALL be computed by a pure, deterministic function from:
target base score, target speed, apparent depth, target size, hit precision,
current combo multiplier, active bonus flags, a remaining-time factor and an
event multiplier. Identical inputs SHALL always produce identical scores.

#### Scenario: Harder shots score higher

- **WHEN** two shots differ only in speed, depth, size or precision
- **THEN** the faster, farther, smaller or more precise shot scores at least as high

#### Scenario: Deterministic scoring

- **WHEN** the same score input is computed twice
- **THEN** both results are identical, including the breakdown parts

### Requirement: Combo counter with decaying window

Consecutive hits SHALL increase the combo counter; each hit refreshes a combo
window (default 4000 ms). When the window expires without a hit, the combo
SHALL reset to zero. The combo multiplier SHALL grow in steps with the combo
counter up to a cap.

#### Scenario: Hits keep the combo alive

- **WHEN** hits land closer together than the combo window
- **THEN** the combo counter keeps increasing and the multiplier steps up

#### Scenario: Window expiry resets the combo

- **WHEN** no hit lands for longer than the combo window
- **THEN** the combo counter and multiplier reset to their base values

### Requirement: Misses damage the combo

A miss SHALL reset the combo counter and the no-miss streak, and nearby live
targets SHALL flee (escape flight) from the miss point.

#### Scenario: Miss resets combo

- **WHEN** a fired shot hits nothing
- **THEN** the combo counter is zero afterwards

#### Scenario: Nearby targets flee a miss

- **WHEN** a miss lands within the flee radius of live targets
- **THEN** those targets start escape flight

### Requirement: Streak and bonus scoring

The scoring function SHALL support bonus contributions for: perfect-hit
streaks, multikills (multiple kills in a short window), swarm kills (multiple
kills of the same target type in a short window), no-miss streaks, longshots
(far/small targets) and trickshots (reserved for environment chains). Bonus
flags SHALL be detected from recent hit/kill history, not guessed per shot.

#### Scenario: Multikill bonus

- **WHEN** a second target is killed within the multikill window
- **THEN** the shot score includes the multikill bonus

#### Scenario: Perfect streak bonus

- **WHEN** consecutive hits are all perfect
- **THEN** the streak bonus grows with the streak length

### Requirement: Visible score feedback

Score changes SHALL be visible: a popup at the hit point shows the awarded
points, significant hits (perfect or with bonuses) additionally show their
breakdown labels, and a HUD readout shows the running score and the current
combo with its multiplier.

#### Scenario: Hit popup shows points

- **WHEN** a shot scores points
- **THEN** a popup with the point value appears at the hit position

#### Scenario: Significant hits show breakdown

- **WHEN** a hit is perfect or carries a bonus
- **THEN** the popup includes the corresponding label(s)

#### Scenario: HUD tracks score and combo

- **WHEN** the score or combo changes
- **THEN** the HUD readout updates to the current values
