# Design: add-map-content

## 1. Scope field on definitions

Add to each of the four definition interfaces an optional scope:

```ts
/** Maps this content belongs to; omitted means available everywhere. */
maps?: readonly MapId[];
```

`MapId` is imported from `../maps/map-definitions` (targets),
`../../maps/map-definitions` (environment, events, chains) — no import
cycles: `map-definitions` imports nothing from these registries.

## 2. New exclusive content

Targets (one per map, `maps: ['<map>']`):

| id | map | flavour | stats |
| --- | --- | --- | --- |
| `schilfschleicher` | nebelmoor | reed stalker, hides among reeds | score 280, hitbox 20, 1 hit, speed 110–160, paths sine/hover, weight 12, rare |
| `klippentaucher` | sturmklippen | cliff diver, fast dives | score 320, hitbox 18, 1 hit, speed 240–320, paths dive/zigzag, weight 10, rare |
| `irlewicht` | mondbruch | wisp bird, ghostly | score 450, hitbox 16, 1 hit, speed 150–210, paths sine/spiral, weight 6, rare, humor fog-vanish |

Environment objects (one per map):

| id | map | anchor | notes |
| --- | --- | --- | --- |
| `holzkasten` | nebelmoor | {0.36, 0.62} | rotten crate; texture: brown box with slats |
| `leuchtturm` | sturmklippen | {0.05, 0.32} | lighthouse; texture: tower with lit lamp |
| `lichtpflanze` | mondbruch | {0.33, 0.88} | glow plant; texture: stem with accent bulb |

Events (one per map, announce lead ≥ 2000 ms, effects within bounds):

| id | map | effects |
| --- | --- | --- |
| `nebelueberfall` | nebelmoor | fog maxAlpha 0.5; spawn schilfschleicher ×3 |
| `sturmfront` | sturmklippen | wind maxSpeed 120; storm speedScale 1.3 |
| `geisterstunde` | mondbruch | timeSlow 0.5/3000 ms; spawn irlewicht ×2 |

Secret chains (one per map):

| id | map | trigger | steps |
| --- | --- | --- | --- |
| `crate-spore-cache` | nebelmoor | holzkasten | activate holzkasten @250, activate mushroom @550, hiddenSpawn schilfschleicher ×2 @950 |
| `lighthouse-gale-startle` | sturmklippen | leuchtturm | activate leuchtturm @200, startle radius 300 @450, hiddenSpawn klippentaucher ×2 @800 |
| `glowplant-wisp-ritual` | mondbruch | lichtpflanze | activate lichtpflanze @250, hiddenSpawn irlewicht ×3 @600, bonusTime 3 s @900 |

## 3. Pure filtering helpers (`src/core/maps/map-content.ts`)

```ts
export function targetsForMap(mapId: MapId): TargetTypeId[]
export function environmentsForMap(mapId: MapId): EnvironmentTypeId[]
export function eventsForMap(mapId: MapId): EventDefinition[]
export function chainsForMap(mapId: MapId): ChainDefinition[]
export function chainAvailable(chain: ChainDefinition, mapId: MapId): boolean
export function validateMapContent(registries?: Partial<MapContentRegistries>): string[]
```

`validateMapContent` accepts optional per-category registry overrides so the
"missing exclusivity is reported" scenario can run against a modified
registry (e.g. Mondbruch without an exclusive event); each category defaults
to the shipped registry.

Filtering rule everywhere: `def.maps === undefined || def.maps.includes(mapId)`.
`validateMapContent` checks:

- each map has ≥1 exclusive target / environment / event / chain
  (definition whose `maps` equals exactly `[mapId]`);
- every scoped id exists in its registry;
- every chain's trigger and `activate` objects are available on each of the
  chain's scoped maps;
- every event `spawn` effect's target is available on each of the event's
  scoped maps.

## 4. System integration (all optional params, backward compatible)

- `SpawnDirector(seed, mapId?)`: `eligible()` filters through
  `targetsForMap`. `TargetSpawner` options gain `map?: MapId`, forwarded to
  the director.
- `EnvironmentSystem` options gain `map?: MapId`: instantiate only
  `environmentsForMap(map)`; chain lookup uses `chainsFor(trigger)` filtered
  by `chainAvailable(chain, map)`.
- `EventDirector(seed, mapId?)`: `pickDefinition()` weights over
  `eventsForMap(mapId)`; forced ids bypass the filter (dev helper).
  `EventSystem` options gain `map?: MapId`, forwarded to the director.
- `PlayScene.create()` passes `map: this.map.id` to `TargetSpawner`,
  `EnvironmentSystem` and `EventSystem`.
- `environment-textures.ts`: `drawBase` cases for `holzkasten`,
  `leuchtturm`, `lichtpflanze`.
- i18n: `event.nebelueberfall`, `event.sturmfront`, `event.geisterstunde`
  in DE and EN.

## 5. Determinism

Map filtering happens before the weighted pick in both the spawn director
and the event director, so the same seed on the same map reproduces the same
sequence; daily challenges stay reproducible per map.

## 6. Risks

- Exclusive targets are rare-weighted; a short round may never show them.
  Verification forces spawns via the dev hook / hidden-spawn chains instead
  of waiting for a random pick.
- New environment textures must match the 96 px texture grid used by
  `EnvironmentObject`.