# Moorland Mayhem – Featherstorm

A humorous, non-violent 2D arcade shooting gallery for the browser. It is inspired by the classic late-90s moor-bird shooters, but everything in it is original: names, characters, art, sounds, music, levels and texts.

Aim with the mouse, fire with left-click and reload with right-click. The birds fly over three hand-painted, procedurally generated hunting grounds. On the way you can shoot the scenery, trigger chain reactions, fight mini-bosses and chase the S, SS and SSS ranks.

> **No external assets.** Every image and sound is generated at runtime from TypeScript code (Canvas 2D and Web Audio API). The game needs no backend and no network connection once it is running.

---

## Contents

1. [Installation](#installation)
2. [Development](#development)
3. [Production build](#production-build)
4. [Tests & code quality](#tests--code-quality)
5. [Controls](#controls)
6. [Game modes](#game-modes)
7. [Targets](#targets)
8. [Mini-bosses](#mini-bosses)
9. [Hunting grounds](#hunting-grounds)
10. [Scoring, combos & ranks](#scoring-combos--ranks)
11. [Progression](#progression)
12. [Settings & accessibility](#settings--accessibility)
13. [Architecture](#architecture)
14. [Asset origin](#asset-origin)
15. [Extending the game](#extending-the-game)
16. [Debug mode](#debug-mode)
17. [Known limitations](#known-limitations)

---

## Installation

Requirements: **Node.js 20+** (developed with Node 24) and npm.

```bash
npm install
```

## Development

```bash
npm run dev
```

Vite starts on <http://localhost:5173>. The first click or key press unlocks the audio, which is required by browser autoplay rules.

In development builds the app instance is available as `window.featherstorm` in the console, for example `featherstorm.startRound({ mode: 'blitz', map: 'sturmklippen' })`.

## Production build

```bash
npm run build     # type check (tsc --noEmit) + Vite production build into dist/
npm run preview   # serve dist/ locally
```

The build uses relative paths (`base: './'`), so `dist/` can be hosted from any static web server or sub-folder.

## Tests & code quality

```bash
npm run test       # Vitest, 260+ unit tests
npm run lint       # ESLint (typescript-eslint, strict rules, no `any`)
npm run format     # Prettier
npm run typecheck  # TypeScript strict mode
```

The tests cover:

- score calculation
- combo logic, including decay and miss penalties
- rank calculation
- the seeded RNG and the daily challenge seed
- end-to-end reproducibility of daily rounds
- difficulty clamping and rate limiting
- spawn rules and deterministic spawn schedules
- flight paths
- the ammo and reload state machine
- the event planner
- boss phases
- savegame migration (v1 → v3) and storage fallback
- achievement conditions, challenges, levels and rewards
- localisation fallbacks (English → German → key)

---

## Controls

| Action                   | Mouse / keyboard                              | Gamepad     | Touch                           |
| ------------------------ | --------------------------------------------- | ----------- | ------------------------------- |
| Aim                      | Move mouse                                    | Left stick  | Tap position                    |
| Shoot                    | Left click / `Space`                          | `A` / `R2`  | Tap                             |
| Reload                   | Right click / `R`                             | `X` / `L1`  | Two-finger tap or reload button |
| Pan the panorama         | Crosshair at screen edge, `A`/`D`, arrow keys | Right stick | –                               |
| Pause                    | `Esc` / `P`                                   | `Start`     | Pause button                    |
| Fullscreen               | `F`                                           | –           | Settings                        |
| Debug overlay (dev only) | `F3`                                          | –           | –                               |

All keyboard bindings can be changed under **Settings → Controls**.

**Shotgun:**

- 6 shells per magazine.
- It reloads automatically when empty, or tactically at any time with right-click.
- Reloading happens shell by shell. Firing mid-reload cancels the reload and uses the shells already loaded.
- The ammo HUD, crosshair pips and the empty-click sound clearly signal the ready, empty and reloading states.

---

## Game modes

| Mode                | Unlock  | Description                                                                                                                                                                                                                                               |
| ------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Classic Hunt**    | Level 1 | 120 s. The round runs through six phases: calm start → build-up → mid-round event → recovery → intense phase (chance of a mini-boss) → Featherstorm finale. Dynamic difficulty.                                                                           |
| **Blitz**           | Level 2 | 60 s. Very high spawn rate, a multiplier that climbs every 3 hits (up to ×9), extremely short combo windows.                                                                                                                                              |
| **Precision**       | Level 3 | 42 shells in total (6 loaded + 36 spare), no auto-reload. Perfect Hits give much bigger bonuses. The rank weighs accuracy at 55 %.                                                                                                                        |
| **Endless**         | Level 4 | A time bank that every hit refills. Difficulty rises each 60 s cycle, with random events and mini-bosses.                                                                                                                                                 |
| **Daily Challenge** | Level 1 | A reproducible daily seed from the local date. Map and modifier (Gold Rush, Pea Soup, Gusty Day, Swarm Day, Tin Parade, Sharpshooter Day) are identical for everyone. Adaptive difficulty is off so all spawns match. The daily record is stored locally. |
| **Zen Hunt**        | Level 1 | No timer, calm music, mild penalties (the Trickster is harmless). End the hunt from the pause menu.                                                                                                                                                       |

**Free play:** turn it on in **Settings → Game & data** to unlock every map and mode immediately. Cosmetics are still earned by playing.

## Targets

Every species has its own procedurally painted sprite sheet: an 8-frame flap cycle, hit/tumble frames and variants. Each also has its own movement pattern, hitbox, voice, reaction and spawn rules, all defined as data in `src/game/config/targets.ts`.

| Target                       | Behaviour                                                                | Points                    |
| ---------------------------- | ------------------------------------------------------------------------ | ------------------------- |
| Moorflatterer (Bog Flapper)  | Plump, slow, linear/sine/hover paths                                     | 25                        |
| Schnellfeder (Quickfeather)  | Tiny, very fast, abrupt zigzags                                          | 60                        |
| Korkenzieher (Corkscrew)     | Spirals and loops                                                        | 45                        |
| Panzerpelz (Armorfluff)      | Cooking-pot armour, 3 hits; armour visibly breaks off stage by stage     | 90 (+30 per armour stage) |
| Goldschnabel (Goldbeak)      | Rare, shimmering sparkle trail, flees after near misses                  | 300                       |
| Nebelflüsterer (Mistwhisper) | Visible only briefly (hittable only when visible), trails mist           | 90                        |
| Täuscher (Trickster)         | Painted-gold impostor; a hit costs time, score and half the combo        | penalty                   |
| Schwarmvogel (Swarmling)     | V-formations; clear the whole formation within 3 s for the swarm bonus   | 30 (+swarm bonus)         |
| Kurvensegler (Curveglider)   | Swings between foreground and background, changing size, speed and value | 50                        |
| Sturmvogel (Stormbird)       | Only during wind or weather events, blown around by gusts                | 120                       |
| Schilfhüpfer (Reedhopper)    | _Nebelmoor only_: hops with landing and take-off poses                   | 55                        |
| Klippenmöwe (Cliff Gull)     | _Sturmklippen only_: dives from the sky                                  | 65                        |
| Irrlichteule (Wisp Owl)      | _Mondbruch only_: blinks between positions                               | 80                        |
| Bonusballon (Bonus Balloon)  | Balloon event: +2 s each                                                 | 40                        |

## Mini-bosses

Bosses never attack the player. Each has:

- a letterboxed intro with a banner
- a health bar with phase markers
- three movement phases
- a time limit, after which it flees without reward
- a spectacular defeat with slow motion, a feather explosion and confetti

| Boss                                               | Phases                                                               | Tell                                                                     |
| -------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| **Eisenbart** (Ironbeard) – armoured bog colossus  | Heavy sweeps → hover slams → enraged charges; armour plates fall off | Perfect Hits deal double damage                                          |
| **Sir Loopington** – aerial acrobat                | Loop dashes → dash and pose → figure-eight with glowing afterimages  | Pauses to pose after every dash                                          |
| **Die Mondmaske** (The Moonmask) – illusionist owl | Drift → 2 illusion clones → moon dance with 3 clones                 | Clones flicker and are violet-tinted; hitting one only makes it dissolve |

Mondmaske can also be summoned through the secret rune chain in Mondbruch.

## Hunting grounds

Each map has five parallax layers (sky, far, mid, near and foreground), plus:

- its own palette, weather and ambience
- animated vegetation, drifting clouds and fog banks, water glints
- exclusive targets, interactive objects and special events
- one or more chain reactions, including at least one secret chain

Targets fly behind the mid layer or ground plane depending on their depth, so they are partially occluded.

### Nebelmoor – warm evening moor

- **Objects:** windmill (gust), scarecrow (hat, spin, crows), cans on a fence, rotten sign, rope and bucket, bell, lanterns, pumpkins (splash trickshot), spore mushrooms (slow birds), pond (frogs), hollow dead tree, reeds, abandoned cart, 3 hidden bottles.
- **Chains:**
  - **Bell chain (5):** rope → bucket → bell → lanterns (×1.5 multiplier) → golden swarm.
  - **Cart chaos (5, secret):** cart → fence → flying cans (can knock birds out) → pond splash → frog concert.
  - **Reed storm (3):** sign (2 hits) → reeds → reed rush.
- **Special events:** frog concert, reed rush.

### Sturmklippen – windy coast

- **Objects:** lighthouse (sweeping beam; targets inside count double), weathervane, buoy bell, harbour crane with lobster trap, crates, flag, grumpy crab (secret after 5 hits), ship lanterns, 3 hidden bottles.
- **Chains:**
  - **Lobster trap feast (5):** rope → trap splash → fish → diving gulls → giant splash (trickshots).
  - **Storm signal (5, secret):** flag → gust → weathervane → lighthouse → thunderstorm.
  - **Buoy call (2).**
- **Special events:** beacon, thunderstorm.

### Mondbruch – moonlit night bog

- **Objects:** ghost-light wisps, firefly clusters (reveal and slow birds), glowing mushrooms, jack-o'-lanterns, rune stones, chapel bell, hollow tree with owls, moon pond, witch lanterns, 3 glowing potion bottles.
- **Chains:**
  - **Eclipse (6, secret):** 4 rune stones → eclipse → Mondmaske boss.
  - **Wisp dance (4):** 3 wisps within 5 s → time rift (slow motion, ×1.5).
  - **Chapel bell (3):** bell → owls → firefly flare.
- **Special events:** firefly night, eclipse.

### Other events

Thick fog, crosswind, golden swarm, full moon, bonus balloons, rain front, time rift and the chaotic **Featherstorm** finale. Every event is announced with a banner, an icon, a sting and a HUD timer chip, and changes mechanics, colours, weather and soundscape.

## Scoring, combos & ranks

**Hit score** (`src/game/systems/scoring.ts`):

1. Start from the target's base value.
2. Add bonuses for speed, apparent depth, small hitbox size, and precision inside the hitbox. Hitting the inner zone counts as a **Perfect Hit** with its own bonus.
3. Multiply by combo × event multiplier × environment multiplier × finale × spotlight.
4. Add flat bonuses for longshot, trickshot, multi-kill and flawless play.

Significant hits show a small score breakdown next to the popup.

**Combo** (`src/game/systems/combo.ts`):

- Every hit raises the combo, and each tier (5 hits by default) adds to the multiplier.
- The combo window shrinks as the combo grows. When it runs out, the combo drops one tier at a time instead of vanishing.
- A miss halves the combo in most modes (Precision resets it, Zen only subtracts). One miss never ruins a round.

**Bonuses:**

- streak milestones and perfect-hit streaks
- swarm bonus, multi-kill bonus, longshots
- trickshots through environment effects
- chain stations, hidden bottles, secrets
- boss rewards

**Rank D–SSS** (`src/game/systems/rank.ts`): combines score relative to the mode's par score with accuracy. SS and SSS require at least 60 % accuracy. S ranks and above trigger confetti and feather showers on the animated results screen.

**Difficulty Director** (`src/game/systems/difficulty.ts`):

- Estimates skill from accuracy, current combo, reaction time, misses per minute, score pace and remaining time.
- Moves a bounded factor (0.78–1.38) toward the target at a limited rate of 0.035/s.
- The weighted contribution of each input is shown in the debug overlay.

## Progression

- **XP and levels 1–50:** unlock maps (Sturmklippen at level 2, Mondbruch at level 3) and modes.
- **Federkiele (quills):** in-game currency only, no real purchases. Spend them on cosmetic crosshairs (8), HUD themes (4: Moorwood, Slate, Parchment, Lantern) and shotgun skins (6). Nothing is pay-to-win.
- **Achievements:** 32, including secret ones, several of which award **badges** you can pin to your profile.
- **Challenges:** three rotating challenges (20-hit streak, 5 perfects in a row, clear a swarm, boss without a miss, find all bottles, 80 % accuracy, 5-station chain, gold during a thunderstorm, …). Live progress appears in the HUD.
- **Statistics:** lifetime numbers, a field guide of species hit, bosses, chains, rank distribution, rounds per mode and map.
- **Highscores:** top 10 per mode and map, plus the last 14 daily records.

Everything is stored in `localStorage` under a versioned schema (currently v3) with migrations from v1/v2, value sanitising, a corrupt-save backup and an in-memory fallback.

## Settings & accessibility

- **Volume:** separate sliders for master, music, sound effects and ambience.
- **Display:** fullscreen, quality levels (landscape texture resolution and particle budget), particle density, screen-shake strength, show/hide shotgun.
- **Crosshair:** size and 7 colours; the shape is chosen as a cosmetic.
- **Colour vision:** modes for deuteranopia, protanopia and tritanopia; they swap the positive/negative UI colours.
- **Feedback & motion:** high-contrast hit feedback, reduced motion (less shake, slow motion and animation), reduced flashes (lightning, finale glow), auto-pause when the tab loses focus.
- **Controls:** rebindable keys, edge panning, gamepad sensitivity.
- **Language:** German and English UI. Auto-detection uses the browser language, with **German as fallback**.

---

## Architecture

```
src/
  main.ts                 entry – imports styles, creates App
  app/App.ts              composition root: save, i18n, audio, input, Phaser game, UI, round flow
  audio/                  procedural Web Audio engine (buses, voice pool, sfx recipes, music sequencer, ambience)
    ids.ts                typed audio contract (SfxId, VoiceId, MusicTrackId …)
  game/
    types.ts              shared framework-free vocabulary
    config/               typed, data-driven balance: targets, bosses, events, modes, maps, envArt, world, balance
    core/                 seeded RNG, typed emitter, math helpers
    paths/                parametric trajectories + seeded path factory
    systems/              pure logic: RoundSession, weapon, combo, scoring, rank, difficulty,
                          spawnDirector, eventDirector, phases, bossState, daily, summary
    entities/             Phaser entities: Target (pooled), TargetManager, BossController, reactions,
                          env/ (interactive objects, chain reactions)
    render/               TextureFactory (bakes painters into sheets), WorldView (parallax, weather, camera),
                          Effects (particles, popups, shake, hitstop, slow-mo), Crosshair, WeaponView
      art/                procedural painters (creatures, bosses, gun, particles, crosshairs, world layers & objects)
    scenes/               BootScene (texture baking), GameScene (backdrop & rounds), AttractDirector
    RoundController.ts    glue between session, scene, audio and HUD
    TutorialController.ts interactive first-run tutorial
  input/InputManager.ts   configurable keyboard actions & rebinding
  progression/            levels, rewards, cosmetics, achievements, challenges, applyRound
  save/                   schema, migrations, SaveStore (localStorage with fallbacks)
  i18n/                   typed dictionaries (de = source/fallback, en), translate/detectLanguage
  ui/                     DOM UI: UIManager (layers, screens, overlays, banners, toasts), HUD, screens/, styles/
tests/                    Vitest unit tests for all pure systems
tools/                    dev-only art lab and audio lab pages used while authoring the procedural assets
```

**Key principles:**

- **Logic separate from rendering.** `RoundSession` and every `systems/*` module are plain TypeScript without Phaser, which is why they are fully unit-testable. The scene only renders, hit-tests and forwards input.
- **Data-driven content.** Targets, spawn rules, paths, events, bosses, modes, maps, object placements and chains are typed configuration objects, and balance values live centrally in `config/balance.ts`.
- **Determinism:**
  - Spawns use a per-order RNG derived from the seed plus the order index.
  - Concurrency limits use the director's own schedule bookkeeping rather than the live entity list.
  - Events are planned from the seed at round start.
  - In the daily mode the difficulty curve is non-adaptive, so every player gets the same sequence.
- **Typed events, no global state.** A typed `Emitter` is owned by each round (session → controller) and by the app (game → UI), and all of it is cleared on teardown. Services are injected into Phaser via the registry.
- **Pooling & performance:**
  - Targets and score popups are pooled; particles use a few persistent emitters with `explode`.
  - Hit tests do an AABB reject before the ellipse test.
  - Audio voices are capped at 32, with per-sound throttles.
  - Map layer textures are released on map change, and quality levels scale texture resolution and particle budgets.
  - The HUD writes to the DOM only when values change.
- **Lifecycle:** scenes clean up listeners, timers and objects on shutdown. A hidden tab suspends audio and pauses the round, while Phaser itself sleeps the game loop.

## Asset origin

**All assets are generated procedurally in code.** The repository contains no image, font or audio files.

- **Graphics:** Canvas 2D painters in `src/game/render/art/` draw every creature frame, boss, shotgun skin, particle, crosshair, parallax layer and interactive object. At load time, `TextureFactory` bakes them into Phaser textures with animations.
- **Audio:** `src/audio/` synthesises every sound effect, bird voice, music track (with intensity layers) and ambience at runtime using the Web Audio API.
- **Fonts:** system font stacks only; the title logo is inline SVG.
- **Names and characters:** all original. The game is an homage to the genre and uses no protected material.

## Extending the game

**New target type:**

1. Add an id to `TargetTypeId` (`game/types.ts`).
2. Add a `TargetConfig` in `config/targets.ts` (art spec, hitbox, paths, spawn rules, voice, reaction).
3. Add a painter in `render/art/creatures/` and register it in `creatures/index.ts`.
4. Add `target.<id>.name/desc` to both dictionaries.

**New flight path:**

1. Add a `PathKind`.
2. Implement sampling in `paths/trajectory.ts` and generation in `paths/pathFactory.ts`.
3. Reference it from a target's `paths` weights.

**New event:**

1. Add an `EventId` and an `EVENTS` entry with an effects block (spawn/speed multipliers, weather, tint, scripted spawns, type weights …).
2. Add it to a map's `eventPool` or `specialEvents`.
3. Add an icon in `ui/icons.ts` (`EVENT_ICON`) and the texts.

**New interactive object or chain:**

1. Add a placement in `config/maps.ts`.
2. Add an art spec in `config/envArt.ts` and a painter.
3. Write a behaviour class extending `EnvObject` (`entities/env/`) and register it in `EnvObjectManager`.
4. Use `ctx.startChain`, `ctx.advanceChain`, `ctx.schedule` and the `links` field to build chains.

**New mode:** add a `ModeConfig` in `config/modes.ts` (phases, timer or time bank, combo/weapon/scoring overrides, events, par score) and the texts.

**New map:** add a `MapConfig` (palette, ground profiles, water, weather, objects, decor, chains, event pools), layer painters in `render/art/world/`, and texts.

**Save schema change:** bump `SAVE_VERSION`, add a migration step in `save/migrations.ts`, extend `normalizeSave`, and add a test.

## Debug mode

Available **only in development builds** (`npm run dev`). Press **F3** to toggle the overlay (loaded through a dynamic import guarded by `import.meta.env.DEV`). It shows:

- FPS
- active targets and pool size
- active particles
- interactive objects
- active audio voices
- round phase and cycle
- difficulty factor with its per-input breakdown
- active events
- the round seed
- texture count and JS heap usage (Chromium)
- hitbox rendering: green is the hit ellipse, yellow the perfect zone, pink the boss hitbox

In production the overlay code is not loaded and `F3` does nothing. For automated browser tests the app instance can be exposed with the `?e2e` URL parameter.

## Known limitations

- **Audio character:** every sound is synthesised. Levels were verified numerically (no clipping, no silence), but the sounds are cartoon approximations rather than recorded foley.
- **Web Audio in background tabs:** the music scheduler relies on timers. The game suspends audio when the tab is hidden, so music restarts at the next bar when you return.
- **Loading time:** textures are painted when the game starts. On slow devices the first boot and each map change can take a few seconds; choosing **Low** quality helps.
- **Daily determinism:** spawns, events and conditions are identical for everyone. Player-triggered chain reactions and events do add extra spawns, and wind integration depends on frame timing, so bird _positions_ can drift by fractions of a pixel between runs.
- **Local data only:** highscores and daily records are local to the browser; there is no online leaderboard.
- **Touch and gamepad:** both are supported but secondary to mouse play. Touch has no dedicated panning gesture; use a gamepad right stick or the screen edge instead.
- **Monolingual art:** the procedural art contains no text, so it does not need translation. The UI supports German and English only.
