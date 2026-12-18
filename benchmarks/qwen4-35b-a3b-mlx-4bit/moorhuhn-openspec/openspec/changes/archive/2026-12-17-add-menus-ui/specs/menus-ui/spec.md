# Spec Delta — menus-ui

## Purpose

The full view layer of the game: every screen the player navigates outside
of live gameplay — animated start screen, main menu, mode and map selection
with unlock gating, how-to-play, the interactive tutorial, the pause menu,
settings, highscores, lifetime statistics, progress/unlocks/cosmetics, and
credits — plus the navigation exits of the results screen.

## ADDED Requirements

### Requirement: Animated start screen and main menu

The game SHALL open on an animated start screen (title, subtitle, animated
backdrop, "press/click to start") that hands off to a main menu on the first
user interaction. The main menu SHALL offer at least: start game (mode
selection), settings, highscores, statistics, progress, how-to-play, and
credits. Every menu interaction SHALL play the menu interaction sound.

#### Scenario: Boot lands on the start screen

- **WHEN** the game loads
- **THEN** the start screen is shown with title and an animation, and no
  gameplay is running

#### Scenario: First interaction opens the main menu

- **WHEN** the player clicks or presses a key on the start screen
- **THEN** the main menu appears with all listed entries

#### Scenario: Menu sound

- **WHEN** the player activates any menu entry
- **THEN** the menu interaction sound is dispatched

### Requirement: Mode selection with unlock gating

The mode selection view SHALL list all six game modes with localized labels
and SHALL mark modes whose unlock level has not been reached as locked,
showing the required player level. Locked modes SHALL not be startable.
Unlocked modes SHALL be startable and SHALL carry the selection into the
play scene. The Daily Challenge entry SHALL show today's local record when
one exists.

#### Scenario: Locked mode cannot start

- **WHEN** the player selects a mode whose unlock level exceeds the current
  player level
- **THEN** the mode is shown as locked with its level and no round starts

#### Scenario: Unlocked mode starts a round

- **WHEN** the player selects an unlocked mode
- **THEN** the mode selection is remembered and the flow proceeds to map
  selection

#### Scenario: Daily record shown

- **WHEN** a daily record exists for today and the mode list is shown
- **THEN** the Daily Challenge entry displays that record

### Requirement: Map selection with unlock gating

The map selection view SHALL list all three maps with localized labels and
procedural preview art, SHALL mark maps whose unlock level has not been
reached as locked with the required level, and SHALL start the round with
the selected mode and map when an unlocked map is chosen.

#### Scenario: Locked map cannot start

- **WHEN** the player selects a map whose unlock level exceeds the current
  player level
- **THEN** the map is shown as locked and no round starts

#### Scenario: Unlocked map starts the round

- **WHEN** the player selects an unlocked map after choosing a mode
- **THEN** a round starts in the play scene with exactly that mode and map

### Requirement: How-to-play and interactive tutorial

The game SHALL provide a short how-to-play view (controls, goals, scoring
basics) and an interactive tutorial: a guided first-round flow that explains
shooting, reloading and hitting through in-game prompts and only advances
when the player performs the action. Completing the tutorial SHALL return
the player to the main menu.

#### Scenario: Tutorial advances on action

- **WHEN** the player performs the action the tutorial asks for (e.g. fires
  a shot)
- **THEN** the tutorial advances to the next step

#### Scenario: Tutorial completion returns to menu

- **WHEN** the tutorial's final step is completed
- **THEN** the player is returned to the main menu

### Requirement: Pause menu

The pause overlay SHALL be a functional pause menu with at least: resume,
open settings, and quit to main menu. Quitting SHALL stop the round,
persist nothing mid-round, and show the main menu. The pause toggle keys
(`Esc`/`P`) SHALL keep working while the pause menu is open.

#### Scenario: Resume from pause menu

- **WHEN** the player activates resume in the pause menu
- **THEN** gameplay resumes with no state loss

#### Scenario: Quit from pause menu

- **WHEN** the player activates quit in the pause menu
- **THEN** the round is stopped and the main menu is shown

### Requirement: Settings view with live controls

The settings view SHALL provide: four volume sliders (master, music, sound
effects, ambience), a language toggle (DE/EN), quality selection, fullscreen
toggle, accessibility toggles (red-green mode, reduced motion, reduced
flashes), crosshair size and color controls, screen shake strength, and
particle density. Volume changes SHALL affect the audio engine live; the
language toggle SHALL re-render the current view's labels immediately and
persist; all other settings SHALL persist to the savegame.

#### Scenario: Volume slider affects audio live

- **WHEN** the player drags the master volume slider while a round runs
- **THEN** the audio master gain changes immediately

#### Scenario: Language toggle re-renders live

- **WHEN** the player switches the language in the settings view
- **THEN** all visible labels switch to the new language without a reload

#### Scenario: Settings persist

- **WHEN** the player changes a setting and reloads the page
- **THEN** the setting retains its new value

### Requirement: Highscore view

The highscore view SHALL list the stored highscore entries per game mode
(score, date, accuracy), sorted best-first, and SHALL show an empty state
for modes without entries.

#### Scenario: Entries listed per mode

- **WHEN** at least one round has been played in a mode
- **THEN** the highscore view shows that mode's entries sorted by score

### Requirement: Statistics view

The statistics view SHALL show the lifetime statistics from the save:
rounds played, shots fired, hits, misses, perfect hits, best score, total
score, playtime, and per-target-type hit counts.

#### Scenario: Lifetime stats shown

- **WHEN** the statistics view is opened after at least one round
- **THEN** every lifetime statistic is displayed with its current value

### Requirement: Progress and unlocks overview

The progress view SHALL show: player level and XP progress, unlocked maps
and modes (with locked ones and their unlock levels), badges, achievements,
challenges, and the current feather balance.

#### Scenario: Progress overview shown

- **WHEN** the progress view is opened
- **THEN** level, XP, unlocks, badges, achievements, challenges and the
  feather balance are displayed with their current values

### Requirement: Cosmetic shop with in-game currency only

The progress view SHALL offer the cosmetic catalogs (crosshairs, HUD
designs, weapon skins). Feather-cost cosmetics SHALL be purchasable with
in-game feathers only when the balance suffices, and unlocked cosmetics
SHALL be equippable; equipping SHALL change what the game renders (e.g. the
crosshair skin). No real-money purchase SHALL exist.

#### Scenario: Cosmetic purchase

- **WHEN** the player buys a feather cosmetic with a sufficient balance
- **THEN** the feathers are deducted, the item is owned, and the purchase
  persists

#### Scenario: Equip changes rendering

- **WHEN** the player equips an owned crosshair cosmetic and starts a round
- **THEN** the play scene renders that crosshair skin

#### Scenario: Unaffordable purchase rejected

- **WHEN** the player attempts to buy a cosmetic above their feather balance
- **THEN** nothing is deducted and the item stays locked

### Requirement: Credits view

The game SHALL provide a credits view naming the project and its stack.

#### Scenario: Credits reachable

- **WHEN** the player opens credits from the main menu
- **THEN** the credits view is shown and the player can return to the menu

### Requirement: Results screen navigation exits

The results screen SHALL keep the restart action and SHALL additionally
offer exits to the main menu and to the highscore view.

#### Scenario: Exit to menu

- **WHEN** the player activates the menu exit on the results screen
- **THEN** the main menu is shown

#### Scenario: Exit to highscores

- **WHEN** the player activates the highscore exit on the results screen
- **THEN** the highscore view is shown