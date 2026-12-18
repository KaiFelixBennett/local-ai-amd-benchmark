# project-scaffold delta

## ADDED Requirements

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