# Design

## Context

Scene framework, input events and settings store exist. See proposal.md.

## Goals / Non-Goals

**Goals:**
- Deterministic, testable weapon logic isolated from Phaser.
- Feedback that reads instantly: flash → kick → shake → particles in one frame.

**Non-Goals:**
- Bullet/projectile simulation (hitscan at click point), targets, audio synthesis.

## Decisions

- **`src/core/weapon/weapon-controller.ts`**: pure class.
  `state`, `shotsRemaining`, `fire(): 'fired' | 'empty' | 'reloading'`,
  `startReload(): boolean`, `cancelReload(): boolean`, `update(dtMs): void`
  advances the reload timer and emits completion via callback list.
  Magazine size and reload duration are constructor options (configurable,
  defaults 6 / 900 ms). Auto-reload starts inside `fire()` when the last round
  leaves the magazine.
- **Events over callbacks**: controller exposes `onStateChange(cb)`; the
  Phaser `WeaponSystem` maps state changes to HUD + sfx events.
- **`src/game/weapon/WeaponSystem.ts`**: created by PlayScene; listens to
  `PlayEvents.Shoot/Reload`; on success spawns feedback at the crosshair
  position: muzzle-flash image (procedural texture, 60 ms), crosshair recoil
  tween (offset along -Y + scale), `camera.shake(duration, intensity *
  settings.screenShake)`, smoke particle burst from a procedural soft-circle
  texture. Emits `sfx:shot` / `sfx:reload` / `sfx:empty` on scene events.
- **Ammo HUD**: six pip rectangles + state text, bottom-right, updated on
  state change; colors: ready = cream, empty = red-ish, reloading = pulsing.
- **Reduced motion**: when `settings.reducedMotion`, shake intensity and kick
  amplitude multiply by 0.25; particles halve.
- **Cleanup**: WeaponSystem removes its listeners on scene shutdown.

## Risks / Trade-offs

- [Shake obscures targets] → short duration (90 ms), modest intensity, and the
  user setting scales it; targets arrive in a later slice with their own
  feedback budget.
- [Auto-reload surprise] → state text + pip pulse make the transition explicit.