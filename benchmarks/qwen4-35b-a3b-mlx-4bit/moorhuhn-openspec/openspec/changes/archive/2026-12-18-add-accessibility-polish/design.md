# Design — add-accessibility-polish

## Pure core modules (`src/core/accessibility/`)

- `palette.ts`: `FeedbackPalette { hit, perfect, bonus, combo: string;
  comboBar: number }`, `STANDARD_FEEDBACK` (cream `#f5e9c8`, gold `#ffd766`,
  sky `#8fd3ff`) and `COLORBLIND_FEEDBACK` (white `#ffffff`, amber `#ffb000`,
  blue `#56b4e9` — the red-green-safe hue axis, each pair also separated in
  luminance), plus `feedbackPalette(colorblind: boolean)`.
- `particles.ts`: `particleCount(base, density)` = `density <= 0 ? 0 :
  max(1, round(base * density))` and `particleFrequency(baseMs, density)` =
  `density <= 0 ? 0 : round(baseMs / density)` (callers skip emitters when
  the result is 0).

## Schema / settings

- `schema.ts`: `highContrastHits: boolean` in `Settings`, default `true`.
- `migrate.ts`: one more `assign(..., isBoolean)` line; no version bump —
  `mergeSettings` starts from defaults so old saves gain the field.
- `settings-rows.ts`: toggle row in the `accessibility` section after
  `reducedFlashes`; the parity test (`rows keys === Object.keys(settings)`)
  keeps holding because schema and row land together.
- `dictionaries.ts`: `settings.highContrastHits` DE "Konastreiche
  Trefferanzeigen" / EN "High-contrast hit markers".

## Consumers

- `HitSystem`: `spawnPopup` reads `feedbackPalette(settings.colorblindMode)`
  for head/bonus colors and applies `.setStroke('#0b0e14', 4)` when
  `highContrastHits`; `renderCombo` re-applies palette colors to
  `comboText`/`comboBar` on every render (live toggle). New public
  `spawnHitMarker(x, y)`: two concentric `Graphics` circles (light over dark)
  with a short alpha-fade tween, gated on `highContrastHits`; called from the
  target-hit and mini-boss-hit award paths next to `spawnPopup`.
- `WeaponSystem`: smoke `explode` count through `particleCount`.
- `TargetEntity.playHumor` / `MiniBossEntity.burst`: read density from
  `this.scene.registry.get('settings')` (no constructor change), scale the
  burst `quantity`/`explode` count, skip when 0.
- `ResultsScene.featherBurst` and `MenuScene.spawnFeathers`: same registry
  access; feather burst count scaled, menu emitter frequency scaled and
  creation skipped at density 0.

## Decisions

- Registry access inside entities avoids threading a settings reference
  through every constructor; the store is already registered under `'settings'`
  for all scenes.
- Palette colors are re-applied at render time (not creation time) so a
  language/settings change mid-session never leaves stale colors.
- Marker uses `Graphics` (not textures) so no new BootScene asset is needed;
  depth 150 keeps it under popups (160) and over targets.
- No save-version bump: `mergeSettings` defaults-fill keeps v2 saves valid.