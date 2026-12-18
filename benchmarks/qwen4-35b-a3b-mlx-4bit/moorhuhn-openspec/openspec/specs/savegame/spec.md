# savegame Specification

## Purpose

TBD - created by archiving change add-savegame-settings. Update Purpose after archive.

## Requirements

### Requirement: Versioned save schema with migration
The savegame SHALL have an explicit integer `version` field. Loading a save
from an older version SHALL migrate it step by step to the current version
without data loss of still-supported fields. A save newer than the supported
version SHALL be rejected (treated as absent) rather than misinterpreted.

#### Scenario: Migrate v0 save
- **WHEN** a v0 save (no version field, flat settings) is loaded
- **THEN** it is migrated to the current version with settings preserved and defaults filled in

#### Scenario: Reject future save
- **WHEN** a save with a version newer than the current schema version is loaded
- **THEN** the game starts with a fresh default save instead of crashing

### Requirement: Corrupt or missing save handling
Loading a missing, unreadable, or JSON-invalid save SHALL yield a fresh
default savegame without throwing.

#### Scenario: Corrupt JSON
- **WHEN** the storage contains invalid JSON
- **THEN** `load()` returns the default savegame and logs a warning

### Requirement: Settings persistence
Settings (audio volumes, language, quality, screen shake, particles,
crosshair size/color, colorblind mode, reduced motion, reduced flashes,
high-contrast hits, key bindings) SHALL persist across reloads and SHALL be
applied through a typed store with change notifications.

#### Scenario: Change persists
- **WHEN** a setting is changed and the page is reloaded
- **THEN** the stored value is restored

#### Scenario: Key bindings persist
- **WHEN** a key binding is changed and the page is reloaded
- **THEN** the restored settings carry the new binding for that action

### Requirement: DE/EN localization with fallback
The UI language SHALL default to the browser language, falling back to German
for unsupported languages. All user-facing strings SHALL be resolvable via
`t(key)` with `{placeholder}` substitution, and the language SHALL be
switchable at runtime.

#### Scenario: English browser
- **WHEN** the browser language is `en-US`
- **THEN** the default language is English

#### Scenario: Unsupported language
- **WHEN** the browser language is `fr`
- **THEN** the default language is German

#### Scenario: Missing key
- **WHEN** `t()` is called with an unknown key
- **THEN** the key itself is returned (never an exception)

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

### Requirement: Key binding validation on load
Saved `keyBindings` SHALL be validated per field: a binding is accepted only
as a non-empty alphanumeric `event.code`-style string; missing fields and
wrong-typed or malformed values SHALL fall back to the defaults (`KeyR`,
`KeyP`, `KeyF`) independently per field, without rejecting the rest of the
save.

#### Scenario: Missing bindings get defaults
- **WHEN** a save without a `keyBindings` field is loaded
- **THEN** all three actions use their default key codes

#### Scenario: Malformed single field falls back
- **WHEN** a saved binding is not a string (for example a number)
- **THEN** that action falls back to its default while the other two saved bindings are kept
