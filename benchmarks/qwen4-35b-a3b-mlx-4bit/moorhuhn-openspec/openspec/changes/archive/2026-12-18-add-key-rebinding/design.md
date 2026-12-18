# add-key-rebinding design

## Pure core: `src/core/input/keybindings.ts`

```ts
export type KeyAction = 'reload' | 'pause' | 'fullscreen';
export interface KeyBindings { reload: string; pause: string; fullscreen: string; }
export const DEFAULT_KEY_BINDINGS: KeyBindings = { reload: 'KeyR', pause: 'KeyP', fullscreen: 'KeyF' };
export function keyLabel(code: string): string;         // display mapping
export function normalizeKeyBindings(value: unknown): KeyBindings; // per-field validation
```

- Bindings store DOM `KeyboardEvent.code` values (`KeyR`, `Escape`,
  `Digit1`, `Space`, `ArrowUp`, `F1`…). Codes are layout-independent, which
  is the right granularity for a hunting game.
- `normalizeKeyBindings` accepts only strings matching
  `/^[A-Za-z0-9]{1,24}$/` per field and falls back per field to the default
  (mirrors the existing `assign(...)` migration style).
- `keyLabel` maps common codes to short labels (`KeyR`→`R`,
  `Digit1`→`1`, `Escape`→`Esc`, `Space`→`Space`, `ArrowUp`→`Up`,
  `NumpadEnter`→`Num Enter`); unknown codes pass through unchanged.

## Schema + migration

- `Settings.keyBindings: KeyBindings`; `defaultSettings()` embeds a fresh
  copy of `DEFAULT_KEY_BINDINGS`.
- `migrate.ts`: `out.keyBindings = normalizeKeyBindings(patch['keyBindings'])`
  inside `mergeSettings`; no version bump (additive field, defaults fill in).

## Row model + panel UI

- `settings-rows.ts`: new `KeybindRow { type: 'keybind'; action: KeyAction;
  value: string }`; three rows appended to the `general` section (after
  language) so they appear near the top of the panel.
- `control-descriptors.ts`: extend `ControlDescriptor['kind']` with
  `'keybind'` (the mapper is a pass-through).
- `settings-panel.ts`: `case 'keybind'` renders a `MenuButton` labeled with
  `keyLabel(value)`. `onPress` enters capture:
  - button label switches to the i18n hint `settings.pressKey`;
  - a `window.addEventListener('keydown', handler, true)` capture-phase
    listener intercepts the next keydown, calls `preventDefault()` +
    `stopPropagation()` so PlayScene's bubble-phase handler never sees it;
  - `Escape` cancels; any other accepted code writes
    `{ keyBindings: { ...current, [action]: code } }` through the store;
  - the listener is removed on completion, on panel destroy, and on rebuild.
  - Only one capture may be active at a time (starting a new capture
    cancels the previous one).

## PlayScene wiring

- `onWindowKeyDown` (DOM level, already handles pause/fullscreen) reads
  bindings live from the settings store:
  - pause: `e.code === bindings.pause || e.key === 'Escape'` (Esc fixed);
  - fullscreen: `e.code === bindings.fullscreen`;
  - reload: `e.code === bindings.reload`, guarded by `!this.pauseState.isPaused`
    to preserve the old "cannot queue while paused" behavior.
- The fixed `kb.on('keydown-R', ...)` Phaser listener is removed; right-click
  reload and mouse shoot are unchanged. MenuScene Space/Enter start keys are
  out of scope.

## i18n

DE/EN keys: `settings.keyReload`, `settings.keyPause`,
`settings.keyFullscreen`, `settings.pressKey`.

## Tests

- `keybindings.test.ts`: defaults, `keyLabel` mappings + passthrough,
  `normalizeKeyBindings` (valid, missing, wrong type, malformed string,
  partial).
- `migrate.test.ts`: missing `keyBindings` → defaults; one malformed field
  falls back while others are kept.
- `control-descriptors.test.ts`: keybind rows map through with kind
  `'keybind'`; existing toggle/slider/choice counts unchanged.