# Moorland Mayhem – Featherstorm

A complete, dependency-light **2D arcade shooting game for the browser** in the spirit of
classic mall-gallery duck hunts — with its own cast of quirky marsh birds, chain-reacting
environment toys, mini-bosses, a difficulty director and a full progression loop.
Everything you see and hear is **generated procedurally at runtime** (canvas textures +
Web Audio synthesis): there are zero binary assets, zero network calls and zero backend.

![Gameplay in Mistfen Moor](docs/images/gameplay-mistfen.png)

![Title screen](docs/images/title-screen.png)

---

## 1. Features

- **120-second rounds** (per mode) with a dramatic six-phase dramaturgy: warm-up,
  cruise, pressure, storm, finale and a last-seconds rush.
- **Revolver-style weapon**: 6-round magazine, manual reload (`R` / right click),
  auto-reload when dry, and a **tactical reload cancel** (fire inside the 0.45 s
  window aborts the reload).
- **10 target types** with distinct silhouettes, hitboxes, speeds and humor lines —
  including armoured birds that shed armour in stages, decoys that *punish* you,
  swarm flocks, curve gliders and storm birds.
- **Data-driven spawn system**: seeded RNG, weighted bird tables per phase, ten
  flight patterns (straight, bezier, sine, spiral, dive, dart, hover, flee,
  formation, depth change) and a **difficulty director** that keeps pressure in
  `[0.55, 1.65]` based on accuracy, combo, misses and score pace.
- **Scoring depth**: combo windows with multipliers up to ×8, perfect-hit bonuses,
  streak bonuses, multikills, swarm/longshot/trickshot bonuses and a full
  end-of-round breakdown up to rank **SSS**.
- **Interactive environment with 6 chain reactions** (rope → bucket → bell,
  windmill → lantern → gong, …) that glow their next station and pay out when completed.
- **12 dynamic events** (time rift, golden hour, night fall, swarm tide, …) that
  re-shape rules mid-round.
- **3 multi-phase mini-bosses**, one per map, with illusion phases and a health bar.
- **6 game modes**: Classic Hunt, Blitz, Precision (finite ammo, no auto reload),
  Endless, Daily Challenge (shared seed per day) and Zen Hunt.
- **3 maps** with own palettes, parallax layers, weather and hidden collectibles:
  Mistfen Moor, Stormcliffs, Mondbruch (Moonbreak).
- **Progression**: XP/levels, feathers as cosmetic currency, crosshair styles,
  gun skins, HUD styles, 11 achievements, challenges, highscore boards per mode
  and a 7-day daily record book — all persisted in `localStorage` with a
  **versioned savegame and migrations**.
- **DE/EN localization** with graceful German fallback; **accessibility options**
  (colorblind palettes, high-contrast hits, reduced motion, reduced flashes,
  screenshake/particle sliders, debug overlay).
- **Procedural audio**: ~40 synthesized sound effects, ambience loops and a
  dynamic music intensity layer — no audio files.

## 2. Install

Requires Node.js ≥ 20 and npm.

```bash
npm install
```

## 3. Run & build

```bash
npm run dev      # dev server (http://localhost:5173)
npm run build    # type-check + production build into dist/
npm run preview  # serve the production build
npm run test     # vitest unit suite (116 tests)
npm run lint     # eslint
npm run format   # prettier
```

## 4. Controls

| Input | Action |
| --- | --- |
| Left click / tap | Fire |
| `R` or right click | Reload (cancel window: fire early) |
| `Esc` / `P` | Pause |
| Mouse move | Aim (crosshair follows) |
| Gamepad left stick | Aim (virtual pointer), right trigger fire |
| Menu buttons | Modes, maps, settings, stats, achievements, highscores |

## 5. Game modes

| Mode | Rule twist |
| --- | --- |
| Classic Hunt | 120 s, balanced director |
| Blitz | 60 s, faster spawns and combo windows |
| Precision | 24 shells total, **no auto reload** — every trigger pull counts |
| Endless | No clock; rising difficulty until you quit |
| Daily Challenge | One shared seed per calendar day, daily record book |
| Zen Hunt | No time pressure, calm music, gentle penalties |

Modes unlock through XP levels; the Daily Challenge is always available.

## 6. Maps

| Map | Flavor | Exclusive targets |
| --- | --- | --- |
| Mistfen Moor | reeds, water, fog banks, warm evening light | nebelflüsterer, täuscher |
| Stormcliffs | stormy coast, lighthouse, rain, fast winds | sturmvogel, kurvensegler |
| Mondbruch | night moor, full moon, fireflies, ghost light | goldschnabel variants |

Each map hides a count of **hidden bottles** (0/5, 0/4, 0/6) tracked in the save.

## 7. Targets

Moorflatterer, Schnellfeder, Korkenzieher, Panzerpelz (staged armour), Goldschnabel,
Nebelflüsterer, Täuscher (negative trap — shooting it costs points), Schwarm (flocks),
Kurvensegler (weaving), Sturmvogel (diving). Mini-bosses: **Ironcrest**, **Threadwing**
and **Shadowpine** with 2–3 phases, illusion decoys and miss-free kill achievements.

## 8. Scoring, combos and ranks

- Base points per bird × depth/size/speed factors × time-left bonus.
- Perfect hits pay +50 % of base; edge hits scale linearly.
- Combo: every 5 consecutive hits raise the multiplier (cap ×8); a **miss damages
  the combo** (−3 streak and a shortened window); idle windows decay softly.
- Streak milestones (every 10 hits) pay flat bonus points scaled by multiplier.
- End-of-round: accuracy, best combo, best shot, reaction time, bonuses,
  previous best comparison and a rank from **D to SSS** against mode-specific pars.

## 9. Events, chains and bosses

- 12 events announce themselves with a banner and mutate rules (time rift slows
  the world, golden hour doubles scores, night fall swaps palettes, …).
- 6 chain reactions across the three maps: hit station 1 and station 2 **glows**;
  completing the chain pays a bonus and often summons a swarm.
- Bosses spawn in late phases (per-map boss table), own health bar in the HUD,
  phase transitions with new attack patterns and an illusion phase for Shadowpine.

## 10. Progression & persistence

- XP curve with 99 levels; feathers bought cosmetics (6 crosshairs, 4 gun skins,
  3 HUD styles) live in the progress panel.
- 11 achievements and daily challenges; highscores per mode plus a 7-day daily
  record list; hidden-bottle counters per map.
- Savegame `moorland-mayhem-save` in `localStorage`, **version 3** with automatic
  migrations (v1 → v2 → v3); corrupt or future saves fall back to defaults safely.
  Resettable from the settings panel.

## 11. Accessibility

- Colorblind-friendly palettes and high-contrast hit markers.
- Reduced motion (no screenshake, calmer particles) and reduced flashes
  (no strobe events, softened boss intros).
- Sliders for screenshake, particle density, crosshair size and four volumes.
- Keyboard-only menus; pause on tab-hide; debug overlay off by default.

## 12. Settings & debug

Settings panel: audio (4 buses), video (fullscreen, quality), gameplay
(screenshake, particles, crosshair, reload key rebinding), accessibility and the
**debug overlay** (FPS, hitboxes, seed, pool info) — dev-only in spirit, visible
in normal play only if you enable it.

## 13. Architecture

```
src/
  logic/      pure, Phaser-free rules (rng, combo, scoring, rank, ammo,
              difficulty, spawn, achievements) → directly unit-testable
  config/     data tables: birds, modes, maps, events, environment,
              achievements, cosmetics
  core/       i18n, savegame+migrations, store, procedural audio, event bus
  game/       Phaser scenes, entities, flight paths, FX, texture generators
  ui/         HTML overlay (menus, HUD, panels), styles
test/         vitest suites for every logic module
```

Determinism: all randomness flows through `Rng` (mulberry32) seeded from the
round seed; the Daily Challenge seed derives from the local date, so two players
on the same day face identical spawns.

## 14. Tests, scripts and license

`npm run test` runs 116 unit tests covering scoring, combo, ranks, RNG and
daily seeds, difficulty bounds, spawn rules, ammo/reload state machine, savegame
migration, achievements and i18n fallback. `npm run build` type-checks in strict
mode before bundling.

Code in this repository is original work created for this project; all visuals
and audio are generated procedurally, so no third-party assets are distributed.

## 15. Debug mode

Development-only (`import.meta.env.DEV`): in dev builds the settings panel
shows a **Debug overlay** toggle. It renders FPS, active targets and particles,
current spawn phase, difficulty factor, the round seed, hitbox outlines and
pool information. In production builds the toggle and the overlay do not exist
at all — the normal game never shows debug rectangles.

## 16. Extending the game

Everything is data-driven:

- **New bird**: add an entry to `src/config/birds.ts` (palette, silhouette,
  hitbox, speed, pattern, humor, sound) and a texture variant in
  `src/game/textures/BirdTextures.ts`.
- **New mode / map**: `src/config/modes.ts` / `src/config/maps.ts`.
- **New event**: `src/config/events.ts` + a handler case in
  `src/game/systems/EventDirector.ts`.
- **New chain reaction**: add stations to `src/config/environment.ts`
  (`chains`); the glow/targeting and rewards come for free.
- **New achievement**: `src/config/achievements.ts` — the engine tracks it
  automatically once the event is emitted.
- **New language**: extend `DICTIONARIES` in `src/core/i18n.ts`; missing keys
  fall back to German.

Run `npm run test` after logic changes; pure rules live in `src/logic/` and
have no Phaser dependency.

## 17. Known limitations

- Verified in Chromium-based browsers only; Firefox/Edge are untested.
- Touch input rides on pointer events but was not tested on real devices.
- Gamepad support (aim stick + trigger) is implemented but untested on hardware.
- The procedural art style is clean flat-cartoon, not hand-painted illustration.
- Audio starts only after the first user gesture (browser autoplay policy).
- No online features: all progression is local to one browser profile.