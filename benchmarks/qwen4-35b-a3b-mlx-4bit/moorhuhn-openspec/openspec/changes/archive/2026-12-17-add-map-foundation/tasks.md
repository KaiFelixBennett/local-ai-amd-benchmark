# Tasks: add-map-foundation

## 1. Core map definitions

- [x] 1.1 Create `src/core/maps/map-definitions.ts` with `MapId`, `MapPalette`,
  `ParallaxLayerSpec`, `WeatherSpec`, `ForegroundSpec`, `MapDefinition`,
  `MAP_DEFINITIONS` (nebelmoor, sturmklippen, mondbruch per design §1),
  `MAP_IDS`, `getMap(id)`, and `validateMaps()` returning `{ id, message }[]`.
- [x] 1.2 Create `src/core/maps/parallax.ts` with the pure `parallaxOffset`
  helper (design §2).
- [x] 1.3 Add unit tests: registry contents and lookup, validation rejects
  unknown ids / duplicate ids / missing palette slots / fewer than three
  layers, palettes are pairwise distinct, and parallax offset is zero at
  center, sign-flips across center, and scales with factor.

## 2. Phaser map rendering

- [x] 2.1 Create `src/game/maps/MapRenderer.ts`: sky + horizon band, seeded
  procedural parallax layer containers per kind, palette tints, foreground
  containers at depth 70, `update(deltaMs, pointerX, pointerY)` applying
  `parallaxOffset`, vegetation sway, and weather animation, and `dispose()`
  destroying everything (design §3).

## 3. Scene integration

- [x] 3.1 `PlayScene`: read `map` from scene data in `init` (default
  `nebelmoor`, unknown falls back), construct `MapRenderer` in `create`,
  feed pointer each frame in `update`, dispose in `cleanup`.
- [x] 3.2 `ResultsScene`: carry `map` through `ResultsData`, show
  `${mode label} · ${map label}` under the title, pass `{ mode, map }` on
  restart.
- [x] 3.3 Add `map.nebelmoor`, `map.sturmklippen`, `map.mondbruch` keys to
  both DE and EN dictionaries.

## 4. Verification

- [x] 4.1 `npm run typecheck`, `npm run lint`, `npm run test` all pass.
- [x] 4.2 Browser check: each map renders a distinct palette; parallax layers
  move at different rates with the pointer; foreground occludes targets but
  not the crosshair/HUD; weather animates; restart keeps the selected map;
  no console errors.