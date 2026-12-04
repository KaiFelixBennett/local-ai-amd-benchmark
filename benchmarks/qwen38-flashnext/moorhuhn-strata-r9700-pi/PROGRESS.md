# PROGRESS – Moorland Mayhem: Featherstorm

## Ziel
Eigenständiges, umfangreiches 2D-Arcade-Shooter-Spiel (Moorhuhn-inspiriert, keine Fremd-Assets)
mit Vite + TypeScript (strict) + Phaser 3 + Vitest, DOM-UI/HUD, prozeduralen Assets.

## Erledigt (verifiziert: tsc, ESLint, `npm run test` → 151 Tests grün, `npm run build` OK,
und Browser-E2E gegen Dev- *und* Produktions-Build)
- Scaffold, `src/core`, `src/paths`, `src/config` (14 Zielarten, 6 Modi, 3 Karten, 13 Events,
  23 Props + 8 Ketten, 3 Mini-Bosse, 14 Challenges + 14 Achievements, Kosmetik),
  pure Systeme (scoring, combo, weapon, difficulty, spawn, event, chainRunner, metrics, rewards, rank),
  Save v3 + Migrationen + `createBrowserStore()`, i18n DE/EN (572 Keys, Parität + Interpolation).
- Prozedurale Assets (`src/art`): Vögel (Sheet-Animationen mit echten Phaser-Frames), Bosse,
  3 Karten-Layer (nahtlose Hügel/Wolken/Nebel/Ufer), Wetter (regen pro Karte, Blitze), 20+ Props,
  UI-Texturen/Fadenkreuze.
- Audio (`src/audio/AudioDirector.ts`): komplett synthetisierte SFX, adaptive Musik
  (menu/hunt/boss/results), 4 Ambient-Beds, am User-Gesture entsperrt. Im Browser verifiziert:
  ctx `running`, Track `menu` → `hunt`, Intensität ~0.7, 2 Beds aktiv.
- Entities + Szenen: `Target`, `EnvProp` (grounding, Schatten, hängende Props), `MiniBoss`
  (Phasen, Platten, Schwachstellen, Begleitschwärme), `Crosshair`, `Weather`, `Effects`;
  `BootScene`/`AttractScene`/`RoundScene` (Parallax, Gamepad, Hitstop, Screenshake).
- DOM-UI: HUD (Punkte, Rang, Uhr/Endless-Count-up, Combo, Munitions-Pips, Event-/Boss-/Ketten-
  /Challenge-Chips, Narration, Banner, Countdown, Pause-Overlay), Screens (Titel, Modi, Karten,
  Anleitung, Tutorial, Einstellungen, Statistiken, Fortschritt/Shop, Highscores, Challenges,
  Federvieh-Führer, Credits, Results), `styles.css`.
- Verdrahtung in `main.ts` inkl. Musik-/Ambient-Wechsel (menu/hunt/results), M-Toggle,
  Save-Flush bei `beforeunload`.

### Im Browser nachgewiesene Abläufe (agent-browser, 1280×720, Dev + `vite preview`)
- Boot → Attract → Titel → Modus → Karte → Runde; 91 Texturen, 37 Animationen, 0 Konsolenfehler.
- Schießen mit echter Maus im Produktiv-Build: Munitions-Pips ändern sich, Auto-Reload greift.
- Runde beenden (Pause) → Results mit Punkte/Rang; Einstellungen aus der Pause → Runde sauber
  verworfen, kein Results-Fehler; Weiter spielen → `playing`.
- Mini-Boss: `spawnBoss(0)` → Panzermoorvogel, Rüstung zuerst, `metrics.bossKills = 1`.
- Kettenreaktion: Eimer geschossen → `chainsCompleted = 1`, `chainStationsMax = 5`, Banner
  „Kette abgeschlossen · Eimer-Glocken-Kaskade“.
- Event „Dichte Nebelbank“ nach ~25 s sichtbar (Nebel sichtbar dichter, HUD-Chip aktiv).
- Fortschritt: LocalStorage `mmf_save_v3` nach Runde; nach Reload Bestwert/Münzen sichtbar;
  Shop-Kauf zieht Münzen ab und setzt `progress.equipped*` + `settings.*`; Gating bei Lv 12
  schaltet 6 Modi / 3 Karten frei.

## Bekannte Probleme / Grenzen
- Gamepad und Touch sind implementiert, aber nicht gleichwertig E2E getestet wie die Maus.
- AudioDirector synthetisiert nur 4 Rausch-Beds; Karten-Ambientenamen wie `insects`, `owls`,
  `frogs`, `gulls` werden bewusst verworfen (keine simulierten Ersatzgeräusche).
- `window.__mmfErrors` und `window.__mmfGame` bleiben im Produktions-Build erhalten
  (Support/Fehlersammlung); alle übrigen Hooks sind `import.meta.env.DEV`-geschützt.

## Nächste Schritte (optionale Ausbaustufen)
1. Weitere Karten-Idiosynkrasien (z. B. eigene Zielarten pro Karte stärker sichtbar machen).
2. Touch-Spezifika (Hybrid-Zielen, größere Trefferzonen) und Gamepad-Belegung im Menü testen.
3. Optionale Bestzeit-/Geister-Wiederholung und wöchentliche Daily-Leaderboard-Keys lokal.


## Entscheidungen (Begründung)
- Hitscan auf Kreis-Hitboxen statt Physik-Engine: präziser Trefferpunkt ⇒ Perfect-Hit-Berechnung,
  schneller und testbar.
- Alle Assets prozedural (Canvas2D/Web Audio): keine Fremd-Assets, keine Netzwerk-Ladepfade.
- Menü/HUD als DOM über dem Canvas: saubere, barrierearme Bedienung und crisp Text.
- Zeit-injection in Combo/Weapon-Systemen: deterministische Tests ohne Game-Loop.
- Events erst ankündigen, dann Mechanik anwenden: Fairness (Nebel/Gewitter überraschen nicht).
- `RoundController` bleibt Phaser-frei und spricht über ein `RoundHost`-Interface mit
  `RoundScene`; dadurch sind Rundregeln ohne Engine testbar und Szenen austauschbar.
- Abbruch aus der Pause unterscheidet `quitRound` (Runde werten → Results) und
  `discardRound` (Runde verwerfen, z. B. für Einstellungen) – sonst überschreibt Results die Menüansicht.
- Kauflogik gehört in `SaveStore.addCosmetic(id, cost)`: Erschwinglichkeit, Abzug und Equip
  (inkl. Sync von `settings.*`) an einer Stelle statt in der UI.
- Kosmetik-IDs vollständig qualifiziert (`crosshair.*`, `hud.*`, `weapon.*`) – kurze IDs hatten
  Shop/Equip stumm brechen lassen.
- Neuer i18n-Integritätstest scannt Quellcode + Config nach referenzierten Keys: hat 22 fehlende
  Banner-/Popup-Keys gefunden (z. B. `chain.completed`), die sonst als Rohkeys aufgetaucht wären.
- Debug-Hooks (`window.__mmf`, `__mmfSave`, `__mmfAudio`) nur in Dev und beim Shutdown gelöscht;
  E2E gegen den Produktions-Build nutzt echte Maus-Eingaben statt Hooks.
