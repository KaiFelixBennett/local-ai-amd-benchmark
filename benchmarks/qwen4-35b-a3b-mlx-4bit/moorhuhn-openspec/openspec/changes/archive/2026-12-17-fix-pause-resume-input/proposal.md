# Fix pause/resume input while paused

## Why

The pause overlay promises "Esc / P — Fortsetzen", but `Esc`/`P` are bound
through the Phaser keyboard plugin, whose key queue is only drained while the
scene steps. A paused scene does not step, so once the game auto-pauses (hidden
tab) or is paused manually, the resume keys are dead: the player cannot get
back into the game. This contradicts the archived requirement "Pause and
tab-visibility handling" and was observed in browser verification of the
weapon system (background tab auto-paused and stayed paused).

## What changes

- Pause toggle (`Esc`/`P`) and fullscreen (`F`) move from the Phaser keyboard
  plugin to a DOM-level `window` keydown listener in `PlayScene`, so they work
  in every game state including paused.
- The listener ignores keys originating from form controls (inputs, textareas,
  selects, contenteditable) so future menu fields keep working.
- Shoot/reload bindings stay on Phaser input: they must not fire while paused.
- Removes the temporary DEV-only console listener added during the scene/input
  slice; it has served its purpose and logs noise on every event.

## Impact

- Affected specs: `core-scene-input` (MODIFIED: Pause and tab-visibility
  handling; Mouse and keyboard controls clarification).
- Affected code: `src/game/scenes/PlayScene.ts`.
- No new dependencies; no save/schema changes.