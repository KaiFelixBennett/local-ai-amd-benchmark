# Moorland Mayhem – Featherstorm

A fast, playful 2D arcade bird-hunt shooter inspired by the classic *Moorhuhn* formula, rebuilt as a modern browser game with **Phaser 3**, **TypeScript (strict)** and a fully **procedural** presentation. Every feather, cloud, boss, smoke puff and sound is generated at runtime: there are no sprite sheets, audio files or external runtime assets.

> *The moor is calling. Feathers will fly.*

---

## Highlights

- **6 public modes + interactive tutorial** — Classic, Blitz, Precision, Endless, Daily and Zen, plus a three-step tutorial that teaches aiming, reloading and combo upkeep. Practice "Peaceful Hunt" (Zen) is available from the start.
- **3 hand-composed hunting grounds** — Nebelmoor (Mistmoor), Sturmklippen (Stormcliffs) and Mondbruch (Moonbreak), each with its own parallax painter, palette, weather mood, target weighting, secret objects, special event and mini-boss.
- **10 target species** — from common Moorflatterers to armored Panzerpelz, deceptive Täuscher and fast Sturmvögel, each with distinct motion, scoring and hit rules.
- **3 multi-phase mini-bosses** — Panzerkoloss, Windschnitter and Schattenruf, with intro/fight windows, phase transitions, dedicated music and boss health HUD.
- **120-second Classic hunt** — 6-round magazine, manual reload via `R` or right mouse button, automatic reload, combo multiplier, perfect-hit streaks, and six dramatic round phases from calm opening to finale.
- **Interactive environment and 5 chain reactions** — 21 unique animated environment object kinds, including hidden discoveries, plus time-cascading chains that pay points, slow-mo, multipliers or bonus time.
- **Dramatic events** — fog, crosswind, thunderstorm, golden swarm, full moon, reed rush, bonus balloons, rain front, frog choir, firefly night, time rift, featherstorm and boss encounters, with weather, wind, lighting and hazard interactions.
- **Seeded, reproducible Daily Challenge** — one UTC date key → one seed → identical spawns and events for everyone. Restarting the daily run reproduces the exact same timeline.
- **Fair Difficulty Director** — adapts to accuracy, combo, reaction speed, recent misses and score rate inside a bounded ±0.32 range; Daily stays deterministic.
- **Full progression loop** — XP, levels (1–50), feathers, three unlockable modes and two unlockable maps, 12 cosmetics (crosshair shapes, HUD designs, weapon skins; cosmetics only, no pay-to-win), 20 achievements/challenges, per-mode/map highscores and daily records.
- **Complete UI flow** — splash, main menu with live attract-mode scene, mode select, map select with procedural previews, how-to, tutorial, HUD, pause, settings, results, highscores, stats, progress/shop, achievements, credits and tutorial completion.
- **Accessibility and localization** — reduced motion, reduced flashes, colorblind palette, high-contrast hit feedback, screen-shake and particle-density sliders, crosshair size/color, remappable keys, full **Deutsch/English** localization with German fallback.
- **Local-first saves** — versioned LocalStorage profile with automatic persistence, migration/normalization and graceful in-memory fallback if storage is unavailable.

---

## Quick Start

Requirements: Node.js 20+ (Vite 7) and npm.

```bash
npm install      # install dependencies
npm run dev      # start Vite dev server (prints local URL)
npm run build    # strict type-check + production bundle in dist/
npm run preview  # serve production build
npm test         # Vitest unit suite
npm run lint     # ESLint (flat config, TypeScript strict rules)
```

The production build is a static `dist/` folder. Because Vite is configured with `base: './'`, it can be hosted from a sub-path or opened through any static file server.

---

## Controls

| Action | Input |
| --- | --- |
| Aim | Move the mouse |
| Shoot | Left mouse button |
| Reload | `R` or right mouse button |
| Pause / resume | `Esc` or `P` (rebindable pause key) |
| Fullscreen | `F` (rebindable) |
| Tutorial reload step | `R` / right mouse button |
| Dev debug overlay | Append `?debug` in a dev server URL (dev builds only) |

Reload, pause and fullscreen keys can be remapped in **Settings → Controls**. In **Precision**, the 18-round reserve is finite and automatic reload is disabled — reload deliberately with `R` or right click.

---

## Modes

| Mode | Unlock | Time | Magazine / ammo | Character |
| --- | --- | --- | --- | --- |
| **Classic** | Start | 120 s | 6 / ∞, auto-reload | Full arcade hunt with events, mini-boss and finale |
| **Blitz** | Level 2 | 60 s | 6 / ∞, auto-reload | Faster spawns, shorter combo window, higher multiplier cap; no boss |
| **Precision** | Level 3 | 105 s | 6 / 18 reserve, manual reload | Fewer, cleaner targets; miss and streak pressure; boss enabled |
| **Endless** | Level 5 | ∞ | 6 / ∞, auto-reload | Repeating 54 s phase cycles, escalating events, boss every fourth event |
| **Daily** | Level 6 | 120 s | 6 / ∞, auto-reload | Deterministic UTC-date + map seed; one shared seeded challenge per day and map |
| **Zen** | Start | 180 s | 6 / ∞, auto-reload | Calm "Peaceful Hunt": sparse targets, long combo window, gentle score factor |
| **Tutorial** | Start | ∞ | 6 / ∞ | Three guided steps: land 3 hits → reload → land 3 more hits |

---

## Maps and Mini-Bosses

| Map | Unlock | Mood | Signature special event | Mini-boss |
| --- | --- | --- | --- | --- |
| **Nebelmoor** / Mistmoor | Start | Warm evening moor, reeds, windmill, fog banks | Schilfsturm / Reed Rush | **Panzerkoloss** (9 HP, swooping pattern) |
| **Sturmklippen** / Stormcliffs | Level 2 | Salt coast, rolling wind, lighthouse, sea spray | Gewitterfront / Thunderstorm | **Windschnitter** (7 HP, lissajous flight) |
| **Mondbruch** / Moonbreak | Level 4 | Huge full moon, glowing mushrooms, ghost lights | Vollmondphase / Full Moon | **Schattenruf** (8 HP, phantom drift) |

Each map has its own parallax background layers, procedural preview image, object selection, chain reactions, target weighting and event pool. Bosses have three visual phases that update as their HP drops; defeating one without a miss during its fight counts as a flawless boss kill.

### Chain Reactions

Chain steps trigger automatically on a short cadence once started, and can also be advanced manually by clicking the next station.

| Map | Chain | Stations | Reward |
| --- | --- | --- | --- |
| Nebelmoor | Bucket Bell | Rope → Bucket → Bell → Golden Flock | Points + golden flock + slow-mo |
| Nebelmoor | Moor Mechanics (secret) | Scarecrow → Cans → Windmill → Lantern → Wagon | Points + slow-mo + multiplier + bonus time |
| Sturmklippen | Storm Chain | Weather Vane → Net → Bell → Cans | Chain points + effects |
| Sturmklippen | Lighthouse Chain | Lighthouse → Lantern → Bucket | Chain points + effects |
| Mondbruch | Moon Chain | Ghost Light → Mushroom → Hollow Tree → Bottle → Firefly | Chain points + effects |

Hidden objects stay discovered in the profile per map and feed the "all hidden" achievement/challenge trackers.

---

## Target Roster

| Species | Behavior / hook |
| --- | --- |
| Moorflatterer / Moor Flutterer | Reliable all-rounder with a readable flight path |
| Schnellfeder / Quickfeather | Fast, small, high speed bonus |
| Korkenzieher / Corkscrew | Helical/coiling path that punishes lazy aim |
| Panzerpelz / Armorplume | Armored; needs repeated hits to strip plates |
| Goldschnabel / Goldbeak | Rare high-value target; shines in storm events |
| Nebelflüsterer / Mistwhisperer | Stealthy fog-dweller, reveals near fog/fireflies |
| Täuscher / Trickster | Appears as an illusion until revealed/clicked |
| Schwarmvögel / Swarmwing | Travels in groups; clearing fast swarms pays bonus points |
| Kurvensegler / Depthglider | Sweeping curved glider, common on the coast |
| Sturmvogel / Stormpetrel | Tough storm specialist, denser in bad weather |

Hit scoring accounts for base value, speed, depth, size, precision, combo, final phase, event multiplier and mode factor. Perfect hits (near the target center/reaction sweet spot) extend the perfect streak; five in a row trigger a milestone bonus.

---

## Scoring, Ranks and Run Feedback

- **Combo:** consecutive hits within the mode's combo window build a multiplier, displayed in the HUD with a draining timer. Misses reduce or reset the combo depending on mode penalty.
- **Perfect streak:** center-precise hits build a perfect streak; milestones grant bonus points and rank progress.
- **Hit breakdown:** the results screen shows the full breakdown of the most valuable hit (base, speed, depth, size, precision, combo, phase, event, mode, core value) plus final total score.
- **Multi-kills, long shots, reactive hits, trick shots, swarms, gold in storms, chains, balloons and hidden objects** all feed dedicated flags, achievements and bonus categories.
- **Ranks:** `D → C → B → A → S → SS → SSS`, computed from mode-scaled score, accuracy, combo and perfect hits against calibrated thresholds. S/SS/SSS and new records trigger the record fanfare.
- **Round report:** score, accuracy, shots, hits, misses, perfect hits, highest combo, average reaction time, event bonuses, targets hit, XP, feathers, level change, unlock chips and new achievements/challenges.
- **Highscores:** per-mode, per-map local leaderboards; score, accuracy, max combo, rank, date, seed, hits, perfect hits and daily key. Daily bests are tracked separately in the menu's daily card.

### Difficulty Director

`computeDifficulty()` combines the current round phase with adaptive adjustments for accuracy, combo level, reaction time, recent misses, score rate and final-pressure ratio. The adaptive portion is clamped to ±0.32 and the result is bounded to `[0.64, 1.62]`. Spawn rate, target speed and special-target chance are derived from that single bounded value. Daily mode explicitly bypasses adaptation (`daily-fixed`). The dev debug overlay exposes the live difficulty value, adaptive delta and reason list.

### Round Phases

Finite rounds move through six authored phases: **Calm opening → First acceleration → Special event → Short breather → Intense phase → Finale**. Each phase has its own spawn-rate multiplier, base difficulty, HUD label and phase-specific music intensity; the boss window opens during the intense phase. Endless mode loops a 54-second version of the same rhythm while slowly adding pressure.

---

## Events and Atmosphere

- Scheduled events (fog, crosswind, thunderstorm, golden swarm, full moon, reed rush, bonus balloons, rain front, frog choir, firefly night, time rift, featherstorm, boss) are managed by `EventDirector` from the round seed.
- Events change spawn pools, wind, visibility, target multipliers, weather particles/audio and HUD event pills with a live countdown.
- Bonus balloons drift across the sky and can be popped for extra points.
- Round start, phase changes, event announcements, boss intro/phase/escape/defeat, combo milestones, timer ticks and record moments all emit banners, toasts, world popups and procedural audio cues.
- Weather, scene ambience and music layers crossfade with the active map/event; audio never uses samples.

---

## Progression and Meta

- **XP:** `max(15, floor(score / 8) + hits × 4 + perfect hits × 8)` (0 for a no-hit round). Level thresholds follow `80 + (level − 1) × 40`, capped at level 50.
- **Feathers:** `max(12 if any hit else 0, floor(score / 25) + floor(accuracy × 30))`, plus achievement reward feathers.
- **Unlocks:** Blitz at level 2, Precision at 3, Sturmklippen at 2, Mondbruch at 4, Endless at 5, Daily at 6. Unlock chips appear on the results screen and in the progress shop.
- **Shop / Progress:** 5 crosshair reticles (Cross, Dot, Ring, Chevron, Bloom), 3 HUD designs (Moor Tin, Clean Line, Brass Bound) and 4 weapon skins (Walnut Wood, Copper Red, Moonsteel, Ember Cut). All 12 entries are purely cosmetic; purchases use feathers earned in play, and equipped items apply immediately to the game and HUD.
- **Achievements & Challenges:** 20 entries split into short-term challenges (flawless streaks, perfect streaks, fast swarms, chain reactions, gold in storms, boss flawless, etc.) and long-term achievements (level, maps, total perfect hits, combo 30, boss slayer, daily player, 100k score, environment/hidden collections, tutorial). Each tracks progress, completion state and feather reward.
- **Lifetime stats:** rounds, shots, hits, misses, accuracy, perfect hits, best combo, best score, play time, rounds per mode/map, hits per target, environment/hidden/chain/boss/swarm totals, best reaction time and max multiplier.
- **Persistence:** `moorland-mayhem-featherstorm` LocalStorage key, versioned schema, automatic save on every meaningful change, normalization/migration on load, and safe fallback storage if LocalStorage throws.

---

## Accessibility & Localization

- **Reduced motion:** calms particles/screen shake, removes UI transitions and reduces tween distances.
- **Reduced flashes:** dims muzzle flashes, hit flashes and full-screen flashes.
- **Red-Green correction:** swaps to a colorblind-safe reticle/palette accent, with additional high-contrast hit feedback (clear symbols/outlines).
- **Visual & control tuning:** quality Low/Medium/High, particle density, screen-shake strength, crosshair size and five crosshair colors, fullscreen toggle, audio sliders for master/music/SFX/ambient, HUD design and weapon skin selection.
- **Key remapping:** reload, pause and fullscreen bindings with live key capture, listening state, reset-to-defaults and persisted settings.
- **Localization:** every user-facing string routes through translation keys with variables and German fallback (`DE` fallback when a key is missing). `Deutsch` and `English` are complete at parity (548 keys each); language switches immediately across UI, HUD, banners, toasts, results and settings.

---

## Procedural Art and Audio

### Art (`src/game/art/`)

- **Backgrounds:** layered sky, horizon, far/mid/near parallax silhouettes, water/ground details and fog painted into Phaser canvas textures per map.
- **Targets:** each species has procedural sprites, animation frames and variant textures (size/color variation handled at paint time in `targetPainter.ts`).
- **Bosses:** three bosses × three phases, with dedicated painter routines, phase-costume changes and animation frames.
- **Environment objects:** 21 object kinds with map-aware palettes and animation frames for windmill, fireflies, ghost light, water and balloons (`objectPainter.ts`).
- **Weapon & FX:** four weapon skins painted as 420×200 textures with origin 72/122; muzzle/reload/tracer/hit/particle/weather textures generated procedurally (`fxPainter.ts`).
- **Map previews:** `mapPreviewDataUrl()` composites map layers into a cached JPEG data URL for map-select cards (SSR-safe).

Textures are generated once at boot in `BootScene` via `ensureArtTextures()` and reused through Phaser's texture manager.

### Audio (`src/audio/`)

`AudioManager` is a procedural Web Audio engine: compressor + master/music/SFX/ambient buses, generated UI clicks, layered shots, reloads, hit/perfect/trickster feedback, chain/event cues, environment one-shots, boss intro/hit/phase/defeat motifs, thunder, fanfares, timer ticks, combo milestones, new-record stingers, scene/map music profiles, ambient beds and weather layers. It fences browser autoplay correctly (resumes on the first user gesture) and crossfades when pausing, entering results or returning to the menu.

---

## Architecture

```text
index.html               HTML shell: stage, Phaser canvas, screen FX, HUD, banner layer, UI layer
src/
  main.ts                Bootstrap, CSS import, DEV window hook, fatal-error fallback
  styles.css             Responsive 16:9 stage + container-query DOM UI, HUD themes, a11y states
  config/                constants, targets, modes, events, bosses, maps, cosmetics, achievements
  core/                  shared types, SeededRng, daily seed, progression, save storage + schema
  i18n/                  DE/EN dictionaries + translator with German fallback
  audio/                 procedural AudioManager singleton
  game/
    art/                 common helpers, background/target/object/boss/fx painters, dimensions, preview
    entities/TargetActor.ts   pooled analytic-motion targets
    events.ts            Phaser <-> DOM event names and payload types
    logic/               scoring, combo, ammo, rank, difficulty, spawn rules, round phases
    scenes/              BootScene, MenuScene (attract mode), GameScene (round orchestration)
    systems/             SpawnDirector, EventDirector, EnvironmentSystem, ParticleSystem, BossController
  ui/
    App.ts               app shell, Phaser bridge, navigation, round lifecycle, actions
    Hud.ts               DOM HUD consuming HudSnapshot
    overlays.ts          queued banners + capped toast stack
    menuScreens.ts       splash/menu/mode/map/how-to
    settingsScreen.ts    settings, accessibility, key capture, cosmetics
    contentScreens.ts    highscores, stats, progress/shop, achievements, credits
    resultScreens.ts     results, pause, tutorial completion
    components.ts        escaping, formatting, icons, bars, selectors
    types.ts             ScreenName, ScreenActions, ScreenApi, ScreenView
tests/                   11 Vitest suites (66 tests)
```

### Gameplay Architecture Notes

- **Phaser ↔ DOM bridge:** `GameScene` emits `mm:hud`, `mm:banner`, `mm:toast`, `mm:round-summary` and `mm:tutorial-done` on `game.events`. `App` owns the save/router/actions and wires those events to `Hud` and `OverlayController`; DOM screens are pure render functions returning an element plus cleanup.
- **Pooling:** targets are pooled by `TargetActor` (`activeTargets` / `inactiveTargets`), particles use fixed free-index pools, and world popups are capped (42). Quality level, particle density and reduced-motion settings scale particle counts and FX intensity.
- **Determinism:** `SeededRng` (Mulberry32) drives daily seeds, spawn plans, event timelines, bonus bursts and cosmetic-free particle variation. Daily mode uses a UTC date key and fixed seeds; EventDirector and SpawnDirector are separately seeded.
- **Boss logic:** HP thresholds map to phases 1–3 with a max-one-phase-jump clamp; kill/escape latches are consumed by the scene, which updates HUD, banners, scoring, achievements and music.
- **Environment chains:** chain runtime tracks the active step and next-step timestamp; manual clicks start or advance the chain, while automatic steps fire on a 540 ms cadence with per-object cooldowns.
- **No runtime network calls or asset files:** all graphics, previews and audio are generated from code at runtime.

---

## Testing and Quality Gates

- **Vitest:** `npm test` runs 11 suites / 66 tests covering RNG, daily seeds, scoring, combo, ammo, rank thresholds, difficulty bounds/determinism, spawn rules, achievements, save migration/normalization, and i18n parity/fallback.
- **Strict TypeScript:** `tsc -b` with `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `noImplicitOverride`; `_`-prefixed intentionally unused parameters only.
- **ESLint:** flat config with `typescript-eslint` recommended rules; `npm run lint` must be clean.
- **Production build:** `npm run build` runs the strict TS build and Vite bundle; output is a static `dist/` folder.
- **Browser smoke-tested:** headless Chromium/CDP sessions exercise splash → menu → mode/map select → gameplay, target hits and score/HUD updates, reload (R/RMB/auto/empty), environment chains, hidden discovery, events, mini-boss phases/defeat, daily determinism, endless timers, precision reserve, pause/settings/back, language switch, key capture, accessibility toggles, shop buy/equip, tutorial completion, results finalization and all menu content screens.

### Dev-Only Debug Mode

In a Vite dev session, append `?debug` to the URL (e.g. `http://localhost:5173/?debug`) to show the Phaser overlay with FPS, difficulty value/adaptive reasons, event and boss state, combo and entity counts. `window.__moorland` is exposed only in `import.meta.env.DEV` for inspection. `import.meta.env.DEV && ...` guards debug activation, so production builds keep it dormant.

---

## Credits & Asset Statement

- **Design, code, procedural art, procedural audio, UI, localization, tests:** built for this project as a standalone modern interpretation of the Moorhuhn-style arcade hunting formula.
- **Engine:** [Phaser 3](https://phaser.io/) (MIT) — bundled by Vite.
- **Runtime art/audio assets:** none. No images, sprite sheets, fonts, sound files or third-party services are loaded at runtime. Favicon is an inline procedural SVG; all in-game visuals are painted into canvas textures and all audio is synthesized with the Web Audio API.
- **Build tooling:** Vite, TypeScript, Vitest, ESLint, Prettier.
