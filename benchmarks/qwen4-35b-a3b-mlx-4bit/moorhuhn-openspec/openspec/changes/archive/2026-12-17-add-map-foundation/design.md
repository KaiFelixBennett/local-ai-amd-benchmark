# Design: add-map-foundation

## 1. Map definition data shape (`src/core/maps/map-definitions.ts`)

Pure data, engine-agnostic, validated like `game-modes.ts`:

```ts
export type MapId = 'nebelmoor' | 'sturmklippen' | 'mondbruch';

export interface MapPalette {
  sky: number;      // backdrop fill
  horizon: number;  // horizon band / distant light
  far: number;      // distant layer tint
  mid: number;      // mid layer tint
  near: number;     // near layer tint
  ambient: number;  // ambient light overlay tint
  accent: number;   // highlights (moon glow, lighthouse beam, fireflies)
}

export interface ParallaxLayerSpec {
  kind: 'hills' | 'reeds' | 'cliffs' | 'forest' | 'waves' | 'moon' | 'dunes';
  depth: number;    // negative, behind gameplay (-90..-10)
  factor: number;   // parallax rate, larger = nearer = moves more
  seed: number;     // deterministic shape layout
  count: number;    // elements in the layer
}

export interface WeatherSpec {
  kind: 'fog' | 'rain' | 'fireflies';
  intensity: number; // 0..1 element density
  windX: number;     // px/s horizontal drift (negative = left)
}

export interface ForegroundSpec {
  kind: 'reeds' | 'cliff' | 'plants' | 'grass';
  depth: number;     // 70: above targets (50/55), below crosshair (100)
  count: number;
  seed: number;
}

export interface MapDefinition {
  id: MapId;
  labelKey: string;
  palette: MapPalette;
  layers: readonly ParallaxLayerSpec[];
  weather: WeatherSpec;
  foreground: readonly ForegroundSpec[];
}
```

`MAP_DEFINITIONS: Record<MapId, MapDefinition>`, `MAP_IDS`, `getMap(id)`,
`validateMaps()` returning `{ id, message }[]`. Validation: exactly the three
ids, unique ids, all seven palette slots present (finite numbers), ≥3 layers
with negative depths and factors in (0, 1], foreground counts ≥1, weather
intensity in (0, 1].

Palettes (hex): Nebelmoor warm evening (sky `#2a3242`, horizon `#c98d4e`,
far `#3a4456`, mid `#46523f`, near `#2e3a2c`, ambient `#e8b06a`, accent
`#ffd766`); Sturmklippen storm coast (sky `#39434f`, horizon `#8fa3bf`, far
`#4a5663`, mid `#37474f`, near `#263238`, ambient `#9fb8cc`, accent
`#ffe082`); Mondbruch night moor (sky `#0d1320`, horizon `#28355a`, far
`#16203a`, mid `#12291f`, near `#0b1a14`, ambient `#7ee7c7`, accent
`#b8ff9e`).

## 2. Pure parallax helper (`src/core/maps/parallax.ts`)

```ts
export function parallaxOffset(
  pointerX: number, pointerY: number,
  width: number, height: number,
  factor: number,
): { x: number; y: number }
```

Offsets layers opposite the pointer, centered: `x = -(pointerX - width/2) /
(width/2) * PARALLAX_AMPLITUDE_X * factor`, same for y with half the
amplitude (`PARALLAX_AMPLITUDE_X = 36`, `PARALLAX_AMPLITUDE_Y = 18`). Pure
and unit-testable: zero at center, sign flips across center, magnitude
proportional to factor.

## 3. `MapRenderer` (`src/game/maps/MapRenderer.ts`)

Constructed with `{ scene, map }`; builds everything from the definition with
`createRng(seed)` for layout (deterministic per map):

- **Sky**: full-screen rectangle, `palette.sky`, depth -100; horizon band
  rectangle `palette.horizon` alpha 0.5 at depth -95.
- **Layers**: one `Phaser.GameObjects.Container` per spec at `spec.depth`.
  Shapes drawn with `Graphics` per kind: hills = overlapping ellipses along
  the lower third; reeds = thin vertical strokes with seed jitter; cliffs =
  jagged polygons from screen edges; forest = triangle silhouettes; waves =
  stacked sine bands; moon = circle + soft glow circle (`palette.accent`);
  dunes = smooth wide arcs. Tints from `palette.far/mid/near` by layer index.
- **Vegetation sway**: reed/grass strokes in mid/near layers are registered
  as `{ object, phase, amplitude }`; `update(timeMs)` sets
  `rotation = sin(timeMs * 0.001 + phase) * amplitude` (small, ≤0.06 rad).
- **Weather**: `fog` = 4 large low-alpha ellipses (`palette.ambient`) drifting
  with `windX`, wrapping horizontally; `rain` = pool of 60 line graphics
  falling at 420 px/s with `windX` shear, wrapping at the bottom;
  `fireflies` = 24 accent dots wandering on sine paths plus a moon-glow
  radial at the top. All updated in `update()`.
- **Foreground**: containers at depth 70 from `foreground` specs: reed clumps
  (thick dark strokes from the bottom edge), cliff edges (polygons hugging
  the left/right screen edges), plants (bright stems + accent dots), grass
  (short strokes). These sit above targets so flight paths crossing them are
  partially hidden.
- `update(deltaMs, pointerX, pointerY)`: applies `parallaxOffset` per layer,
  vegetation sway, weather animation.
- `dispose()`: destroys all containers and stops updates.

Depth budget: layers -95..-10 (environment props stay at 0, targets 50/55,
particles 60), foreground 70, crosshair 100, HUD 150+.

## 4. Integration

- `PlayScene.init(data)` additionally reads `map?: MapId` (default
  `nebelmoor`, unknown ids fall back); `create()` constructs `MapRenderer`
  after the sky-independent systems; `update()` feeds
  `mapRenderer.update(delta, pointer.x, pointer.y)`; `cleanup()` disposes it.
- `ResultsScene`: `ResultsData.map?: MapId`; the subtitle line becomes
  `${mode label} · ${map label}`; restart passes `{ mode, map }`.
- i18n: `map.nebelmoor` = "Nebelmoor", `map.sturmklippen` = "Sturmklippen",
  `map.mondbruch` = "Mondbruch" (proper nouns, identical in DE/EN).

## 5. Risks

- Graphics-heavy layers could cost frames; keep element counts modest
  (≤14 shapes per layer) and reuse containers.
- Foreground at depth 70 sits below muzzle smoke (80) and flashes (90):
  acceptable — shot feedback should stay readable above scenery.