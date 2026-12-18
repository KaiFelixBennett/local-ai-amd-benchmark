# Spec Delta — hud

## Purpose

The in-game head-up display: the at-a-glance round information (time, score,
combo/multiplier, ammo, event status, challenge progress, boss status) and
the cosmetic rendering of the player's equipped crosshair and HUD design.

## ADDED Requirements

### Requirement: HUD shows event status

While a dynamic event is announced or active, the HUD SHALL show its status
(event name and remaining/announced state) without obscuring the playfield.

#### Scenario: Event status visible

- **WHEN** a dynamic event is announced or active during a round
- **THEN** the HUD shows the event's localized status

### Requirement: HUD shows challenge progress

The HUD SHALL show short progress readouts for the round's open challenges
(e.g. no-miss streak, perfect streak, chain stations, hidden objects found),
updating live as the round progresses.

#### Scenario: Streak progress updates

- **WHEN** the player lands consecutive hits during a round
- **THEN** the corresponding challenge progress readout increases live

### Requirement: HUD shows boss status

While a mini-boss fight is active, the HUD SHALL show the boss's status
(name and health/phase) in addition to the entity's own health bar.

#### Scenario: Boss status during fight

- **WHEN** a mini-boss is active
- **THEN** the HUD shows the boss name and its health state

### Requirement: HUD does not obscure the playfield

HUD elements SHALL stay at the screen edges or in compact corners, SHALL be
rendered above gameplay layers, and SHALL not cover the central play area
where targets fly.

#### Scenario: Edges only

- **WHEN** the HUD is visible during a round
- **THEN** no HUD element overlaps the central target area

### Requirement: Equipped crosshair cosmetic is rendered

The play scene SHALL render the equipped crosshair cosmetic (skin texture),
applying the configured crosshair size and color settings. The default
equipped state SHALL render the base crosshair.

#### Scenario: Equipped skin renders

- **WHEN** a round starts with a non-default crosshair cosmetic equipped
- **THEN** the play scene's crosshair uses that skin

#### Scenario: Size and color applied

- **WHEN** the crosshair size or color settings change
- **THEN** the rendered crosshair reflects them

### Requirement: Equipped HUD design is applied

The play scene SHALL apply the equipped HUD design (classic, minimal,
retro) as a cosmetic variation of the HUD layout without changing the
information shown.

#### Scenario: Minimal HUD design

- **WHEN** a round starts with the minimal HUD design equipped
- **THEN** the HUD renders in the minimal variation with the same fields