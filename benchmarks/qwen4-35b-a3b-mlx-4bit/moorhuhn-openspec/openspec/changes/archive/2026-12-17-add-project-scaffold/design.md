# Design

## Context

Greenfield repo; see proposal.md for motivation. `prompt.md` fixes the stack
(Vite, TS strict, Phaser 3, Vitest, ESLint, Prettier) and the four npm commands.

## Goals / Non-Goals

**Goals:**
- A working toolchain that later slices build on without rework.
- Deterministic, testable project layout with clear module boundaries.

**Non-Goals:**
- Any gameplay, input handling, assets, or audio.
- CI pipelines, bundling optimizations, or PWA features.

## Decisions

- **Vite + vanilla TS template** (no framework): Phaser owns rendering; React/Vue
  would add weight without benefit. Menus/HUD overlays will be plain HTML/CSS.
- **Phaser 3 via npm** (`phaser` package), not CDN: required for offline builds
  and deterministic installs.
- **Logical resolution 1280×720, `Scale.FIT` + `CENTER_BOTH`**: 16:9 desktop
  first, letterboxes on other ratios, never distorts.
- **`src/` layout**: `src/game/` (Phaser code), `src/core/` (engine-agnostic
  logic: RNG, config, scoring later), `tests/` colocated as `*.test.ts` next to
  sources. Pure logic lives outside Phaser so Vitest runs without a DOM.
- **Vitest** with default `node` environment for logic tests; jsdom added later
  only if a test needs DOM.
- **ESLint flat config + Prettier**; `typecheck` runs `tsc --noEmit`.
- **Strict TS**: `strict: true`, `noUncheckedIndexedAccess`, `noUnusedLocals`.

## Risks / Trade-offs

- [Phaser version drift] → Pin `phaser` to a known 3.x major and commit lockfile.
- [Node version differences] → Document required Node (≥20) in README later;
  engines field in package.json.