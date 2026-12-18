# Tasks

## 1. Core helpers (test-first)

- [x] 1.1 Implement `src/core/input/pointer.ts` (clamp + snap threshold) with tests; verify `npm run test` passes
- [x] 1.2 Implement `src/core/input/pause-state.ts` (running/paused transitions) with tests; verify tests pass

## 2. Scene framework

- [x] 2.1 Add `SceneKey` registry, `BootScene` (procedural crosshair texture), and `PlayScene` shell replacing `GameScene`; verify `npm run dev` boots into the play scene without console errors
- [x] 2.2 Wire input bindings (left click, R, right click, Esc/P, F) emitting scene events; verify events observable via a temporary debug listener in dev mode
- [x] 2.3 Implement animated crosshair (smoothed follow, click pulse, clamped) and hide OS cursor; verify visually in browser
- [x] 2.4 Implement pause overlay + visibilitychange auto-pause; verify tab hide/show and Esc behave correctly

## Workflow follow-up

- Run lint, typecheck, build, tests; archive the change.