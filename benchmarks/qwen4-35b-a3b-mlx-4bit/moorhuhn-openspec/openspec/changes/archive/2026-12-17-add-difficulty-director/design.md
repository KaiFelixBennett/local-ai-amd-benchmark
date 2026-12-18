# Design: add-difficulty-director

## Pure core module

`src/core/round/difficulty-director.ts`, engine-agnostic and Vitest-testable:

```ts
export interface DifficultySignals {
  shots: number;
  hits: number;
  misses: number;
  accuracy: number;         // 0..1
  combo: number;            // current combo count
  avgReactionMs: number;    // 0 when no hits yet
  score: number;
  remainingFraction: number; // 1..0
}

export interface DifficultyModifiers {
  spawnIntervalScale: number; // multiplies spawn intervals
  speedScale: number;         // multiplies entity flight speed
  rareWeightScale: number;    // multiplies rare spawn weights
}

export interface DifficultyExplanation {
  contributions: {
    accuracy: number; combo: number; reaction: number;
    score: number; time: number;
  };
  mercy: number;        // 0..1
  graceActive: boolean;
  pressure: number;     // shown, smoothed
  modifiers: DifficultyModifiers;
}
```

### Pressure computation

Signal shapes (all clamped 0..1 unless noted):

- accuracy: `clamp((accuracy - 0.5) / 0.4, 0, 1)` — only >50 % accuracy pushes
- combo: `clamp(combo / 12, 0, 1)`
- reaction: `hits > 0 ? clamp((1500 - avgReactionMs) / 900, 0, 1) : 0`
- score: `clamp(score / 20000, 0, 1)`
- time: `clamp((1 - remainingFraction) * 0.5, 0, 0.5)`

Weights: accuracy 0.30, combo 0.20, reaction 0.15, score 0.15, time 0.20
(max raw sum 0.90).

Mercy: `mercy = clamp(misses / 12, 0, 1)`; `target *= 1 - 0.6 * mercy`.

Grace: if `shots < 8`, `target = min(target, 0.25)`.

Smoothing: `pressure += (target - pressure) * (1 - exp(-dtMs / 2000))`.

### Modifier mapping (bounded by construction)

- `spawnIntervalScale = 1.25 - 0.45 * pressure` → [0.845, 1.25] ⊂ [0.8, 1.25]
- `speedScale = 0.9 + 0.3 * pressure` → [0.9, 1.17] ⊂ [0.9, 1.2]
- `rareWeightScale = 1 + 0.5 * pressure` → [1, 1.45] ⊂ [1, 1.5]

Bounds hold for any pressure in 0..1, so fuzz tests only need to verify the
mapping plus clamping of inputs.

## Integration

- `definitions.ts`: add `rare?: boolean` to the spawn config; set on
  `goldschnabel` and `sturmvogel`.
- `SpawnDirector`: `setModifiers(mods)`; `rollInterval()` multiplies the phase
  interval by `spawnIntervalScale`; `pickWeighted` multiplies weights of
  `rare` definitions by `rareWeightScale`.
- `TargetSpawner`: stores modifiers, applies `speedScale` to the entity's
  speed value at spawn time; exposes `setDifficultyModifiers(mods)`.
- `PlayScene`: owns a `DifficultyDirector`; in `update()` builds signals from
  `stats.snapshot()` (shots/hits/misses/accuracy/avgReactionMs),
  `hitSystem.score`, `hitSystem.comboCount`, `round.remainingFraction`, calls
  `director.update(dt, signals)` and pushes `director.modifiers` to the
  spawner. Exposed on the dev-only `__mmo` hook for browser verification.

## Alternatives considered

- **Difficulty as spawn-phase override**: rejected — phases are a dramaturgic
  schedule; difficulty must modulate them, not replace them.
- **Unbounded multiplier chain**: rejected — prompt.md demands bounded,
  comprehensible adjustment; explicit bounds + explain() satisfy both.