# Proposal: add-dynamic-events

## Why

`prompt.md` ("Rundenstruktur und Ereignisse") requires rounds to contain a
dramaturgic arc with a "besonderes Zwischenereignis" and lists dynamic events
(fog, side wind, thunderstorm, golden swarm, mass start, time rift, …) that
must be **visibly announced** and must change mechanics, colors, soundscape or
flight behavior. Slice 7 delivered the phase timeline and slice 8 the
difficulty director, but nothing yet varies the run moment-to-moment.

## What changes

- New pure core module `src/core/events/`:
  - `event-definitions.ts`: ≥6 data-driven event types (fog, side-wind,
    thunderstorm, golden-swarm, mass-start, time-rift) with label keys,
    duration ranges, announcement lead and **bounded** effect descriptors plus
    a bounds validator.
  - `event-director.ts`: deterministic seeded state machine
    (idle → announcing → active → cooldown) with calm-entry window, no
    overlapping events, minimum cooldown and announcement lead.
- New Phaser layer `src/game/events/EventSystem.ts`: HUD announcement banner,
  fog overlay, wind drift on flying targets, thunderstorm flashes + speed
  boost, golden-swarm and mass-start spawns, time-rift slow motion; effects
  stop when the event ends.
- `TargetSpawner`/`TargetEntity` gain a bounded horizontal wind drift.
- `PlayScene` owns the EventSystem and forwards round elapsed time to it.

## Out of scope

- Mini-bosses (next slice `add-minibosses`), audio for events (slice 15),
  map-specific exclusive events (slice 13).

## Impact

- Adds capability `dynamic-events`; touches `src/core/events/*` (new),
  `src/game/events/*` (new), `src/game/targets/*`, `src/game/scenes/PlayScene.ts`.
- No save-schema or scoring changes.