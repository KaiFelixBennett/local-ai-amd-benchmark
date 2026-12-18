# add-key-rebinding

## Why

`prompt.md` lists "frei konfigurierbare Tasten, soweit sinnvoll" (freely
configurable keys, where sensible) among the required settings, but the
reload (`R`), pause (`P`), and fullscreen (`F`) keys are hardcoded. The
current `core-scene-input` spec bakes those codes into its requirements, so
the product spec and the system spec are out of sync.

## What Changes

- Add a `keyBindings` field to the settings schema (`reload`, `pause`,
  `fullscreen`, stored as DOM `event.code` values) with defaults `KeyR`,
  `KeyP`, `KeyF`; `Esc` stays a fixed, non-rebindable pause key.
- Pure, unit-tested helpers in `src/core/input/keybindings.ts`: defaults,
  per-field normalization/validation for loaded saves, and a display-label
  mapper (`KeyR` → `R`, `Escape` → `Esc`, `Digit1` → `1`, …).
- Save migration fills missing or malformed `keyBindings` per field with the
  defaults; no save-version bump.
- Settings panel gains a `keybind` row type (three rows in the `general`
  section): a button shows the current key; pressing it enters a capture
  state ("press a key…"), the next keydown rebinds the action, `Esc`
  cancels. The binding persists through the settings store.
- PlayScene reads the bindings live: pause/fullscreen in the existing DOM
  keydown handler, reload moved from the fixed `keydown-R` Phaser listener
  to the same handler with a not-paused guard (right-click reload and
  mouse aim/fire are unchanged).
- DE/EN labels for the three rows and the capture hint.

## Impact

- Affected specs: `core-scene-input` (controls + pause requirements become
  binding-driven), `savegame` (new settings field + migration).
- Affected code: `src/core/input/keybindings.ts` (new), `src/core/save/`
  (schema, migrate), `src/core/ui/settings-rows.ts`,
  `src/game/ui/settings-panel.ts`, `src/game/scenes/PlayScene.ts`,
  `src/core/i18n/dictionaries.ts`.
- Out of scope: rebinding mouse buttons, menu "start" keys (Space/Enter),
  and gamepad input.