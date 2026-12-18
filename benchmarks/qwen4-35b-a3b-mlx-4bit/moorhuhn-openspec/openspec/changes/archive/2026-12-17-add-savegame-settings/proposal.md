# Proposal: add-savegame-settings

## Why

`prompt.md` requires settings, progress, statistics and highscores to survive
page reloads, a versioned save schema with migration, and DE/EN localization
with browser-language detection (German fallback). These are foundational
services every later slice (menus, audio, progression) consumes.

## What Changes

- Versioned `SaveGame` schema (v1) covering settings, statistics, progression,
  highscores and daily records, with a forward-migration chain from older
  versions and graceful handling of corrupt/missing saves.
- `SaveStorage` abstraction over an injectable `Storage`-like interface so
  logic is unit-testable without a browser; LocalStorage adapter for the app.
- `SettingsStore`: typed settings with defaults, change subscription, and
  immediate persistence.
- Localization foundation: DE/EN dictionaries, `t(key)` with placeholder
  substitution, browser-language detection with German fallback, runtime
  language switching.

## Impact

- New capability: `savegame`.
- New files under `src/core/save/` and `src/core/i18n/`.
- No visible UI yet; services are wired into the game bootstrap.

## Out of Scope

- Settings/menus UI, audio application of volumes, progression logic
  (later slices).