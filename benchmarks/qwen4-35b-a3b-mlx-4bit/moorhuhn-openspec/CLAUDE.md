# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

This repository is a benchmark run for building **Moorland Mayhem –
Featherstorm**, a Moorhuhn-inspired 2D arcade shooting game for the browser.
It is currently greenfield: no source code exists yet.

- **Requirements source:** `prompt.md` (German) is the authoritative product
  spec — full game design, acceptance criteria, and README requirements. Read
  it before planning any change.
- **Planned stack:** Vite, TypeScript (strict mode), Phaser 3, HTML/CSS for
  menus and HUD overlays, Vitest for logic tests, ESLint + Prettier.
- **Constraints:** no backend, no runtime assets fetched from the internet
  (use own SVG/Canvas/procedural assets and Web Audio API-generated sound),
  LocalStorage for saves/settings/highscores, desktop-first 16:9 with 60 FPS
  target, cartoon-violence tone (no blood).
- **Expected commands once the project is scaffolded:** `npm install`,
  `npm run dev`, `npm run build`, `npm run test`.
- **Scope highlights:** ~120 s rounds, 6-shot magazine weapon with reload
  states, 10+ target types, data-driven seeded spawn system with a Difficulty
  Director, combo/scoring system with D–SSS ranks, 3 maps, 6 game modes
  (Classic, Blitz, Precision, Endless, Daily Challenge, Zen), mini-bosses,
  interactive environment chain reactions, local progression, DE/EN
  localization, and an accessibility/settings menu.

## Development Workflow – OpenSpec

All non-trivial software changes must follow the OpenSpec-based
Spec-Driven Development (SDD) workflow. Specifications are the
foundation for implementation, validation, and documentation.

### Autonomous goal runs

When the user explicitly asks for an autonomous, end-to-end goal (for example,
`/goal implement prompt.md`), that request authorizes the explore → propose → apply → verify →
archive cycle for each change within the stated goal. Do not pause for routine
proposal approval or acceptance between changes. Keep the artifacts and verification
results available for review. Ask the user only when a requirement is materially
ambiguous, the work would exceed the authorized goal, or a blocker cannot be
resolved safely. Ordinary skill invocations outside an autonomous goal retain
their normal review boundaries.

Treat `prompt.md` as the final product requirements, not as the scope of one
OpenSpec change. Before the first proposal, make a short slice plan that covers
all required features. Each change must deliver one independently runnable and
verifiable behavior, preferably in no more than one subsystem or one end-to-end
combat interaction. A change must not list the entire game or all files in
`src/` as its scope. Start with the smallest playable foundation, then build
the turn loop, reactive defense, skills and targeting, and presentation in
successive changes. Revise this order when dependencies require it; never drop
a required feature from the overall goal.

For each slice: explore the current specs and code, propose artifacts, validate
the change, apply only that change, run relevant automated and browser checks,
verify against its scenarios, fix failures, sync and archive it, then inspect the
remaining requirements before proposing the next slice. Do not start the next
change while the current change has incomplete tasks, failed checks, or an
unsynced delta spec. Record the change name, delivered behavior, and verification
evidence in each progress update. Finish the goal only when all required features
are implemented and the last change is archived.

### 1. Explore

Command: `/openspec-explore`

- Analyze the existing codebase and specifications.
- Clarify requirements, objectives, and constraints.
- Identify dependencies, risks, and architectural implications.
- Evaluate alternative solutions and trade-offs.
- Do not implement changes during this phase.

### 2. Propose

Command: `/openspec-propose`

Create an OpenSpec change containing the following artifacts:

- `proposal.md`: Motivation, objectives, scope, and impact.
- `specs/`: Functional requirements and acceptance criteria.
- `design.md`: Technical design and architectural decisions.
- `tasks.md`: Actionable implementation tasks.

Requirements must be unambiguous, testable, and consistent
with the existing system specifications.

### 3. Review & Approval

- Review all generated artifacts with the user.
- Resolve open questions and inconsistencies.
- Refine requirements, design decisions, and implementation tasks.
- Obtain explicit user approval before starting implementation.
- During an explicitly authorized autonomous goal, perform this review against
  `prompt.md`, the current specs, and the slice plan; the goal authorization
  covers implementation of in-scope proposals. Surface material ambiguity.

### 4. Apply

Command: `/openspec-apply-change`

- Implement the approved change according to its specifications.
- Follow the defined technical design and implementation tasks.
- Implement corresponding automated tests.
- Update the task checklist as work progresses.
- Avoid unrelated changes and unnecessary scope expansion.
- If requirements or design decisions change, update the affected
  artifacts and obtain approval for material deviations.

### 5. Verify

Command: `/openspec-verify-change`

Validate the implementation against the approved artifacts:

- Completeness of functional requirements.
- Correctness of implemented behavior.
- Compliance with architectural decisions.
- Fulfillment of acceptance criteria.
- Successful execution of automated tests.
- Successful execution of linting, type checking, and builds.
- Completion of all implementation tasks.

Resolve identified issues before proceeding.

### 6. Acceptance

- Present an implementation summary to the user.
- Report validation results and remaining limitations.
- Provide screenshots, demonstrations, or manual testing
  instructions where applicable.
- Obtain user acceptance before archiving the change.
- During an explicitly authorized autonomous goal, use passing verification and
  the goal authorization as the acceptance gate for each in-scope slice.

### 7. Archive

Command: `/openspec-archive-change`

- Integrate delta specifications into the main specifications.
- Archive the completed change.
- Ensure documentation reflects the resulting system state.

### General Principles

- Specifications are the source of truth for intended behavior.
- Never implement unapproved requirements.
- Keep specifications and implementation synchronized.
- Treat each change as an independently manageable work package.
- Prefer automated validation over manual code inspection.
- Never archive incomplete or unvalidated changes.
- The workflow is iterative; return to earlier phases whenever
  clarification or refinement is required.
