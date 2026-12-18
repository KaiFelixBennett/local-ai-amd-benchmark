# Design

## Context

Scaffold + scene framework exist. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- One durable, versioned save object; pure logic, fully unit-tested.
- Settings and i18n as injectable services, not globals.

**Non-Goals:**
- UI for settings; applying settings to audio/rendering; progression rules.

## Decisions

- **Schema**: `SaveGame { version: number; settings: Settings; stats: Stats;
  progress: Progress; highscores: Highscores; daily: DailyRecords }`.
  Current version = 1. Migration chain: array of `(save) => save` functions
  keyed by source version; `migrate()` applies sequentially.
- **Storage abstraction**: `interface SaveStorage { read(): string | null;
  write(value: string): void }`. `LocalStorageSaveStorage` implements it with
  key `mmo-featherstorm-save-v1`; tests use an in-memory fake.
- **SettingsStore**: holds `Settings`, `set(patch)` merges + persists + emits
  change events via a tiny typed emitter. Defaults live in
  `defaultSettings()`.
- **i18n**: ` dictionaries: Record<Language, Record<string, string>>`;
  `t(key, params?)` resolves against current language, falls back to DE, then
  to the key. `detectLanguage(navigatorLanguages)` maps `de*`→de, `en*`→en,
  else de. Language stored in settings.
- **Wiring**: `src/main.ts` creates storage + store + i18n and passes them
  into the Phaser game registry (`game.registry`) so scenes can access them
  without globals.
- **No `any`**: typed unions for languages and settings keys.

## Risks / Trade-offs

- [LocalStorage disabled (private mode)] → wrap read/write in try/catch;
  game still runs session-only.
- [Schema grows later] → migration chain makes additive changes safe;
  version bump + new migrate step per change.