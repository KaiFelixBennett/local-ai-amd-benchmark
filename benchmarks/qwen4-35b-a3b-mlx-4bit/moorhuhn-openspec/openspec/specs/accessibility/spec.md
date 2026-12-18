# accessibility Specification

## Purpose

TBD - created by archiving change add-accessibility-polish. Update Purpose after archive.

## Requirements

### Requirement: Color-blind feedback palette

The system SHALL provide a pure feedback palette selection: with
`settings.colorblindMode` enabled, hit, perfect-hit, bonus-line and combo
feedback colors SHALL come from a color-blind-safe palette (white, amber and
sky-blue family, distinguishable by hue and luminance); with the setting
disabled they SHALL come from the standard palette. The combo HUD text and
bar color SHALL follow the active palette on every render so a live toggle
takes effect without restarting the round.

#### Scenario: Color-blind palette active

- **WHEN** a round is played with `colorblindMode` enabled
- **AND** the player lands a perfect hit
- **THEN** the score popup and combo HUD use the color-blind-safe colors
  (amber perfect / white hit), not the standard gold/cream colors

#### Scenario: Live toggle recolors combo HUD

- **WHEN** the player toggles `colorblindMode` in the settings panel during
  a paused round with an active combo
- **AND** resumes and lands another hit
- **THEN** the combo text and bar render with the newly selected palette

#### Scenario: Standard palette when disabled

- **WHEN** `colorblindMode` is disabled
- **THEN** hit and perfect feedback keep the standard cream/gold colors

### Requirement: High-contrast hit displays

The settings schema SHALL include a `highContrastHits` boolean (default
`true`) exposed as a toggle in the accessibility section. When enabled, every
target and mini-boss hit SHALL render a high-contrast impact marker (double
ring: light ring over dark ring) at the impact point and score popups SHALL
carry a dark outline stroke so they stay readable over any background. When
disabled, neither the marker nor the stroke SHALL be rendered.

#### Scenario: Marker and stroke when enabled

- **WHEN** `highContrastHits` is enabled and the player hits a target
- **THEN** a double-ring marker appears at the impact point and the score
  popup text has a dark stroke

#### Scenario: No marker when disabled

- **WHEN** `highContrastHits` is disabled and the player hits a target
- **THEN** no impact marker is created and popup text has no stroke

#### Scenario: Setting persists

- **WHEN** the player changes `highContrastHits` and reloads the page
- **THEN** the saved value is restored from LocalStorage

### Requirement: Particle density scaling

All particle emission SHALL scale with `settings.particleDensity`: burst
counts (weapon smoke, target death bursts, mini-boss bursts, results feather
burst) SHALL be multiplied by the density and rounded, and the continuous
menu feather emitter SHALL scale its frequency inversely. A density of 0
SHALL suppress particle emission entirely.

#### Scenario: Density zero suppresses particles

- **WHEN** `particleDensity` is 0 and the player fires or kills a target
- **THEN** no particles are emitted by weapon, target or mini-boss effects

#### Scenario: Reduced density scales bursts

- **WHEN** `particleDensity` is 0.5 and a target dies with a base burst of 12
- **THEN** the burst emits 6 particles

#### Scenario: Menu ambient scales with density

- **WHEN** `particleDensity` is 0 on the menu (and reduced motion is off)
- **THEN** no ambient feather emitter is created

### Requirement: Settings schema and migration compatibility

The new `highContrastHits` field SHALL be part of the settings schema with a
default of `true`, SHALL be merged from older saves by the migration layer
(missing or invalid values fall back to the default without a save-version
bump), and SHALL have a matching row descriptor so the settings-row parity
test keeps holding.

#### Scenario: Old save gains the field

- **WHEN** a version-2 save without `highContrastHits` is loaded
- **THEN** the migrated settings contain `highContrastHits: true`

#### Scenario: Row parity holds

- **WHEN** settings rows are generated from the default settings
- **THEN** every settings key has exactly one row descriptor
