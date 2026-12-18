# Tasks

## 1. Save schema and migration

- [x] 1.1 Define `SaveGame`/`Settings` types and `defaultSave()` in `src/core/save/schema.ts`; verify typecheck passes
- [x] 1.2 Implement migration chain (v0→v1) and `migrate()` in `src/core/save/migrate.ts` with tests for v0 input, future-version rejection, and identity for v1; verify tests pass
- [x] 1.3 Implement `SaveStorage` interface + `LocalStorageSaveStorage` + in-memory fake; `load()/save()` with corrupt-JSON fallback and tests; verify tests pass

## 2. Settings store

- [x] 2.1 Implement `SettingsStore` with patch-merge, persistence, and change events; verify tests cover persistence round-trip and event emission

## 3. Localization

- [x] 3.1 Implement DE/EN dictionaries, `t()` with placeholder substitution and fallbacks, `detectLanguage()`; verify tests cover en browser, fr→de fallback, missing key, and substitution

## 4. Wiring

- [x] 4.1 Wire storage/store/i18n into `src/main.ts` via Phaser registry; verify `npm run dev` boots without errors and settings survive a reload (manual browser check)

## Workflow follow-up

- Run lint, typecheck, build, tests; archive the change.