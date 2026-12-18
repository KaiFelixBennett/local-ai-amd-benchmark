# Design: add-environment-chains

## Pure core modules

### `src/core/environment/environment-definitions.ts`

Ten object types as data: `windmill`, `lantern`, `cans`, `bell`, `scarecrow`,
`mushroom`, `water`, `bucket`, `weathervane`, `bottle`. Each definition:
`{ id, label, hitRadius, baseScore, humor, anchor }` where `anchor` is a
0..1 position on the scene (classic map layout). Humor ids: `clatter`,
`flicker`, `rattle`, `ding`, `collapse`, `spore-pop`, `splash`, `drop`,
`spin`, `shatter`.

### `src/core/environment/effects.ts`

```ts
export type EnvironmentEffect =
  | { kind: 'timeSlow'; factor: number; durationMs: number }
  | { kind: 'bonusTime'; seconds: number }
  | { kind: 'multiplier'; factor: number; durationMs: number }
  | { kind: 'hiddenSpawn'; targetId: TargetTypeId; count: number }
  | { kind: 'startle'; radius: number };
```

Bounded by constants: timeSlow factor ≥ 0.4 and duration ≤ 5000 ms; bonusTime
≤ 10 s; multiplier ≤ 4 and duration ≤ 10000 ms; hiddenSpawn count ≤ 6;
startle radius ≤ 400. `effectBoundsError(effect)` returns a message or null.

### `src/core/environment/chain-registry.ts`

```ts
export type ChainStep =
  | { delayMs: number; activate: EnvironmentTypeId }
  | { delayMs: number; effect: EnvironmentEffect };
export interface ChainDefinition {
  id: string;
  trigger: EnvironmentTypeId;
  steps: readonly ChainStep[];
}
```

Six chains (≥5 required), delays cumulative in schedule order:

| id | trigger | steps |
|----|---------|-------|
| `bucket-bell-swarm` | bucket | 250 ms bucket falls → 550 ms bell rings → 950 ms hiddenSpawn goldschnabel ×4 |
| `lantern-scarecrow-cache` | lantern | 250 ms lantern falls → 550 ms scarecrow collapses → 900 ms hiddenSpawn korkenzieher ×1 |
| `can-rattle-startle` | cans | 150 ms cans rattle → 350 ms startle radius 260 |
| `mushroom-spores-slow` | mushroom | 200 ms spore pop → 300 ms timeSlow 0.5 for 3000 ms |
| `water-splash-bonus` | water | 200 ms splash → 250 ms bonusTime 5 s |
| `windmill-gust-multiplier` | windmill | 300 ms blades spin → 350 ms multiplier ×2 for 6000 ms |

`chainsFor(trigger)` and `validateChainRegistry(): string[]` (ids exist,
delays non-negative and non-decreasing, effects within bounds, ≥5 chains).

## Phaser layer

- `environment-textures.ts`: `generateEnvironmentTextures(scene)` draws each
  type with Graphics + `generateTexture`, following `target-textures.ts`.
- `EnvironmentObject.ts`: container at `anchor × scene size`, single image,
  idle tween per type (blade rotation, flicker, bob, shimmer), `hit()` runs
  the humor tween (fall, collapse, spin, splash, rattle, …) and a flash.
- `EnvironmentSystem.ts`: places objects, subscribes to `WeaponSfx.Shot`,
  resolves the aim point against object hitboxes (nearest inside radius),
  awards base score via `effects.onScore`, plays the object reaction and
  schedules chain steps with `scene.time.delayedCall` (cumulative delays).
  Effect dispatch goes through an injected `EnvironmentEffects` callbacks
  object; all timers and objects are disposed with the system.

## Wiring

- `PlayScene` owns `EnvironmentSystem` plus `timeSlowFactor`/`timeSlowUntil`;
  `update()` passes `delta * timeSlowFactor` to `spawner.update` while the
  slow is active (round timer keeps real delta). Effect callbacks:
  timeSlow → factor+expiry; bonusTime → `round.addBonusMs`; multiplier →
  `hitSystem.setEventMultiplier`; hiddenSpawn → `spawner.spawnSpecific`;
  startle → `spawner.startleNear(crosshairPos, radius)`; onScore →
  `hitSystem.spawnPopup` (made public).
- `RoundController.addBonusMs(ms)`: `elapsedMs = max(0, elapsedMs - ms)`.
- `HitSystem.setEventMultiplier(factor, durationMs)` with expiry checked in
  `handleShot` (`eventMultiplier` field instead of hardcoded 1).
- `TargetSpawner.spawnSpecific(targetId, count)`: builds a decision from an
  internal deterministic rng (path kind/edge/depth/formation offsets) and
  spawns via the existing `spawnGroup`; `startleNear(point, radius)` calls
  `startEscape()` on entities inside the radius.

## Alternatives considered

- **Environment hits inside HitSystem**: rejected — keeps scoring focused on
  targets; environment resolves its own shots independently (a shot may hit
  both a prop and a bird, which is acceptable).
- **Hardcoded chain sequences in the scene**: rejected — registry keeps chains
  data-driven, testable and map-agnostic.