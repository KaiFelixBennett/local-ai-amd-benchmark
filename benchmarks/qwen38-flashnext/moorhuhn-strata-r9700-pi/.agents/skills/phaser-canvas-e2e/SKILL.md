---
name: phaser-canvas-e2e
description: End-to-end test a Phaser/canvas game in a browser with agent-browser - install dev-only debug hooks, prove state transitions from machine-readable state instead of screenshots, and stay inside the 25-call browser budget. Use when verifying gameplay (shooting, bosses, chains, events), menus rendered behind a canvas, or when a screenshot cannot prove that a game action happened.
---

# Phaser canvas E2E with agent-browser

## Core rule
A screenshot proves pixels, not behaviour. Expose a **machine-readable state hook** and read
it before/after every action. Add the hook in dev only and delete it on scene shutdown.

```ts
// in the gameplay scene
private installDebugHook(): void {
  if (!import.meta.env.DEV) return;
  (window as any).__game = {
    state: () => ({ controller: ctrl.currentState, score: ctrl.currentScore, ammo: weapon.ammo,
                    targets: this.targets.length, boss: this.boss ? { id, hp, x, y, r } : null }),
    metrics: () => ({ ...ctrl.metrics }),          // chainsCompleted, bossKills, envHits ...
    shoot: (x, y) => this.fireAt(x, y),            // world coords
    targets: () => this.targets.map(t => ({ id: t.def.id, x: t.x, y: t.y, r: t.worldRadius })),
    props: () => this.props.map(p => ({ id: p.def.id, x: p.x, y: p.y, r: p.worldRadius })),
    screen: (x, y) => { const r = this.game.canvas.getBoundingClientRect();
                        return { x: r.left + x / VIEW.width * r.width,
                                 y: r.top  + y / VIEW.height * r.height }; },
    spawnBoss: (i = 0) => ..., end: () => this.forceEnd(), pause: () => this.togglePause(),
  };
  }
// cleanup(): delete (window as any).__game;
```

Also keep `window.__errors` (collected in `index.html` via `error` / `unhandledrejection`) and
assert it stays empty.

## Recipe per gameplay check
1. `navigate <url>` then `wait --fn "window.__game && window.__game.state()..."`.
2. Drive menus with `snapshot -i` + `@ref` clicks (DOM UI is real DOM even when the world is canvas).
3. Wait for a **condition**, never a fixed sleep:
   `wait --fn "window.__game.state().controller === 'playing' && window.__game.targets().length > 0"`.
4. Act on world coordinates: `eval` that reads `targets()`/`props()` then calls `shoot(x, y)`.
5. Prove the effect with `metrics()`/`state()` deltas, e.g. `chainsCompleted 0 -> 1`.
6. Screenshot **after** the state proof, and actually review it for art defects.

## Call budget (hard limit: 25 browser calls per agent_browser_code cell)
Count every `browser()` call, including failed ones. Plan: 9 for menu navigation,
then pairs of (act + wait). Split flows into several cells; each cell re-reads state first.
Long multiline snippets can also fail with syntax errors - prefer small `eval` strings built
as JS variables (`const e = 'JSON.stringify(...)'`) instead of nested quoted arrow functions.

## Production-build pass (do not skip)
Dev hooks hide real-input bugs. `npm run build && node node_modules/vite/bin/vite.js preview
--port 4173 --host 127.0.0.1`, then verify with **real mouse events**
(`mouse move/down/up`) and DOM counters such as `document.querySelectorAll('.pip.is-loaded').length`
- never the dev hook. Assert `__game`/`__save` are `undefined` in prod and `__errors === 0`.

## Housekeeping
- Detach servers (`powershell Start-Process -WindowStyle Minimized -FilePath node -ArgumentList ...`),
  health-check with `curl http://127.0.0.1:<port>` (never `0.0.0.0`).
- Kill only the owning PID: `powershell -Command '(Get-NetTCPConnection -LocalPort 4173 -State Listen).OwningProcess | ForEach-Object { Stop-Process -Id $_ -Force }'`
  (single-quote the command so bash does not expand `$_`).
- `agent_browser close --all` after every verification - canvas pages hold gigabytes of VRAM.

## Common failure -> fix map
- Raw i18n key visible in a banner -> add an integrity test that regex-scans source + config
  for `t('...')`, `announce('...')`, `narration('...')`, `*Key: '...'` and asserts dictionary hits.
- Entity clumps/overlap -> formation gaps must exceed the sprite width, not the hitbox radius.
- Pause-menu buttons with 0x0 bounds -> parent overlay has an `is-hidden` class; remove it and
  hide only the menu chrome (`.screens.is-paused .screen-body { display: none }`).
- `[hidden]` attribute ignored -> component CSS sets `display: grid|flex`; add
  `[hidden] { display: none !important; }`.
