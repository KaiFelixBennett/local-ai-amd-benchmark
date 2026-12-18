# weapon Specification

## Purpose

TBD - created by archiving change add-weapon-system. Update Purpose after archive.

## Requirements

### Requirement: Six-shot magazine with explicit states
The weapon SHALL hold a magazine of six shots and expose exactly three states:
`ready` (shots remaining > 0), `empty` (0 shots, awaiting reload) and
`reloading` (reload in progress). Firing SHALL decrement the magazine and be
rejected while empty or reloading.

#### Scenario: Fire until empty
- **WHEN** the player fires six times
- **THEN** the sixth shot succeeds and the state becomes `empty`

#### Scenario: Fire while empty
- **WHEN** the player clicks while the magazine is empty and not reloading
- **THEN** no shot is fired and an empty-click feedback event is emitted

#### Scenario: Fire while reloading
- **WHEN** the player clicks while reloading
- **THEN** the shot is rejected without consuming a round

### Requirement: Manual, automatic and cancelable reload
Reload SHALL be triggerable manually (`R`/right click), automatically when the
magazine empties, and SHALL be cancelable before completion. A completed
reload SHALL restore the magazine to six shots.

#### Scenario: Auto reload on empty
- **WHEN** the magazine reaches zero shots
- **THEN** the weapon enters `reloading` automatically and refills after the reload duration

#### Scenario: Cancel reload
- **WHEN** a reload is canceled before completion
- **THEN** the magazine stays empty and the state returns to `empty`

#### Scenario: Tactical reload
- **WHEN** the player reloads with shots remaining
- **THEN** the reload completes and the magazine is full again

### Requirement: Visible ammo indicator
The HUD SHALL show the current magazine state and remaining shots in a way
that is readable at a glance (pips plus state label).

#### Scenario: Ammo changes
- **WHEN** a shot is fired or a reload completes
- **THEN** the ammo indicator updates immediately

### Requirement: Strong shot feedback
Each successful shot SHALL produce muzzle flash, crosshair recoil kick,
camera screenshake scaled by the user's screen-shake setting, and smoke
particles; each reload SHALL produce distinct reload feedback. Feedback
intensity SHALL respect the reduced-motion setting.

#### Scenario: Shot feedback
- **WHEN** a shot is fired
- **THEN** flash, kick, shake and particles appear and decay within a few hundred milliseconds

#### Scenario: Reduced motion
- **WHEN** reduced motion is enabled
- **THEN** screenshake and kick amplitudes are reduced or omitted
