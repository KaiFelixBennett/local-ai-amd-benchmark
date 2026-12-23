# 🪶 Moorland Mayhem – Featherstorm

A complete, polished, **Moorhuhn-inspired 2D browser arcade shooter** — cartoon hunting-gallery action with
chain-reacting environment props, multi-phase mini-bosses, a reactive difficulty director, seeded daily
challenges and a full meta-progression layer. Everything is **generated procedurally at runtime** (art,
audio, music): no image/audio files, no backend, no runtime internet assets.

**Stack:** Vite · TypeScript (strict) · Phaser 3 · HTML/CSS UI · Vitest · ESLint + Prettier ·
LocalStorage · Web Audio API.

---

## Quick start

```bash
npm install
npm run dev        # dev server with HMR → http://localhost:5173
npm run build      # type-check + production build → dist/
npm run preview    # serve the production build locally
npm test           # 120 unit tests (Vitest)
npm run lint       # ESLint (strict TS rules)
npm run format     # Prettier
```

Optional end-to-end suite (headless Chromium against the production build):

```bash
npm run test:e2e   # builds if needed, boots a preview server, runs smoke + 3 probes
# CHROME=/path/to/chrome npm run test:e2e   # override browser binary
```

The E2E suite (`scripts/`) walks the real game: title → mode select → map select → live round →
shooting/hits/combos → magazine & reload → prop chain reaction → multi-phase boss fight → pause →
results → persistence → mode sweep → daily-seed determinism. It fails on **any** console or page error.

---

## How to play

| Input             | Action                                           |
| ----------------- | ------------------------------------------------ |
| Mouse move        | Aim (crosshair)                                  |
| Left click / tap  | Fire                                             |
| Right click / `R` | Tactical reload (cancels an auto-reload)         |
| `Esc` / `P`       | Pause                                            |
| `F3`              | Toggle hitbox debug overlay (also with `?debug`) |
| Gamepad           | Left stick aims, RT fires (polled)               |

Birds cross the screen on parametric flight paths. Kill them before they escape; head-center hits count
as **Perfect Hits** and pay extra. Chained prop reactions, event windows and combo streaks multiply your
score. Every round ends in a detailed report with a **D → SSS rank**.

---

## Game modes (6)

| Mode            | Rules                                                          | Unlock  |
| --------------- | -------------------------------------------------------------- | ------- |
| 🎯 **Classic**  | 120 s, the full dramaturgy                                     | Level 1 |
| ⚡ **Blitz**    | 60 s, faster spawns, tighter combo window                      | Level 2 |
| 🎖 **Precision** | Limited ammo pool (48 shells), make every shell count          | Level 5 |
| ♾ **Endless**   | No clock — survive rising pressure; 3 misses end the run       | Level 9 |
| 📅 **Daily**    | Same seed for everyone, UTC day, own best-score board          | Level 1 |
| 🍃 **Zen**      | Gentle 3-minute session, no director, soft combos, auto-reload | Level 1 |

## Maps (3)

| Map                | Flavor                                      | Exclusives                                                                 |
| ------------------ | ------------------------------------------- | -------------------------------------------------------------------------- |
| 🌾 **Nebelmoor**   | Misty marsh at dusk, reeds, windmill, wagon | Balanced roster, `bucketBell` & hidden-bottle chains                       |
| ⛰ **Sturmklippen** | Stormy sea cliffs, gulls, ship bell         | `stormwing` events, `bellStorm` chain, sea stacks                          |
| 🌙 **Mondbruch**   | Alien moon canyon, glow crystals, fireflies | `mistwhisper`, `bossNightshade` windows, 5-station `glowRing` secret chain |

Each map has its own procedural parallax background (sky/far/mid/water/fg layers), fog, ambient audio
layers (wind/water/rain + critter one-shots), prop set (~45 props across maps) and special events.

## Species (10 + 3 bosses)

All species are drawn procedurally (4 flap frames + hit frames each), have individual speed/depth/
hitbox/perfect-ratio/score/flight-style pools/fleeiness and their own synthesized calls:

| Species                        | Trait                                                  |
| ------------------------------ | ------------------------------------------------------ |
| Moorflatterer (`flapper`)      | Common, steady flights                                 |
| Schnellfeder (`dartfeather`)   | Fast darting zigzags                                   |
| Korkenzieher (`corkscrew`)     | Spiral/corkscrew paths                                 |
| Panzerpelz (`ironfur`)         | Armored — breaks plates before the kill                |
| Goldschnabel (`goldbeak`)      | Rare, fast, jackpot score                              |
| Nebelflüsterer (`mistwhisper`) | Moon-only, fades in fog                                |
| Täuscher (`deceiver`)          | Decoy — looks like gold, punishes greedy shots         |
| Schwarmvögel (`swarmlet`)      | Formations & mass starts                               |
| Kurvensegler (`glider`)        | Long bézier curves, depth shifts                       |
| Sturmvogel (`stormwing`)       | Storm events only                                      |
| **BossIronbeak**               | Mini-boss, 14 HP, 3 phases, armor + minions            |
| **BossAcrobat**                | Mini-boss, 9 HP, 3 phases, evasive zigzags + illusions |
| **BossNightshade**             | Mini-boss, 11 HP, 3 phases, moon-map appearance        |

---

## Systems

### Scoring & ranks (`src/systems/scoring.ts`, `ranks.ts`)

Multiplicative factor pipeline — base score × speed × depth × size × precision (Perfect Hit bonus) ×
combo multiplier × event multiplier × time pressure — plus **streak bonuses**, **swarm-clear**,
**trickshot** and **longshot** bonuses. End-of-round report shows every factor, best hit, species
tally, reaction time and a **D–SSS rank** derived from score + accuracy.

### Combo (`src/systems/combo.ts`)

Time-windowed combo with soft-mode (Zen): misses damage the combo (reset or shrink) but never instantly
destroy long streaks outside the window; streak milestones pay bonus points and fanfares.

### Weapon (`src/systems/weapon.ts`)

Magazine state machine: fire → empty → auto-reload → ready, plus tactical reload cancel and, in
Precision mode, a finite ammo pool that can end the round.

### Difficulty Director (`src/systems/director.ts`)

Bounded factor (0.75–1.75) reacting to accuracy, combo, recent misses, reaction pace, score and round
time — smoothed over time, fully deterministic when driven by `fixed(t)`. It modulates spawn interval,
concurrency cap, species speed and rare-species boost.

### Round dramaturgy (`src/config/modes.ts` phase plans)

Every mode runs **6 phases**: calm intro → build → event window → breather → climax → spectacular
finale, with per-phase spawn rates, event scheduling and music intensity changes.

### Spawner & flight paths (`src/systems/spawner.ts`, `paths.ts`)

Seeded timeline of spawn requests + formations + bursts + boss schedule. **11 flight styles**: linear,
bézier (quadratic/cubic), sine wave, spiral, dive, zigzag, hover, flee, formation, depth shift, wind
drift — all parametric and deterministic given a seed.

### Chains & props (`src/systems/chains.ts`, `src/game/Props.ts`)

Interactive environment props with **10 chain reactions** across the maps (requirement was ≥5), e.g.
`rope → bucket → bell → golden swarm`. Props idle-sway, glint when hidden, react per kind (windmill
spin, lantern swing, bottle shatter, wagon collapse…), and completed chains pay score + trigger events.

### Dynamic events (12)

`fogBank`, `sideWind`, `storm`, `goldenSwarm`, `moonlight`, `reedMassStart`, `balloonBash`, `rainFront`,
`frogConcert`, `fireflyNight`, `timeRift`, `featherstorm` — each with banner, audio sting, spawn
modifiers, multipliers and map-specific variants.

### Mini-bosses (3, multi-phase)

HP bars, 3 phases with escalating behaviour (armor plates, minion bursts, illusions, dash patterns),
phase-transition hitstop/slow-mo, defeat fanfare and rewards.

### Meta progression (`src/config/progression.ts`, `src/save/`)

XP curve with levels, mode/map/species unlocks, **17 achievements** with progress tracking,
**feathers** as cosmetic-only currency (no monetization), cosmetic shop (crosshairs, HUD themes,
weapon skins), persistent global stats, per-mode/map highscores and daily bests. Saves are
**versioned (v2) with hardened migration** and survive corrupt/partial data.

---

## Presentation

- **Art:** 100 % procedural Canvas2D → Phaser textures (birds with flap/hit frames, armor, hats &
  crowns & goggles, ~25 prop kinds, 15 particle textures, per-map parallax backdrops). Cartoon style,
  no placeholders.
- **Audio:** 100 % procedural Web Audio — synthesized shotgun, clanks, bells, splashes, 6 bird-call
  kinds, UI blips; 4-bus mixer with compressor; per-map ambience layers; **generative reactive music**
  with 7 intensity levels (menu/calm/build/event/climax/finale/results) and minor-progressions per map.
- **Game feel:** screen shake (respecting reduced motion), hitstop, slow-mo on big moments, muzzle
  flash + gun recoil + shell ejection, feather bursts, score popups with breakdown, hit rings,
  confetti on new records, banners & toasts, easing everywhere.
- **UI:** title, mode select, map select, how-to, tutorial (4 guided steps), HUD (time/score/combo/
  ammo/event/boss/phase/chain hints), pause overlay, settings, results, highscores, stats, progress &
  shop, achievements, credits.

## Accessibility

Colorblind-friendly palettes & markers, high-contrast popup option, reduced motion, reduced flashes
(lightning/strobe gating), master/music/SFX/ambience volume sliders, fullscreen, quality presets
(low/medium/high scaling particles & effects), crosshair size/color/skin, **key rebinding** (reload &
pause), and a debug/hitbox overlay.

## Internationalization

Full **DE + EN** string tables with `{param}` interpolation, browser-language detection and **German
fallback** for missing keys. A unit test enforces key parity between both tables, and an i18n coverage
audit test scans the whole `src/` tree for referenced keys.

---

## Architecture

```
src/
  app/        App orchestrator (navigation, round flow, settings, persistence)
  audio/      synth.ts (procedural voices) · manager.ts (mixer, ambience, music)
  config/     balance · species · modes · maps · events · progression  (data-driven)
  core/       types · rng (mulberry32, daily seeds) · math · typed EventBus
  game/       GameScene (round loop) · Target · Props · Fx · gameEvents (UI contracts)
  gfx/        textures.ts (all bird/prop/particle art) · backgrounds.ts (parallax)
  i18n/       strings.ts (DE/EN tables + translator)
  save/       schema.ts (versioned defaults + migration) · storage.ts (SaveManager)
  scenes/     BackdropScene (animated menu background)
  systems/    scoring · combo · ranks · weapon · director · paths · spawner · chains · roundStats
  ui/         UIManager · screens · options · hud · results · pause · crosshair · debug · style.css
tests/        12 Vitest suites (120 tests)
scripts/      smoke + probe E2E suites (playwright-core, headless Chromium)
```

Design rules enforced by the toolchain: strict TypeScript with **no `any`**, no monolith files
(every system is a small module), entity **pooling** for targets/particles/popups, **deterministic,
testable logic** (all gameplay math is pure and seeded), typed event bus between scene and DOM UI,
dev-only debug overlay (FPS, targets, particles, phase, difficulty + reason, seed, pools, hitboxes).

---

## Testing

```bash
npm test              # unit: scoring, combo, ranks, RNG/daily, director, spawn, paths,
                      #       chains, weapon, save migration, achievements, i18n (+coverage audit)
npm run test:e2e      # headless browser: full flow, hits/combos, chains, boss, modes, determinism
```

Unit tests cover every pure system; the E2E suite additionally asserts **zero console/page errors**
across the whole user journey.

---

## Acceptance criteria

1. **Toolchain works out of the box** — `npm install`, `npm run dev`, `npm run build`, `npm test`
   all succeed; production build is chunk-split (Phaser vendored) with no warnings. ✔ verified via CLI.
2. **10 distinct target types** — each with own procedural look, flap/hit animation, movement style,
   synthesized call, hitbox, score value and humor reaction text; plus 3 multi-phase mini-bosses. ✔
3. **Data-driven spawning & flight paths** — seeded spawner timeline with ≥11 parametric flight styles
   (lines, béziers, sine, spirals, dives, zigzag, hover, flee, formations, depth shifts, wind). ✔
4. **Deterministic Daily Challenge** — seed derived from UTC date + map; identical for all players;
   separate daily bests board; E2E-verified that two runs on the same day produce the same seed. ✔
5. **Difficulty Director** — bounded, smoothed factor reacting to accuracy/combo/misses/reaction/time/
   score; modulates spawn rate, concurrency, speed and rarity. ✔ unit-tested.
6. **6-phase round dramaturgy** — calm → build → event → breather → climax → spectacular finale, with
   music intensity and event windows following the phase plan of each mode. ✔
7. **Rich scoring** — base/speed/depth/size/precision/combo/time/event multipliers plus streak, swarm,
   trickshot and longshot bonuses; Perfect Hits; combo window that misses damage without instantly
   destroying; D–SSS ranks with a detailed end-of-round report. ✔ unit + E2E tested.
8. **Interactive world** — ~45 props, **10 real chain reactions** (≥5 required), **12 dynamic events**,
   **3 multi-phase mini-bosses** with phase behaviours. Chain + boss verified in live E2E. ✔
9. **6 game modes** — Classic 120 s, Blitz 60 s, Precision (limited ammo), Endless (miss limit),
   Daily, Zen — each with individual rules, phase plans and unlock levels. ✔ E2E sweep.
10. **3 maps** — Nebelmoor, Sturmklippen, Mondbruch with unique parallax art, props, events, exclusive
    species and secret chains. ✔
11. **Meta progression** — XP/levels, unlocks, 17 achievements with progress, feathers as
    cosmetic-only currency, cosmetic shop, persistent stats/highscores, **versioned save with
    migration** (v2) tolerant to corrupt data. ✔ unit-tested.
12. **100 % procedural presentation** — all art and audio generated at runtime (no asset files, no
    network), reactive generative music, strong game feel (shake, hitstop, particles, popups, easing,
    confetti). ✔
13. **Complete UI + accessibility + i18n** — all screens listed above; colorblind/reduced-motion/
    flash/contrast options, volume sliders, fullscreen, quality presets, crosshair options, key
    rebinding; DE/EN with German fallback and parity-enforced string tables. ✔
14. **Code quality & performance** — strict TS, no `any`, modular architecture, pooling, deterministic
    logic; targets stable 60 FPS on real hardware (headless SwiftShader is CPU-rendered and capped far
    below that, so E2E asserts loop health instead); dev-only debug overlay with FPS/targets/
    particles/phase/difficulty/seed/pools/hitboxes; **no console errors** in any E2E run. ✔
15. **Automated tests & docs** — 120 unit tests across all required domains, E2E browser suite,
    green `build` + `lint` + `test`, and this README. ✔

---

## Credits

All code, art direction, procedural graphics and synthesis written for this project. Bird-shooting
gallery genre inspiration: classic hunting the arcade. No external assets were used — every pixel and
every sound is generated by the code in this repository.
