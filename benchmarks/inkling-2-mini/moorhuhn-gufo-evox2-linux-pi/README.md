# Moorland Mayhem – Featherstorm

A fully procedural, humorous 2D cartoon arcade shooter for the browser.
Shoot moor-birds, chain environments, trigger events, and chase personal bests — all with zero external assets.

- **Phaser 3** game rendering (procedural HUD overlay)
- **Vite + TypeScript** (strict), **Vitest** for core-logic tests
- **Vanilla DOM** menu layer with i18n (German-first, English fallback)
- **No external files**: every texture, color, and sound is generated at runtime

## Requirements

- Node.js 22+ (developed with Node 24+)
- A modern browser (Chrome / Edge / Firefox)

## Quick start

```bash
npm install
npm run dev        # local dev server on http://localhost:5173
```

Then open http://localhost:5173 and click **Play** (or the highlighted Play button on the main menu).

| Command           | Purpose                               |
| ----------------- | ------------------------------------- |
| `npm run dev`     | Vite dev server with HMR              |
| `npm run build`   | Production build to `dist/`           |
| `npm run preview` | Serve the production build locally    |
| `npm run test`    | Vitest suite (core logic)             |
| `npm run lint`    | ESLint over `src`, `tests`, `scripts` |
| `npm run format`  | Prettier write                        |

## Controls

| Input                              | Action                              |
| ---------------------------------- | ----------------------------------- |
| **Mouse**                          | Aim (crosshair follows the pointer) |
| **Left click**                     | Shoot                               |
| **Right click / `R`**              | Reload                              |
| **Pause / `P`**                    | Pause / resume                      |
| **End round** (HUD button / `Esc`) | End the round and see the results   |

> Note: `Esc` opens/closes the pause overlay in the browser (browser-reserved in some contexts); the HUD **Pause** button and **End round** button are the canonical controls.

## Modes

| Mode          | Flavor                                                        |
| ------------- | ------------------------------------------------------------- |
| **Classic**   | 120 s · 6-shot mag (unlimited reserve) · combo window 1900 ms |
| **Blitz**     | Fast ramp, blitz-pressure builds over time                    |
| **Precision** | 84-round limited reserve, slower reload                       |
| **Endless**   | Unlimited time · difficulty ramps forever                     |
| **Daily**     | Deterministic seed per day · record tracked per day           |
| **Zen**       | Low difficulty cap, no penalty combo                          |

## Maps

| Map        | Theme                    | Exclusive target                |
| ---------- | ------------------------ | ------------------------------- |
| **Moor**   | Windswept grazing meadow | Korkenzieher (corkscrew bird)   |
| **Cliffs** | Windy cliffs & water     | Sturmvogel (Stormbird)          |
| **Moon**   | Quiet night on the Moon  | Nebelflüsterer (Mist whisperer) |

## Targets (13 kinds)

Moor-birds with distinct flight patterns and behaviors, including `panzerpelz` (armored, 3 plates), `blittersturmvogel` (storm flock), `goldschnabel` (rare gold), `herold` (event banner bird), `nutzvogel` (elite), plus `korkenzieher` (map exclusive), `sturmvogel` (map exclusive), `nebelfluesterer` (map exclusive), and normal `flatterer` / `schnatterling` / `stampfer` / `kronenschwanz` / `zaunsterher` / `vogelschlag`.

## Systems

- **Scoring** — base points + speed/precision/depth/size/perfect/longshot/trickshot/multikill/swarm/streak bonuses, multiplied by combo & event multipliers.
- **Combos** — windowed streaks with tiered multiplier and milestone call-outs.
- **Difficulty director** — bounded, smoothed, fully deterministic given the same inputs (hit rate, reaction time, combo, time left).
- **Chains** — interactive environment: smashing flasks/watering cans/etc. triggers chain-reaction events, spawns, points, shakes and sound.
- **Events** — 12 timed events (fog, wind, storm, golden swarm, full moon, time rift, fireflies…).
- **Mini-bosses** — spawn at ~22% and ~62% of the round, with phases.
- **Achievements & challenges** — cumulative stats persist across sessions; per-run streak/accuracy/swarm challenges.
- **Progression** — XP / 7+ levels; achievements unlock at fixed level thresholds.
- **Savegame** — `localStorage` (`moorland-mayhem-featherstorm:v1`, version 2) with migration from older versions.

## Debug

In dev mode (`npm run dev`) a small overlay appears in the top-left corner showing live FPS, target count, particle count, difficulty, combo, state, and elapsed time. It is disabled in production builds.

## Project layout

```
src/
  core/        # pure, Phaser-free logic: scoring, combo, difficulty, spawn, save,
               # i18n, rng, settings, achievements, challenges, ammo, types, config
  game/        # Phaser layer: GameScene, Bird, particles, Scenery, Environment,
               # textures, systems (Popups, Events, Chains)
  ui/          # DOM layer: AppController, HUD, screens, i18n glue
  audio/       # AudioManager (WebAudio synth)
  engine/      # Phaser game bootstrap
  main.ts      # entry point (boot + frame scaling)
tests/         # Vitest suite for the pure core
scripts/       # Playwright-based smoke/verification harnesses (dev tooling)
```

The core under `src/core/` is deliberately Phaser-free and DOM-free so it can be unit-tested headlessly.

## Persistence & limits

- Saves live in `localStorage` and survive reloads; there is no backend.
- Clearing browser data resets everything (Settings → Data → Reset).
- The Daily challenge is deterministic per local date; different browsers/devices on the same day see the same world, but progress is per-device.
- Audio requires a user gesture (browser autoplay policy); it unlocks on the first click/keypress.
- Headless verification with Playwright uses SwiftShader, so FPS numbers there are not representative of GPU-backed browsers.

## License & credits

All artwork, sounds and text are procedurally generated in-repo. No external assets or copyrighted material are used. This project is an original work for educational/demo purposes.
