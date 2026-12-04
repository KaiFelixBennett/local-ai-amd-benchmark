# PROGRESS — Moorland Mayhem: Featherstorm

Stand: 2026-12-03

## Ziel
Vollständiges Moorhuhn-inspiriertes Arcade-Spiel im Repository, inklusive Modi, Karten,
Zielen, Bosse, Events, Kettenreaktionen, Fortschritt, UI, Tests und README.

## Erledigt (verifiziert)
- Spiel startet mit `npm install` und `npm run dev`; Vite-Server :5173 liefert 200.
- `npm run test`: 8 Dateien, 79 Tests bestanden.
- `npm run lint`: 0 Fehler, 0 Warnungen.
- `npx tsc --noEmit`: sauber.
- `npm run build`: erfolgreich; Produktion :4173 geladen und gespielt.
- 6 Modi, 3 Karten, 10 Zielarten, 3 Mini-Bosse, 14 Events, 7 Kettenreaktionen.
- Runde mit Ergebnisbildschirm, Highscore-/Save-Persistenz nach Reload, Pause/Resume,
  Vollbild, Tutorial, Daily-Seed und Sprachwechsel geprüft.
- Score-Aufschlüsselung für Perfect-/Golden-/Longshot-Treffer als DOM-Toast; bei
  reduzierter Bewegung und in Produktion geprüft.
- Kamera-Flash auf Alpha 0.22–0.28 begrenzt und respektiert `reduceFlashes`.
- README, LICENSE und Screenshots unter `docs/screenshots/` vorhanden.

## In Arbeit
- Keine offenen Pflichtpunkte.

## Bekannte Probleme / Einschränkungen
- `npm audit --omit=dev`: 0 Schwachstellen. Voller Audit: 6 Hinweise (3 moderate,
  1 high, 2 critical) ausschließlich in Dev-Tools (Vitest 2, Vite/launch-editor,
  esbuild); nicht im Produktionsbundle. Behebung erfordert große Upgrades.
- Firefox und Gamepad wurden nicht manuell getestet; Chrome/Edge-Pfad verifiziert.
- Tasten sind fest belegt; frei konfigurierbare Keybindings sind nicht umgesetzt.
- 16:9 in 1264×625 erzeugt Letterboxing; UI bleibt nutzbar, HUD liegt teilweise
  über den schwarzen Rändern.

## Nächste Schritte (optional)
- Firefox-/Gamepad-Smoke-Test.
- Keybinding-Editor, falls gefordert.
- Dev-Dependency-Upgrades (Vitest/Vite) in einem separaten Schritt.

## Entscheidungen
- UI getrennt in `src/ui/screens.ts` (Builder) und `src/ui/ui.ts` (Controller).
- Alle Assets prozedural; keine Laufzeit-Downloads.
- Score-Breakdown als Toast statt überlappender Canvas-Texte.
- Sticky Panel-Footer und kompakte Media-Queries für 1264×625.
