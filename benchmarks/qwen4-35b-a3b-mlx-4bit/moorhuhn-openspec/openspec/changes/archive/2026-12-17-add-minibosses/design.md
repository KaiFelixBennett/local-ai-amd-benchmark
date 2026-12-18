# Design: add-minibosses

## Context

Slices 1–10 delivered targets, weapon, scoring, rounds, difficulty,
environment chains and dynamic events. `prompt.md` now requires three rare
mini-bosses with phases, hit reactions, movement patterns, health bars,
rewards, intros and completion events, announced like other rare events
("Mini-Boss-Auftritt" is listed among possible dynamic events).

Existing integration points:

- `HitSystem.handleShot()` resolves shots against `TargetSpawner.liveEntities`
  via the pure `pickHitTarget(aim, candidates)`.
- `RoundController.addBonusMs(ms)` and `elapsedMs` exist; `RoundStats`
  records hits/misses/shots with `definitionId: TargetTypeId`.
- `EventSystem` shows the established announcement-banner pattern
  (depth 170, top center, `#ffd766`, fade in/out) reused here.
- `target-textures.ts` generates procedural textures with `Graphics`;
  `TargetEntity` shows the established entity pattern (container + body +
  wing, `registerHit()` emitting events, particle bursts).

## Goals / Non-Goals

**Goals:** three data-driven bosses, deterministic rare scheduling, phase
state machine, visible health bar, fair pattern movement, illusion decoys,
intro/completion spectacle, high-value rewards through the existing score
pipeline.

**Non-Goals:** boss soundscapes (hook only, slice 15), map-exclusive bosses
(slice 13), challenge integration (slice 14), results-screen label polish
beyond a minimal label lookup.

## Decisions

### 1. Core/Phaser split (established pattern)

- `src/core/miniboss/miniboss-definitions.ts` — `MiniBossId`,
  `MiniBossPattern = 'sweep' | 'zigzag' | 'drift'`,
  `MiniBossPhase { speedScale, pattern, dive?, illusion? }`,
  `MiniBossDefinition { id, labelKey, maxHits, hitboxRadius, size,
  baseScore, phases, introMs, rewardBonusMs }`, `MINIBOSS_BOUNDS`
  (`minPhases: 2`, `maxSpeedScale: 1.6`, `minIntroMs: 1200`,
  `maxIntroMs: 2600`, `maxDecoys: 2`), `validateMiniBossDefinitions()`.
  Three definitions: `panzer-moorvogel` (12 HP, sweep + dive phases),
  `akrobat-vogel` (8 HP, fast zigzag), `nacht-schleier` (10 HP, drift +
  illusion phases).
- `src/core/miniboss/miniboss-state.ts` — `MiniBossState`: `hits`,
  `misses`, `phaseIndex = clamp(floor((1 - hpFraction) * phases.length), 0,
  phases.length - 1)`, `registerHit(): { phaseChanged, fromPhase, toPhase,
  destroyed, hpFraction }`, `registerMiss()`, `reward(): { score,
  bonusTimeMs, lines }` with `score = baseScore + 150 * (phases.length - 1)
  + (misses === 0 ? 300 : 0)` and `bonusTimeMs = rewardBonusMs +
  (misses === 0 ? 1500 : 0)`.
- `src/core/miniboss/miniboss-director.ts` — states
  `idle → announced → active → done`; constants `MIN_CALM_MS = 25_000`,
  schedule window `[30_000, 75_000]`, `ANNOUNCE_LEAD_MS = 2_500`,
  `MAX_FIGHT_MS = 24_000`; at most one encounter per round; weighted boss
  pick from the seeded RNG; `forceNext(id)` for dev/tests; transitions
  `{ type: 'announced' | 'started' | 'ended', id, outcome? }`.

### 2. Phaser layer

- `miniboss-textures.ts`: `generateMiniBossTextures(scene)` draws three
  distinct bodies (armored: dark body + plate bands + crest; acrobat: slim
  bright body + long wings; night: hooded silhouette + glowing eyes) and
  wings; keys `minibossTextureKey(id)` / `minibossWingKey(id)`.
- `MiniBossEntity.ts`: container with body + wing + health bar (two
  rectangles in world space above the boss, fill width = HP fraction,
  color lerps green→red). Intro: fly-in tween from a screen edge to a
  seeded hover anchor over `introMs`, invulnerable, scale punch at the end.
  Movement is parametric per phase pattern, clamped to play bounds:
  sweep = sine glide with periodic dive swoops; zigzag = fast triangle
  wave with roll tweens; drift = slow Lissajous with up to two orbiting
  decoys (alpha 0.55, respawn after 3500 ms, vanish on boss hit/defeat).
  Hit reaction: white tint flash, knockback impulse that decays, feather
  burst. Phase change: accent tint pulse + particle ring. Defeat: spin +
  fade + big burst → `onDefeated(reward)`. Timeout: fast escape →
  `onEscaped()`. `registerHit()` mirrors `TargetEntity`'s contract and
  forwards to `MiniBossState`.
- `MiniBossSystem.ts`: owns director, entity and banner; applies
  transitions (announced → banner `${prefix} ${label}` for the lead;
  started → spawn entity); `update(elapsedMs, dtMs)`; effects
  `{ onDefeated(reward, x, y), onEscaped(), onPhaseChanged(id, phaseIndex) }`
  (phase hook is the soundscape seam for slice 15). Emits
  `MiniBossEvents { Announced, Started, PhaseChanged, Defeated, Escaped }`
  (new registry in `SceneKey.ts`).

### 3. Scoring integration

- `HitSystemOptions` gains optional `getBoss: () => MiniBossEntity | null`.
  `handleShot()` appends the live boss as a candidate; a boss pick runs the
  same combo/precision pipeline (`computeShotScore` with the boss's
  baseScore/speed/depth/size), adds the score, registers the hit in
  `RoundStats` with the boss id, and pops the breakdown. A miss while the
  boss is live calls `boss.registerMiss()`. Decoy hits are resolved inside
  `MiniBossEntity.registerHit()` (decoy absorbs: returns `{ decoy: true }`,
  no HP change, small score via `addEnvironmentScore`).
- `addEnvironmentScore` gains an optional `bonusLines` parameter so the
  reward popup can show base/phases/no-miss.
- `RoundStats.definitionId` widens to `TargetTypeId | MiniBossId`
  (`typeCounts`/`bestHit` likewise); `ResultsScene` resolves labels via
  `TARGET_DEFINITIONS[id]?.label ?? MINIBOSS_DEFINITIONS[id]?.label ?? id`.

### 4. PlayScene wiring

`MiniBossSystem` created after the EventSystem with seed `20261217 + 111`;
`onDefeated` → `hitSystem.addEnvironmentScore(reward.score, x, y, lines)` +
`round.addBonusMs(reward.bonusTimeMs)`; `update()` forwards
`round.elapsedMs` and the frame delta; `dispose()` on cleanup; public
`forceMiniboss(id)` dev helper next to `forceEvent`.

## Risks / Trade-offs

- **Boss hits in RoundStats** widen a core type; mitigated by the existing
  `?? id` fallbacks in ResultsScene and a minimal label lookup.
- **Decoy hit ambiguity**: decoys orbit close to the boss; `pickHitTarget`
  picks the nearest candidate, and decoys are registered as separate
  candidates only while alive, so a decoy in front absorbs the shot —
  intended ("illusion" behavior), and decoys never overlap the boss center.
- **Fight timeout** guarantees rounds always progress; escape yields no
  reward, keeping the incentive to finish the fight.