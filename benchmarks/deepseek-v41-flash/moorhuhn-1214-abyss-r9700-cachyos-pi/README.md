# Moorland Mayhem – Featherstorm

An original, wholesome 2D arcade shooting gallery for the browser. Aim a hand-drawn moorland revolver, pop whimsical birds and props, chain reactions together, survive mini-bosses, and chase high scores across seven modes and four atmospheric maps. Everything visible and audible is generated at runtime from code — no external art, audio, backend, or pay-to-win systems.

![Phaser 3](https://img.shields.io/badge/Phaser-3.90-6d5efc) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6) ![Vite](https://img.shields.io/badge/Vite-7-646cff) ![Tests](https://img.shields.io/badge/tests-Vitest-4fc08d)

## Features

- 120-second Classic Hunt rounds with escalating phases, dynamic difficulty, seeded spawns and a live event director.
- 15 target types plus 3 multi-phase mini-bosses, each with its own silhouette, flight behaviour, hitbox, sound and quips.
- 4 maps with parallax skies, animated vegetation, weather, fog/lighting layers, exclusive targets and interactive props.
- 8 multi-step chain reactions, hidden objects, weather events, combo/perfect-hit scoring, trickshots and multikills.
- 7 playable modes, local XP/level progression, feathers, unlockable maps/modes, cosmetic crosshairs/HUD designs/weapon skins, 11 badges, 13 achievements and 8 challenges.
- Procedural Web Audio music and SFX, fully local LocalStorage saves (schema v3), German/English UI, accessibility options and fullscreen.
- Object pooling, capped particles, deterministic game logic separated from rendering, and Vitest coverage for core systems.

## Requirements

- Node.js 20+ and npm
- A modern desktop browser (Chrome, Edge or Firefox) with mouse; touch input also fires through pointer events.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173/` and click **Enter the Moor**. Add `?debug` to the URL for the development diagnostics overlay.

Other scripts:

```bash
npm run build          # TypeScript strict check + production bundle in dist/
npm run preview        # serve the production bundle on http://127.0.0.1:4173/
npm run test           # Vitest logic suite
npm run lint           # ESLint
npm run format:check   # Prettier check
npm run format         # Prettier write
```

The project must start from `npm install` + `npm run dev` without manual edits. There are no runtime network requests.

## Controls

| Input                   | Action                                                  |
| ----------------------- | ------------------------------------------------------- |
| Left click / tap        | Fire at the crosshair position                          |
| Right click or `R`      | Tactical reload (reload can be cancelled/re-triggered)  |
| `Esc`                   | Pause / resume the round                                |
| `F`                     | Toggle fullscreen                                       |
| Settings → Key bindings | Rebind reload, pause and fullscreen keys                |
| Settings → Crosshair    | Size, six colours, colour-blind and high-contrast modes |

The revolver holds six shots, automatically reloads when empty, shows ready/empty/reloading states, and adds recoil, muzzle flash, smoke, hit markers, floating points, screenshake and audio feedback.

## Modes

| Mode            | Rules                                                                        |
| --------------- | ---------------------------------------------------------------------------- |
| Classic Hunt    | 120 s balanced round, dynamic difficulty, full event director                |
| Blitz           | 60 s, dense spawns, fast multiplier growth, very short combo window          |
| Precision       | 75 s, limited reserve ammo, no auto-reload, accuracy/perfect-hit focus       |
| Endless         | No timer, continuously rising difficulty and random events                   |
| Daily Challenge | Deterministic seed from the local calendar date; stores a local daily record |
| Zen Hunt        | Relaxed round, gentler combo decay and penalties, calmer music               |
| Featherstorm    | Unlockable 80 s chaos mode: feather storm, minute-long events, 3 boss phases |

## Maps

| Map          | Character                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------------- |
| Nebelmoor    | Warm evening moor, reeds, water, fog banks, rotten timber, rope/bucket/bell chain and frog concert |
| Sturmklippen | Windy coast, lighthouse, waves, rain fronts, fast flight paths, storm-vole and rain-front chains   |
| Mondbruch    | Mystic moonlit moor, glowing plants, ghost lights, moon moths and firefly nights                   |
| Dämmerwald   | Unlockable ancient forest with firefly night, frost feathers, golden swarm chain and night boss    |

Each map has its own palette, parallax layers, foreground occluders, weather, ambient bed, interactive props, hidden objects and at least one exclusive chain/event.

## Targets, Bosses and Events

**Targets (15):** Moorflatterer, Schnellfeder, Korkenzieher, Panzerpelz (staged armour), Goldschnabel, Nebelflüsterer, Täuscher (troll hit), Schwarmvögel, Kurvensegler, Sturmvogel, Schilfgeist, Klippenstürzer, Mondfalter, Frostfeder, Balloon.

**Mini-bosses (3):** Armoured Moorhen (`boss_armored`), Acrobat (`boss_acrobat`) and Night Illusionist (`boss_night`) — each has a three-phase health bar, phase-specific movement, illusion/armour reactions, intro banner, special audio and completion rewards.

**Events (12):** Fog, Crosswind, Storm, Golden Swarm, Full Moon, Reed Rush, Balloons, Rain Front, Frog Concert, Firefly Night, Time Rift and Featherstorm. Events are announced with banners and change mechanics, colour, soundscape or flight paths.

**Scoring:** base value, speed, depth, size, hit precision (Perfect Hit), combo multiplier, streak, remaining-time bonus, event multiplier, swarm/multikill/longshot/trickshot bonuses and visible round-end breakdown with D–SSS ranks. Misses dent the combo without destroying the round.

## Progression, Accessibility and UI

- Earn XP and feathers only through play. Dämmerwald unlocks at level 3 + 900 feathers; Featherstorm mode at level 2 + 600 feathers. Cosmetics cover crosshairs, HUD designs and weapon skins — never pay-to-win.
- Screens: animated start screen, main menu, mode select, map select, guide + 5-step interactive tutorial, HUD, pause menu, settings, results, highscores (mode filters + daily records), stats, progress/unlocks, achievements/challenges, credits.
- Settings: master/music/SFX/ambient volumes, quality tiers, screenshake, particle density, crosshair size/colour, red-green colour-blind mode, high-contrast hit markers, reduced motion, reduced flashes, fullscreen, key rebinding and German/English language with browser detection and German fallback.
- Saves persist settings, profile, unlocks, achievements/challenges, stats, daily records and highscores under `moorland-mayhem-featherstorm-save`.

## Architecture

| Path               | Responsibility                                                                                                                                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/main.ts`      | App shell, save lifecycle, Phaser boot, UI/audio wiring, round progression                                                                                                                                 |
| `src/config/`      | Typed data tables: targets, bosses, modes, maps/props/chains, events, balance, progression                                                                                                                 |
| `src/core/`        | Deterministic logic: seeded RNG/daily seed, scoring, combo, weapon state machine, difficulty director, spawn rules, save v3 + migrations, achievements/challenges, i18n, event bus, procedural audio/music |
| `src/game/`        | Phaser scene, flight paths, procedural art/map layers, stage props/chains, particles, scene data                                                                                                           |
| `src/ui/gameUI.ts` | HTML/CSS screens, HUD, menus, event bindings and accessibility classes                                                                                                                                     |
| `src/i18n/`        | Symmetric German/English translation tables with fallback                                                                                                                                                  |
| `src/styles.css`   | Responsive 16:9 shell, hand-made visual theme, reduced-motion/high-contrast variants                                                                                                                       |
| `tests/`           | Vitest suites for scoring, combo, ranks, RNG/daily, difficulty caps, spawn, weapon/reload, save migration, achievements and i18n                                                                           |

Logic is deterministic and testable in isolation; Phaser scenes communicate through an event bus (`hud`, `banner`, `tutorial`, `roundEnd`, `debug`, `quip`). Gameplay uses seeded RNG, object pools, particle caps and scene-level disposal. Save migration upgrades older versions to schema 3.

## Asset Origin and Extensibility

All birds, bosses, props, map layers, particles, UI styling, sounds and music are original and generated procedurally in code (Canvas/Phaser Graphics textures and Web Audio synthesis). No third-party game assets, copied characters, logos or tracks are used.

To extend the game:

1. Add data entries in `src/config/` (target/boss, mode, map props/chains, event, progression definitions).
2. Add procedural drawing/behaviour in `src/game/artCore.ts`, `mapArt.ts`, `flight.ts` and `mapStage.ts` if needed.
3. Add translation keys symmetrically to `src/i18n/translations.ts`.
4. Add focused Vitest cases for new deterministic rules.

## Debug Mode

Available only in development with `?debug` (for example `http://127.0.0.1:5173/?debug`). The overlay reports FPS, active targets/particles, spawn phase, difficulty factor, seed, hitboxes and pool usage. Development globals exposed for verification: `window.__moorland`, `window.__moorlandHud`, `window.__moorlandDebug`, `window.__moorlandLastSummary`. The normal production UI never shows debug rectangles.

## Known Limitations

- Local single-player only: no backend, online leaderboards or cross-device sync.
- Gamepad input is not mapped; mouse/keyboard and pointer/touch shooting are supported.
- Fullscreen depends on browser support and a user gesture; if unavailable a localized toast explains it.
- Audio starts after the first user interaction, as required by browser autoplay policies.
- Touch is pointer-based; the UI is responsive but optimized for desktop 16:9.
- Debug overlay/globals are dev-only (`?debug`); production builds intentionally omit debug visuals.

## Verification

Core logic is covered by the Vitest suite; production build runs strict TypeScript checking. Browser verification was performed with agent-browser at 1280×720 against the dev server: start/menu navigation, all modes and maps, tutorial completion, shooting/reload/pause/end-round, mini-boss phases and defeat, chain reaction, hidden objects, daily record, highscores filters, stats/achievements/progress/cosmetics, language/settings/keybinds, fullscreen, reload persistence and console-error checks.
