# Proposal

## Why

The game currently boots straight into a round and ends on a results screen
whose only exit is "play again" — there is no main menu, no mode/map
selection, no settings view, no highscore/statistics/progress pages, no
how-to-play or tutorial, and the pause overlay is a dead end. `prompt.md`
requires a full set of views ("Benutzeroberfläche": animated start screen,
main menu, mode/map select, how-to-play, interactive tutorial, pause menu,
settings, results, highscores, stats, progress/unlocks, achievements,
credits) and acceptance criterion 2 requires "a full round playable from the
main menu to the results screen". All underlying systems (modes, maps,
progression, unlocks, cosmetics, highscores, stats, audio) already exist;
this change builds the UI layer that exposes them.

## What Changes

- New scene registry entries and scenes: `Menu` (animated start screen →
  main menu), `ModeSelect`, `MapSelect`, `HowTo`, `Tutorial` (interactive
  first-run flow on top of the play scene), `SettingsView`, `Highscores`,
  `StatsView`, `ProgressView` (level/unlocks/cosmetics with feather
  purchases and equip), `Credits`.
- Boot now starts the menu flow instead of the play scene; the play scene is
  only entered through mode/map selection (or the tutorial).
- Pause overlay becomes a real pause menu: resume, settings, quit to menu.
- Results screen gains "menu" and "highscores" exits alongside restart.
- Settings view: four volume sliders (live-affecting the audio engine),
  language toggle (DE/EN, applied live), quality, fullscreen, accessibility
  toggles (colorblind, reduced motion, reduced flashes), crosshair size/
  color, screen shake, particle density.
- Mode/map select enforce unlock gating from the save (locked entries shown
  with their unlock level); Daily shows today's record.
- Highscore view lists per-mode top entries; stats view shows lifetime
  statistics; progress view shows level/XP, unlocks, badges, achievements,
  challenges and the cosmetic shop (buy with feathers, equip).
- Equipped crosshair cosmetic and crosshair size/color settings are rendered
  by the play scene; menu interactions play `sfx:menu`.
- New i18n keys (DE/EN) for all views; language changes re-render the active
  view live.

## Capabilities

### New Capabilities

- `menus-ui`: The full view layer — animated start screen, main menu,
  mode/map selection with unlock gating, how-to-play, interactive tutorial,
  pause menu, settings view with live volume/language/accessibility controls,
  highscore/stats/progress/achievements/credits views, and the results
  screen's menu exits.
- `hud`: The in-game HUD requirements — time, score, combo/multiplier, ammo,
  event status, challenge progress and boss status — plus equipped cosmetic
  rendering (crosshair skin/size/color, HUD design).

### Modified Capabilities

- `core-scene-input`: Boot starts the menu flow instead of the play scene;
  the scene registry grows with the new view scenes.
- `round-results`: The results screen gains navigation exits (main menu,
  highscores) in addition to restart.

## Impact

- New code: `src/game/scenes/` (Menu, ModeSelect, MapSelect, HowTo,
  Tutorial, SettingsView, Highscores, StatsView, ProgressView, Credits),
  `src/game/ui/` (shared widgets: button, slider, panel, list),
  `src/game/hud/` (HUD composition + cosmetic crosshair rendering),
  `src/core/ui/` (pure view-model helpers: unlock gating display, settings
  view model, highscore/stats/progress row builders) with Vitest coverage.
- Modified: `BootScene` (start menu), `SceneKey` (new keys), `main.ts`
  (scene list + dev hook), `PlayScene` (pause menu, tutorial mode, cosmetic
  crosshair, HUD challenge/boss rows), `ResultsScene` (menu exits),
  `AudioSystem` (menu sfx already in catalog; no API change),
  `dictionaries.ts` (many new DE/EN keys), `schema.ts`/`migrate.ts` (only if
  a new persisted field is needed — planned: none).
- No backend, no runtime assets; all views are Phaser-rendered with the
  existing procedural texture pipeline.