# Moorland Mayhem – Featherstorm · PROGRESS

Ziel: Vollständiges Moorhuhn-artiges Arcade-Shooter-Spiel (Vite + TS strict + Phaser 3),
3 Karten, 6 Modi, 10 Zieltypen, 3 Mini-Bosse, prozedurale Grafiken/Sounds, Tests, README.
**Status: Feature-complete und verifiziert (Stand letzter Session).**

## Erledigt (verifiziert!)
- Scaffold, Build (`npm run build`), Lint (`eslint .`), **117/117 Vitest-Tests** grün
- Komplette Logik: rng/daily-seed, combo, scoring, rank, ammo, difficulty, spawn,
  achievements, save-Migration v1→v3, i18n DE/EN — alle mit Tests belegt
- Alle 6 Modi, 3 Karten, 10 Vögel + 3 Bosse, 12 Events, 6 Kettenreaktionen,
  Fortschritt/Kosmetika/Highscores/Daily-Recordbook, Settings + Barrierefreiheit
- Browser-E2E (agent-browser): Menü → Runde → Treffer/Perfect/Combo → Kette
  (3 Stationen, +500) → Boss (Multi-Phase, +4000) → Pause/Resume → R-Reload →
  Auto-Reload → Rundenende → Ergebnis (Rang/Rekord/Breakdown) → Persistenz nach Reload
  → EN/DE-Umschaltung → Highscore-Panel → zwei Runden hintereinander, 0 Konsolenfehler
- Audit gegen prompt.txt (zweite Review-Runde): Multikill + Perfect-Serie-Feedback,
  Reaktionszeit im Difficulty Director, Qualitätsstufe an Partikel/Nebel verdrahtet,
  Debug-Overlay nur in DEV (PROD-Gegencheck per vite preview), Tutorial-Hook
  (Schritt 1→2), README-Abschnitte 15–17
- Live zusätzlich verifiziert: Blitz (60 s) + Sturmklippen nach XP-Freischaltung,
  154–175 FPS, Multikill ×4 / Perfect-Serie ×4, kompletter Tutorial-Flow inkl.
  `tutorialDone`-Persistenz, Fullscreen an/aus per echtem Klick, 16:9-Letterboxing,
  Volume-Slider-Persistenz, Debug-Overlay im DEV mit FPS/Seed/Phase/Diff
- Visuelles Review über Screenshots: Fadenkreuz-Fix, Waffen-Position, Windmühlen-
  blätter, Wasser/Nebel/Bäume-Auffrischung; Titel + Gameplay-Screenshots in docs/images

## Bekannte Probleme
- (keine offenen)

## Nächste Schritte
- Optional: GitHub-Publish nach Repo-Standard (README/Docs/Screenshots liegen vor)
- Optional: E2E-Modus-Wechsel (Blitz/Precision) einzeln durchspielen

## Entscheidungen
- Alle Assets prozedural (Canvas-Texturen + Web Audio), keine externen Dateien.
- Menüs/HUD als HTML-Overlay über dem Phaser-Canvas.
- Reine Logik in `src/logic/` ohne Phaser-Import → direkt vitest-bar.
- Phaser-Keyboard-Events nutzen nackte Namen (`keydown-R`), Save/Config nutzen
  DOM-Codes (`KeyR`) — Mapping an der Bindungs-Stelle.
- Ketten-Tracker wird für JEDES Objekt konsultiert (Completion-Station hat oft
  einen eigenen Effect wie summonSwarm/revealHidden).