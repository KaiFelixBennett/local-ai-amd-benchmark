# Moorland Mayhem – Featherstorm

A fast, juicy 2D arcade shooter in the spirit of Moorhuhn: fully procedural assets
(every sprite is generated with Canvas2D at boot, every sound is synthesized with
WebAudio), three hand-crafted moor landscapes, seven game modes, chain-reaction
contraptions, mini-bosses, a living difficulty director, and a complete menu/HUD/save
stack — zero external assets.

## Quick start

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # 62 unit tests (pure logic layer, Vitest)
npm run build    # tsc --noEmit + vite build → dist/
npm run preview  # serve the production build
```

No assets are downloaded or fetched at runtime; the game runs fully offline.

## Controls

| Input            | Action                                        |
| ---------------- | --------------------------------------------- |
| Mouse            | Aim (crosshair follows pointer)               |
| Left click       | Shoot                                         |
| Right click / R  | Reload (auto-reload when empty)               |
| Esc / P          | Pause (in-game pause menu with save-resume)   |
| Gamepad          | Left stick aims, A shoots, RT reloads, Start pauses |
| F3 (debug)       | Toggles live perf overlay (FPS, pools, spawns) |

## Game systems

- **10 target types** (plus 3 mini-bosses): flutterers, sprinters, cork-screws,
  armoured birds (damage layers), golden birds, ghost birds that phase through
  decoys, swarms, curve-sailors, dive-bombers, and per-map bosses with armor plates.
- **9 path types** (all pure functions in `src/logic/paths.ts`): linear, Bézier,
  sine-weaving, spiral-in, dive, zigzag, hover-stop, depth (z-scaling), climb —
  plus formation waves.
- **Chain reactions**: shoot a windmill → it startles a flock → flock scatters
  neighbouring birds; lanterns ignite, cans pop, bells toll, domino signs topple.
  Chains multiply score and feed the combo machine.
- **Combo machine**: chained kills within a shrinking window raise a multiplier,
  with milestone banners, per-window multikill bonuses, and perfect-hit bonuses.
- **Difficulty director**: seeds a spawn schedule per round (deterministic per
  seed), ramps pressure toward the end, schedules event windows and the boss.
- **Dynamic events** (14): golden flock, enemy swarm wave, wind gusts that curve
  shots, weather switches (rain/fog/snow/fireflies), darkness, ammo cache drops,
  bell tolls, and more.
- **Ammo model**: magazine + reserve with a full reload state machine (tactical
  vs empty reload), low-ammo tension feedback, and kill-streak ammo bonuses —
  all in a pure module with tests.
- **Daily challenge**: date-seeded modifier set + a small shop (perks purchased
  with lifetime coins), all deterministic from the seed.
- **Progression**: XP/levels from lifetime stats, unlockable modes/maps, 24
  achievements & seeded daily challenges, persistent per-type stats, accuracy tracking, highscores per
  mode, deterministic ranks.

## Polish

60 FPS target with entity pooling (per-type pools, pooled tweens), hitstop,
screen shake, damage numbers, hitmarkers, kill flash, parallax layers per map,
weather particles, procedural ambient soundscapes, a three-mood procedural music
engine (calm → intense → boss) that follows the difficulty director, and an
adaptive quality system that trims particles on weak devices.

## Architecture

```
src/
  logic/      pure, deterministic game logic — 100% unit tested, no Phaser import
    rng.ts        mulberry32 + FNV-1a string seeds (all gameplay randomness)
    paths.ts      9 parametric path evaluators + formations
    spawn.ts      seeded schedule builder (spawns, events, boss slots, weather)
    difficulty.ts pressure director that retimes spawns dynamically
    combo.ts      combo window/multiplier state machine
    scoring.ts    point flow: base → combo → multikill → perfect → chain → event
    ammo.ts       weapon/ammo state machines
    save.ts       localStorage save + schema migrations (v1 → v3)
    i18n.ts       DE/EN string tables with fallback + browser-language default
    stats.ts      lifetime stat tracking (accuracy, per-type, chains)
    achievements / rank / challenges (seeded dailies)
  config/     data-driven balance: targets, modes, maps, events, challenges, balance
  core/       bus (typed events), state (save singleton), audio (WebAudio synth +
              music moods + ambience), assets (Canvas2D → Phaser textures), atlas
  entities/   TargetEntity — pooled, data-driven, depth-scaled, damage-layered
  scenes/     Boot (generates ~100 textures) → Menu → Game (pooled, deterministic)
  ui/         DOM overlay: start, menu, modes, maps, howto, settings, highscores,
              stats, progress, achievements, results, pause, HUD, popups, banners
  main.ts     wiring: game bootstrap, first-gesture audio unlock, UI actions
```

- Deterministic core: identical seed + identical inputs → identical round.
- `scripts/qa.mjs` / `scripts/probe.mjs` — Playwright end-to-end sanity pass
  (menus → round → shooting → reload → pause → results → persistence → reload).

## Settings

Language (DE/EN, auto by browser), volumes (master/music/SFX), hitstop, screen
shake, crosshair style & size, weather strength, damage numbers, flash intensity,
fullscreen. Everything persists via versioned localStorage saves.

## Tests

- 62 unit tests (Vitest) cover the logic layer: RNG determinism, path monotonicity,
  spawn schedule determinism + phase budgets, scoring flows, combo machine, ammo
  state machines, save migrations, i18n fallback, stats/achievements/rank.
- `npm test` — pure logic; `node scripts/qa.mjs` — browser QA (dev server + the
  game actually responding to clicks, reloads, pause, results, persistence).

MIT licensed. Birds were generated with love and `arc()`.
