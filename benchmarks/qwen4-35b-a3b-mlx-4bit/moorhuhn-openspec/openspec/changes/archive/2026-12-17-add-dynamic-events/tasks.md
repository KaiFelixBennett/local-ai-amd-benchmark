# Tasks: add-dynamic-events

## 1. Core event definitions

- [x] 1.1 Create `src/core/events/event-definitions.ts` with six event types, effect union, bounds constants and validators.
- [x] 1.2 Add `src/core/events/event-definitions.test.ts` covering ≥6 events, unique ids/label keys, effect bounds (good and bad).

## 2. Core event director

- [x] 2.1 Create `src/core/events/event-director.ts` with the idle/announcing/active/cooldown state machine, calm entry, cooldown and deterministic weighted picks.
- [x] 2.2 Add `src/core/events/event-director.test.ts` covering determinism, calm entry, cooldown, single-active, announce lead and full-round transition sequence.

## 3. Phaser integration

- [x] 3.1 Create `src/game/events/EventSystem.ts` with banner, fog overlay, storm flashes, effect dispatch and scene events.
- [x] 3.2 Add wind drift: `TargetSpawner.setWind`, `TargetEntity` wind application, `TargetSpawner.setEventSpeedScale`.
- [x] 3.3 Wire `EventSystem` into `PlayScene` (create, update with round elapsed, cleanup) including a dev-only `forceEvent` helper.

## 4. Verification

- [x] 4.1 Run `npm run lint`, `npm run test`, `npm run build` — all green.
- [x] 4.2 Browser-verify: announced banner, fog overlay lifecycle, wind drift bounded, golden swarm spawn, time-rift slow motion, effects reset after end.