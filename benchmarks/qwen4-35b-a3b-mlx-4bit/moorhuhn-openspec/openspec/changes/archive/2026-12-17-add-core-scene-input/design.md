# Design

## Context

Scaffold exists (slice `add-project-scaffold`): Vite + TS strict + Phaser 3,
placeholder `GameScene`. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- Scene framework later slices extend (Boot → Play → …).
- Crisp, immediate mouse control with no perceptible input lag.
- Pure, testable helpers separated from Phaser objects.

**Non-Goals:**
- Weapon/target logic, menus, settings persistence.

## Decisions

- **`src/game/scenes/`** with `SceneKey` const object (`'Boot' | 'Play'`).
  `BootScene` generates the crosshair texture via `Graphics.generateTexture`
  (no external assets, per constraints).
- **`src/core/input/`**: `clampPointer(x, y, w, h)` and a small
  `PauseState` machine (`running | paused`) as pure functions/classes —
  Vitest-testable without Phaser.
- **Event channel**: the play scene emits typed events via its own
  `Phaser.Scenes.Events`-style emitter (`scene.events.emit('shoot')` etc.);
  later systems subscribe. No global singletons.
- **Crosshair smoothing**: exponential toward pointer position with a high
  factor (≈0.5/frame at 60 FPS) — feels immediate but "animated"; click pulse
  is a short scale tween (1 → 1.25 → 1).
- **Fullscreen**: `this.scale.toggleFullscreen()` guarded by availability.
- **Visibility pause**: Phaser pauses the game loop on hidden tabs by default;
  additionally the scene listens to `document.visibilitychange` and enters the
  pause overlay so resume is explicit.
- **Cursor**: `canvas { cursor: none }` via CSS on the parent container.

## Risks / Trade-offs

- [Smoothing could feel laggy] → high lerp factor + instant snap when pointer
  jumps far (teleport threshold).
- [Right-click opens context menu] → suppress `contextmenu` on the canvas.