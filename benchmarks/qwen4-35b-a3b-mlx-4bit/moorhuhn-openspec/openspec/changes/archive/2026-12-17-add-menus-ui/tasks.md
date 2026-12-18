# Tasks — add-menus-ui

## 1. Pure view models (`src/core/ui/`)

- [x] 1.1 `menuRows.ts`: `modeRows(save)` and `mapRows(save)` returning
  locked/unlockLevel/dailyRecord per entry, gated by
  `MODE_UNLOCK_LEVELS`/`MAP_UNLOCK_LEVELS` vs `save.progress.level`;
  Vitest: fresh save locks blitz/precision/endless/zen/daily-record and
  sturmklippen/mondbruch; level-4 save unlocks all; daily record surfaced.
- [x] 1.2 `settingsRows.ts`: row descriptors covering every `Settings`
  field (slider/toggle/choice types, bounds, current value); Vitest:
  descriptor count equals settings key count, values mirror the store.
- [x] 1.3 `statsRows.ts` + `progressRows.ts`: lifetime-stat rows and
  level/XP/unlocks/badges/achievements/challenges/feathers/cosmetic-state
  rows (using `isCosmeticUnlocked`/`findCosmetic`); Vitest: rows reflect a
  mid-progress save (level 3, some badges, 300 feathers → feather
  cosmetic purchasable, ring equipped).
- [x] 1.4 `tutorial.ts`: pure tutorial step machine
  (welcome → shoot → hit → reload → hit → done) with `advance(action)`;
  Vitest: wrong actions never advance, full sequence completes, repeated
  hits after done stay done.

## 2. UI widget kit (`src/game/ui/`)

- [x] 2.1 `theme.ts` + `MenuButton` (hover/press/disabled states,
  `sfx:menu` on activation via a short-lived AudioSystem), `Toggle`,
  `Panel`; used by later views; verified by browser check (buttons render,
  hover states, menu sound dispatches in `debugCounts`).
- [x] 2.2 `Slider` (live `onChange` + `onCommit`, percent readout) and
  `ListView` (row selection); verified by browser check (drag changes
  value live, list scrolls/selects).
- [x] 2.3 `selection.ts` module-level selected mode/map store; Vitest:
  set/get defaults, overwrite semantics.

## 3. Settings panel factory

- [x] 3.1 `buildSettingsPanel(container, opts)` in `src/game/ui/`: builds
  all settings controls from `settingsRows` descriptors, binds live
  changes to `SettingsStore.set`, language toggle re-renders the panel;
  volume sliders affect a running AudioSystem through the existing
  `onChange` subscription; Vitest (pure part): descriptor→control mapping;
  browser check: drag master slider → `audio['masterGain'].gain.value`
  changes live, language toggle flips labels.

## 4. Menu flow scenes

- [x] 4.1 `SceneKey` additions + `main.ts` scene list + dev hook getters
  (`__mmo.menuScene` etc.); BootScene starts `Menu` instead of `Play`;
  browser check: game boots to the start screen, no round running.
- [x] 4.2 `Menu` scene: animated start screen (title/subtitle/animated
  backdrop, first interaction → menu state) and main menu with all entries
  (start, settings, highscores, stats, progress, how-to, credits);
  browser check: click-through from boot to menu, every entry navigates.
- [x] 4.3 `ModeSelect` + `MapSelect` scenes using `menuRows` gating and
  the selection store; locked entries disabled with level hint; daily
  record shown; browser check: fresh save shows locked modes/maps, level-4
  save (via dev hook) unlocks all, selecting mode+map starts a round with
  exactly those values.
- [x] 4.4 `HowTo` + `Credits` scenes; browser check: both render with
  localized content and return to menu.
- [x] 4.5 `Highscores`, `StatsView`, `ProgressView` scenes (progress view
  includes cosmetic shop: buy/equip via `purchaseCosmetic`/`equipCosmetic`
  with feather balance and rejection feedback); browser check: entries and
  stats render from a seeded save, buying a feather cosmetic deducts and
  persists, equipping a crosshair changes the play-scene texture.

## 5. Pause menu and results exits

- [x] 5.1 PlayScene pause overlay → functional pause menu (resume /
  settings sub-panel via `buildSettingsPanel` / quit to menu); quit stops
  the round without persisting and shows the menu; browser check: pause →
  resume keeps state, pause → settings changes volume live, pause → quit
  lands on menu.
- [x] 5.2 ResultsScene exits: menu + highscores buttons alongside restart;
  browser check: both exits navigate.

## 6. Tutorial

- [x] 6.1 `TutorialOverlay` + PlayScene `tutorial` init flag: guided steps
  driven by the pure step machine, guaranteed spawns, no round-end
  persistence, completion returns to menu; browser check: tutorial starts
  from menu, shooting/hitting/reloading advance steps, completion returns
  to menu, no highscore/stats written.

## 7. HUD rows and cosmetics

- [x] 7.1 `round-stats.ts`: add `currentNoMissStreak`/`currentPerfectStreak`
  getters (+ tests); `ChallengeTracker` HUD component rendering up to 3
  live challenge-progress rows bottom-left; browser check: rows increase
  on hits/misses/chain events.
- [x] 7.2 HUD event-status row (under timer, driven by EventSystem
  events) and boss-status row (name + HP bar while a mini-boss is active);
  browser check: forced event shows status, forced boss shows name/HP.
- [x] 7.3 Cosmetic crosshair: BootScene generates ring/dot/feather
  textures; PlayScene renders equipped skin with size/color settings;
  HUD design constants applied from `equipped.hud`; browser check: each
  skin renders, size/color settings visibly apply.

## 8. i18n and verification

- [x] 8.1 Add all new DE/EN dictionary keys (menus, settings rows,
  tutorial steps, HUD rows, progress/achievements views, credits);
  localization test enforces DE/EN key parity.
- [x] 8.2 Language switch live: `main.ts` syncs `Localization` from
  settings changes; views rebuild on language change; browser check:
  toggling language in settings flips all visible labels without reload.
- [x] 8.3 Full verification: `npm run lint`, `npm run typecheck`,
  `npm run test`, `npm run build` green; browser pass over every view
  (start screen, menu, mode/map select incl. locked states, how-to,
  tutorial, pause menu, settings, results exits, highscores, stats,
  progress/shop, credits) with zero console errors; screenshots.

## Workflow follow-up

- Mark tasks complete, `npx openspec validate add-menus-ui`, archive,
  append the slice-17 progress line to `docs/slice-plan.md`.