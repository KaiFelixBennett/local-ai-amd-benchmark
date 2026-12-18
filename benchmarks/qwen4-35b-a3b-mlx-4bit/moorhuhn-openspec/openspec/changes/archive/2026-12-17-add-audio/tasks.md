# Tasks: add-audio

## 1. Pure core audio module

- [x] 1.1 Create `src/core/audio/catalog.ts` with `SfxFamily`, `SfxSpec` and
  `SFX_CATALOG` covering weapon, per-target hits (all 13 `sfxId`s), perfect,
  combo, rare, boss, chain, event, object, ambience (3 maps), menu and
  results sounds.
- [x] 1.2 Create `src/core/audio/music-intensity.ts` with the pure
  phase/combo/boss/event intensity model.
- [x] 1.3 Create `src/core/audio/mixer.ts` (`clamp01`, `channelGain`).
- [x] 1.4 Create `src/core/audio/pitch.ts` (`pitchMultiplier` on seeded rng)
  and `src/core/audio/index.ts` barrel.
- [x] 1.5 Add `catalog.test.ts`, `music-intensity.test.ts`, `mixer.test.ts`,
  `pitch.test.ts` (incl. the target-sfxId coverage guard).

## 2. Web Audio engine

- [x] 2.1 Create `src/game/audio/AudioSystem.ts`: lazy/autoplay-safe context,
  master/music/sfx/ambient gain graph wired to settings with live updates,
  procedural synthesis helpers, catalog dispatch with seeded pitch variation
  and `debugCounts`.
- [x] 2.2 Add per-map ambience beds and the intensity-driven music scheduler
  (`setMusicState`, `startAmbience`, `dispose`).

## 3. Game wiring

- [x] 3.1 Add optional `onPhaseChange` seam to `RoundController` and forward
  it from `PlayScene`.
- [x] 3.2 Wire `PlayScene`: weapon SFX events, hit/perfect/rare/combo
  milestone in `trackHit`, boss scene events, chain/object effects, event
  announcements, ambience start, pause/resume suspend, cleanup dispose.
- [x] 3.3 Play the results sting in `ResultsScene.create()`; expose the audio
  system on `window.__mmo` for verification.

## 4. Verification

- [x] 4.1 `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`
  pass.
- [x] 4.2 Browser check: first click unlocks audio, firing/hits/boss/chain
  dispatch sounds (`debugCounts`), volume changes update gains live, no
  console errors.