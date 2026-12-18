# Proposal: add-project-scaffold

## Why

The repository is greenfield. `prompt.md` mandates a browser game built with
Vite, TypeScript (strict), Phaser 3, Vitest, ESLint and Prettier, runnable via
`npm install`, `npm run dev`, `npm run build`, `npm run test`. Every later
slice depends on this foundation existing.

## What Changes

- Scaffold a Vite + TypeScript (strict mode) project with Phaser 3.
- Add Vitest for logic tests, ESLint + Prettier for code quality.
- Add npm scripts: `dev`, `build`, `preview`, `test`, `lint`, `format`, `typecheck`.
- Boot a minimal placeholder `BootScene`/`GameScene` at 16:9 (1280×720, Phaser
  Scale.FIT) proving the toolchain and render pipeline work end to end.
- Add a first smoke test so `npm run test` has something to run.

## Impact

- New capability: `project-scaffold`.
- New files: project config, `src/`, `index.html`, tests.
- No gameplay behavior yet beyond a placeholder scene.

## Out of Scope

- Input, targets, scoring, menus, audio, saving (later slices).