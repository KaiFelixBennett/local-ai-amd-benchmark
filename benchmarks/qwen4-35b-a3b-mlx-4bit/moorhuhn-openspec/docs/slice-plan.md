# Slice Plan – Moorland Mayhem – Featherstorm

Covers all requirements from `prompt.md`. Each slice is one OpenSpec change with a
full propose → apply → verify → archive cycle. Order respects dependencies;
no required feature is dropped.

| # | Change | Delivered behavior |
|---|--------|--------------------|
| 1 | `add-project-scaffold` | Vite + TypeScript (strict) + Phaser 3 + Vitest + ESLint + Prettier; app boots a placeholder scene at 16:9; `npm install/dev/build/test` work. |
| 2 | `add-core-scene-input` | Game scene lifecycle, 16:9 scaling, animated crosshair, mouse/keyboard input, tab-pause, fullscreen hook. |
| 3 | `add-savegame-settings` | Versioned save schema with migration, settings store (audio volumes, language, accessibility), LocalStorage persistence, DE/EN localization foundation with browser-language fallback. |
| 4 | `add-weapon-system` | 6-shot magazine, reload via R/right-click, auto-reload, ready/empty/reloading states, shot feedback (muzzle flash, recoil, screenshake, particles, sound hooks). |
| 5 | `add-targets-spawning` | Data-driven target definitions (all 10 target types), flight-path system (lines, bezier, sine, spiral, dives, formations, depth changes), seeded RNG, phase-based spawn director. |
| 6 | `add-hit-scoring-combo` | Hit detection with per-target hitboxes and Perfect Hits, score from base/speed/depth/size/precision/combo, combo counter with decaying window, score popups, misses damage combo. |
| 7 | `add-round-results` | ~120 s round with dramaturgic phases, in-game HUD (time, score, combo, ammo), round-end results screen with full breakdown, D–SSS rank, highscore persistence. |
| 8 | `add-difficulty-director` | Dynamic difficulty reacting to accuracy, combo, reaction time, misses, score, remaining time — bounded and testable. |
| 9 | `add-environment-chains` | Interactive environment objects (windmill, lanterns, cans, bell, scarecrow, mushrooms, water, buckets, …), ≥5 real chain reactions, effect objects (time slow, bonus time, multiplier, hidden spawns). |
| 10 | `add-dynamic-events` | Announced dynamic events (fog, side wind, thunderstorm, golden swarm, mass start, time rift) that change mechanics/look/sound; deterministic seeded scheduling with announcement lead and cooldowns. |
| 11 | `add-minibosses` | 3 multi-phase mini-bosses (armored Moor bird, acrobat bird, night bird with illusions) with health bars, intros, movement patterns and rewards, triggered as rare events. |
| 12 | `add-game-modes` | Classic Hunt, Blitz, Precision, Endless, Daily Challenge (deterministic seed + daily record), Zen Hunt. |
| 13 | `add-map-foundation` | Nebelmoor, Sturmklippen, Mondbruch as data-driven maps: palettes, parallax layers, weather, animated vegetation, foreground occlusion/depth, map selection carried through scenes. |
| 14 | `add-map-content` | Map-exclusive content: target variants, interactive objects, special events and secret chain reactions per map, filtered by the active map. |
| 15 | `add-progression` | XP, player levels, unlocks (maps, modes, crosshairs, HUD designs, weapon skins), badges, challenges, achievements, persistent statistics. |
| 16 | `add-audio` | Procedural Web Audio: shot variants, reload, hits, perfect hits, combo milestones, rare targets, bosses, ambience, dynamic music intensity; autoplay-safe init; volume sliders. |
| 17 | `add-menus-ui` | All views: animated start screen, main menu, mode/map select, how-to-play, interactive tutorial, pause, settings, results, highscores, stats, progress, achievements, credits; polished cohesive HUD. |
| 18 | `add-accessibility-polish` | Full accessibility options (colorblind mode, reduced motion/flashes, crosshair size/color, quality levels), game-feel polish (hitstop, easing, scale punches, rank confetti), dev-only debug mode. |
| 19 | `add-key-rebinding` | Rebindable reload/pause/fullscreen keys via settings panel press-to-capture UI, live in gameplay, persisted with migration fallback. |
| 20 | `add-readme-acceptance` | Complete README (install, controls, modes, targets, maps, architecture, assets, debug, limitations) and final verification against all 15 acceptance criteria. |

## Progress log

- 2026-12-17 — slice 1 `add-project-scaffold` archived.
- 2026-12-17 — slice 2 `add-core-scene-input` archived.
- 2026-12-17 — slice 3 `add-savegame-settings` archived.
- 2026-12-17 — slice 4 `add-weapon-system` archived; bugfix change
  `fix-pause-resume-input` archived (pause/fullscreen keys moved to DOM level so
  resume works while paused; dev-only `__mmo` verification hook added).
- 2026-12-17 — slice 5 `add-targets-spawning` archived (10 target types,
  seeded flight paths, formations, phase director; browser-verified: flying
  targets, 5-bird swarm formation, depth scales 0.62–1.12, armor 3 hits,
  fog alpha cycle, escape flee).
- 2026-12-17 — slice 6 `add-hit-scoring-combo` archived (hitbox pick with
  perfect region, multi-factor score, combo window, multikill/swarm/longshot
  bonuses, popups + score/combo HUD; browser-verified: Perfect! +774 with
  Longshot/Perfect-streak/Multikill breakdown, combo x2, decay reset, miss
  flee).
- 2026-12-17 — slice 7 `add-round-results` archived (~120 s round with
  phase timeline, HUD timer, results scene with 11-row breakdown, D–SSS rank,
  highscore persistence; browser-verified: countdown + pause freeze, all five
  phases, results screen, save survives reload).
- 2026-12-17 — slice 8 `add-difficulty-director` archived (bounded pressure
  from accuracy/combo/reaction/score/time/misses with grace + mercy,
  exponential smoothing, explain(); spawner applies interval/speed/rare
  scales; browser-verified: grace 1.25, strong 0.89/1.14/1.40, mercy 0.32).
- 2026-12-17 — slice 9 `add-environment-chains` archived (10 data-driven
  environment objects with procedural textures and idle animations, six chain
  reactions with bounded effects — time slow, bonus time, score multiplier,
  hidden spawn, startle — environment score awarded via addEnvironmentScore
  with popup; browser-verified: windmill x2 +60, mushroom slow 0.5 active,
  water +5 s, bucket goldschnabel swarm +4, cans startle 2/2 escaping).
- 2026-12-17 — slice 10 `add-dynamic-events` archived (six data-driven events
  — fog, side wind, thunderstorm, golden swarm, mass start, time rift — with
  deterministic seeded scheduling, calm entry, cooldowns and ≥2 s announcement
  lead; HUD banner, fog overlay, wind drift, storm flashes; browser-verified:
  banner + fog 0.45→0, swarm +5, wind ±90→0, time rift 0.5).
- 2026-12-17 — slice 11 `add-minibosses` archived (three rare mini-bosses —
  armored Moor bird, acrobat bird, night bird with illusion decoys — with
  seeded deterministic scheduling (calm entry ≥25 s, 2.5 s announce lead,
  ≤1 per round, 24 s timeout escape), multi-phase HP with flash/knockback
  hit reactions, own bounded movement patterns, intro invulnerability,
  decoy absorption, defeat reward score + bonus time; browser-verified:
  banner alpha 1 during lead, intro hit blocked, click hit +761, phases
  1→2 at 4/8 hits, reward score 1000 + 4500 ms bonus, decoy absorb 3→2→1
  candidates, akrobat timeout escape with no reward).
- 2026-12-17 — slice 12 `add-game-modes` archived (six game modes as pure data
  — Classic 120 s, Blitz 60 s with 0.55 interval scale and 1500 ms combo
  window, Precision with manual-reload-only magazine and 1.5 perfect scale,
  Endless with null duration, 60 s cycling phase schedule and pressure ramp
  folded into the difficulty modifiers, Daily with FNV-1a date seed shared by
  all subsystems plus local daily record, Zen with 240 s and no miss combo
  reset — mode selected via scene data, carried through Results restart,
  per-mode highscore keys; browser-verified: Blitz 1:00 HUD + 1500 ms window,
  Precision stays empty past auto-reload and refills manually, Endless
  count-up past 120 s with cycling phases and ramp 1.249→0.977, Daily
  identical spawns across two page loads + daily record 500, Classic
  regression 2:00/auto-reload/'classic' key; also fixed a restart bug where
  PlayScene cleanup's events.removeAllListeners() removed Phaser's ScenePlugin
  START listener, leaving restarted scenes without a main camera).
- 2026-12-17 — slice 13a `add-map-foundation` archived (maps split into
  foundation + content per the one-subsystem rule). Pure `src/core/maps/`
  registry: three validated map definitions with palettes, ≥3 parallax layer
  specs (negative depths, factors in (0,1]), weather and foreground specs,
  plus pure `parallaxOffset`; 16 new unit tests. `MapRenderer` draws seeded
  procedural layers (moon/hills/forest/reeds/cliffs/waves/dunes), swaying
  vegetation, per-map weather (fog banks, rain with wind shear, blinking
  fireflies) and foreground occluders at depth 70 (above targets 50/55,
  below crosshair 100/HUD 150); PlayScene reads `map` from scene data
  (default nebelmoor, unknown falls back), Results shows
  "mode · map" and carries both through restart; browser-verified: three
  distinct palettes with screenshots, parallax offsets 3.6/9/18/28.8 px
  (36 × factor) opposite the pointer, fog/rain/fireflies animate, sway
  rotates, Results subtitle "Classic Hunt · Sturmklippen", restart keeps
  map and destroys old renderer objects, unknown map falls back, zero
  console errors).
- 2026-12-17 — slice 13b `add-map-content` archived. Optional `maps` scope on
  target/environment/event/chain definitions; one exclusive target, object,
  event and secret chain per map (`schilfschleicher`/`holzkasten`/
  `nebelueberfall`/`crate-spore-cache`, `klippentaucher`/`leuchtturm`/
  `sturmfront`/`lighthouse-gale-startle`, `irlewicht`/`lichtpflanze`/
  `geisterstunde`/`glowplant-wisp-ritual`); pure `src/core/maps/map-content.ts`
  filters (`targetsForMap` etc., `chainAvailable`, `validateMapContent` with
  registry overrides for tests) — filtering happens before weighted picks so
  seeded sequences stay deterministic per map; SpawnDirector/EventDirector take
  an optional map id (forced event ids bypass the filter), EnvironmentSystem
  instantiates only the active map's objects and resolves chains through
  `chainAvailable`; procedural 96 px textures for the three new objects;
  PlayScene wires the active map into all three systems; DE/EN event labels.
  15 new unit tests (211 total). Browser-verified: each map shows only its
  exclusive object plus globals, secret chains fire on their map (3 wisps +
  bonus time on Mondbruch, 2 divers on Sturmklippen, 2 reed stalkers on
  Nebelmoor) and their triggers cannot exist elsewhere, forced `sturmfront`
  announces and activates on Sturmklippen, screenshots of all three maps,
  zero console errors (added an inline SVG favicon to kill the browser's
  default /favicon.ico 404).
- 2026-12-17 — slice 15 `add-progression` archived. Pure
  `src/core/progression/` module (XP formula + level curve, level-gated map/
  mode unlocks, cosmetic catalogs with feather purchases, badges/
  achievements/challenges incl. the eight prompt challenges,
  `applyRoundResult` folding a `RoundOutcome` into the save); save schema v2
  (`feathers`, `purchasedCosmetics`, `equipped`, `stats.mapsPlayed`) with a
  v1→v2 migration and guarded merges; `RoundStats` tracks best no-miss and
  perfect streaks; global 5-station `grand-cascade` chain so the
  chain-5 challenge is achievable on every map; HitSystem `onHit`/`onMiss`
  callbacks, spawn-group tracking in TargetSpawner/TargetEntity,
  EnvironmentSystem trigger/chain effect hooks, PlayScene outcome collection
  (swarm fast kills, boss clean fights via scene events, hidden objects,
  gold-schnabel-during-storm hits) and round-end delegation to
  `applyRoundResult`; DE/EN label keys for all awards and cosmetics. 32 new
  unit tests (243 total). Browser-verified: finished round awards badges and
  challenges, save persists at version 2 across reload, zero console errors.
- 2026-12-17 — slice 16 `add-audio` archived. Pure `src/core/audio/` module
  (procedural SFX catalog with per-target hit ids, music-intensity model with
  arp/percussion thresholds, channel mixer, deterministic pitch variation);
  `AudioSystem` Web Audio engine (gesture-safe startup, master/music/sfx/
  ambient gain graph fed live by settings, per-family synthesis, per-map
  ambience beds, intensity-driven music scheduler, suspend/resume/dispose);
  wiring for weapon sfx, per-target/perfect/combo/rare hit sounds, boss
  announce/phase/defeat/escape, event announce + music state, environment
  object/chain sounds, round-phase music intensity, results sting, pause
  suspend. 13 new unit tests (256 total). Browser-verified: audio suspended
  before first gesture and running after, shot/reload sounds dispatch from
  real clicks, live volume mixing updates gains (incl. mute), forced
  mini-boss fires `sfx:boss-announce`, zero console errors.
- 2026-12-17 — slice 17 `add-menus-ui` archived. Menu flow scenes (Menu,
  ModeSelect, MapSelect, HowTo, SettingsView, Highscores, StatsView,
  ProgressView with cosmetic shop, Credits) with lock gating and the
  selection store; widget kit (`MenuButton`, `Toggle`, `Panel`, `Slider`,
  `ListView`); `buildSettingsPanel` factory bound live to `SettingsStore`
  and AudioSystem; pause menu (resume / settings sub-panel / quit without
  persistence); ResultsScene menu+highscores exits; guided tutorial driven
  by the pure step machine with guaranteed spawns and no round-end
  persistence; HUD `ChallengeTracker`, `EventStatusRow`, `BossStatusRow`;
  cosmetic crosshair skins with size/tint settings; live DE/EN language
  switch without reload. 41 new unit tests (297 total). Browser-verified:
  all nine views render error-free, pause/resume/settings/quit, results
  exits, full tutorial sequence, HUD event/boss rows, four crosshair skins,
  live language flip. Fixes found by verification: tutorial prompt texts
  realigned with machine steps (DE/EN), pause Resume button now toggles
  pause state, pause header hidden while the settings sub-panel is open.
- **slice-18 `add-accessibility-polish` (archived 2026-12-18):** consumes
  the two previously inert settings and adds a high-contrast option:
  `colorblindMode` drives a distinct feedback palette (score popups, combo
  text/bar) via `src/core/accessibility/palette.ts`; `particleDensity`
  scales every emission site (weapon smoke, target/miniboss bursts, results
  feathers, menu feathers) via `src/core/accessibility/particles.ts`
  (`particleCount`/`particleFrequency`, 0 = fully suppressed); new
  `highContrastHits` setting adds outlined score popups and a triple-ring
  hit marker. Settings schema + migration tested (defaults `true`, wrong
  types fall back). 12 new unit tests (310 total). Browser-verified:
  colorblind palette + hit marker on/off, density 0 suppresses weapon smoke
  and kill bursts while density 1 restores them, new settings-panel toggle
  reachable by wheel scroll, flips and persists across reload.
- **slice-19 `add-key-rebinding` (archived 2026-12-18):** reload/pause/
  fullscreen keys are now rebindable via a `keyBindings` settings field
  (DOM `event.code` values, defaults `KeyR`/`KeyP`/`KeyF`; `Esc` stays a
  fixed pause key). Pure helpers in `src/core/input/keybindings.ts`
  (defaults, per-field load validation, display labels); save migration
  fills missing/malformed fields per action; settings panel gained a
  `keybind` row type with press-to-capture buttons (Esc cancels,
  capture-phase listener suppresses gameplay keys); PlayScene reads the
  bindings live and reload moved off the fixed `keydown-R` Phaser listener
  with a not-paused guard. 11 new unit tests (321 total). Browser-verified:
  rebind reload to `T` through the capture UI, new key reloads while the
  old one does not, binding persists across reload, Esc cancels capture
  without changing the binding, pause key pressed during capture does not
  unpause, zero console errors.
- **slice-20 `add-readme-acceptance` (archived 2026-12-18):** final slice.
  Complete `README.md` covering all 13 required topics (stack, install, dev/
  build/test commands, controls incl. rebinding, six modes, 13 target types,
  three maps, architecture tree, procedural asset provenance, extension
  points, `window.__mmo` debug hook, known limitations). `docs/acceptance.md`
  records the concrete check and passing result for each of the 15 acceptance
  criteria from `prompt.md`. Final sweep: lint/build/test green (48 files,
  321 tests), placeholder grep clean, browser run through menu → mode/map
  select (6 modes, 3 maps listed) → two consecutive full Classic rounds →
  Results → Play again → second Results, zero console errors; screenshots of
  menu, HUD and results reviewed. All 19 planned slices plus the two bugfix/
  split changes archived — goal complete.

## Ground rules for every slice

- Artifacts: `proposal.md`, `specs/<capability>/spec.md`, `design.md`, `tasks.md`.
- Implementation only after artifacts exist; tests with Vitest for logic.
- Verification: `npm run lint`, `npm run typecheck` (via build), `npm run test`, browser check where applicable.
- Archive only when tasks complete, checks green, delta specs synced.