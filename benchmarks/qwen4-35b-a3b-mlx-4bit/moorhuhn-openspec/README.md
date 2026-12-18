# Moorland Mayhem – Featherstorm

A Moorhuhn-inspired 2D arcade shooting game that runs entirely in the
browser. Round-based target shooting on the moor: aim with the mouse, fire
with a click, keep the combo alive, survive the Difficulty Director, and
chase an SSS rank. No backend, no downloads — every visual and every sound
is generated procedurally at runtime.

**Stack:** Vite · TypeScript (strict) · Phaser 3 · Vitest · ESLint + Prettier

---

## Installation

Requires Node.js 20 or newer.

```bash
npm install
```

## Development

```bash
npm run dev
```

Vite serves the game on `http://localhost:5173` with hot reload. The game
canvas is a fixed 1280×720 (16:9) logical resolution that scales to the
window.

## Production build

```bash
npm run build     # type-check (tsc --noEmit) + production bundle into dist/
npm run preview   # serve the production build locally
```

## Tests & quality

```bash
npm run test        # Vitest, engine-agnostic core logic (48 files, 321 tests)
npm run test:watch  # watch mode
npm run lint        # ESLint
npm run format:check
```

All game logic lives in `src/core` and is deliberately free of Phaser
imports, so it is fully unit-testable in Node: seeded RNG, spawn director,
Difficulty Director, scoring/combo, mode rules, map content, environment
chain reactions, dynamic events, mini-boss logic, progression, save
migration, localization, accessibility math, and the weapon state machine.

## Controls

| Action | Input |
| --- | --- |
| Aim | Mouse |
| Shoot | Left click |
| Reload | `R` (default) or right click |
| Pause | `Esc` (fixed) or `P` (default) |
| Fullscreen | `F` (default) |

Reload, pause, and fullscreen keys are rebindable in **Settings → General**
(press the key button, then press the new key; `Esc` cancels). Bindings are
stored as physical key codes and persist in LocalStorage. The magazine holds
6 shots; firing an empty magazine triggers an empty click, and most modes
auto-reload.

## Game modes

| Mode | Duration | Rule twist |
| --- | --- | --- |
| **Classic Hunt** | 120 s | The reference round: standard spawns, 4 s combo window, auto-reload. |
| **Blitz** | 60 s | Double the spawn rate, a mere 1.5 s combo window — pure reflex hunting. |
| **Precision** | 120 s | No auto-reload and 1.5× Perfect-Hit score: every shot counts. |
| **Endless** | ∞ | The round never ends; the director keeps ramping until you fail out. |
| **Daily Challenge** | 120 s | One deterministic, date-seeded run per day plus a daily record. |
| **Zen Hunt** | 240 s | Relaxed pacing, 6 s combo window, and misses never break the combo. |

## Target types

13 target types (10 base + 3 map-exclusive), each with its own silhouette,
palette, flight pattern, and death reaction:

| Target | Base score | Behaviour |
| --- | --- | --- |
| Moorflatterer | 100 | Standard moor bird; lazy lines and hovers. Feather burst on death. |
| Schnellfeder | 250 | Tiny and very fast; zigzag runs. Spins out when hit. |
| Korkenzieher | 200 | Flies corkscrew spirals and loops. |
| Panzerpelz | 400 | Armored: takes 3 hits, plates shatter one by one. |
| Goldschnabel | 800 | Rare golden bonus bird on bezier dives. Sparkle burst. |
| Nebelflüsterer | 300 | Fades into fog; vanishes when killed. |
| Täuscher | 150 | Mimics the bonus bird — the violet tell gives it away. |
| Schwarmvögel | 120 | Spawns in flocks of 4–6 that scatter when shot. |
| Kurvensegler | 220 | Trades depth wildly (0.5×–1.6× scale) mid-flight. |
| Sturmvogel | 350 | Rare; only appears in stormy weather, stumbles in gales. |
| Schilfschleicher | 280 | **Nebelmoor only.** Pops out of the reeds. |
| Klippentaucher | 320 | **Sturmklippen only.** Rides the gale in steep dives. |
| Irlewicht | 450 | **Mondbruch only.** A ghostly wisp that fades like fog. |

Hitting the center of the hitbox scores a **Perfect Hit**; score combines
base value, speed, depth, size, precision, and the live combo multiplier
(ranks D through SSS at round end).

## Maps

| Map | Mood | Exclusive content |
| --- | --- | --- |
| **Nebelmoor** | Foggy dawn moorland, warm palette, drifting mist | Schilfschleicher, reed secrets |
| **Sturmklippen** | Storm-battered cliffs, cold palette, gales | Klippentaucher, wind-driven chains |
| **Mondbruch** | Nocturnal lunar crash site, eerie greens | Irlewicht, luminous flora |

Each map brings its own parallax layers, weather, animated vegetation,
foreground occlusion, interactive environment objects (windmill, lanterns,
cans, bell, scarecrow, mushrooms, water, buckets …) with chain reactions,
and map-filtered dynamic events.

## Architecture

```
src/
  core/            pure, Phaser-free game logic (Vitest-testable)
    rng/           seeded RNG (deterministic spawns, daily seeds)
    targets/       target definitions + flight-path system
    round/         spawn director + Difficulty Director
    scoring/       hit detection, scoring, combo
    modes/         the six game-mode rule sets
    maps/          map definitions + per-map content
    environment/   interactive objects + chain reactions
    events/        dynamic events (fog, wind, storm, …)
    miniboss/      mini-boss state machines
    progression/   XP, levels, unlocks, badges, challenges
    save/          versioned LocalStorage schema + migration
    i18n/          DE/EN dictionaries with browser-language fallback
    input/         pointer math, pause machine, key bindings
    accessibility/ feedback palettes, particle scaling
    weapon/        magazine/reload state machine
    ui/            pure settings row descriptors
  game/            Phaser layer
    scenes/        Boot, Menu, Mode/Map select, Play, Results, views
    targets/       TargetEntity (flight, humor, bursts)
    spawn/         TargetSpawner bridging director → entities
    weapon/        WeaponSystem (muzzle, smoke, recoil, shake)
    scoring/       HitSystem (popups, markers, combo HUD)
    miniboss/      MiniBossEntity
    audio/         Web Audio synthesis (all SFX + music)
    ui/            buttons, sliders, toggles, settings panel
```

Services (`save`, `settings`, `i18n`) are shared through the Phaser
registry. Specifications live in `openspec/` (Spec-Driven Development via
OpenSpec); the implementation roadmap and per-slice verification evidence
are in `docs/slice-plan.md` and `docs/acceptance.md`.

## Asset provenance

There are no asset files. Everything is generated in code at runtime:

- **Graphics:** procedural SVG/canvas textures for targets, wings, maps,
  parallax layers, environment objects, UI, and particles.
- **Audio:** the Web Audio API synthesizes every sound effect and the
  dynamic music layers (no samples, no files).
- **Fonts:** system font stack styled through the UI theme.

## Extension possibilities

- **New target:** add a definition to `src/core/targets/definitions.ts`
  (palette, path kinds, humor, spawn weight) — the spawner, hit system, and
  HUD pick it up automatically.
- **New map:** add a `MapDefinition` plus map content in `src/core/maps/`.
- **New mode:** add a rule set in `src/core/modes/game-modes.ts`.
- **New event / chain reaction:** register it in `src/core/events/` or
  `src/core/environment/`; both are data-driven and seeded.
- **New language:** extend `src/core/i18n/dictionaries.ts` (a parity test
  enforces DE/EN key equality).

## Debug mode

In development builds (`npm run dev`), a debug hook is exposed:

```js
window.__mmo = {
  game,            // the Phaser game instance
  saveService,     // LocalStorage save access
  settingsStore,   // live settings
  localization,    // i18n instance
  scene(key),      // scene lookup
  get menuScene(), get playScene(), get audio(),
}
```

The hook does not exist in production builds.

## Known limitations

- **Audio autoplay policy:** browsers require one user gesture before sound
  can start; the game arms its audio engine on the first click/key press.
- **Headless renderers:** geometry masks are unreliable in some
  software/headless GL renderers, so scrollable panels cull rows by
  visibility instead of clipping — visually identical, but the mechanism
  differs from a masked viewport.
- **Key bindings use `event.code`:** bindings follow physical keys, so a
  rebind stays on the same physical key across layouts but is not
  label-aware (e.g. `KeyR` is the physical R position, not the printed
  letter on non-QWERTY layouts).
- **Endless mode** has no natural end; the round only terminates via the
  fail-out condition.
- Desktop-first: the game targets mouse + keyboard; there is no touch or
  gamepad control scheme.