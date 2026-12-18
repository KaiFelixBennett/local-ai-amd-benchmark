# add-readme-acceptance design

## README structure

Single `README.md` at the repository root (English, matching the codebase's
code/comment language; the in-game UI is DE/EN):

1. **Title + short pitch** — Moorland Mayhem – Featherstorm, Moorhuhn-inspired
   2D arcade shooter, browser-only, no backend.
2. **Installation** — Node ≥ 20 (Vite 6 requirement), `npm install`.
3. **Development** — `npm run dev` (Vite on :5173), what to expect.
4. **Production build** — `npm run build` (`tsc --noEmit && vite build` →
   `dist/`), `npm run preview`.
5. **Tests & quality** — `npm run test` (Vitest, engine-agnostic core),
   `npm run lint`, `npm run typecheck`/build; note that `src/core` is
   Phaser-free and fully unit-tested.
6. **Controls** — mouse aim/fire, reload (bound key default `R` / right
   click), pause (`Esc` or bound key), fullscreen (bound key, default `F`),
   key rebinding in Settings.
7. **Game modes** — Classic Hunt, Blitz, Precision, Endless, Daily
   Challenge (deterministic daily seed + daily record), Zen Hunt; one line
   each on the rule differences.
8. **Target types** — table of the 13 target definitions (id, behaviour
   summary from `src/core/targets/definitions.ts`: flight pattern, hits
   needed, armor, humor reaction).
9. **Maps** — Nebelmoor, Sturmklippen, Mondbruch: palette/weather/parallax,
   map-exclusive content and secrets.
10. **Architecture** — `src/core` (pure, testable game logic: RNG, spawn
    director, difficulty director, scoring/combo, modes, maps, environment
    chains, events, miniboss logic, progression, save/migration, i18n,
    accessibility, weapon state machine) vs `src/game` (Phaser scenes and
    systems: scene list, HUD, entities, audio, UI panels); services via the
    Phaser registry (`save`, `settings`, `i18n`); OpenSpec workflow in
    `openspec/` and the slice plan in `docs/slice-plan.md`.
11. **Asset provenance** — everything is generated at runtime: SVG/canvas
    textures for targets/maps/UI, Web Audio API synthesis for all sounds and
    music; no downloaded or licensed assets.
12. **Extension possibilities** — adding a target (definition + texture),
    a map (map definition + content), a mode, an event, a chain reaction;
    where each plugs in.
13. **Debug mode** — `window.__mmo` dev-only hook (game, services, scene
    accessors), available under `import.meta.env.DEV` only.
14. **Known limitations** — honest list (see below).

### Known limitations (must be actual, verified during the sweep)

- Geometry masks are unreliable in some headless/software renderers; the
  settings panel uses visibility culling instead (documented in code).
- Audio needs one user gesture before it can start (browser autoplay policy).
- Key bindings use `event.code`, so bindings are layout-independent but not
  remappable on non-QWERTY-label sense (codes still match physical keys).
- Anything the sweep actually finds (e.g. missing feature gaps) gets listed.

## Acceptance sweep

`docs/acceptance.md`: one row per criterion (1–15) with check + result.
Checks:

1. dev server boots clean (already running; fresh `npm run build` green).
2. browser: full round menu → mode/map select → play → results screen.
3. browser: mode select shows 6 modes, map select shows 3 maps.
4. unit: 13 target definitions with distinct palette/humor/behavior
   (`definitions.test.ts`).
5. browser observation + audio system unit tests.
6. unit: scoring/combo/round-stats/highscore tests; browser HUD readout.
7. browser: settings + progress persist across reload (verified repeatedly).
8. unit: daily seed determinism tests.
9. browser screenshots of menu/HUD/results.
10. grep for TODO/placeholder markers in `src/`.
11. console-error watch across all browser runs.
12. `npm run lint && npm run build && npm run test` all green.
13. browser: two consecutive full rounds without errors.
14. README exists with all sections.
15. qualitative note referencing scope (19 slices, feature list).

For 2/13 use Blitz mode (60 s rounds) to keep the sweep runtime bounded —
a full round is a full round regardless of mode.