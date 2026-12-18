# Proposal: add-core-scene-input

## Why

Gameplay slices need a stable scene framework and direct mouse-driven control
before targets, weapons, or scoring exist. `prompt.md` requires an animated
crosshair, mouse-first desktop control, pause support, fullscreen, and correct
behavior when the browser tab is inactive.

## What Changes

- Introduce a scene framework: `SceneKey` registry, `BootScene` (procedural
  texture generation), `PlaygroundScene` (input/crosshair proving ground that
  later becomes the game scene shell).
- Animated crosshair: procedurally generated texture, follows the mouse with
  smoothing, fires a scale-pulse on click, hides the OS cursor over the canvas.
- Input bindings: left click (shoot placeholder), `R`/right click (reload
  placeholder), `Esc`/`P` pause toggle with overlay, `F` fullscreen toggle.
- Pause the game when the browser tab loses visibility; resume cleanly.
- Pure-logic helpers (pointer clamping, pause state) covered by Vitest.

## Impact

- New capability: `core-scene-input`.
- Replaces the placeholder `GameScene` with the scene framework.

## Out of Scope

- Targets, weapons, scoring, menus, audio (later slices).