# Tasks

## 1. Weapon logic (test-first)

- [x] 1.1 Implement `WeaponController` (states, fire, reload, cancel, auto-reload, update) with tests for all spec scenarios; verify `npm run test` passes
- [x] 1.2 Add state-change notification API; verify tests observe transitions ready→empty→reloading→ready

## 2. Phaser integration

- [x] 2.1 Add procedural textures (muzzle flash, smoke particle) in BootScene; verify textures exist at runtime
- [x] 2.2 Implement `WeaponSystem` (event subscription, feedback: flash, kick, shake, particles, sfx events); verify in browser that a click shows flash+kick+shake and pips decrement
- [x] 2.3 Add ammo pip HUD with state label; verify pips update on fire/reload and states are visually distinct
- [x] 2.4 Respect reduced-motion setting for shake/kick/particles; verify by toggling the setting in devtools and observing reduced amplitude

## Workflow follow-up

- Run lint, typecheck, build, tests; archive the change.