# Moorland Mayhem – Featherstorm

A Moorhuhn-style browser game built by Hermes Agent with subagents, running locally, on the cloud model glm-5.4 via the z.ai API — shared here as a **community showcase**, not as a benchmark run (no server log, no speed figures).

| | |
|---|---|
| Repository | https://github.com/SiLenTTz/moorland-mayhem (MIT, © 2026 Jan Pfrommer) |
| Specification & author | Jan Pfrommer (SiLenTTz) |
| Agents / model | Hermes Agent with subagents, glm-5.4 (via z.ai) |
| Built | 2026-12-21/22 in five phases, 15 commits |

## What it is
Vite + TypeScript (strict) + Phaser 3.90 + Vitest + ESLint/Prettier. 96 TypeScript files / ~16.7k lines plus 32 test files; 253 tests green, 0 type/lint errors. All assets are 100 % procedural (Graphics→Texture, Web Audio synthesis): no external assets, no runtime dependencies, no backend (LocalStorage only).

Content: 3 maps, 6 modes, 10 target types, 13 events, 3 mini-bosses, chain reactions, progression with XP and unlocks, 20+ achievements, top-10 highscores, German/English, accessibility options.

## How it was built
Hermes Agent with subagents on glm-5.4 (via z.ai), following a German specification by Jan Pfrommer. Five phases — P1 foundation + playable core, P2 systems, P3 maps/modes/round dramaturgy, P4 meta & UI, P5 polish, verification, README — each verified with unit tests and browser end-to-end runs before the next phase started. Phase log: `docs/PLAN.md`; commits per phase: `CHANGELOG.md`.

## License
MIT — see the repository's `LICENSE`.
