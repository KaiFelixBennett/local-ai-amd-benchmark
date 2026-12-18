# Design: add-hit-scoring-combo

## Architecture

All rules live in `src/core/scoring/` as pure, engine-agnostic modules covered
by Vitest; `src/game/scoring/HitSystem.ts` is the thin Phaser adapter that
listens for fired shots, queries the spawner, calls into core, and renders
feedback.

```
PlayScene ── WeaponSfx.Shot ──▶ HitSystem
                                 │  pickHitTarget(aim, candidates)   core
                                 │  entity.registerHit()             game
                                 │  ComboTracker / KillTracker       core
                                 │  computeShotScore(input)          core
                                 └─ popups + score/combo HUD         game
```

## Core modules

### `hit-detection.ts`

```ts
interface HitCandidate { x: number; y: number; radius: number }
interface HitPick { index: number; distance: number; precision: number; perfect: boolean }
pickHitTarget(aim, candidates, perfectRatio = 0.4): HitPick | null
```

Nearest center among candidates with `distance <= radius`. `precision =
distance / radius` (0 = dead center). Perfect when `precision <= perfectRatio`.

### `combo.ts` — `ComboTracker`

- `registerHit(now, { perfect })`: combo += 1, window refreshed,
  perfectStreak += 1 (or reset to 1 when not perfect), noMissStreak += 1.
- `registerMiss(now)`: combo = 0, perfectStreak = 0, noMissStreak = 0.
- `update(now)`: expires the window when `now - lastHitAt > windowMs`
  (combo = 0, multiplier = 1); returns true when state changed.
- `multiplier`: `1 + min(floor(combo / 4), 6) * 0.5` → cap 4.0.
- `windowRemainingFraction(now)`: for the HUD decay bar.
- Defaults: windowMs 4000, comboStep 4, multiplierStep 0.5, multiplierCap 4.

### `kill-tracker.ts` — `KillTracker`

`registerKill(now, definitionId)` prunes history and returns
`{ multiKill: boolean, swarmCount: number }`: multikill when ≥ 2 kills within
`multiKillWindowMs` (1200); swarmCount = kills of the same id within
`swarmWindowMs` (1500).

### `score.ts` — `computeShotScore`

```ts
interface ScoreInput {
  baseScore: number; speed: number; depth: number; size: number;
  precision: number; comboMultiplier: number; timeFactor: number;
  eventMultiplier: number;
  bonuses: { perfectStreak: number; multiKill: boolean; swarmCount: number;
             noMissStreak: number; longshot: boolean; trickshot: boolean };
}
interface ScoreBreakdown { total: number; parts: { label: string; value: number }[] }
```

Formula (documented, deterministic):

- `speedFactor = 1 + clamp(speed / 400, 0, 1) * 0.5`
- `depthFactor = 1 + clamp(1.6 - depth, 0, 1.1) * 0.3` (far/small = more)
- `sizeFactor = 1 + clamp(1.3 - size, 0, 0.6) * 0.8` (smaller = more)
- `precisionFactor = 1 + (1 - precision) * 0.5`
- `subtotal = baseScore * speedFactor * depthFactor * sizeFactor *
  precisionFactor * comboMultiplier`
- Bonuses (flat, added after subtotal): perfectStreak ≥ 2 →
  `25 * (perfectStreak - 1)`; multiKill → 50; swarmCount ≥ 2 →
  `40 * (swarmCount - 1)`; noMissStreak ≥ 5 → `25 * floor(noMissStreak / 5)`;
  longshot → 60; trickshot → 100.
- `total = round((subtotal + bonusSum) * timeFactor * eventMultiplier)`
- `parts` lists each nonzero contribution with a stable label key for i18n.

`timeFactor` defaults to 1 from the scene until slice 7 supplies the round
timer (`1 + 0.3 * remainingFraction`); `eventMultiplier` stays 1 until slice 10.

## Game layer

### `TargetEntity`

Add getter `hitRadius = definition.hitboxRadius * container.scale` and keep
`container.x/y` as the hit center. No behavior change otherwise.

### `HitSystem`

- Subscribes to `WeaponSfx.Shot` (only emitted when a round actually fires).
- On shot: build candidates from `spawner.entities` (skip destroyed),
  `pickHitTarget` with aim point; on hit → `entity.registerHit()`, update
  trackers, `computeShotScore`, emit popup + HUD update; on kill →
  `KillTracker.registerKill`.
- On miss: `ComboTracker.registerMiss`, targets within `FLEE_RADIUS = 140`
  px of the aim point get `startEscape()`.
- `update(delta)` calls `ComboTracker.update(now)` and refreshes the combo
  decay bar; called from `PlayScene.update`.
- Popups: `Phaser.GameObjects.Text` at hit point, tween up + fade, destroyed
  after 900 ms; reduced-motion setting shrinks travel and disables shake-like
  wobble. Breakdown lines appended under the value for significant hits.
- HUD: score text (top-left, monospace) and combo text + thin decay bar;
  hidden when combo = 0.

### i18n

New keys in both dictionaries: `score.label`, `score.combo`,
`score.perfect`, `score.bonus.perfectStreak`, `score.bonus.multiKill`,
`score.bonus.swarm`, `score.bonus.noMiss`, `score.bonus.longshot`,
`score.bonus.trickshot`.

## Testing

- `hit-detection.test.ts`: nearest pick, outside → null, precision ratio,
  perfect boundary at 0.4.
- `combo.test.ts`: increments, window expiry reset, miss reset, multiplier
  tiers/cap, streak bookkeeping.
- `kill-tracker.test.ts`: multikill window, swarm counting, pruning.
- `score.test.ts`: monotonicity per factor, bonus additions, multipliers,
  determinism, breakdown parts.