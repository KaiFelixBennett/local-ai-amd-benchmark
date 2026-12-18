# Design: add-game-modes

## Architecture

Modes are pure data in `src/core/modes/` plus one additive option per
subsystem. Every subsystem keeps its current behaviour as the default, so
Classic is bit-identical to today's game and each mode is a configuration,
not a branch tree.

```
core/modes/game-modes.ts   six GameModeDefinition records + validateGameModes()
core/modes/daily-seed.ts   todayKey(date) + dailySeedFor(key)  (FNV-1a uint32)
core/weapon/weapon-controller.ts + autoReload option (default true)
core/scoring/combo.ts            + missResetsCombo option (default true)
core/round/round-timeline.ts     phaseAt/remainingFraction take schedule+total
game/round/RoundController.ts    durationMs | null, endless HUD/phase cycling,
                                 pressure ramp getter
game/scoring/HitSystem.ts        perfectScoreScale + combo options
game/scenes/PlayScene.ts         init({mode}), seed derivation, wiring,
                                 interval scale folded into difficulty
                                 modifiers, per-mode highscore, daily record
game/scenes/ResultsScene.ts      carries mode through restart
```

## Decisions

### 1. Mode table values

| mode      | durationMs | intervalScale | comboWindowMs | comboStep | perfectScoreScale | autoReload | missResetsCombo |
| --------- | ---------- | ------------- | ------------- | --------- | ----------------- | ---------- | --------------- |
| classic   | 120000     | 1             | 4000          | 4         | 1                 | true       | true            |
| blitz     | 60000      | 0.55          | 1500          | 2         | 1                 | true       | true            |
| precision | 120000     | 1             | 4000          | 4         | 1.5               | false      | true            |
| endless   | null       | 1             | 4000          | 4         | 1                 | true       | true            |
| daily     | 120000     | 1             | 4000          | 4         | 1                 | true       | true            |
| zen       | 240000     | 0.85          | 6000          | 4         | 1                 | true       | false           |

Blitz "schnell steigender Multiplikator" is expressed as `comboStep: 2`
(multiplier +0.5 every 2 combo hits instead of 4) combined with the short
window; no new multiplier machinery is needed.

### 2. Endless: null duration, cycling phases, bounded ramp

`RoundController` takes `durationMs: number | null`. With `null`:
`isEnded` never becomes true, the HUD text shows elapsed time (count-up,
same `m:ss` format), `remainingFraction` returns 1 (no time bonus decay),
and the spawn phase cycles through a 60 s endless schedule
(intro 12 s, buildup 24 s, event 36 s, recovery 45 s, finale 60 s) via
`phaseAt(elapsed % 60000, ENDLESS_SCHEDULE, 60000)`. Difficulty ramp:
`pressure = min(1, elapsed / 240000)` exposed as `endlessPressure`;
PlayScene multiplies the difficulty director's `spawnIntervalScale`
modifier by `mode.spawnIntervalScale * (1 - 0.4 * pressure)` before pushing
the modifiers to the spawner, so the ramp factor rises monotonically to at
most 40 % faster and never drops below 0.6. `round-timeline` helpers
are generalized with optional schedule/total parameters (defaults keep the
Classic schedule), so no existing caller changes.

### 3. Daily seed derivation

`todayKey` formats the local date as `YYYY-MM-DD`; `dailySeedFor` hashes the
key with FNV-1a (32-bit) to a uint32. PlayScene computes the base seed once
at init (`daily ? dailySeedFor(todayKey(new Date())) : 20261217`) and keeps
the current per-subsystem offsets (spawner base, events +101, mini-boss
+111), so a daily round is reproducible across reloads within the same
local day. The date key is stored on the scene at init so the daily record
written at round end uses the same key even across midnight.

### 4. Precision "limited ammo"

Interpreted as: the magazine is the ammo budget and auto-replenishment is
disabled — an empty magazine stays `empty` until a manual reload. Accuracy
emphasis via `perfectScoreScale` 1.5 applied to the perfect-hit bonus in
`HitSystem` (multiplied into the perfect bonus term only).

### 5. Zen reduced penalties

`ComboTracker` gains `missResetsCombo` (default true); when false,
`registerMiss` leaves the combo counter untouched (perfect/no-miss streaks
still reset, they are success counters). Zen also gets the longer combo
window and the calmer 0.85 interval scale. "Ruhige Musik" is an audio hook
for slice 15.

### 6. Mode plumbing and persistence

`PlayScene.init(data)` reads `data.mode` (invalid/missing → `classic`).
Highscores move from the hard-coded `'classic'` key to the mode id. On
round end with `mode.daily`, PlayScene writes
`save.daily[key] = max(existing, score)`. `ResultsScene` receives `mode` in
its init data (added to the Play→Results payload) and passes it back on
restart; the results header shows the localized mode label.

## Risks

- Scene-data loss on restart: mitigated by carrying `mode` in the
  Results payload; Boot→Play stays Classic-only until slice 16 adds the
  select UI.
- Endless count-up HUD could confuse the timer readout: same format, only
  the semantic changes (elapsed instead of remaining).
- Daily seed collisions across dates are possible in theory (32-bit hash);
  acceptable for a local daily record, and identical spawns within a day —
  the actual requirement — are guaranteed.
- The folded interval scale multiplying the difficulty director's own
  `spawnIntervalScale`: the director's modifiers are bounded by
  `modifiersFor(pressure)` (grace/mercy caps), the mode scale by validation
  (0, 2], and the ramp factor by [0.6, 1], so the product stays bounded
  around the phase base interval.