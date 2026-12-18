# Design — add-menus-ui

## Context

See proposal.md — Why. The game has Boot → Play → Results. All data
systems the views need already exist and are reachable from the Phaser
registry (`save`, `settings`, `i18n`):

- `GAME_MODES` / `MAP_DEFINITIONS` registries with label keys.
- `MAP_UNLOCK_LEVELS` / `MODE_UNLOCK_LEVELS` (pure) and the save's
  `progress.unlockedMaps` / `unlockedModes` / `level` / `xp`.
- `save.highscores[modeId]` (top-10 entries), `save.daily[dateKey]`,
  `save.stats` (lifetime), `save.progress` (badges/achievements/
  challenges/feathers/purchasedCosmetics/equipped).
- `COSMETIC_CATALOGS`, `isCosmeticUnlocked`, `purchaseCosmetic`,
  `equipCosmetic` (pure, already tested).
- `AudioSystem.play('sfx:menu')` exists in the catalog; the engine is
  gesture-safe (suspended until first interaction).
- `Localization.t()` with DE fallback; `SettingsStore.set()` persists and
  notifies via `onChange`.

Constraints: no runtime assets (procedural textures only), desktop-first
16:9 (1280×720 logical), 60 FPS, strict TypeScript with
`noUncheckedIndexedAccess`, Vitest for pure logic, ESLint/Prettier clean.

## Goals / Non-Goals

**Goals**

- One cohesive view layer: shared widgets (button, slider, panel, list,
  toggle, key-cap hint) reused by every view, one palette/typography
  module so menus and HUD look like one game (acceptance criterion 9).
- Pure view-model helpers for everything testable without Phaser: unlock
  gating display rows, settings rows, highscore/stats/progress row
  builders, tutorial step machine.
- Live-updating settings (volumes hit the running AudioSystem through the
  existing `onChange` subscription; language re-renders the active view).
- Tutorial as a thin guided layer over the existing play scene, not a
  separate engine.

**Non-Goals**

- Accessibility *options* beyond what settings already stores (colorblind
  rendering, reduced-motion enforcement, quality scaling, key rebinding,
  debug mode) — those belong to slice 18 `add-accessibility-polish`. This
  change only exposes the existing settings fields in the settings view.
- HUD redesign beyond the required rows (event status, challenge progress,
  boss status) and cosmetic application.
- New persisted save fields (none needed; see Decisions).

## Decisions

### D1: Phaser scenes for all views, one shared widget kit

Every view is a Phaser `Scene` registered in `SceneKey`. A `src/game/ui/`
module provides the reusable widgets:

- `MenuButton` — container with background rectangle + label, hover/press
  states, disabled state (locked entries), plays `sfx:menu` on activation.
- `Slider` — drag-controlled 0..1 value with label and percent readout;
  emits `onChange(value)` live and `onCommit(value)` on release.
- `Toggle` — checkbox-style on/off button.
- `Panel` — rounded backdrop with title.
- `ListView` — vertically scrolling list of rows (simple keyboard/mouse
  selection; no virtualization needed at these sizes).
- `theme.ts` — palette constants (existing `#0b0e14` backdrop, `#e8d9b0`
  text, `#ffd766` accent, `#9ad1a0` success, `#8fa3bf` muted), monospace
  typography sizes, spacing.

Rationale: the project is already Phaser-only; HTML overlays would split
the UI into two rendering paths and complicate the 16:9 FIT scaling. The
widget kit keeps the nine views DRY and visually consistent.

### D2: Scene flow and keys

```
Boot → Menu (start screen + main menu in one scene, two states)
Menu → ModeSelect → MapSelect → Play
Menu → HowTo → (Menu)
Menu → Tutorial → Play(tutorial) → Menu
Menu/Play(pause)/Results → SettingsView → (back to caller)
Results/Menu → Highscores → (back)
Menu → StatsView, ProgressView, Credits → (back)
```

New `SceneKey` entries: `Menu`, `ModeSelect`, `MapSelect`, `HowTo`,
`Tutorial`, `SettingsView`, `Highscores`, `StatsView`, `ProgressView`,
`Credits`. The start screen and main menu live in one `Menu` scene with an
`intro` state (animated title, "click to start") that transitions to the
`menu` state on first interaction — avoids an extra scene and keeps the
animation sequence in one place.

Back navigation: each view scene receives a `returnTo` scene key (+ data)
in its scene data and uses `this.scene.start(returnTo, data)`. The pause
menu's settings opens `SettingsView` with `returnTo: Play`-resume semantics
implemented by storing the pause intent: simpler — settings from pause is
opened as an overlay *within* the pause menu container rather than a scene
switch, so resume/quit stay one click away. (SettingsView-as-scene is used
from Menu and Results; the pause menu embeds the same widget kit.)

### D3: Selection state carried in a module-level store

`src/game/ui/selection.ts` — a tiny module holding the currently selected
`mode` and `map` (plain object, no Phaser). ModeSelect writes the mode and
starts MapSelect; MapSelect reads the mode, writes the map, and starts
Play with `{ mode, map }`. Results restart reuses the same values. This
avoids threading scene data through every hop and keeps PlayScene's
existing `init(data)` contract unchanged.

### D4: Pure view models in `src/core/ui/`

Everything derivable from the save/registries without Phaser:

- `menuRows.ts`: `modeRows(save)` → per mode `{ id, labelKey, locked,
  unlockLevel, dailyRecord? }`; `mapRows(save)` → per map
  `{ id, labelKey, locked, unlockLevel }`. Locking uses
  `MODE_UNLOCK_LEVELS`/`MAP_UNLOCK_LEVELS` against `save.progress.level`
  (the unlock lists are kept in sync by `applyRoundResult`, but the level
  check is the authoritative gate and works for fresh saves).
- `settingsRows.ts`: row descriptors for the settings view (key, type
  slider/toggle/choice, current value, bounds) — used by the view to build
  widgets and by tests to assert coverage of all `Settings` fields.
- `statsRows.ts`: `statsRows(save)` → `[labelKey, value][]` from
  `save.stats` (including per-type hits via target label keys).
- `progressRows.ts`: `progressRows(save)` → level/xp/next-level XP,
  unlock rows, badge/achievement/challenge rows with `earned` flags,
  feather balance, cosmetic rows with `{ id, labelKey, state:
  equipped|owned|purchasable|locked, feathers? }` using
  `isCosmeticUnlocked`/`findCosmetic`.
- `tutorial.ts`: `TutorialStep` machine — pure state machine
  `{ step, done }` with `advance(action)` where actions are
  `shoot|reload|hit|miss|done`; steps: welcome → shoot → hit → reload →
  hit-again → done. Tested with Vitest; the Tutorial scene only maps
  scene events onto `advance`.

Rationale: matches the established `src/core/` = pure logic pattern; the
views stay thin renderers.

### D5: Language switching live

`SettingsStore.set({ language })` persists; the `Localization` instance in
the registry must follow. Add a subscription in `main.ts`:
`settingsStore.onChange((s, changed) => { if (changed.includes('language'))
localization.setLanguage(s.language); })`. Views read labels through
`i18n.t()` at render time; the settings view re-renders itself on language
change (rebuild its container). Other views are short-lived and re-render
on next open, which satisfies "re-renders the current view's labels
immediately" for the settings view itself; to be safe, every view scene
subscribes to language changes and rebuilds (cheap: views are small).

### D6: Pause menu

Replace the dead-end pause overlay in PlayScene with a container built from
the widget kit: Resume / Settings / Quit buttons. Settings opens an inline
sub-panel (same widgets as SettingsView, bound to the same handlers via a
shared `buildSettingsPanel(container, opts)` factory in `src/game/ui/`).
Quit calls a new `PlayScene.quitToMenu()` that stops the round (no
persistence — mid-round stats are not saved, matching current behavior
where only round end persists) and starts `Menu`. The DOM-level Esc/P
handler keeps working because the pause menu is Phaser UI, not DOM.

### D7: Tutorial implementation

`Tutorial` scene = Play scene with `data.tutorial = true`? No — cleaner:
PlayScene gains an optional `tutorial` flag in `init(data)`; when set, it
creates a `TutorialOverlay` (from `src/game/ui/TutorialOverlay.ts`) that
listens to the existing scene events (`PlayEvents.Shoot`, HitSystem
`onHit`/`onMiss` callbacks, `WeaponSfx.Reload`) and shows step prompts.
The pure step machine lives in `src/core/ui/tutorial.ts`. On completion the
overlay calls `quitToMenu()`-style navigation back to `Menu`. The tutorial
round uses a fixed seed and a few guaranteed spawns (`spawnSpecific`), no
timer pressure (use Zen-like long duration or endless with a manual exit).
This keeps one play implementation and makes the tutorial independently
verifiable.

### D8: Cosmetic crosshair rendering

BootScene generates the four crosshair textures (`crosshair`,
`crosshair-ring`, `crosshair-dot`, `crosshair-feather`) procedurally.
PlayScene picks the texture from `save.progress.equipped.crosshair`
(fallback `crosshair`), applies `settings.crosshairSize` via `setScale`
and `settings.crosshairColor` via `setTint` (tint multiplies; generate the
textures in near-white so tinting works). HUD design: `src/game/hud/`
composes the HUD rows; the design id adjusts layout constants (minimal =
smaller fonts, no combo bar; retro = blocky borders). The existing
score/combo/time/ammo renderers stay where they are; the HUD module adds
the new rows (event status, challenge progress, boss status) and reads
`equipped.hud` for layout constants.

### D9: HUD new rows

- Event status: small text under the timer, driven by `EventSystem`
  events (Announced/Started/Ended) — PlayScene already subscribes for
  audio; extend those handlers to update a HUD row.
- Challenge progress: `src/game/hud/ChallengeTracker.ts` — pure-ish
  component fed by the same signals PlayScene already collects
  (`trackHit`/`trackMiss`, environment `onChain`, hidden triggers, boss
  events); renders up to 3 compact rows (e.g. "No-miss 12/20", "Perfect
  3/5", "Chain 2/5") bottom-left. Values come from the live snapshot
  getters (`RoundStats` streaks via a new `currentNoMissStreak`/
  `currentPerfectStreak` getter — add to `round-stats.ts` with tests).
- Boss status: top-center row under the timer while `MiniBossSystem.boss`
  is active: name + HP fraction bar (from `MiniBossEntity`'s state
  getters; expose `hpFraction`/`phaseIndex`/`phaseCount` getters if
  missing).

### D10: Menu sound

Every `MenuButton` activation calls `audio.play('sfx:menu')` through a
short-lived `AudioSystem` per view scene (same pattern as ResultsScene:
create in `create()`, dispose on SHUTDOWN). The engine is gesture-safe;
the first click on the start screen resumes the context, so menu clicks
are audible from the first interaction onward.

### D11: No save schema changes

All needed state (unlocks, level, feathers, cosmetics, highscores, daily,
stats, settings) already exists in save v2. No migration needed.

## Risks / Trade-offs

- [Scene count grows to 12] → All views are small; Phaser scenes are cheap
  and the registry pattern already exists. Cleanup via SHUTDOWN handlers
  like existing scenes.
- [Pause-menu settings as inline panel duplicates SettingsView wiring] →
  Extract `buildSettingsPanel` as a shared factory used by both the
  SettingsView scene and the pause sub-panel; single implementation.
- [Language rebuild of every view could flicker] → Views are small and
  rebuild synchronously in one frame; acceptable.
- [Tutorial could interfere with progression (XP/feathers from tutorial
  rounds)] → Tutorial rounds do NOT call `applyRoundResult`/highscore
  persistence (skip `handleRoundEnd` persistence when `tutorial` is set);
  the tutorial exits via its own completion path.
- [Tint on near-white textures may wash out] → Generate crosshair textures
  in pure white/#f5e9c8-neutral and verify tint visually in the browser
  check.
- [ChallengeTracker adds per-frame work] → Rows update only on hit/miss/
  chain events (event-driven, not per-frame), matching existing HUD
  patterns.

## Migration Plan

Pure additive UI layer; no data migration. Rollback = revert the change;
the save format is untouched.

## Open Questions

- None blocking. Exact tutorial step copy and HUD row placement are tuned
  during implementation against the browser check.