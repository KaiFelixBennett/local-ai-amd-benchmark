# savegame delta

## MODIFIED Requirements

### Requirement: Settings persistence
Settings (audio volumes, language, quality, screen shake, particles,
crosshair size/color, colorblind mode, reduced motion, reduced flashes,
high-contrast hits, key bindings) SHALL persist across reloads and SHALL be
applied through a typed store with change notifications.

#### Scenario: Change persists
- **WHEN** a setting is changed and the page is reloaded
- **THEN** the stored value is restored

#### Scenario: Key bindings persist
- **WHEN** a key binding is changed and the page is reloaded
- **THEN** the restored settings carry the new binding for that action

## ADDED Requirements

### Requirement: Key binding validation on load
Saved `keyBindings` SHALL be validated per field: a binding is accepted only
as a non-empty alphanumeric `event.code`-style string; missing fields and
wrong-typed or malformed values SHALL fall back to the defaults (`KeyR`,
`KeyP`, `KeyF`) independently per field, without rejecting the rest of the
save.

#### Scenario: Missing bindings get defaults
- **WHEN** a save without a `keyBindings` field is loaded
- **THEN** all three actions use their default key codes

#### Scenario: Malformed single field falls back
- **WHEN** a saved binding is not a string (for example a number)
- **THEN** that action falls back to its default while the other two saved bindings are kept