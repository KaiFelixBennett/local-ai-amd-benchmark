# project-scaffold

## ADDED Requirements

### Requirement: Buildable TypeScript game foundation
The project SHALL build and run as a Vite + TypeScript (strict mode) application
using Phaser 3, with npm scripts `dev`, `build`, `test`, `lint`, and
`typecheck`. TypeScript strict mode SHALL be enabled in `tsconfig.json`.

#### Scenario: Install and run
- **WHEN** a developer runs `npm install` followed by `npm run dev`
- **THEN** the dev server starts and the game canvas is served without errors

#### Scenario: Production build
- **WHEN** a developer runs `npm run build`
- **THEN** the build completes with zero TypeScript errors and emits `dist/`

### Requirement: 16:9 game canvas
The Phaser game SHALL render at a logical resolution of 1280×720 (16:9) and
scale to fit the browser window without distortion.

#### Scenario: Window resize
- **WHEN** the browser window is resized
- **THEN** the canvas keeps its 16:9 aspect ratio (letterboxed if needed)

### Requirement: Placeholder game scene boots
A minimal Phaser scene SHALL load and render without console errors, proving
the render pipeline works before gameplay is added.

#### Scenario: First load
- **WHEN** the page is opened
- **THEN** the placeholder scene renders and the browser console shows no errors

### Requirement: Automated test runner
Vitest SHALL be configured so `npm run test` executes logic tests, including at
least one smoke test that passes.

#### Scenario: Run tests
- **WHEN** a developer runs `npm run test`
- **THEN** all tests pass with exit code 0