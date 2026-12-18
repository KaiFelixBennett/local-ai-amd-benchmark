# core-scene-input Specification

## Purpose

TBD - created by archiving change add-core-scene-input. Update Purpose after archive.

## Requirements

### Requirement: Scene framework with defined lifecycle
The game SHALL organize scenes in a registry (`SceneKey`) with a boot scene
that generates procedural textures and starts the menu flow (start screen →
main menu) instead of the play scene. The play scene SHALL only be entered
through mode/map selection or the tutorial. Scenes SHALL clean up input
listeners and timers on shutdown.

#### Scenario: Boot to play

- **WHEN** the game starts
- **THEN** the boot scene generates textures and starts the menu flow
  (start screen → main menu) without console errors, and no round is running

#### Scenario: Play entered through selection

- **WHEN** the player completes mode and map selection
- **THEN** the play scene starts with the selected mode and map

### Requirement: Animated crosshair follows the mouse
An animated crosshair SHALL follow the mouse pointer, stay clamped inside the
game canvas, pulse (scale) briefly on click, and the OS cursor SHALL be hidden
while over the canvas.

#### Scenario: Move and click
- **WHEN** the player moves the mouse and clicks
- **THEN** the crosshair tracks the pointer, pulses on the click, and never leaves the canvas

### Requirement: Mouse and keyboard controls
Left click SHALL trigger the shoot action, the bound reload key (default
`R`) or right click SHALL trigger the reload action, the bound pause key
(default `P`) or `Esc` SHALL toggle pause, and the bound fullscreen key
(default `F`) SHALL toggle fullscreen. `Esc` SHALL always toggle pause and
SHALL NOT be rebindable. Actions SHALL be emitted through a scene event
channel, not hardcoded into the crosshair.

#### Scenario: Bindings fire events
- **WHEN** the player presses the bound keys or clicks
- **THEN** the corresponding scene events (`shoot`, `reload`, `toggle-pause`, `toggle-fullscreen`) are emitted

#### Scenario: Rebound keys fire events
- **WHEN** the reload binding is changed to another key and the player presses the new key during play
- **THEN** the reload event is emitted and the old default key no longer reloads

### Requirement: Pause and tab-visibility handling
The play scene SHALL support pausing with a visible pause overlay and SHALL
pause automatically when the browser tab becomes hidden, resuming without
state corruption. The pause toggle (bound pause key or `Esc`) and the bound
fullscreen key SHALL work in every game state, including while paused, and
SHALL be ignored while the keyboard focus is on a form control (text input,
textarea, select, or contenteditable element).

#### Scenario: Tab hidden
- **WHEN** the browser tab is hidden during play
- **THEN** the game pauses; returning to the tab keeps the pause overlay visible until the player resumes

#### Scenario: Resume from auto-pause
- **WHEN** the game is paused (manually or by tab visibility) and the player presses `Esc` or the bound pause key
- **THEN** the pause overlay hides, gameplay input resumes, and no state is lost

#### Scenario: Pause keys ignored in form controls
- **WHEN** a text input, textarea, select, or contenteditable element has focus and the player presses `Esc`
- **THEN** the pause state does not change

### Requirement: Logic helpers are unit tested
Pointer clamping and pause-state transitions SHALL be implemented as pure
functions with Vitest coverage.

#### Scenario: Run tests
- **WHEN** `npm run test` runs
- **THEN** the helper tests pass

### Requirement: Configurable key bindings with capture UI
The settings SHALL expose the reload, pause, and fullscreen key bindings as
editable rows. Selecting a row SHALL enter a capture state that displays a
"press a key" hint; the next keydown SHALL rebind that action to the pressed
key code, and `Esc` SHALL cancel the capture without changing the binding.
Captured keydowns SHALL NOT also trigger gameplay actions (pause,
fullscreen) while the capture state is active.

#### Scenario: Rebind via capture
- **WHEN** the player selects the reload row and presses `T`
- **THEN** the reload binding becomes `KeyT`, the row shows the new key, and the pause state did not change

#### Scenario: Cancel capture with Esc
- **WHEN** the player selects a binding row and presses `Esc`
- **THEN** the capture ends and the previous binding is kept

#### Scenario: Capture suppresses gameplay keys
- **WHEN** a binding row is in capture state and the player presses the pause key
- **THEN** the game does not toggle pause; only the capture handling runs
