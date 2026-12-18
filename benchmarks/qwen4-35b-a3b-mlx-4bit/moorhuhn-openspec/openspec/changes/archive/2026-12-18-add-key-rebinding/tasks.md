# Tasks: add-key-rebinding

## 1. Pure core

- [x] 1.1 Create `src/core/input/keybindings.ts` (types, defaults, `keyLabel`, `normalizeKeyBindings`).
- [x] 1.2 Add `keybindings.test.ts` covering defaults, label mappings, and per-field normalization.

## 2. Schema and migration

- [x] 2.1 Add `keyBindings` to `Settings` and `defaultSettings()`.
- [x] 2.2 Wire `normalizeKeyBindings` into `mergeSettings`; extend `migrate.test.ts` (missing field, malformed single field).

## 3. Row model and panel UI

- [x] 3.1 Add `KeybindRow` + three rows to `settings-rows.ts`; extend `ControlDescriptor['kind']`.
- [x] 3.2 Render keybind rows in `settings-panel.ts` with capture-state button (Esc cancels, capture-phase listener, single active capture, cleanup on destroy/rebuild).
- [x] 3.3 Update `control-descriptors.test.ts` for the new rows.

## 4. PlayScene wiring

- [x] 4.1 Read bindings live in `onWindowKeyDown` (pause incl. fixed Esc, fullscreen, reload with not-paused guard); remove the fixed `keydown-R` listener.

## 5. Localization and verification

- [x] 5.1 Add DE/EN dictionary keys (`settings.keyReload`, `settings.keyPause`, `settings.keyFullscreen`, `settings.pressKey`).
- [x] 5.2 Run lint, typecheck/build, and the full test suite.
- [x] 5.3 Browser-verify: rebind reload to another key in the settings panel, confirm the new key reloads and the old one does not, confirm persistence across reload, confirm Esc cancels capture without pausing, and confirm no console errors.