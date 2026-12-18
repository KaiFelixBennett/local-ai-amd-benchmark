# Design: pause/resume input fix

## Problem

Phaser 3 drains keyboard and pointer queues inside the scene's `update()`
cycle. `Scene.pause()` stops the scene from stepping, therefore:

- `this.input.keyboard` handlers (`keydown-ESC`, `keydown-P`, `keydown-F`)
  never fire while the scene is paused.
- Consequence: the auto-pause triggered by `visibilitychange` (and any manual
  pause) is a one-way door — the overlay's own hint ("Esc / P — Fortsetzen")
  cannot work.

## Decision

Bind state-independent controls at the DOM level:

- `PlayScene.create()` adds a `window` `keydown` listener (`onWindowKeyDown`).
- `Escape` / `KeyP` → `togglePause()`; `KeyF` → `toggleFullscreen()`.
- Guard: if `event.target` is an `HTMLElement` whose tag is `INPUT`,
  `TEXTAREA`, `SELECT`, or `isContentEditable`, the listener returns early.
- `PlayScene.cleanup()` removes the listener (SHUTDOWN hook already exists).
- Remove the `keydown-ESC` / `keydown-P` / `keydown-F` bindings from
  `bindInput()` to avoid double handling while running. Keep `keydown-R`
  (reload) on Phaser input: reload must not queue while paused.
- Remove the temporary DEV-only `console.debug` listener loop in `create()`.

`togglePause()` already routes through `PauseStateMachine`, so DOM-driven and
visibility-driven pauses share one state machine; no logic changes there.

## Verification hook

`main.ts` exposes `globalThis.__mmo` (`game`, `saveService`, `settingsStore`,
`localization`) under `import.meta.env.DEV` only, so browser verification can
read scene/pause/weapon state from the page. The handle is absent from
production builds.

## Alternatives considered

- **Unpause the input plugin only** (`this.input.resume()`-style tricks):
  fragile, version-dependent, and still leaves pointer events queued.
- **Separate UI scene for the overlay**: correct long-term architecture for
  menus, but overkill for two keys and out of scope for a bug fix; the menu
  slice will revisit overlay architecture if needed.