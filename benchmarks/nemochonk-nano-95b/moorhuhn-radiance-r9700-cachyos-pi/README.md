# Moorland Mayhem – Featherstorm

An original, self-contained 2D cartoon arcade shooting-gallery game for the browser. Blast procedurally drawn birds, trigger bog contraptions, build combos, and survive the Featherstorm. No backend, accounts, purchases, or runtime asset downloads are required.

## Quick start

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). The dev server binds to `0.0.0.0` for LAN use.

```bash
npm run build       # Strict TypeScript check + production Vite build
npm run preview     # Serve the production build
npm test            # Vitest logic suite
npm run lint        # ESLint
```

The production output is written to `dist/` and can be hosted on any static web server.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Aim | Mouse movement | Drag/tap pointer |
| Shoot | Left mouse button | Tap the playfield |
| Reload | `R` or right mouse button | Reload button in the ammo HUD |
| Cancel reload | Reload input while reloading | Reload button while reloading |
| Pause / resume | `Escape` or the pause button | Pause button |
| Fullscreen | Fullscreen button in menus | Browser fullscreen support |

Audio starts only after the first user gesture, as required by browser autoplay policies. The game pauses when the browser tab becomes hidden.

## Game modes

- **Classic Hunt** — 120 seconds, balanced spawning, dynamic difficulty, and a staged event finale.
- **Blitz** — 60 seconds, faster spawns, shorter combo windows, and a quicker multiplier curve.
- **Precision** — limited reserve ammunition and no automatic reload; accuracy and Perfect Hits matter.
- **Endless** — increasing difficulty and generated events until you end the round from the pause menu.
- **Daily Challenge** — a local-date seed (`daily-YYYY-MM-DD`) for reproducible event and spawn rules, with a separate local daily highscore.
- **Zen Hunt** — no hard timer, longer combo windows, and reduced pressure.
- **Tutorial** — a short interactive practice round accessible from How to Play.

All six main modes and all three locations are available from the start. Levels unlock crosshair colors and the Mint weapon skin; there is no pay-to-win currency or monetization.

## Locations

- **Mistbog / Nebelmoor** — warm sunset, reeds, mist banks, timber, water, and bog contraptions.
- **Storm Cliffs / Sturmklippen** — coastal wind, rain fronts, waves, a lighthouse, and fast storm birds.
- **Moonbreak / Mondbruch** — full moon, fireflies, luminous plants, ghost lights, and mysterious events.

Each location has layered backgrounds, foreground framing, animated weather, unique interactive object layouts, and its own chain reactions.

## Targets and bosses

The ten regular target families are:

1. Moorflatterer — common, slow, and easy to hit.
2. Schnellfeder — small, fast, and abruptly changing direction.
3. Korkenzieher — spiral and loop flight.
4. Panzerpelz — three hits with visibly breaking armor stages.
5. Goldschnabel — rare, shimmering bonus target.
6. Nebelgeflüster — fog-dependent visibility.
7. Täuscher — a decoy that punishes the combo.
8. Schwarmvögel — formations with flock bonuses.
9. Kurvensegler — depth changes scale, speed feel, and value.
10. Sturmvogel — active during wind and storm events.

Three mini-bosses appear during boss events: an armored bog bird, a fast acrobat, and a night whisperer. Bosses have health bars, phase feedback, introduction effects, and large rewards.

## Scoring and progression

Scores combine base value, speed, depth, size, precision, combo multiplier, event multiplier, longshot/trickshot bonuses, flock bonuses, and multikill bonuses. Inner-circle hits are **Perfect Hits**. Misses soften or break the combo but do not erase the round.

The result screen includes accuracy, shots, misses, Perfect Hits, highest combo, best hit, average reaction time, target families, event/chain bonuses, rank (D through SSS), personal best, XP, and bog feathers. Settings, statistics, achievements, challenges, highscores, unlocks, and cosmetics are stored in `localStorage` under `moorland-mayhem-save-v2`.

## Interactive chains and events

Objects such as windmills, lanterns, cans, bells, buckets, mushrooms, water, scarecrows, pumpkins, bottles, fireflies, and ghost lights are clickable. Chains include:

- reeds → bucket → bell → firefly → ghost flock
- lantern → mushroom → scarecrow
- pumpkin → wagon → bell bonus
- weathervane → water slow-motion
- cliff vane → lighthouse multiplier
- moon mushroom → firefly slow-motion

Dynamic events include fog, crosswind, thunderstorms, golden flocks, full moon, mass starts, bonus balloons, rain fronts, frog concerts, firefly nights, time rifts, boss appearances, and Featherstorm.

## Architecture

```text
src/
  config.ts                 Central balance tables and content metadata
  types.ts                  Shared strict TypeScript contracts
  i18n.ts                   German/English dictionaries and fallbacks
  audio.ts                  Procedural Web Audio manager
  logic/
    rng.ts                  Seeded PRNG and daily seeds
    scoring.ts              Score, combo, rank, difficulty director
    weapon.ts               Magazine/reload state machine
    spawn.ts                Spawn rules and flight-path sampling
    events.ts               Deterministic event scheduling
    save.ts                 Versioned save migration and storage
    achievements.ts         Achievement conditions
  game/
    GameScene.ts            Round lifecycle, input, combat, chains, HUD bridge
    MenuScene.ts            Animated menu scene
    targetManager.ts        Spawning, formations, bosses, hit testing
    entities.ts             Target and environment entities
    world.ts                Parallax, weather, objects, balloons
    backgrounds.ts          Procedural location paintings
    textures.ts             Procedural birds, objects, particles, crosshair
    effects.ts              Pooled particles, popups, hit feedback
    content.ts              Location layouts, chains, event schedules
    result.ts               Result and challenge calculations
  ui/
    AppUI.ts                Menus, settings, persistence, scene switching
    templates.ts            Accessible HTML screens and HUD
  styles.css                Responsive cartoon UI and HUD
```

Gameplay rules are kept separate from Phaser rendering where practical. The seeded PRNG, scoring, combo, weapon, spawn, event, save, achievement, and localization modules are directly unit-testable.

## Assets and audio

All visual assets are original procedural Canvas drawings generated at runtime: birds, armor stages, bosses, landscapes, objects, particles, and crosshairs. All sound effects, ambience, and music are synthesized with the Web Audio API. There are no external image, font, music, or sound dependencies and no protected Moorhuhn assets.

## Debug mode

In development only, enable **FPS / Debug (DEV)** in Settings. The HUD can show FPS, active targets, particles, pool size, difficulty, seed, and target hitbox circles. This overlay is not shown in production.

## Performance and cleanup

The game uses fixed 1280×720 logical coordinates with aspect-fit scaling, quality levels, pooled particles, bounded audio voices, capped particle counts, scene-owned timers, input cleanup, and visibility pausing. Scene switches explicitly stop the previous scene to avoid duplicate loops.

## Known limitations

- Gamepad mapping is not currently implemented; mouse, keyboard, and pointer/touch input are supported.
- Daily seeds reproduce content rules and round-relative flight paths; very large frame-rate differences can still change exact spawn timing by a frame.
- Highscores and progression are local to one browser profile; there are no online leaderboards or cloud saves.
- Fullscreen availability depends on the browser and device.
- The art direction is intentionally procedural vector-cartoon rather than hand-painted bitmap art.

## Contributing / extending

Add new balance values in `src/config.ts`, new location data in `src/game/content.ts`, new targets in `src/types.ts` + `src/config.ts` + `src/game/textures.ts`, and pure rules in `src/logic/` with a colocated Vitest file. Keep new assets procedural or check them into the repository; do not add runtime CDN dependencies.
