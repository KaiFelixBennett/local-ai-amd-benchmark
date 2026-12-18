# Savegame Spec Delta

## ADDED Requirements

### Requirement: Progression state persistence (schema version 2)

The save schema SHALL be extended to version 2 with `progress.feathers`
(number, in-game currency earned only from play) and `progress.equipped`
(`{ crosshair, hud, weaponSkin }`, defaulting to the base items). Loading a
version-1 save SHALL migrate it forward by filling the new fields with
their defaults while preserving all existing stats, progress, highscores,
and settings.

#### Scenario: A version-1 save migrates to version 2

- **WHEN** a save with `version: 1` and accumulated stats is loaded
- **THEN** the returned save has `version: 2`, keeps the old stats and
  progress values, and gains `feathers: 0` plus the default equipped
  cosmetics

#### Scenario: A version-2 save round-trips

- **WHEN** a version-2 save with `feathers: 120` and a purchased cosmetic
  is saved and reloaded
- **THEN** the reloaded save reports the same version, feathers, and
  equipped items