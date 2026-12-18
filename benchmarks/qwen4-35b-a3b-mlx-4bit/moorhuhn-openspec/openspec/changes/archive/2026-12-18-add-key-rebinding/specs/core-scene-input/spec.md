# core-scene-input delta

## MODIFIED Requirements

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

## ADDED Requirements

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