# Moorland Mayhem – Featherstorm

A cute cartoon arcade shooter for the browser, inspired by classic Moorhuhn-style shooting-gallery games – but with completely original names, graphics, sounds and texts.

![Menu](docs/images/menu.png)

## Features

- **6 game modes:** Classic Hunt (120 s), Blitz (60 s), Precision (no auto-reload, accuracy focus), Endless, Daily Challenge (deterministic daily seed) and Zen Hunt (no timer).
- **3 maps:** Nebelmoor (sunset moor), Sturmklippen (windy coast with lighthouse) and Mondbruch (night moor with full moon). Each map has its own palette, weather and exclusive targets.
- **10 target types:** Moorflatterer, Schnellfeder, Korkenzieher, Panzerpelz (2 HP, armored), Goldschnabel (rare bonus), Nebelflüsterer, Täuscher (trick target), Schwarmvögel (formation), Kurvensegler and Sturmvogel (wind event only) – each with distinct looks, movement patterns and point values.
- **3 mini-bosses:** Gromm (armored), Zickzack (fast acrobat) and Schattenflügel (night wraith) with HP bars and multi-hit fights.
- **Weapon feel:** 6-round magazine, recoil, muzzle flash, smoke particles, screen shake, hit-stop and perfect-hit detection (center of crosshair).
- **Combo & scoring system:** dynamic multiplier, streaks, multikill / longshot / trickshot / swarm bonuses, rank system D–SSS, detailed result breakdown.
- **Environment interactions & chain reactions:** windmill, bell, cans, sign, scarecrow, pumpkin, mushroom, bottle, lantern and weather vane can be shot and trigger 5+ chain reactions (e.g. bucket → bell → swarm).
- **Events:** fog, wind gusts, rain, thunderstorms, golden swarms, Featherstorm bursts, frog concerts, full moon and firefly nights.
- **Progression:** XP, levels, feather currency, achievements, challenges, unlockable maps, highscores and persistent statistics (LocalStorage, versioned save schema).
- **Audio:** fully procedural Web Audio sounds and adaptive music – no audio files needed.
- **Accessibility:** separate volume controls, fullscreen, quality settings, screen-shake / particle adjustments, crosshair size/color, color-blind mode, high-contrast and reduced-motion options, German and English UI.

## Installation

```bash
npm install
```

## Run the game (development)

```bash
npm run dev
```

Then open <http://localhost:5173/> in your browser (Chrome, Edge or Firefox).

## Production build

```bash
npm run build
npm run preview
```

## Tests

```bash
npm run test
```

Runs Vitest unit tests for the RNG, scoring, rank calculation, difficulty director, weapon system, save migration and i18n fallback.

## Controls

| Action | Input |
|---|---|
| Aim | Mouse |
| Shoot | Left click |
| Reload | Right click or `R` |
| Pause | `Esc` or `P` |
| Fullscreen | `F` |
| Debug (hitboxes, FPS) | `D` or `?debug=1` in URL |

## Game modes

| Mode | Description |
|---|---|
| Classic Hunt | 120 s, balanced difficulty – the standard round. |
| Blitz | 60 s, higher spawn rate, faster multiplier growth. |
| Precision | 120 s, no auto-reload, focus on accuracy and Perfect Hits. |
| Endless | No timer, difficulty rises continuously – play as long as you can. |
| Daily Challenge | Seeded by the date – everyone gets the same round each day. |
| Zen Hunt | No timer, relaxed music, reduced penalties. |

## Target types

| Target | Description |
|---|---|
| Moorflatterer | Common, slow bird. Easy to hit. |
| Schnellfeder | Very fast, small, sudden direction changes. |
| Korkenzieher | Flies in waves and spirals. |
| Panzerpelz | Armored, needs 2 hits, armor visibly breaks. |
| Goldschnabel | Rare golden bonus target, worth 300 points. |
| Nebelflüsterer | Partly hidden by fog, only briefly visible. |
| Täuscher | Looks valuable but causes a disadvantage (-30 points). |
| Schwarmvogel | Flies in formations; multiple quick hits give a swarm bonus. |
| Kurvensegler | Changes depth, size and speed. |
| Sturmvogel | Appears only during wind events. |

## Maps

| Map | Description |
|---|---|
| Nebelmoor | Classic moor, reeds, water, warm evening light. Default map. |
| Sturmklippen | Coast with strong wind, lighthouse, waves and rain fronts. Unlocks after your first completed game. |
| Mondbruch | Night-time mystical moor with full moon and fireflies. Unlocks at 800+ points in a round. |

## Architecture

The code is organized modularly:

```
src/
  main.ts            – Phaser bootstrap
  config.ts          – balance data (modes, maps, targets, bosses)
  rng.ts             – seeded RNG (mulberry32), daily-seed generation
  scoring.ts         – score, combo and rank calculations
  difficulty.ts      – difficulty director (bounded adaptation)
  weapon.ts          – magazine / reload logic
  flight.ts          – parametric flight paths (linear, sine, Bézier, spiral, dive)
  spawn.ts           – spawn-rule helpers
  save.ts            – versioned save handling and migration
  i18n.ts            – German / English translations
  achievements.ts    – achievement definitions and checks
  audio.ts           – procedural Web Audio manager
  textures.ts        – procedural texture generation
  game-state.ts      – shared runtime state
  scenes/
    BootScene.ts     – asset generation
    MenuScene.ts     – all menus and settings
    PlayScene.ts     – gameplay, events, chain reactions, mini-bosses
    ResultScene.ts   – result screen
```

Balance values are centralized in `config.ts`; game logic (RNG, scoring, difficulty, weapon) is kept Phaser-independent and unit-tested.

## Asset origin

All graphics and sounds are generated procedurally at runtime (Canvas drawing and Web Audio synthesis). The game loads **no** external assets and needs **no** backend.

## Extending the game

- Add a new target type by appending an entry to `TARGET_DEFS` in `src/config.ts` and adding a palette entry in `src/textures.ts`.
- Add a new mode via `MODES` in `src/config.ts`.
- Add a new map by extending `MAPS` and `generateBackground()` in `src/textures.ts`.

## Debug mode

Append `?debug=1` to the URL, or press `D` during gameplay, to show FPS, active target count, seed and difficulty factor. Hitboxes are shown when `D` is pressed.

## Known limitations

- The pause menu is shown in the same scene as gameplay, so background music does not pause.
- The game is optimized for desktop browsers; touch input is supported for shooting, but gamepad control is not yet implemented.
- The menu has been verified in Chrome/Edge-style browsers; very small displays (< 800 px wide) may show a scaled-down version of the UI.
- Endless and Zen modes have no automatic round end (by design, you can quit via the pause menu).