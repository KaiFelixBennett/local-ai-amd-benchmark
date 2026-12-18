# Moorland Mayhem – Featherstorm

A Moorhuhn-inspired 2D arcade shooting game for the browser. Cartoon violence,
no blood: you point-and-click at procedurally drawn birds over three moorland
maps, chain combos, trigger environmental chain reactions, survive dynamic
round events and mini-bosses, and climb a local progression system with 28
achievements.

Everything is generated at runtime — graphics are drawn to Canvas textures,
all sound is synthesized with the Web Audio API. There are no downloaded
assets and no backend.

## Installation

Requires Node.js 18+ and npm.

```bash
npm install
```

No further manual setup is needed.

## Development

```bash
npm run dev
```

Vite starts a dev server (usually `http://localhost:5173`) with hot
module replacement. The game is desktop-first in 16:9 and targets 60 FPS.

## Production build

```bash
npm run build     # typecheck (tsc --noEmit) + vite build → dist/
npm run preview   # serve the production build locally
```

## Tests & linting

```bash
npm run test        # Vitest, single run (133 tests)
npm run test:watch  # Vitest watch mode
npm run lint        # ESLint
npm run format      # Prettier write
```

The test suite covers scoring, combo tracking, round ranks, the seeded RNG,
daily-challenge determinism, the difficulty director, the spawn system,
weapon/ammo behavior, save migration, progression/achievements, flight paths
and i18n key parity between German and English.

## Controls

| Input | Action |
| --- | --- |
| Left mouse button | Shoot |
| Right mouse button | Reload |
| `R` | Reload (rebindable) |
| `Esc` | Pause (rebindable) |
| `F` | Fullscreen toggle (rebindable) |
| `F3` | Debug overlay (dev builds only, rebindable) |

All keys except shooting are rebindable in **Settings → Keys** (click a
binding, press the new key). The magazine holds 6 shots; reloading is
interruptible and triggers automatically when the magazine runs dry.

## Game modes

| Mode | Duration | Gimmick |
| --- | --- | --- |
| **Classic** | 120 s | The full round dramaturgy: phases, events, boss. |
| **Blitz** | 60 s | Short, dense, fast spawns — pure score chase. |
| **Precision** | 120 s | Accuracy is rewarded with an end-of-round bonus. |
| **Endless** | ∞ | No timer; a patience meter drains on misses, bosses appear on milestones. |
| **Daily Hunt** | 120 s | One deterministic seed per calendar day — same run for everyone. |
| **Zen** | ∞ | No timer, no pressure; relaxed target practice. |

Modes and maps unlock through local progression (level + achievements).

## Target types

Ten regular targets, each with its own look, movement patterns, sounds,
hitboxes and point values, plus three multi-phase mini-bosses:

| Target | Points | Behavior |
| --- | --- | --- |
| Moorflatterer | 100 | Common drifter; lines, béziers, sine, hovers. |
| Schwarmvögel | 120 | Swarm birds — formations pay a bonus when cleared fast. |
| Kurvensegler | 180 | Gliding curves across the sky. |
| Korkenzieher | 200 | Corkscrew spirals. |
| Schnellfeder | 250 | Tiny and very fast; hard to hit. |
| Nebelflüsterer | 300 | Fades in and out of fog. |
| Panzerpelz | 350 | Armored — needs several hits. |
| Sturmvogel | 400 | Storm bird; dives and steep angles. |
| Täuscher | 500 | Decoy — hitting it costs you. |
| Goldschnabel | 800 | Rare golden bird; high value, evasive. |
| **Panzerhorst** (boss) | 2500 | Armored multi-phase boss. |
| **Akrobat** (boss) | 2200 | Aerial acrobat boss. |
| **Nachtschatten** (boss) | 3000 | Shadow boss, appears late or in Endless. |

Spawns are data-driven and seeded: line, bézier, sine, spiral, dive, hover,
flee and formation paths from all screen edges, with depth sweeps. A
Difficulty Director reacts to your shots, combo and reaction times, and
13 announced dynamic events (weather, fog, gold storms, featherstorms, …)
reshape each round. Hitting interactive environment props triggers chain
reactions and secret chains.

## Maps

| Map | Mood |
| --- | --- |
| **Mist Moor** (Nebelmoor) | Foggy dawn moorland; the home map. |
| **Storm Cliffs** (Sturmklippen) | Windy sea cliffs with strong gusts. |
| **Moon Bog** (Mondbruch) | Nighttime bog under a broken moon. |

Each map has its own palette, parallax backdrop, ambient sound mix, prop set
(with interactive chain reactions and hidden props) and event pool.

## Architecture

```
src/
  main.ts        composition root: wires Phaser, UI, audio, EventBus, saves
  core/          seeded RNG, EventBus, geometry/paths, shared types
  config/        data-driven definitions: modes, maps, targets, props,
                 events, achievements, challenges, balance
  scenes/        Boot (texture/audio gen) → Backdrop (menu ambience) →
                 Hunt (gameplay)
  entities/      Bird, Boss, Balloon, PropEntity
  game/          world building, environment/chain reactions, spawn
                 director, dynamic events, weapon controller, particles,
                 camera FX, shot resolution, debug overlay
  systems/       pure logic: scoring, combo, rank, round summary,
                 progression, save/load + migration, spawner, weapon state,
                 difficulty director
  textures/      procedural Canvas texture generation (birds, props, FX,
                 backgrounds)
  audio/         Web Audio synthesis: SFX, music, ambience
  ui/            HTML/CSS menu & HUD layer (views, results, crosshair),
                 fully separate from the Phaser canvas
  i18n/          German (default) + English, browser-language detection
tests/           Vitest suites for all pure systems
```

Key decisions:

- **Phaser renders the game world only.** All menus, HUD, pause and results
  are HTML/CSS in a `#ui` overlay, which keeps text crisp, accessible and
  easy to style.
- **An EventBus decouples gameplay from UI**: the round emits `round:end`
  with a full `RoundSummary`, and the composition root routes it to the
  results view.
- **Pure logic lives in `systems/`** with no Phaser dependency, which is why
  it is unit-testable.
- **Seeded everything**: rounds, spawns and dailies derive from a seedable
  RNG, so the Daily Hunt is reproducible.
- **Saves are versioned** (LocalStorage) with a migration path for older
  shapes; progress, settings, highscores and achievements survive reloads.

## Asset provenance

All assets are generated procedurally at runtime — nothing is fetched from
the internet, and the game works fully offline after load:

- **Graphics**: Canvas-drawn textures (birds, bosses, props, backgrounds,
  particles) in `src/textures/`, plus CSS art for menu map previews. The only
  static file is `src/assets/favicon.svg`.
- **Audio**: fully synthesized with the Web Audio API (`src/audio/`) —
  gunshots, hits, UI sounds, ambient wind/water/rain/creatures and music.
- **Fonts**: system font stack; no webfonts.

## Extension points

- **New target**: add an entry to `src/config/targets.ts` (points, hitbox,
  path weights, phases) and a texture generator in `src/textures/birds.ts`.
- **New mode / map**: data entries in `src/config/modes.ts` / `maps.ts`;
  maps additionally get a backdrop palette and prop set.
- **New event or chain reaction**: `src/config/events.ts` / `props.ts` —
  events are declarative (effects, announcement, weight, phase window).
- **New achievement**: `src/config/achievements.ts` plus an i18n pair.
- **New UI view**: register it in `src/ui/views.ts` and route through
  `UIManager.show()`.

## Debug mode

In **dev builds only** (`npm run dev`), press `F3` to toggle an overlay
showing FPS, entity/particle counts and round/director state. It is compiled
out of production builds (`import.meta.env.DEV` guard) and never appears in
`npm run build` output.

## Known limitations

- **Bundle size**: the production JS bundle is ~1.8 MB (Phaser is bundled
  whole; Vite warns about chunk size). Code-splitting was not worth the
  complexity for a local-first game, but it is a known trade-off.
- **Desktop-first**: mouse + keyboard are required; there are no touch
  controls, though the layout scales to different window sizes.
- **Audio starts after first interaction**: browser autoplay policies mean
  sound begins once the player clicks (title screen press-to-start).
- **Daily seed is date-based and local**: the Daily Hunt is deterministic
  per calendar day, but there is no server — two players in different time
  zones may get different days' seeds.
- **Saves are browser-local**: LocalStorage only; no export/import or cloud
  sync. Clearing site data resets progress (Settings has a confirmed
  "Reset Save Data" action).
- **Performance floor**: 60 FPS is the target on typical desktop hardware;
  very slow machines should use the Quality/Particle settings (Low/Medium/
  High, reduced motion and reduced flashes are available for accessibility).