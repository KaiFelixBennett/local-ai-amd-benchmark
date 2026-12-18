# project-scaffold Specification

## Purpose

TBD - created by archiving change add-project-scaffold. Update Purpose after archive.

## Requirements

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

### Requirement: Complete project README
The repository SHALL contain a `README.md` with one section per topic
required by `prompt.md`: installation, development start, production build,
tests, controls, game modes, target types, maps, architecture, asset
provenance, extension possibilities, debug mode, and known limitations.
All assets and audio SHALL be documented as procedurally generated, and the
documented commands SHALL match the real `package.json` scripts.

#### Scenario: README commands work
- **WHEN** a reader follows the README's installation and start instructions
- **THEN** `npm install` and `npm run dev` start the game without manual
  afterwork

#### Scenario: README covers every required section
- **WHEN** the README is reviewed against the `prompt.md` README checklist
- **THEN** every listed topic (installation, development, build, tests,
  controls, modes, targets, maps, architecture, assets, extensions, debug,
  limitations) has a corresponding section

### Requirement: Acceptance criteria evidence
The final state of the project SHALL be verifiable against all 15 acceptance
criteria of `prompt.md`; the verification evidence SHALL be recorded in
`docs/acceptance.md` with the check performed and its result for each
criterion.

#### Scenario: Sweep recorded
- **WHEN** `docs/acceptance.md` is reviewed
- **THEN** each of the 15 criteria lists the concrete check (command, test
  file, or browser observation) and a passing result

#### Scenario: Failing criterion blocks completion
- **WHEN** any acceptance criterion fails its check
- **THEN** the change is not archived until the failure is fixed and the
  check passes again
