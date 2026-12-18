# Design: add-round-results

## Architecture

Pure rules in `src/core/round/` (Vitest-covered); Phaser wiring in
`RoundController` (game) and `ResultsScene` (game). `HitSystem` already owns
shot resolution and therefore feeds the stats aggregator.

## Core modules

### `round-timeline.ts`

```ts
export const ROUND_DURATION_MS = 120_000;
export const PHASE_SCHEDULE: { phase: SpawnPhase; untilMs: number }[] = [
  { phase: 'intro', untilMs: 18_000 },
  { phase: 'buildup', untilMs: 48_000 },
  { phase: 'event', untilMs: 62_000 },
  { phase: 'recovery', untilMs: 72_000 },
  { phase: 'finale', untilMs: ROUND_DURATION_MS },
];
export function phaseAt(elapsedMs: number): SpawnPhase
export function remainingFraction(elapsedMs: number): number // 1 → 0
```

### `round-stats.ts` — `RoundStats`

```ts
registerShot(): void
registerHit(opts: { perfect: boolean; points: number; definitionId: TargetTypeId; reactionMs: number }): void
registerMiss(): void
setCombo(combo: number): void   // tracks max combo
snapshot(): RoundStatsSnapshot  // accuracy = hits/shots (0 when no shots),
                                // avgReactionMs over samples, typeCounts
```

Best hit = max points with its definition id. Reaction samples only from
kills (destroyed hits).

### `rank.ts`

```ts
export type RankId = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';
export const RANK_THRESHOLDS: { rank: RankId; minScore: number }[] = [
  { rank: 'D', minScore: 0 },
  { rank: 'C', minScore: 3500 },
  { rank: 'B', minScore: 6500 },
  { rank: 'A', minScore: 10000 },
  { rank: 'S', minScore: 15000 },
  { rank: 'SS', minScore: 21000 },
  { rank: 'SSS', minScore: 28000 },
];
export function rankForScore(score: number): RankId
```

## Game layer

### `RoundController`

- Owns `elapsedMs`; `update(delta)` adds delta only while unpaused (PlayScene
  calls it from its update loop after the pause check).
- Calls `spawner.setPhase(phaseAt(elapsed))` on phase change.
- Renders the HUD time text (top-center, monospace) as `m:ss` of remaining.
- At `ROUND_DURATION_MS`: emits `RoundEvents.Ended` (new key in SceneKey) with
  the stats snapshot; PlayScene then stops spawning and starts `ResultsScene`
  with `{ stats, score, rank, previousBest, isNewRecord }`.

### `HitSystem` changes

- Options gain `stats: RoundStats` and `getTimeFactor: () => number`.
- `handleShot`: `stats.registerShot()`; on hit `stats.registerHit({...})`
  with `reactionMs = now - entity.spawnedAtMs` when destroyed; on miss
  `stats.registerMiss()`; `ScoreInput.timeFactor = getTimeFactor()`.
- After combo updates: `stats.setCombo(combo.combo)`.

### `TargetEntity`

- `readonly spawnedAtMs` set from `scene.time.now` in the constructor; getter
  `ageMs(now)`.

### `ResultsScene`

- Key `SceneKey.Results = 'Results'`; receives data via `scene.start`.
- Dark overlay panel; title `result.title`; rank letter large and colored;
  lines for every breakdown field (i18n `result.*` keys, new:
  `result.bestHit`, `result.reaction`, `result.types`, `result.eventBonuses`,
  `result.record`, `result.restart`, `result.time`); score count-up tween
  (900 ms, skipped under reducedMotion); feather particle burst when rank is
  S/SS/SSS (respecting reducedMotion); `result.newRecord` line when flagged.
- Restart button (text + pointer area) → `scene.start(SceneKey.Play)`.

### Persistence (PlayScene round end)

```ts
storage.update((save) => {
  const list = save.highscores['classic'] ?? [];
  list.push({ score, date: new Date().toISOString(), accuracy });
  list.sort((a, b) => b.score - a.score);
  save.highscores['classic'] = list.slice(0, 10);
  save.stats.roundsPlayed += 1;
  save.stats.bestScore = Math.max(save.stats.bestScore, score);
  save.stats.totalScore += score;
  save.stats.shotsFired += shots; save.stats.hits += hits;
  save.stats.misses += misses; save.stats.perfectHits += perfects;
  save.stats.playtimeSeconds += ROUND_DURATION_MS / 1000;
  for (const [id, n] of Object.entries(typeCounts))
    save.stats.targetHits[id] = (save.stats.targetHits[id] ?? 0) + n;
});
```

Previous best read from `storage.current.stats.bestScore` before updating.

## Testing

- `round-timeline.test.ts`: phase boundaries, remaining fraction clamp,
  finale at the end.
- `round-stats.test.ts`: aggregation, accuracy, avg reaction, best hit,
  per-type counts, max combo.
- `rank.test.ts`: threshold boundaries for every rank.