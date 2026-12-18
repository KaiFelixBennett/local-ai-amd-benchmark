# Proposal: add-minibosses

## Why

`prompt.md` ("Mini-Bosse") requires **at least three rare mini-bosses** — a
large armored Moor bird, an extremely fast acrobat bird, and a mysterious
night bird with illusions — each with multiple phases, clear hit reactions,
own movement patterns, a visible health/armor bar, high-value rewards, no
unfair or unavoidable attacks, a short spectacular intro and a satisfying
completion event. The dynamic-event slice (10) already provides announced,
scheduled encounters; mini-bosses are the rarest and most rewarding
encounter type and are listed among the possible dynamic events
("Mini-Boss-Auftritt").

## What changes

- New pure core module `src/core/miniboss/`:
  - `miniboss-definitions.ts`: three data-driven mini-boss definitions
    (armored Moor bird, acrobat bird, night bird with illusions) with phase
    tables (speed scale, movement pattern, dive/illusion flags), hit points,
    hitbox radius, base score, intro duration and reward bonus time, plus a
    bounds validator.
  - `miniboss-state.ts`: pure fight state — hit tracking, phase index from
    HP fraction, miss tracking, and reward computation (base + phase bonus +
    no-miss bonus + bonus time).
  - `miniboss-director.ts`: deterministic seeded scheduler — at most one
    rare encounter per round after a calm-entry window, ≥2 s announcement
    lead, boss escape on fight timeout.
- New Phaser layer `src/game/miniboss/`:
  - `miniboss-textures.ts`: procedural textures for the three bosses and
    their wings.
  - `MiniBossEntity.ts`: the boss — intro fly-in (invulnerable), pattern
    movement per phase (sweep/dive, zigzag, drift with orbiting illusion
    decoys), health bar above the boss, hit reactions (flash, knockback,
    feather burst), phase-change pulse, defeat burst and escape.
  - `MiniBossSystem.ts`: owns director + entity + announcement banner;
    forwards defeat rewards (score with breakdown + bonus time) and phase
    changes (audio hook for slice 15).
- `HitSystem` gains an optional boss candidate so shots can hit the active
  mini-boss through the same combo/precision pipeline; misses during the
  fight are tracked on the boss state.
- `RoundStats` hit ids widen to `TargetTypeId | MiniBossId`; `ResultsScene`
  resolves mini-boss labels.
- `PlayScene` owns the MiniBossSystem and exposes a dev `forceMiniboss`
  helper.

## Out of scope

- Boss-specific soundscapes (audio slice 15 — only the phase/defeat hooks
  are wired here), map-exclusive bosses (slice 13), challenge/progression
  integration of "Mini-Boss ohne Fehlschuss" (slice 14).

## Impact

- Adds capability `miniboss-encounters`; touches `src/core/miniboss/*`
  (new), `src/game/miniboss/*` (new), `src/game/scoring/HitSystem.ts`,
  `src/core/round/round-stats.ts`, `src/game/scenes/ResultsScene.ts`,
  `src/game/scenes/PlayScene.ts`, `src/game/scenes/SceneKey.ts`,
  `src/core/i18n/dictionaries.ts`.
- No save-schema changes; scoring pipeline extended, not replaced.