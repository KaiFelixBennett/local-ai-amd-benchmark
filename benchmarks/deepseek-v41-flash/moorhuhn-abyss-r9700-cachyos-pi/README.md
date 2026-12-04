# Moorland Mayhem — Featherstorm

A hand-painted, fully procedural cartoon arcade shooter set in a foggy moor. Shoot
flocks of birds, chain reactions, events, and three armoured mini-bosses across six
modes and three maps. No backend, no downloaded art, no audio samples: every texture
is painted on canvas at boot and every sound is synthesised with the Web Audio API.

The game is German by default and has a complete English translation.

![Title screen](docs/screenshots/title.png)

| Menu | Gameplay | Mini-boss | Results |
| --- | --- | --- | --- |
| ![Menu](docs/screenshots/menu.png) | ![Mondbruch gameplay](docs/screenshots/gameplay-mondbruch.png) | ![Nightveil](docs/screenshots/boss-nightveil.png) | ![Results](docs/screenshots/results.png) |

![Score breakdown for a perfect golden hit](docs/screenshots/score-breakdown.png)

---

## Features

- **Six modes**: Classic, Blitz, Precision, Endless, Daily Challenge, and Zen.
- **Three maps**: Nebelmoor, Sturmklippen, and Mondbruch, each with its own palette,
  weather, target pool, event set, and chain reactions.
- **Ten target types**: flatterers, swifts, corkscrews, armour, golden beaks, mist
  whisperers, deceivers, flocks, curve divers, and storm birds.
- **Three mini-bosses**: Iron Crow, Whirlclaw, and Nightveil, with phase bars,
  phase-specific attacks, rewards, and a flawless-boss challenge.
- **Fourteen announced events** with fog, wind, rain, lightning, slow motion, bonus
  spawns, and score multipliers.
- **Seven chain reactions** with animated props, staged effects, spawns, and payouts.
- **Six-shot magazine** with visible pips, ready/empty/reloading states, right-click or
  `R` reload, and optional auto-reload per mode.
- **Score, combo, perfect hits, longshots, trick shots, multikills, swarm bonuses, and
  ranks D → SSS** relative to each mode's par.
- **Bounded difficulty director** that reacts to accuracy, combo, reaction time, misses,
  and score without ever leaving its 0.18–1.0 envelope.
- **Local progression**: XP, levels, currency, ten challenges, twelve achievements, and
  twenty unlockable cosmetics.
- **Full UI**: title, menu, modes, maps, settings, stats, progress, achievements, help,
  credits, highscores, pause, and results screens.
- **Accessibility**: reduced motion, reduced flashes, colour-blind mode, high-contrast
  hit markers, adjustable crosshair size/colour, HUD themes, sensitivity, and scalable
  layout.
- **DEV debug overlay**: F3 telemetry and F4 hitboxes on the development server.
- **Tests**: 79 unit tests over the pure logic; strict TypeScript; ESLint; production
  build verified.

---

## Requirements

- Node.js 20+ (tested with Node 24.18.0 and npm 11.6.1)
- A desktop browser with WebGL and Web Audio support
- Mouse and keyboard recommended; touch pointers work for tapping targets

## Quick start

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`. The Vite server binds to `0.0.0.0:5173` by default, so a
LAN device can also open the same page if the host firewall allows it.

### Production build

```bash
npm run build
npm run preview
```

`npm run build` runs `tsc --noEmit` first and then Vite. Current output:

```text
dist/index.html                 1.11 kB │ gzip:   0.62 kB
dist/assets/index-*.css        28.15 kB │ gzip:   6.83 kB
dist/assets/index-*.js      1,713.22 kB │ gzip: 407.22 kB
```

The JavaScript bundle is dominated by Phaser. The game itself has no runtime asset
downloads.

### Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check and create the production bundle |
| `npm run preview` | Serve the production bundle |
| `npm run test` | Run the Vitest suite |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run lint` | Run ESLint over the repository |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm run format` | Format with Prettier |

---

## Controls

| Input | Action |
| --- | --- |
| Mouse move / touch drag | Aim the crosshair |
| Left click / tap | Fire |
| Right click or `R` | Reload the magazine |
| `P` or `Escape` | Pause / resume |
| `Enter` | Start from the menu, continue from pause |
| `M` | Mute / unmute |
| `F11` | Toggle browser fullscreen |
| `F3` (DEV only) | Toggle the telemetry overlay |
| `F4` (DEV only) | Toggle hitbox circles |

Reloading is also triggered automatically when the magazine is empty if the mode allows
it. Precision mode disables auto-reload and uses a finite reserve. The HUD shows the
current ammo pips, a reload progress bar, and explicit `READY`, `EMPTY`, and `RELOADING`
states.

---

## Modes

| Mode | German UI name | Duration | Magazine | Reload | Unlock | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Classic | Klassische Jagd | 120 s | 6 | Auto, 1.15 s | L1 | Balanced hunt with the full event/boss mix |
| Blitz | Blitzjagd | 60 s | 6 | Auto, 1.0 s | L1 | Faster spawns, tighter combo window, higher difficulty rate |
| Precision | Präzisionsjagd | 120 s | 6 | Manual, 1.35 s | L1 | 72-shot reserve, no auto-reload, double miss penalty |
| Endless | Endlosjagd | No timer | 6 | Auto, 1.15 s | L2 | Difficulty ramps in waves until the moor wins |
| Daily | Tagesjagd | 120 s | 6 | Auto, 1.15 s | L1 | Date-seeded layout, identical for every player on that day |
| Zen | Zen-Jagd | 180 s | 6 | Auto, 1.15 s | L1 | Gentle director, long combo window, mild miss penalty |

The menu and mode cards are localised in both German and English. The daily seed is
derived from the local date and the mode salt, so it rolls over at local midnight.

## Maps

| Map | Unlock | Weather | Featured targets | Signature chains |
| --- | --- | --- | --- | --- |
| Nebelmoor | L1 | Mist | Deceiver, Mist Whisperer | Bucket → Bell, Scarecrow → Pumpkin, Lantern → Mushroom, Wagon → Flask |
| Sturmklippen | L1 | Strong wind | Storm Bird, Curve Diver | Bell → Storm, Bucket → Bell, Lantern → Mushroom, Sign → Windmill |
| Mondbruch | L2 | Full moon | Mist Whisperer, Deceiver | Wagon → Flask, Scarecrow → Pumpkin, Bell → Storm, Ghost Light → Fog |

Each map has its own painted parallax scenery, ambient soundscape, music root, prop set,
and event pool. Storm Bird is exclusive to Sturmklippen; the other featured targets get
a strong spawn-weight bonus on their home maps. The three maps share the same rules but
not the same target pool.

## Targets

| Target | Behaviour |
| --- | --- |
| Moor Flatterer | The forgiving standard bird; broad inner radius |
| Swift Feather | Small, fast, and abrupt |
| Corkscrew | Flies spiral paths |
| Ironhide | Three armour plates that break one by one |
| Golden Beak | Rare, valuable, flashes and triggers a brief slow-motion hit |
| Mist Whisperer | Only briefly visible when the fog parts |
| Deceiver | Looks like gold but is chalk; hitting it costs points and combo |
| Flock Birds | Five-bird formation; clear the whole flock inside three seconds for a bonus |
| Curve Diver | Changes depth and rendered size; foreground hits score more |
| Storm Bird | Rides the wind and is tied to storm events on Sturmklippen |

All targets are data-driven in `src/game/data/targets.ts`; spawning, flight paths, depth,
size, hit radius, palette, and sounds come from the same definitions.

## Mini-bosses

| Boss | HP | Phases | Map | Notes |
| --- | --- | --- | --- | --- |
| Iron Crow | 18 | 2 | Any | Armoured bird with a rusted crown |
| Whirlclaw | 14 | 3 | Sturmklippen | Fast acrobat with phase attacks |
| Nightveil | 16 | 3 | Mondbruch | Feather-and-illusion boss |

Bosses announce themselves, show a phase bar, reward points, and feed the
`bossFlawless` challenge. The boss manager enforces cooldowns so a boss cannot spawn
inside another boss.

## Events

| Event | Effect |
| --- | --- |
| Thick Fog Bank | Heavy fog, brighter feathers remain readable, score ×1.15 |
| Side Wind | All flight paths drift; score ×1.2 |
| Wandering Rain Front | Rain, wind, and fog; score ×1.1 |
| Thunderstorm | Lightning pulses and storm-bird spawns; score ×1.3 |
| Golden Flock | Four golden beaks; score ×1.4 |
| Full Moon Phase | Night visibility and mist/deceiver spawns; score ×1.25 |
| Mass Launch from the Reeds | Ten flock birds burst out; score ×1.2 |
| Bonus Balloons | Bonus balloons rise; score ×1.1 |
| Frog Chorus | Ambient lowland mood; score ×1.1 |
| Firefly Night | Two golden spawns; score ×1.2 |
| Time Fissure | 0.62× slow motion; score ×1.5 |
| Mini Boss | Boss event; score ×1.6 |
| Featherstorm | Fourteen mixed spawns and strong wind; score ×1.5 |
| Ghost Lights | Fog and four deceivers; score ×1.2 |

Events are announced with a banner, have a visible duration, and are limited by the
map's event pool.

## Chain reactions

| Chain | Stations | Payout |
| --- | --- | --- |
| Bucket → Bell | 5 | 1,500 |
| Scarecrow → Pumpkin | 5 | 1,800 |
| Lantern → Mushroom Spores | 5 | 1,200 |
| Wagon → Flask | 5 | 1,600 |
| Bell → Storm | 5 | 2,200 |
| Sign → Windmill | 4 | 900 |
| Ghost Light → Fog | 5 | 2,000 |

Shoot the trigger prop to start the chain. The prop animates, the camera reacts, sounds
and particles play, and the finale spawns a bonus target or pays out points. The HUD
tracks the chain challenge (`chain5`) and the results screen reports chain stations.

## Scoring, combos, and ranks

A hit score is built from:

- base points for the target kind;
- speed, depth, and rendered-size factors;
- precision: inner-radius hits are perfect and score more;
- combo multiplier (grows every 5 combo hits, up to ×6);
- event multiplier;
- remaining-time factor;
- flat bonuses for longshots, trick shots, multikills, and flock clears.

Misses reduce the combo and shrink the combo window rather than resetting everything.
Significant hits (perfect, golden, longshot, or trickshot) show a score breakdown with
the base value, speed, depth, size, precision, combo, event, time, and flat bonus. It is
rendered as a DOM status toast, so it stays readable, respects reduced motion, and does
not cover the flight path.

The results screen shows hits, misses, shots, accuracy, perfect hits, best combo, best
hit, reaction time, event bonus, XP, currency, and the rank.

Ranks are relative to the mode par:

| Rank | Ratio to par |
| --- | --- |
| D | 0 |
| C | 0.35 |
| B | 0.55 |
| A | 0.75 |
| S | 0.95 |
| SS | 1.15 |
| SSS | 1.35 |

## Progression and save data

- XP: 0.055 per point, +14 per perfect hit, +260 per boss, +120 for a completed round.
- Currency: 0.004 per point plus 25 per round.
- Ten levels with thresholds from 900 to 64,000 XP.
- Ten challenges, twelve achievements, and twenty cosmetics (crosshairs, HUD themes,
  weapon skins, and badges).
- Up to 30 score entries in the local highscore table.
- Daily record with date, seed, best score, play count, and streak.

Save data lives in `localStorage` under `moorland-mayhem.save.v3`. The loader also reads
the legacy `moorland-mayhem.save.v1` and `.v2` keys and migrates their known fields;
unknown fields are dropped and numbers are clamped to valid ranges. If storage is
blocked or full, the game continues with an in-memory save.

## Architecture

```text
src/
├─ main.ts                 app bootstrap, save, audio, i18n, Phaser, UI callbacks
├─ core/                   pure, testable rules
│  ├─ config.ts            modes, maps, weapon, combo, difficulty, FX, save, progression
│  ├─ rng.ts               seeded RNG, date stamp, daily seed, hash
│  ├─ scoring.ts           hit factors, combo, accuracy, ranks
│  ├─ weapon.ts            magazine, reload, cooldown, reserve
│  ├─ difficulty.ts        bounded difficulty director
│  ├─ save.ts              schema, migration, run application, persist
│  ├─ progression.ts       XP, levels, cosmetics, badges
│  ├─ achievements.ts      challenges and achievements
│  └─ i18n.ts              German source strings and English translation
├─ game/
│  ├─ bridge.ts            typed contract between Phaser and the DOM UI
│  ├─ data/                target, path, chain, event, and prop definitions
│  ├─ art/                 canvas painters for birds, bosses, props, scenery, FX, gun
│  ├─ audio/               procedural Web Audio music, ambience, and SFX
│  ├─ systems/             round state, spawn director, targets, props, bosses, FX
│  └─ scenes/              BootScene texture generation, PlayScene gameplay
├─ ui/
│  ├─ screens.ts           pure HTML builders for every screen
│  ├─ ui.ts                DOM controller, HUD, banners, toasts, input, settings
│  └─ styles.css           design system, HUD, screens, accessibility, responsive rules
└─ tests/                  Vitest suites for the pure logic
```

The data flow is deliberately one-directional:

```text
main.ts ──► bridge ──► PlayScene / systems ──► bridge callbacks ──► Ui / save
   ▲                                                                    │
   └────────────────────────────── localStorage ◄──────────────────────┘
```

Phaser owns the world, targets, props, bosses, particles, and camera. The DOM UI owns
the screens, HUD, banners, toasts, tutorial, and crosshair. The bridge keeps the two
sides decoupled and typed; the UI never reaches into Phaser objects directly.

## Procedural assets

There are no external runtime assets.

- Birds, bosses, props, scenery layers, the gun, feathers, smoke, muzzle flash, rings,
  sparks, splashes, confetti, chalk, and glow textures are painted into canvas textures
  in `BootScene`.
- The audio manager synthesises shot tails, reload clicks, bell rings, whooshes, frog
  calls, ambient beds, and music with oscillators, noise buffers, and filters.
- The favicon is an inline SVG data URI.
- The only network request at runtime is the game bundle and CSS served by Vite.

## Accessibility

Settings can be changed live from the settings screen:

- reduced motion;
- reduced flashes;
- colour-blind mode;
- high-contrast hit markers;
- crosshair size and colour;
- HUD theme;
- weapon skin;
- sensitivity;
- master, music, SFX, and ambient volumes;
- quality tier;
- screen shake and particle density;
- language: Auto, Deutsch, English.

The UI uses a scalable 16:9 stage, focusable buttons, keyboard shortcuts, ARIA labels
where needed, and a responsive layout down to compact laptop heights. Touch taps work
as pointer input. A visible scroll cue and a sticky footer keep long settings screens
usable at 1264×625.

## Quality checks

```bash
npm run lint        # 0 errors, 0 warnings
npm run test        # 8 files, 79 tests passing
npm run typecheck   # tsc --noEmit
npm run build       # type-check + production bundle
```

The unit tests cover the deterministic RNG and daily seed, save migration and run
application, scoring and ranks, the weapon state machine, the difficulty director,
spawn eligibility and boss scheduling, achievements/challenges, and i18n dictionary
coverage.

`npm audit --omit=dev` reports **0 vulnerabilities** in production dependencies. The
full audit reports 6 development-tooling advisories: 3 moderate, 1 high, and 2 critical.
They are in Vitest 2 (`@vitest/mocker`, `tinypool`), Vite/`launch-editor`, and `esbuild`.
They affect the local dev server and test runner, are not shipped in the game bundle,
and a full fix would require coordinated major upgrades of Vitest and Vite.

## Debug mode

On the development server:

- `F3` toggles a telemetry overlay with FPS, live targets, particles, phase, difficulty,
  seed, combo, score, event, boss HP, weapon state, and ammo.
- `F4` toggles hitbox circles for targets.

The browser console handle `window.__mm` (also `window.__game`) exposes the scene, save,
UI, i18n, audio, `startRound`, `hud`, `pause`, and `resume` for automation and QA.

## Extension points

- **New target**: add a `TargetSpec` in `src/game/data/targets.ts`, a painter in
  `src/game/art/birds.ts`, a sound branch in `AudioManager`, and any spawn weights or
  event restrictions. The spawn director and target manager consume the data.
- **New map**: add a `MapSpec` in `src/core/config.ts` with palette, weather, exclusive
  targets, event/chain lists, and music root; add the scenery painter, props, and map
  card icon.
- **New mode**: add a `ModeSpec` in `src/core/config.ts` with duration, magazine,
  reload, spawn rate, combo window, difficulty rate, par, and unlock level; add the
  localised name/description and a mode-card icon.
- **New event**: add an `EventDef` in `src/game/data/events.ts` with modifiers, duration,
  map list, and optional spawn kinds; the round event scheduler and banner already read
  the data.
- **New chain**: add a `ChainDef` with timed steps in `src/game/data/chains.ts` and a
  trigger prop in the prop data. `PropManager` executes sound, FX, spawn, text, event,
  and bonus steps.
- **New rules**: keep deterministic calculations in `src/core/` and add a Vitest file
  under `tests/`; rendering and Phaser access stay in `src/game/`.

## Acceptance checklist

1. The game starts with `npm install` and `npm run dev` without manual changes.
2. A complete round is playable from the main menu to the results screen.
3. Three maps and six modes are selectable.
4. Every target type has its own silhouette, animation, behaviour, sound, hitbox, and
   scoring values.
5. Shooting, hitting, and reloading have strong audiovisual feedback.
6. Score, combo, ammo, time, and highscores behave correctly.
7. Progress and settings survive a page reload.
8. Daily Challenges are deterministic and reproducible.
9. Menus and the HUD are cohesive, readable, and professional.
10. No placeholder art, missing assets, empty views, or visible debug rectangles remain
    in the normal game.
11. No critical console errors occur during normal play.
12. Build, lint, and tests pass.
13. The game remains stable across several consecutive rounds.
14. A complete README is present.
15. The result is a full game rather than a tutorial or game-jam prototype.

## Known limitations

- Desktop-first: the layout is responsive, but portrait phone play is not the primary
  target.
- No gamepad support; keyboard, mouse, and touch pointers are supported.
- LocalStorage is per browser and per origin; there is no cloud sync.
- The production bundle is large because Phaser is bundled in one chunk.
- Web Audio starts only after the first user gesture, as required by browser autoplay
  policies.

## Credits

Original IP, code, procedural art, and procedural audio: Moorland Mayhem contributors.
Built with Vite, TypeScript, Phaser 3, Vitest, ESLint, and Prettier.

## License

MIT. See [LICENSE](LICENSE).
