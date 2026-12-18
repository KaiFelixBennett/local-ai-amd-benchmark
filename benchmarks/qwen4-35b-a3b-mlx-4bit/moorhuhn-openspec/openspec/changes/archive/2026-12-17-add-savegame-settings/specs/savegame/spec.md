# savegame

## ADDED Requirements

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
crosshair size/color, colorblind mode, reduced motion, reduced flashes)
SHALL persist across reloads and SHALL be applied through a typed store with
change notifications.

#### Scenario: Change persists
- **WHEN** a setting is changed and the page is reloaded
- **THEN** the stored value is restored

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