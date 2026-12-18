# core-scene-input

## ADDED Requirements

### Requirement: Scene framework with defined lifecycle
The game SHALL organize scenes in a registry (`SceneKey`) with a boot scene
that generates procedural textures and a play scene shell. Scenes SHALL clean
up input listeners and timers on shutdown.

#### Scenario: Boot to play
- **WHEN** the game starts
- **THEN** the boot scene generates textures and starts the play scene without console errors

### Requirement: Animated crosshair follows the mouse
An animated crosshair SHALL follow the mouse pointer, stay clamped inside the
game canvas, pulse (scale) briefly on click, and the OS cursor SHALL be hidden
while over the canvas.

#### Scenario: Move and click
- **WHEN** the player moves the mouse and clicks
- **THEN** the crosshair tracks the pointer, pulses on the click, and never leaves the canvas

### Requirement: Mouse and keyboard controls
Left click SHALL trigger the shoot action, `R` or right click SHALL trigger the
reload action, `Esc`/`P` SHALL toggle pause, and `F` SHALL toggle fullscreen.
Actions SHALL be emitted through a scene event channel, not hardcoded into the
crosshair.

#### Scenario: Bindings fire events
- **WHEN** the player presses the bound keys or clicks
- **THEN** the corresponding scene events (`shoot`, `reload`, `toggle-pause`, `toggle-fullscreen`) are emitted

### Requirement: Pause and tab-visibility handling
The play scene SHALL support pausing with a visible pause overlay and SHALL
pause automatically when the browser tab becomes hidden, resuming without
state corruption.

#### Scenario: Tab hidden
- **WHEN** the browser tab is hidden during play
- **THEN** the game pauses; returning to the tab keeps the pause overlay visible until the player resumes

### Requirement: Logic helpers are unit tested
Pointer clamping and pause-state transitions SHALL be implemented as pure
functions with Vitest coverage.

#### Scenario: Run tests
- **WHEN** `npm run test` runs
- **THEN** the helper tests pass