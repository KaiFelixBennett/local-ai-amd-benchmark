# Proposal — add-accessibility-polish

## Motivation

`prompt.md` ("Einstellungen und Barrierefreiheit") requires a red-green
color-blind mode, high-contrast hit displays and a particle-density setting
next to the already-wired volumes, quality, screen shake, reduced motion and
reduced flashes. Exploration shows three gaps:

1. `colorblindMode` exists in the settings schema and panel but is **not
   consumed anywhere** — toggling it changes nothing in play.
2. `particleDensity` exists in the schema and panel but **is not consumed
   anywhere** — every burst ignores it.
3. **High-contrast hit displays** ("konastreiche Trefferanzeigen") are not
   implemented at all: score popups are plain text with no outline and there
   is no hit marker at the impact point.

## Objectives

- Wire `colorblindMode` through a pure, testable feedback palette: hit,
  perfect, bonus and combo feedback switch to a color-blind-safe
  (white/amber/blue) palette that stays distinguishable by hue *and*
  luminance; the combo HUD recolors live on the next render.
- Add a `highContrastHits` setting (default on): stroked popup text plus a
  double-ring high-contrast marker at the impact point of every target and
  mini-boss hit.
- Scale every particle emission (weapon smoke, target bursts, mini-boss
  bursts, results feather burst, menu ambient feathers) by
  `particleDensity`; density 0 suppresses particles entirely.
- Keep save compatibility: the new field merges with a default on old saves
  (no version bump); settings-row parity test keeps passing.

## Scope

- `src/core/accessibility/palette.ts`, `src/core/accessibility/particles.ts`
  (pure + Vitest).
- `src/core/save/schema.ts`, `migrate.ts`, `src/core/ui/settings-rows.ts`,
  `src/core/i18n/dictionaries.ts` (new toggle + DE/EN keys).
- Consumers: `src/game/scoring/HitSystem.ts`, `WeaponSystem.ts`,
  `TargetEntity.ts`, `MiniBossEntity.ts`, `ResultsScene.ts`, `MenuScene.ts`.

## Impact

No new scenes or controls; the existing accessibility section of the settings
panel gains one toggle. Behavior changes only when the corresponding setting
differs from today's de-facto values (colorblind off, density 1,
high-contrast on adds markers/strokes).