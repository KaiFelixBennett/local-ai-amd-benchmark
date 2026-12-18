# Design: add-audio

## 1. Module layout

```
src/core/audio/
  catalog.ts          SFX_CATALOG: Readonly<Record<string, SfxSpec>> + SfxFamily
  music-intensity.ts  musicIntensity(input): number (0..1)
  mixer.ts            channelGain(master, channel), clamp01
  pitch.ts            pitchMultiplier(rng, spread)
  index.ts            barrel
src/game/audio/
  AudioSystem.ts      Web Audio engine (Phaser-adjacent, not Phaser-bound)
```

`SfxSpec`: `{ id, family, durationMs, baseFreq, pitchSpread, variants? }`.
Families: `'shot' | 'reload' | 'hit' | 'perfect' | 'combo' | 'rare' | 'boss' |
'chain' | 'event' | 'ambient' | 'menu' | 'results'`.

Catalog ids (fixed strings):

- Weapon: `sfx:shot` (3 variants via `variants: 3`), `sfx:empty`,
  `sfx:reload`, `sfx:reload-done`.
- Hits: the 13 `sfx:hit.<targetId>` ids from `TARGET_DEFINITIONS` plus
  `sfx:hit.boss`.
- `sfx:perfect`, `sfx:combo` (milestone arpeggio), `sfx:rare` (shimmer for
  `rare: true` targets, layered under the hit sound).
- Boss: `sfx:boss-announce`, `sfx:boss-phase`, `sfx:boss-defeat`,
  `sfx:boss-escape`.
- `sfx:chain` (whoosh), `sfx:event-announce` (two-tone alarm).
- Ambience beds: `sfx:ambient.nebelmoor`, `sfx:ambient.sturmklippen`,
  `sfx:ambient.mondbruch` (family `ambient`, long duration, looped).
- Menu/results: `sfx:menu` (blip), `sfx:results-sting`.

A Vitest guard imports `TARGET_DEFINITIONS` and asserts every `sfxId` is in
the catalog; another asserts unique ids and positive durations.

## 2. Pure models

`musicIntensity({ phase, combo, bossActive, eventActive })`:

- phase base: intro 0.25, buildup 0.45, event 0.6, recovery 0.3, finale 0.85,
  null 0.2
- `+ min(combo / 20, 0.3)` (monotone, capped)
- `+ bossActive ? 0.25 : 0`, `+ eventActive ? 0.1 : 0`
- clamped to 0..1.

`channelGain(master, channel) = clamp01(master) * clamp01(channel)`.

`pitchMultiplier(rng, spread) = 1 + rng.range(-spread, spread)`.

## 3. AudioSystem (game layer)

- Graph: `ctx → masterGain → destination`; `musicGain`, `sfxGain`,
  `ambientGain` feed `masterGain`. Gains set from `SettingsStore.settings`
  (`masterVolume/musicVolume/sfxVolume/ambientVolume`) and updated via
  `settings.onChange`.
- Autoplay safety: constructor registers one-shot `pointerdown`/`keydown`
  listeners (capture, `{ once: true }` per type) that call
  `ctx.resume()`; the `AudioContext` itself is created in the constructor
  inside try/catch — on failure the system degrades to a no-op engine. Every
  `play*` call checks `ctx.state === 'running'` first.
- Synthesis helpers over raw Web Audio nodes: noise burst (buffer source +
  biquad), tone (oscillator + envelope), chime (two detuned sines), whoosh
  (bandpass sweep). Each catalog sound maps to one helper composition; shot
  picks `rng.int(0, variants-1)` for variant timing/filter jitter.
- Pitch: one `createRng(seed)` stream per AudioSystem; every one-shot advances
  it via `pitchMultiplier`.
- Ambience: per-map bed = looping filtered-noise source + LFO on filter
  frequency + scheduled sparse animal blips (`scene.time.addEvent` loop);
  started on `startAmbience(mapId)`, stopped on scene shutdown/switch.
- Music: beat scheduler (`scene.time.addEvent`, ~120 BPM) plays a low pad
  chord always; adds an arpeggio layer when intensity ≥ 0.45 and a percussive
  tick when ≥ 0.7; `setMusicState({ phase, combo, bossActive, eventActive })`
  recomputes intensity and only changes layers on threshold crossing.
- Debug/verification: public `debugCounts: Record<string, number>` incremented
  per dispatched sound; `get state()` exposes context state. PlayScene exposes
  the instance; `window.__mmo` gains `get audio()`.

## 4. Wiring

- `PlayScene.create()`: construct `AudioSystem` (registry `settings`), then
  subscribe:
  - `WeaponSfx.Shot/Empty/Reload/ReloadDone` → catalog sounds.
  - `trackHit`: hit sound by `definitionId` (+ `sfx:rare` when the target is
    rare), perfect chime when `info.perfect`; combo milestone when
    `hitSystem.comboCount` crosses a multiple of 5.
  - `MiniBossEvents.Announced/PhaseChanged/Defeated/Escaped` → boss sounds;
    `MiniBossSystem` effects seam `onPhaseChanged` stays as-is (scene events
    suffice).
  - `EnvironmentEffects.onChain` → `sfx:chain`; `onObjectTriggered` → short
    object thunk (reuse `sfx:hit` family via a generic `sfx:object` entry).
  - `EventEvents.Announced` → `sfx:event-announce`; started/ended → music
    `eventActive` flag.
  - `RoundController` gains optional `onPhaseChange?: (phase) => void`;
    PlayScene forwards to `setMusicState`.
  - `startAmbience(this.map.id)` in `create()`; `audio.dispose()` in
    `cleanup()` (stop beds/scheduler, remove listeners, close ctx).
- `ResultsScene`: play `sfx:results-sting` once in `create()` (autoplay-safe).
- Pause: `PlayEvents.Paused` → suspend ctx; `Resumed` → resume.

## 5. Testing

- `catalog.test.ts`: target sfxIds covered, unique ids, families/durations
  valid.
- `music-intensity.test.ts`: phase ordering, combo monotonicity, boss/event
  bumps, clamping.
- `mixer.test.ts`: clamping and multiplication.
- `pitch.test.ts`: determinism per seed, bounds.
- Browser: click to unlock, fire shots, verify `debugCounts` and context
  state via `window.__mmo.audio`; change volumes via `settingsStore.set` and
  read back gain values; zero console errors.