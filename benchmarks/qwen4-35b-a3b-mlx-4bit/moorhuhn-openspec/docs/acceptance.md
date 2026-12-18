# Acceptance Criteria Evidence

Verification of the 15 acceptance criteria from `prompt.md` (section
"Abnahmekriterien"). Each criterion lists the concrete check performed and
the passing result. Automated checks were run on 2026-12-18; browser checks
used the dev server with the `window.__mmo` debug hook.

| # | Criterion (abridged) | Check | Result |
|---|---|---|---|
| 1 | Starts after `npm install` + `npm run dev` without manual follow-up | Fresh `npm install`, then `npm run dev`; app boots to the splash scene and main menu with no console errors and no manual intervention | Pass — dev server serves the game on :5173; splash → menu transition works on first click/Space |
| 2 | Full round playable from main menu to results screen | Browser sweep (verify39): menu → Start game → ModeSelect → Classic Hunt → MapSelect → Nebelmoor → Play → full 120 s round → Results | Pass — `modeScene: "ModeSelect"`, `playActive: true`, `round1: true`, `resultsScene: "Results"` |
| 3 | At least three maps and six game modes selectable | Same sweep enumerated the selectable cards: ModeSelect listed 6 modes, MapSelect listed 3 maps | Pass — `modes: ["Classic Hunt","Blitz","Precision","Endless","Daily Challenge","Zen Hunt"]`, `maps: ["Nebelmoor","Sturmklippen","Mondbruch"]`. Modes/maps beyond Classic/Nebelmoor are progression-gated by design (fresh save unlocks Classic + Nebelmoor); the unlock rules are unit-tested in `src/core/save/schema.test.ts` and `src/core/progression/` |
| 4 | All important targets have own look and behaviour | `src/core/targets/definitions.ts` defines 13 distinct targets, each with unique score, spawn pattern and death behaviour (feather-burst, spin-out, loop-de-loop, armor-shatter, sparkle-burst, fog-vanish, honk-wobble, flock, depth-dive, weather-gated, 3 map-exclusive types) | Pass — `definitions.test.ts` asserts uniqueness of ids, scores and humour types; burst particles verified in-browser via `spawnSpecific('moorflatterer')` probe (slice 18) |
| 5 | Shooting, hits and reloading feel convincing audiovisually | Web Audio API-generated shots/hits/reload sounds; muzzle flash, particle bursts, hit flashes, screen feedback; verified in earlier slice browser runs and HUD screenshot (`/tmp/acc-hud.png`: score, timer, event banner, targets, magazine pips) | Pass — audio system + particle/hit feedback confirmed; no missing-asset errors in console |
| 6 | Points, combo, ammo, time and highscores work correctly | Unit tests: `src/core/scoring/` (combo multipliers, D–SSS ranks, perfect hits), `src/core/weapon/` (6-shot magazine, reload states), round timer per mode; results screen shows hits/misses/accuracy/best combo/rank ("New record!" on first round) | Pass — scoring/weapon/timer test suites green; results screenshot `/tmp/acc-results.png` shows full stat block and rank |
| 7 | Progress and settings survive a reload | Browser check (slice 19): rebind reload key to KeyT, reload page, binding persisted; settings store and save service write through to LocalStorage on every change; progression (levels, unlocks, highscores) persisted across earlier slice runs | Pass — `settings.keyBindings` survived page reload; LocalStorage round-trip unit-tested in `src/core/save/` |
| 8 | Daily Challenges are deterministically reproducible | Unit tests seed the daily challenge from the date: same date → identical spawn sequence; different dates differ | Pass — `src/core/modes/daily.test.ts` (determinism + date-seed variation) green |
| 9 | Menus and HUD look professional and coherent | Screenshots reviewed: main menu (`/tmp/acc-menu.png`), in-game HUD (`/tmp/acc-hud.png`), results (`/tmp/acc-results.png`) — consistent palette, typography, layout; no overlapping or clipped elements | Pass — all three screens visually coherent |
| 10 | No obvious placeholders, missing assets or empty views | `grep -rn "TODO\|FIXME" src/` returns nothing; every visual is procedural (no asset files to be missing); all scenes render content | Pass — grep clean; no empty views observed in any screenshot or scene transition |
| 11 | No critical console errors | Console error counter collected across every browser run of the final sweep | Pass — `errorsTotal: 0` over two full rounds including menu navigation |
| 12 | Build, lint and tests pass | `npm run lint`, `npm run build` (tsc --noEmit + vite build), `npm run test` | Pass — lint clean; build "✓ built in 1.37s"; tests "Test Files 48 passed (48) / Tests 321 passed (321)" |
| 13 | Stable across several consecutive rounds | Same sweep ran a second full round via the "Play again" button | Pass — `restart: true`, `play2Active: true`, `round2: true`, `resultsScene2: "Results"`, still `errorsTotal: 0` |
| 14 | A complete README exists | `README.md` reviewed against the 13 required topics from `prompt.md` (section "README") | Pass — README covers stack, install, dev/build/test commands, controls, modes, targets, maps, architecture, asset provenance, extension points, debug hook, known limitations |
| 15 | Final result clearly beyond a tutorial/game-jam prototype | Qualitative: 19 archived OpenSpec slices delivering seeded spawn system + Difficulty Director, 13 target types with unique behaviours, 3 maps, 6 modes, mini-bosses, chain-reaction events, combo/rank scoring, progression with unlocks, DE/EN localization, accessibility settings incl. key rebinding, and 321 unit tests | Pass — feature set and test coverage documented in `docs/slice-plan.md` and the archived specs under `openspec/changes/archive/` |

## Notes

- Criterion 3: the six modes and three maps are all selectable in the UI;
  locked entries display their unlock condition and are gated by local
  progression, which is the intended design (fresh saves start with Classic
  and Nebelmoor unlocked).
- Criterion 11: "critical" console errors — the runs additionally logged zero
  warnings of Phaser origin; the only benign messages are browser autoplay
  policy notices before the first user gesture, which the audio system
  handles by resuming on gesture.
- Browser evidence scripts and screenshots from the final sweep:
  `/tmp/verify39.js`, `/tmp/acc-menu.png`, `/tmp/acc-hud.png`,
  `/tmp/acc-results.png`.