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