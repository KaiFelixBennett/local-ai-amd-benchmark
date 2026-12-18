# Proposal: add-map-foundation

## Why

`prompt.md` ("Schauplätze") requires three clearly distinct maps — Nebelmoor
(classic moor, reeds, water, fog banks, rotten wood, warm evening light),
Sturmklippen (coast with strong wind, lighthouse, waves, rain fronts, fast
flight) and Mondbruch (nightly mystical moor with full moon, fireflies,
glowing plants, ghostly events) — and requires each of them to have several
parallax layers, foreground elements, animated vegetation, its own color
scheme, its own weather, and scene depth where targets can move behind
foreground objects and be partially hidden.

The current build renders a single flat dark backdrop: no parallax, no
palette, no weather, no foreground occlusion. Maps are the visual foundation
every later slice (exclusive content, progression unlocks, menus) builds on.

## What changes

- New pure core module `src/core/maps/map-definitions.ts`: a registry of the
  three map definitions (id, label key, color palette, parallax layer specs,
  weather spec, foreground element specs) plus validation, and a pure
  `parallaxOffset` helper.
- New Phaser system `src/game/maps/MapRenderer.ts`: builds each map's
  parallax layers (procedural graphics, no external assets), applies the map
  palette, animates the map's weather and vegetation, and adds a foreground
  layer above target depth so targets pass behind it.
- `PlayScene` accepts a `map` id via scene data (default `nebelmoor`),
  constructs and disposes the `MapRenderer`, and feeds pointer position into
  the parallax; `ResultsScene` carries the map through restarts like the mode.
- DE/EN i18n keys `map.nebelmoor`, `map.sturmklippen`, `map.mondbruch`.

## Out of scope

- Exclusive target variants, interactive objects, special events and secret
  chain reactions per map — next change (`add-map-content`).
- Per-map ambience sounds — audio slice.
- Map select UI and map unlocks — menus and progression slices.

## Impact

- New capability spec `maps`.
- `PlayScene`, `ResultsScene`, `dictionaries.ts` touched; no gameplay
  balance changes; Classic/Nebelmoor visuals gain parallax depth but keep
  their current prop set.