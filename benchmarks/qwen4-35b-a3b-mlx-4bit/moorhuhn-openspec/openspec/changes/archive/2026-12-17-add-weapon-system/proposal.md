# Proposal: add-weapon-system

## Why

`prompt.md` centers the game on a six-shot magazine weapon with clearly
distinguishable states (ready / empty / reloading), manual and automatic
reload, and strong immediate shot feedback (muzzle flash, recoil, screenshake,
particles, sound layers). This is the core "game feel" slice before targets
and scoring exist.

## What Changes

- Pure `WeaponController` state machine: 6-shot magazine, fire/reload/cancel,
  auto-reload on empty, reload duration, fully unit-tested.
- `WeaponSystem` (Phaser): subscribes to `shoot`/`reload` scene events, drives
  the controller, and renders feedback: muzzle flash, crosshair recoil kick,
  camera screenshake (scaled by settings), smoke particles, ammo pip HUD.
- SFX routed through scene events (`sfx:shot`, `sfx:reload`, `sfx:empty`) so
  the audio slice can subscribe later without rework.

## Impact

- New capability: `weapon`.
- PlayScene gains weapon feedback and an ammo indicator.

## Out of Scope

- Targets, hit detection, scoring, audio synthesis, settings UI.