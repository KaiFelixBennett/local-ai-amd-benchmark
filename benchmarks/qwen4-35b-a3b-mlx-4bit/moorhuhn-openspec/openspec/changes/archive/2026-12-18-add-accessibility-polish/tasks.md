# Tasks — add-accessibility-polish

## 1. Pure core (`src/core/accessibility/`)

- [x] 1.1 `palette.ts` with `STANDARD_FEEDBACK`, `COLORBLIND_FEEDBACK` and
  `feedbackPalette(colorblind)`; Vitest: off returns standard, on returns the
  color-blind palette, color-blind perfect/hit/bonus differ from standard.
- [x] 1.2 `particles.ts` with `particleCount`/`particleFrequency`; Vitest:
  density 1 → base, 0.5 → half rounded, 0 → 0, minimum 1 for positive base.

## 2. Settings schema and panel

- [x] 2.1 Add `highContrastHits` (default true) to `schema.ts`, `migrate.ts`
  and a toggle row in `settings-rows.ts`; DE/EN dictionary keys; Vitest:
  migration fills the default for old saves, row parity holds.
- [x] 2.2 Browser check: accessibility section shows the new toggle, flipping
  it persists across reload.

## 3. Feedback wiring

- [x] 3.1 `HitSystem`: palette-driven popup/bonus colors, stroke on popups
  when `highContrastHits`, `spawnHitMarker` double-ring on target and
  mini-boss hits, `renderCombo` recolors combo text/bar live.
- [x] 3.2 Browser check: hit with color-blind on shows amber/white popup and
  recolored combo HUD; hit with high-contrast on shows ring marker + stroke;
  toggling off removes marker; zero console errors.

## 4. Particle density wiring

- [x] 4.1 Scale weapon smoke, target bursts, mini-boss bursts, results
  feather burst and menu ambient feathers by `particleDensity` (skip at 0).
- [x] 4.2 Browser check: density 0 → firing and kills emit no particles;
  density 1 restores normal bursts; zero console errors.

## 5. Verification

- [x] 5.1 `npm run lint`, `npm run typecheck`, `npm run test`,
  `npm run build` green; settings panel screenshot with the accessibility
  section; archive after acceptance.