# Design: add-progression

## 1. Module layout (pure core)

New directory `src/core/progression/`:

- `xp.ts`
  - `xpForRound(outcome: RoundOutcome): number` —
    `floor(score / 10) + perfects * 5 + (bossDefeated ? 100 : 0)`.
  - `xpToReachLevel(level: number): number` — `50 * (level - 1) * level`
    (L2 = 100, L3 = 300, L4 = 600, L5 = 1000, …).
  - `levelForXp(xp: number): number` — highest level whose
    `xpToReachLevel` is `<= xp`, minimum 1.
- `unlocks.ts`
  - `MAP_UNLOCK_LEVELS: Record<MapId, number>` — nebelmoor 1,
    sturmklippen 2, mondbruch 4.
  - `MODE_UNLOCK_LEVELS: Record<GameModeId, number>` — classic 1, blitz 2,
    daily 2, precision 3, endless 3, zen 4.
  - `unlocksForLevel(level, previousMaps, previousModes)` — returns ids to
    add (set-difference, so never duplicated).
- `cosmetics.ts`
  - Catalogs `CROSSHAIRS`, `HUD_DESIGNS`, `WEAPON_SKINS` of
    `{ id, labelKey, level?, feathers? }`. Base items have no gate.
    Level-gated: ring/dot crosshairs (2/3), minimal/retro HUD (2/3),
    moor-camo skin (2), gold skin (5). Feather-gated: feather crosshair
    (250), phantom skin (600).
  - `isCosmeticUnlocked(save, category, id)` — level gate OR purchased.
  - `purchaseCosmetic(save, category, id): PurchaseResult` — pure check +
    mutate of `progress.feathers`; rejects unknown/already-owned/unaffordable.
  - `equipCosmetic(save, category, id)` — only when unlocked.
- `awards.ts`
  - `BADGES`, `ACHIEVEMENTS`, `CHALLENGES` definitions:
    `{ id, labelKey, check(ctx: AwardContext): boolean }` where
    `AwardContext = { outcome: RoundOutcome, stats: Stats, progress: Progress }`.
  - Badges: `first-round`, `combo-20` (outcome.maxCombo), `perfect-10`
    (outcome.perfects), `first-boss` (outcome.bossDefeated),
    `chain-master` (outcome.chainStationsMax >= 5), `map-tour` (all three
    maps in `stats.mapsPlayed`), `gold-hunter` (stats.targetHits.goldschnabel
    >= 10).
  - Achievements: `rounds-10`, `hits-250`, `perfects-50`, `score-25k`
    (totalScore), `playtime-600` (playtimeSeconds), `challenges-4`.
  - Challenges (the eight from `prompt.md`): `c-no-miss-20`,
    `c-perfect-5`, `c-swarm-3s`, `c-boss-clean`, `c-hidden-all`,
    `c-accuracy-80` (shots >= 10 AND accuracy >= 0.8), `c-chain-5`,
    `c-gold-storm`. `c-hidden-all` checks that every environment id with
    `exclusiveTo(def, outcome.map)` appears in `outcome.hiddenTriggered`.
- `outcome.ts`
  - `RoundOutcome` interface (see §3) and `emptyOutcome()` helper.
- `apply-round-result.ts`
  - `applyRoundResult(save: SaveGame, outcome: RoundOutcome): ProgressionEvents`
    — mutates `save.stats` (the accumulation currently inline in
    `PlayScene.handleRoundEnd`, moved verbatim, plus new
    `stats.mapsPlayed: MapId[]`) and `save.progress` (xp, level, unlocks,
    feathers `+= floor(score / 100) + (bossDefeated ? 50 : 0)`, badges,
    achievements, challengesCompleted), then returns
    `ProgressionEvents { xpGained, levelsGained, newMaps, newModes,
    feathersEarned, feathersTotal, badgesAwarded, achievementsAwarded,
    challengesCompleted }`. Awards are guarded by list membership, so
    re-running with the same outcome never double-awards.

## 2. Save schema v2

- `Progress` gains `feathers: number` (default 0),
  `purchasedCosmetics: string[]` (default `[]`; feather purchases, level
  unlocks stay implicit), and
  `equipped: { crosshair: string; hud: string; weaponSkin: string }`
  (defaults `default` / `classic` / `standard`).
- `Stats` gains `mapsPlayed: MapId[]` (default `[]`).
- `CURRENT_SAVE_VERSION = 2`; new `migrateV1ToV2` fills missing fields from
  defaults (deep-merges `equipped`, appends nothing to lists). The current
  version branch keeps its spread-merge but deep-merges `equipped` so a
  partial stored object cannot wipe defaults.

## 3. RoundOutcome (collected by PlayScene)

```ts
interface RoundOutcome {
  mode: GameModeId;
  map: MapId;
  durationMs: number;        // playtime accounting
  score: number;
  shots: number;
  hits: number;
  misses: number;
  perfects: number;
  accuracy: number;          // from RoundStats snapshot
  maxCombo: number;
  bestNoMissStreak: number;  // new RoundStats fields
  bestPerfectStreak: number;
  typeCounts: Partial<Record<ScoredEntityId, number>>; // per-type stats
  swarmFastKills: number;    // formations fully killed within 3 s
  bossDefeated: boolean;
  bossDefeatedNoMiss: boolean;
  hiddenTriggered: EnvironmentTypeId[]; // exclusive objects hit this round
  chainStationsMax: number;  // longest chain triggered this round
  goldStormHits: number;     // goldschnabel hits while storm event active
  rank: RankId;              // rankForScore(score)
  newHighscore: boolean;
}
```

Signal wiring (all additive, optional callbacks):

- `RoundStats`: track `bestNoMissStreak` (reset on `registerMiss`) and
  `bestPerfectStreak` (increment on perfect hit, reset otherwise); expose
  both in the snapshot.
- `HitSystem`: optional `onHit?: (info: RoundHitInfo) => void` and
  `onMiss?: () => void` invoked at the existing registerHit/registerMiss
  sites. PlayScene uses `onMiss` to timestamp misses and `onHit` to count
  gold-schnabel hits while `eventSystem.activeEvent` is `thunderstorm` or
  `sturmfront`.
- Swarm fast-kill: `SpawnDecision` already shares one `pathSeed` per
  formation; `TargetSpawner.spawnGroup` records `groupSizes: Map<number,
  number>` keyed by `pathSeed` and passes `spawnGroupId: pathSeed` into
  each `TargetEntity` (new readonly field + getter). PlayScene counts kills
  per group via `HitSystem.onHit` → needs the entity's group id, so
  `onHit` carries `{ info, spawnGroupId }`; when a group's kill count
  reaches its size and `lastKillAt - firstKillAt <= 3000`, increment
  `swarmFastKills`.
- Boss: `MiniBossSystem` effects gain `onSpawned(id)` (called when the
  entity is created); PlayScene records `bossFightStartMs` and clears
  `bossMissed`; `onMiss` sets `bossMissed = true` while a fight runs;
  existing `onDefeated` sets `bossDefeated` and, if `!bossMissed`,
  `bossDefeatedNoMiss`.
- Environment: `EnvironmentEffects` gains `onObjectTriggered(id)` (called
  from `trigger()`) and `onChain(chainId)` (called once per triggered
  chain). PlayScene collects `hiddenTriggered` and
  `chainStationsMax = max(CHAIN_DEFINITIONS[id].steps.length)`.
- New chain `grand-cascade` (global, no `maps` scope): trigger `bucket`,
  five steps — activate bucket, activate bell, activate scarecrow,
  activate windmill, hiddenSpawn schilfschleicher ×2. Registry validation
  tests updated accordingly.

## 4. PlayScene integration

`handleRoundEnd` builds the `RoundOutcome` from the snapshot + collector
state, keeps highscore/daily writes inline, and replaces the manual
`data.stats.*` block with `applyRoundResult(data, outcome)`. Progression
events are stored on the scene for the Results scene to display later
(slice 17) and exposed via the dev hook.

## 5. i18n

DE/EN keys `challenge.<id>`, `badge.<id>`, `achievement.<id>`,
`cosmetic.<category>.<id>` for every catalog entry (labels only; rendering
is slice 17).

## 6. Testing

- `xp.test.ts` — formula, curve monotonicity, level boundaries.
- `unlocks.test.ts` — level tables, no duplicate unlocks.
- `cosmetics.test.ts` — level gates, purchase success/failure, equip rules.
- `awards.test.ts` — each of the eight challenges (including the accuracy
  shot-count floor and map-scoped hidden check), badge/achievement once-only.
- `apply-round-result.test.ts` — stats accumulation matches the old inline
  behavior, XP/feathers/level-up events, idempotent awards.
- `round-stats.test.ts` — streak fields.
- `migrate.test.ts` — v1→v2 migration, v2 round-trip, partial `equipped`.
- `chain-registry` validation test — grand-cascade present, 5 steps, no
  violations.