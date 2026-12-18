# Spec Delta — core-scene-input

## MODIFIED Requirements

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