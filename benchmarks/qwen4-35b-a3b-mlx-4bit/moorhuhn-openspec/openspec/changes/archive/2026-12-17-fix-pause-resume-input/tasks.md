# Tasks: fix-pause-resume-input

- [x] 1. Move `Esc`/`P` pause toggle and `F` fullscreen from the Phaser keyboard plugin to a DOM-level `window` keydown listener in `PlayScene`, with a form-control focus guard.
- [x] 2. Remove the now-duplicate Phaser keyboard bindings for `Esc`/`P`/`F`; keep `R` on Phaser input.
- [x] 3. Remove the temporary DEV-only console debug listener loop from `PlayScene.create()`.
- [x] 4. Remove the window listener in the SHUTDOWN cleanup.
- [x] 5. Run lint, typecheck, tests, and build; all green.
- [x] 6. Browser-verify: hidden-tab auto-pause shows overlay; dispatched `Esc` resumes (overlay hides); clicks then fire shots and `R` reloads.