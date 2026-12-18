# Proposal: add-audio

## Why

`prompt.md` requires a complete audio layer ("Sound und Musik"): several shot
variants, reload/empty, hits, perfect hits, combo milestones, rare targets,
mini-bosses, environment chains, menu interactions, per-map ambience (wind,
water, rain, animals, vegetation) and dynamic music intensity that reacts to
round phase, combo and events — all procedurally generated with the Web Audio
API, autoplay-safe, with separate master/music/sfx/ambient volume controls
(the settings fields already exist since slice 3). Today the game is silent:
systems emit event seams (`WeaponSfx`, `MiniBossEvents`, `EventEvents`,
`EnvironmentEffects`, per-target `sfxId`) but nothing consumes them.

## What changes

- New pure core module `src/core/audio/`:
  - `catalog.ts` — data-driven SFX catalog; every sound id used by the game
    (weapon, reload, hits per target incl. the 13 `sfx:hit.*` ids declared by
    target definitions, perfect, combo milestones, rare targets, boss, chains,
    events, ambience, menu, results) with synthesis parameters and pitch
    spread.
  - `music-intensity.ts` — pure model mapping round phase, combo, boss and
    event state to a 0..1 intensity.
  - `mixer.ts` — pure master × channel gain math with clamping.
  - `pitch.ts` — deterministic seeded pitch variation.
- New `src/game/audio/AudioSystem.ts`: Web Audio engine that lazily creates
  and resumes the `AudioContext` on the first user interaction (never fails
  the game), synthesizes every catalog sound procedurally, runs a per-map
  ambience bed, schedules dynamic music layers from the intensity model, and
  follows the settings volumes live.
- Wiring: `PlayScene` subscribes the audio system to weapon, hit/perfect,
  combo-milestone, rare-target, mini-boss, chain, event and phase signals;
  `RoundController` gains an optional `onPhaseChange` seam; `ResultsScene`
  plays a rank sting.

## Out of scope

- Menu/button interaction sounds beyond the catalog + results sting (menu
  views land in slice 17 `add-menus-ui`).
- Audio settings sliders UI (store fields exist; the settings view is slice
  17/18).
- Compressed audio assets — everything is procedural per `prompt.md`.

## Impact

- Capabilities: adds `audio`; touches `weapon`/`targets`/`round` only through
  existing event seams (one optional callback added to `RoundController`).
- No save schema change. Test surface: pure core modules under Vitest; browser
  verification of autoplay-safe start and sound dispatch.