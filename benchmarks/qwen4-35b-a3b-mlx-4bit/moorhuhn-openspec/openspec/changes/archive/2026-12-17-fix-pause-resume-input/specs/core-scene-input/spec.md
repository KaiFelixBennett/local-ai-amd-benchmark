# core-scene-input delta

## MODIFIED Requirements

### Requirement: Pause and tab-visibility handling
The play scene SHALL support pausing with a visible pause overlay and SHALL
pause automatically when the browser tab becomes hidden, resuming without
state corruption. The pause toggle (`Esc`/`P`) and fullscreen (`F`) SHALL
work in every game state, including while paused, and SHALL be ignored while
the keyboard focus is on a form control (text input, textarea, select, or
contenteditable element).

#### Scenario: Tab hidden
- **WHEN** the browser tab is hidden during play
- **THEN** the game pauses; returning to the tab keeps the pause overlay visible until the player resumes

#### Scenario: Resume from auto-pause
- **WHEN** the game is paused (manually or by tab visibility) and the player presses `Esc` or `P`
- **THEN** the pause overlay hides, gameplay input resumes, and no state is lost

#### Scenario: Pause keys ignored in form controls
- **WHEN** a text input, textarea, select, or contenteditable element has focus and the player presses `Esc`
- **THEN** the pause state does not change