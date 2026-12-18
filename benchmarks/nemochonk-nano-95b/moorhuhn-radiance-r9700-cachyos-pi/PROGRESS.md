# Moorland Mayhem – Projektstatus

## Ziel
Vollständiges, eigenständiges 2D-Arcade-Shooter-Spiel (Vite, TypeScript Strict, Phaser 3) mit Menüs, sechs Modi, drei Karten, deterministischen Runden, Fortschritt und prozeduralen Assets/Sounds.

## Erledigt (verifiziert!)
- Vite/Phaser/TypeScript-Projekt mit modularer Logik, Originalgrafik, Web Audio, deutscher/englischer UI und lokalem Savegame umgesetzt.
- `npm run build`, `npm run lint` und `npm test` erfolgreich: 16 Tests in 4 Dateien; Build nur mit dem bekannten Phaser-Chunk-Warning.
- Browser: Menü/Canvas, native Maus-Schüsse, Goldtreffer/Perfect Hit, natürliches Rundenende, Ergebnis, Highscore-Reload, Pause/Fortsetzen und Settings verifiziert.
- Kettenreaktion an `bog-reeds`: ein native Mausklick, `chainReactions:1`, `maxChain:5`, `score:825`, keine Fehlschüsse.
- Precision auf Sturmklippen (`autoReload:false`, Reserve 24), Endless/Zen ohne Timer und alle Modus-/Karten-Auswahlen per UI gestartet.
- Daily: identischer Seed, RNG-Stand und Event-Schedule bei zwei Starts; nach 60 festen Updates zusätzlich identischer Zieltyp, Pfad und RNG-Stand.
- Minimaler HUD-Modus persistent; Reload-Button wechselt synchron `ready → reloading → ready` und füllt die Magazine.
- Finale Screenshots kritisch geprüft; Footer-Kontrast/Kontrollhinweis korrigiert. Keine Page Errors, ein Canvas nach wiederholten Scene-Wechseln.
- `README.md` mit Installation, Steuerung, Architektur, Assets, Debug und Einschränkungen vervollständigt.

## In Arbeit
- Keine offenen Kernfeatures; optionaler Gamepad-Support ist nicht implementiert.

## Bekannte Probleme
- Nur der Vite-Hinweis auf den großen Phaser-Chunk; keine critical Console Errors.
- Highscores/Saves sind lokal; Daily kann bei sehr unterschiedlichen Frame-Raten um einen Frame zeitlich variieren.

## Nächste Schritte
- Bei Bedarf optionalen Gamepad-Support ergänzen; alternativ mit `npm run dev` weiter Spielen.

## Entscheidungen
- Alle Grafiken, Sounds und Texte sind original/prozedural; keine externen Laufzeit-Assets oder geschützten Moorhuhn-Assets.
- Die sechs Hauptmodi und drei Karten sind frei wählbar; Levels schalten kosmetische Crosshairs, HUD-Variante und Mint-Skin frei.
- Deutsch/Englisch, Desktop und Touch; kein Backend. README auf Englisch für plattformübergreifende Projektnutzung.
