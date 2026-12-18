# progression Specification

## Purpose

TBD - created by archiving change add-progression. Update Purpose after archive.

## Requirements

### Requirement: XP and player levels

The progression system SHALL compute experience points for a finished round
from the round outcome (score, perfect hits, mini-boss defeats) using a
fixed formula, and SHALL derive the player level from total XP using a
strictly increasing level curve. Level computation SHALL be a pure function
of total XP.

#### Scenario: XP is granted for a round

- **WHEN** a round ends with score 1200, 4 perfect hits, and no mini-boss
  defeat
- **THEN** the round grants `floor(1200 / 10) + 4 * 5 = 140` XP and the
  save's `progress.xp` increases by exactly 140

#### Scenario: Level curve is monotonic

- **WHEN** `levelForXp` is evaluated for XP values 0 through 5000
- **THEN** the returned level never decreases and level 1 applies at 0 XP

### Requirement: Level-gated unlocks for maps and modes

The system SHALL define fixed unlock levels for every map and every game
mode (nebelmoor and classic at level 1; sturmklippen, blitz, and daily at
level 2; precision and endless at level 3; mondbruch and zen at level 4).
When a level-up occurs, `progress.unlockedMaps` and
`progress.unlockedModes` SHALL gain the corresponding ids exactly once.

#### Scenario: Reaching level 2 unlocks the cliff map and Blitz

- **WHEN** a round raises the player level from 1 to 2
- **THEN** the progression events report `sturmklippen` among newly
  unlocked maps, `blitz` among newly unlocked modes, and both ids appear
  in the save's unlock lists

#### Scenario: Unlocks are never duplicated

- **WHEN** `applyRoundResult` runs twice with outcomes that would re-trigger
  the same level
- **THEN** the unlock lists contain each map and mode id at most once

### Requirement: Cosmetic catalogs with in-game currency only

The system SHALL provide catalogs of cosmetic crosshairs, HUD designs, and
weapon skins. Each item SHALL be gated either by player level or by an
in-game feather cost; feathers SHALL be earned only from play (round score
and boss bonuses) and spent only through the pure purchase function. The
system SHALL NOT contain any real-money purchase path. Equipped cosmetics
SHALL be stored in `progress.equipped` and SHALL default to the base items.

#### Scenario: A level-gated cosmetic unlocks with the level

- **WHEN** the player reaches level 3
- **THEN** the ring crosshair and minimal HUD (level 2) and dot crosshair
  (level 3) are reported unlocked by the catalog query

#### Scenario: Purchasing a feather cosmetic deducts feathers

- **WHEN** a player with 300 feathers purchases the feather crosshair
  costing 250 feathers
- **THEN** the purchase succeeds, `progress.feathers` becomes 50, and the
  item is owned

#### Scenario: Purchasing without funds fails cleanly

- **WHEN** a player with 100 feathers attempts the 250-feather purchase
- **THEN** the purchase is rejected, feathers remain 100, and no event is
  emitted

### Requirement: Badges and achievements awarded once

The system SHALL define badges (short-term milestones such as first round,
20-combo, clean boss fight, five-station chain) and achievements (long-term
goals such as 10 rounds played, 250 hits, 50 perfect hits). Each badge and
achievement SHALL be awarded at most once and recorded in
`progress.badges` / `progress.achievements`.

#### Scenario: A badge is awarded on first satisfying round

- **WHEN** the first round ends with `maxCombo >= 20`
- **THEN** the combo badge is awarded, appears in the events and in
  `progress.badges`, and is not awarded again on later rounds

### Requirement: The eight prompt challenges

The system SHALL implement the eight challenges from `prompt.md` as pure
checks over a `RoundOutcome`: 20 hits without a miss; five perfect hits in
a row; a complete formation swarm destroyed within three seconds; a
mini-boss defeated without a miss; all hidden objects of one map found; a
round with at least 80 percent accuracy; a chain reaction with five
stations; and a Goldschnabel hit during a storm event. Completed challenge
ids SHALL be recorded once in `progress.challengesCompleted`.

#### Scenario: Accuracy challenge requires enough shots

- **WHEN** a round ends with 85 percent accuracy but only 4 shots fired
- **THEN** the accuracy challenge is NOT completed

#### Scenario: Hidden-objects challenge is map-scoped

- **WHEN** a round on `mondbruch` triggers the `lichtpflanze` object and
  `mondbruch` has exactly one exclusive hidden object
- **THEN** the hidden-objects challenge is completed for that round

### Requirement: Round outcome collection

`PlayScene` SHALL collect a `RoundOutcome` during the round covering score,
shots, hits, misses, perfects, accuracy, best no-miss and perfect streaks,
swarm fast-kills, boss defeat state, triggered hidden objects, maximum
chain stations, storm hits on the Goldschnabel, rank, and new-highscore
flag.

#### Scenario: The outcome carries every challenge signal

- **WHEN** a round with hits, misses, a boss defeat, and a chain ends
- **THEN** the collected `RoundOutcome` reports non-zero values for the
  streaks, boss state, hidden objects, and chain stations observed

### Requirement: Round-end persistence via applyRoundResult

At round end the scene SHALL delegate statistic accumulation and
progression to the pure `applyRoundResult(save, outcome)` function, which
SHALL update `save.stats` (rounds, score, shots, hits, misses, perfects,
playtime, per-type counts) and `save.progress` (XP, level, unlocks,
feathers, awards) and return the progression events. Highscore and daily
records SHALL remain the scene's responsibility.

#### Scenario: Round end persists stats and progression together

- **WHEN** a round ends
- **THEN** the save's `stats.roundsPlayed` increases by one, `stats`
  reflect the round's shots/hits/misses/perfects, `progress.xp` reflects
  the XP formula, and the returned events describe every award

#### Scenario: Streaks are tracked in round statistics

- **WHEN** a round registers hits, hits, a miss, then three more hits
- **THEN** `bestNoMissStreak` is 3 and the perfect streak resets on the
  non-perfect or missing hit accordingly

### Requirement: Five-station chain on every map

The chain registry SHALL contain at least one global (unscoped) chain
reaction with five steps so the five-station challenge is achievable on
any map, and registry validation SHALL still pass.

#### Scenario: The grand cascade has five stations

- **WHEN** the chain registry is inspected
- **THEN** a chain without a `maps` scope exists whose `steps` array has
  length 5, and `validateMapContent` reports no violations
