# Moorland Mayhem – Featherstorm

## Ziel
Vollständig spielbares Moorhuhn-ähnliches Arcade-Shooter-Spiel (Vite + TypeScript Strict + Phaser 3, Vitest, ESLint, Prettier) im aktuellen Repo. Keine externen Assets zur Laufzeit, prozedurale Grafiken/Sounds.

## Erledigt (verifiziert!)
- Repo analysiert: nur `prompt.txt`, kein Projekt vorhanden.
- Projekt erstellt: Vite/TS Strict/Phaser 3, ESLint, Prettier, Vitest.
- Implementiert: Boot/Menu/Play/Result-Szenen, 6 Modi (Classic, Blitz, Precision, Endless, Daily, Zen), 3 Karten (Nebelmoor, Sturmklippen, Mondbruch), 10 Zielarten, 3 Mini-Bosse, Events, Kettenreaktionen, Kombo-/Punktesystem, Ränge D–SSS, XP/Level, Achievements, versioniertes Save (v2, Migration v1→v2), DE/EN-i18n, prozedurale Texturen & Web-Audio-Sounds.
- Tests: `npm run test` – 22 Tests bestanden. `npm run lint` und `npm run build` erfolgreich.
- Visuell geprüft per agent-browser: Hauptmenü (2-spaltig, alle Buttons sichtbar), Modi- und Kartenansicht, Spielbild mit Hintergrund und Vögeln, Schuss (Munition 6→5) und HUD (Punkte/Zeit/Munition) funktionieren. Bug mit abgeschnittenen Vögeln gefunden und behoben.

## In Arbeit
- README schreiben, Abschluss-Checks.

## Bekannte Probleme
- Keine.

## Nächste Schritte
- README erstellen, finalen Build/Test/Lint ausführen, Browser schließen.

## Entscheidungen
- Alle Grafiken prozedural (Canvas) zur Laufzeit erzeugt, alle Sounds per Web Audio API synthetisiert – keine Dateien nötig.
- DOM-Overlays nicht genutzt; Menüs/HUD vollständig in Phaser.
- Speicher: LocalStorage, versioniertes Schema (v2), Migration v1→v2.