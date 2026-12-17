# PROGRESS – Moorland Mayhem: Featherstorm

## Ziel

Vollständiges, sofort spielbares 2D-Arcade-Shooter-Spiel (Phaser 3 + Vite + TS strict) mit 4 Karten,
7 Modi, 15 Zielarten, 3 Mini-Bossen, 12 Events, 8 Kettenreaktionen, Fortschritt, Audio, i18n, Tests.

## Erledigt (verifiziert)

- Scaffold + Konfigurationen + Kernlogik: 45 Tests grün (RNG/Daily, Scoring/Rang, Combo, Weapon/Reload,
  Difficulty, Spawn, Save v3/Migration, Achievements/Challenges, i18n-Fallback); Build/ESLint/tsc grün.
- Prozedurale Grafik/Audio, GameScene, HUD, alle Screens (Start, Menü, Modi, Karten, Guide, Tutorial,
  Settings, Ergebnisse, Highscores, Statistiken, Fortschritt, Erfolge, Credits, Pause).
- Browser-E2E (agent-browser, 1280×720, `?debug`):
  - Start/Menü/Modi/Karten; alle 7 Modi + alle 4 Karten gespielt; Classic/Blitz/Precision/Endless/Daily/Zen/Featherstorm.
  - Treffer/Perfect Hit, Fehlschuss, Combo, Munition, Reload (R/Rechtsklick), Pause/Resume/EndRound.
  - Tutorial 5 Schritte inkl. Abschluss (+100 Federn/+50 EP), Guide, Ergebnisbildschirme.
  - Boss-E2E: `boss_night` 3 Phasen, HP 14→8→2→0, Illusionen, Sieg, Ergebnis S-Rang 13.873,
    Erfolge/Badges/Challenge `boss_no_miss`, Rekord.
  - Kettenreaktion `neb_rope` (5 Stationen, Goldener Schwarm, 3 Goldschnabel, +950), Versteckte Objekte
    (Flasche + Glücksschnchen) → Challenges `chain_5_stations`, `hidden_objects`, Achievement `chain_runner`.
  - Daily-Record + Highscore-Filter (all/classic/blitz/featherstorm) + Tagesrekorde-Tabelle.
  - Settings: Toggles, Farben, Keybind, Reset, Sprache DE/EN; Fullscreen AN/AUS (800×600 ↔ 1264×625).
  - Kosmetik kaufen/auswählen; Karten/Modus-Freischaltungen (Level/Feather-Gating + Kauf).
  - Stats/Progress/Achievements/Credits/Highscores visuell geprüft; Scroll-Footer ohne Overlap.
  - Reload-Persistenz (Save v3: Profil, Settings, Erfolge, Stats, Highscores, Daily) + keine Page-Errors.
- Fehler behoben: unbound `host.t`, MapStage `pCount`-Binding, Tutorial-Pacing/Respawn/Complete-UI,
  Debug-Overlay-Position, Live-Bestscore, Popup-Offset, Daily-Record bei 0 Punkten + lokales Datum,
  Accuracy-Achievement-Progress (15-Schuss-Minimum) + Test, Results-Meta-Trailing-Separator,
  scrollbare Footer-Overlap, Stats-Anzeige (Trefferquote/Ketten-Sublabel), i18n-Keys ergänzt.
- README.md vollständig (EN) mit allen geforderten Abschnitten.
- Finale Verifikation: Prettier-Formatierung durchgeführt; danach `tsc --noEmit` EXIT 0, `npm run lint` EXIT 0,
  `npm run format:check` EXIT 0, `npx vitest run` 45/45 grün, `npm run build` EXIT 0.
- Dev-Browser nach Formatierung: app/canvas true, Start-Screen, keine Page-Errors.
- Produktions-Preview (`npm run preview`, Port 4173): Start-Screen gerendert, keine Debug-/HUD-Globals,
  keine Page-Errors, Screenshot geprüft.
- Scratch-Artefakte (`_scratch-*.png`, `_scratch-dev.ps1`, `_scratch-preview.ps1`, `vite.log`) gelöscht;
  Dev-/Preview-Server gezielt beendet (keine Listener mehr auf 5173/4173), Browser geschlossen.

## In Arbeit

- Nichts – Abschluss erreicht.

## Bekannte Probleme / offene Punkte

- Debug-Overlay ist nur DEV `?debug`; überlagert dort teilweise Spielinhalt, in Produktion unsichtbar.
- Keine bekannten Funktionsfehler; keine Page-Errors (`errors --json`: No page errors).
- Optionale Gamepad-Steuerung ist nicht implementiert (Maus/Touch/Keyboard vorhanden); im README dokumentiert.

## Nächste Schritte

- Keine – Abschlussbericht mit Änderungen und Testbelegen folgt in der Antwort.

## Entscheidungen

- Alle Pflichtinhalte ab Start spielbar; Zusatzinhalte (Dämmerwald, Featherstorm, Kosmetik) freischaltbar.
- Kernlogik strikt getrennt von Darstellung; Konfigurationswerte zentral; deterministische Seeds.
- Tutorial nutzt Classic-Regeln; Belohnung nur beim ersten Abschluss.
- Scrollbare Screens: Body `flex:0 0 auto`, Footer mit Abstand → kein Overlap.
- Daily-Save legt auch bei 0 Punkten Datensatz an; Datumsschlüssel lokal (`localDateKey`).
