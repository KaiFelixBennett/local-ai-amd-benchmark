# Design: add-dynamic-events

## Core (pure, Vitest-testable)

### `src/core/events/event-definitions.ts`

```ts
export type EventTypeId =
  | 'fog' | 'side-wind' | 'thunderstorm'
  | 'golden-swarm' | 'mass-start' | 'time-rift';

export type EventEffect =
  | { kind: 'fog'; maxAlpha: number }                 // overlay alpha 0..0.55
  | { kind: 'wind'; maxSpeed: number }                // px/s, |w| <= 120
  | { kind: 'storm'; speedScale: number }             // 1..1.35
  | { kind: 'spawn'; targetId: TargetTypeId; count: number } // count <= 8
  | { kind: 'timeSlow'; factor: number; durationMs: number }; // factor 0.4..0.8, <= 4000 ms

export interface EventDefinition {
  id: EventTypeId;
  labelKey: string;          // i18n key, e.g. 'event.fog'
  minDurationMs: number;
  maxDurationMs: number;
  announceLeadMs: number;    // >= 2000
  weight: number;
  effects: EventEffect[];
}
```

Constants: `MIN_EVENT_COUNT = 6`, `EVENT_EFFECT_BOUNDS` (fogMaxAlpha 0.55,
windMaxSpeed 120, stormMaxSpeedScale 1.35, spawnMaxCount 8, timeSlowMinFactor
0.4, timeSlowMaxDurationMs 4000), `eventEffectError(effect): string | null`,
`validateEventDefinitions(): string[]`.

Six definitions (durations 6–12 s, lead 2500 ms):
fog (alpha 0.45), side-wind (speed 90), thunderstorm (speedScale 1.25),
golden-swarm (spawn goldschnabel ×5), mass-start (spawn moorflatterer ×6),
time-rift (timeSlow 0.5 / 2500 ms).

### `src/core/events/event-director.ts`

State machine over elapsed time, driven by `update(elapsedMs)`:

- states: `idle`, `announcing {id, untilMs}`, `active {id, untilMs}`,
  `cooldown {untilMs}`.
- `update(elapsedMs)` advances with `dt = elapsedMs - lastElapsed` and returns
  a list of transitions (`{type:'announced'|'started'|'ended', id}`) so the
  Phaser layer can react exactly once per change.
- Scheduling rules (all constants exported): `CALM_ENTRY_MS = 10_000`,
  `MIN_COOLDOWN_MS = 8_000`, `MIN_GAP_AFTER_END_MS = 4_000` (announcement of
  the next event may start 4 s after the previous ended), pick next event by
  weighted RNG (`rng.pickWeighted`-style over `weight`), duration by
  `rng.range(min,max)`.
- No event starts before `CALM_ENTRY_MS`; activations (start times) ≥
  `MIN_COOLDOWN_MS` apart; never two active at once (single-active state
  machine guarantees this).
- `currentEvent` getter + `state` getter for tests/debug.

Determinism: only the seeded RNG and elapsed values influence the schedule.

## Phaser layer

### `src/game/events/EventSystem.ts`

- Constructor options: `{scene, effects}` where effects mirror the
  EnvironmentSystem pattern:
  `onAnnounce(labelKey)`, `onStart(event)`, `onEnd(event)`.
- Owns the HUD banner: a `Phaser.GameObjects.Text` at top center; on
  announce, shows `i18n.t(labelKey)` with a fade/slide tween for the lead
  duration; hides on start.
- Owns the fog overlay: full-screen `Phaser.GameObjects.Rectangle` (depth 90,
  alpha 0), tweened to `maxAlpha` while fog active, back to 0 on end.
- Storm flashes: white rectangle pulses (2 flashes) on activation; respects
  the `reducedMotion`/`reducedFlashes` setting (skip flashes when set).
- Emits scene events `GameEvents.EventAnnounced/EventStarted/EventEnded`
  (payload `{id}`) for future audio hooks.

### Wiring

- `PlayScene.create()`: `new EventSystem({scene: this, effects: {...}})`;
  in `update()`: `this.events?.update(round elapsed)`; the system pushes:
  - wind → `spawner.setWind(pxPerSec)` (sign chosen by director rng via a
    hidden rng in EventSystem),
  - storm speedScale → `spawner.setEventSpeedScale(scale)` (multiplied with
    difficulty speedScale at spawn),
  - spawn → `spawner.spawnSpecific(targetId, count)`,
  - timeSlow → existing `timeSlowFactor/timeSlowUntil` fields,
  - fog/storm visuals internal to EventSystem.
- `cleanup()`: `this.events?.dispose()`.

### Wind drift

- `TargetSpawner.setWind(windX: number)` stores `windX` (clamped ±120).
- `spawnGroup` passes `windX` to each `TargetEntity`; `TargetEntity.update`
  adds `container.x += windX * dt` in the non-escaping branch (bounded, no
  path recomputation).

## Verification

- Vitest: definition bounds, ≥6 events, determinism (same seed ⇒ same
  sequence), calm entry, cooldown, single-active, announce lead, transition
  sequence over a full simulated round.
- Browser: force events via `__mmo.playScene.eventSystem.forceEvent(id)`
  (dev helper) and assert banner text, fog alpha, wind drift sign/magnitude,
  swarm spawn, slow-mo factor, and reset after end.