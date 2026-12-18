# Tasks

## 1. Project setup

- [x] 1.1 Create `package.json` with scripts (`dev`, `build`, `preview`, `test`, `lint`, `format`, `typecheck`) and dependencies (phaser, vite, typescript, vitest, eslint, prettier); verify `npm install` succeeds
- [x] 1.2 Add `tsconfig.json` (strict mode, `noUncheckedIndexedAccess`), `tsconfig.node.json`, `vite.config.ts`, `index.html`; verify `npm run typecheck` and `npm run build` succeed
- [x] 1.3 Add ESLint flat config and Prettier config; verify `npm run lint` passes

## 2. Game foundation

- [x] 2.1 Implement `src/main.ts` + `src/game/GameScene.ts` placeholder scene at 1280×720 with `Scale.FIT`; verify `npm run dev` serves the page and the scene renders without console errors
- [x] 2.2 Add a pure-logic smoke module under `src/core/` with a Vitest test; verify `npm run test` passes

## Workflow follow-up

- Run full verification (lint, typecheck, build, test) and archive the change.