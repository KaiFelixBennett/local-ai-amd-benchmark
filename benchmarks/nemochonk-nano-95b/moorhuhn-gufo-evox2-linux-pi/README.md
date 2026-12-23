# Moorland Mayhem – Featherstorm

Ein eigenständiges, cartoonhaftes 2D-Arcade-Shooter-Spiel für den Browser. Das Repository enthält keinen Fremdcode oder externe Laufzeit-Assets: Landschaften, Figuren, Objekte, Animationen und Sounds werden lokal prozedural erzeugt.

## Installation und Start

Voraussetzungen: Node.js 20 oder neuer (getestet mit Node 26) und ein aktueller Chrome-, Edge- oder Firefox-Browser.

```bash
npm install
npm run dev
```

Vite startet den Entwicklungsserver auf `http://localhost:5173` (bei Bedarf wird ein freier Port automatisch gewählt).

Weitere Befehle:

```bash
npm run build       # Strict-TypeScript-Prüfung und Produktionsbuild in dist/
npm run test        # Vitest-Logiktests
npm run test:watch  # Tests interaktiv neu ausführen
npm run lint        # ESLint
npm run format      # Prettier formatieren
npm run format:check
```

Für den Produktionsbuild genügt ein statischer Webserver für `dist/`. Es wird kein Backend und keine Internetverbindung zur Laufzeit benötigt.

## Steuerung

- **Maus bewegen:** Fadenkreuz positionieren
- **Linksklick / Touch:** sofortiger Hitscan-Schuss
- **Rechte Maustaste / `R` (oder konfiguriertes `F`):** nachladen
- **Erneutes Nachladen während des Reload:** abbrechen
- **`Esc` oder `P`:** Pause und Fortsetzen
- **`F3`:** nur im Entwicklungsbuild Debug-Infos und Hitboxen ein-/ausschalten
- **Fullscreen:** in den Einstellungen oder über den Browser

Das Magazin fasst sechs Schuss. Classic, Blitz, Endless, Daily und Zen laden bei Leerstand automatisch nach; Precision hat eine begrenzte Reserve und kein automatisches Nachladen. Ein leerer Klick verbraucht keinen Schuss, löst aber den Leer-Klick-Sound aus.

## Spielmodi

| Modus               | Inhalt                                                                                |
| ------------------- | ------------------------------------------------------------------------------------- |
| **Classic Hunt**    | 120 Sekunden, dynamische Difficulty und dramaturgisch aufgebaute Events               |
| **Blitz**           | 60 Sekunden, hohe Spawnrate, schneller Multiplikator und kurze Combo-Fenster          |
| **Precision**       | 100 Sekunden, 30 Schuss Reserve, kein Auto-Reload, Fokus auf Präzision                |
| **Endless**         | Endlose Runden mit steigender Difficulty und zufälligen Events; über Pause auswertbar |
| **Daily Challenge** | Reproduzierbarer lokaler Datums-Seed und lokaler Tagesrekord pro Schauplatz           |
| **Zen Hunt**        | Kein Zeitlimit, ruhigere Musik und geringere Strafen; über Pause auswertbar           |

Alle sechs Modi und alle drei Schauplätze sind von Anfang an spielbar. Spielerlevel schalten Fadenkreuze, alternative HUD-Designs und Waffen-Skins frei; es gibt keine Käufe oder Monetarisierung.

## Schauplätze

- **Nebelmoor:** warmes Abendlicht, Wasser, Schilf, Holzsteg, Nebel und interaktive Moorobjekte
- **Sturmklippen:** Leuchtturm, Salzwasser, Felsen, Regenfronten und Seitenwind
- **Mondbruch:** Vollmond, glühende Pflanzen, Glühwürmchen und geisterhafte Lichter

Jede Karte besitzt prozedurale Parallax-Ebenen, Vordergrund-Schilf, eigenes Wetter und Farbschema, Kartenvarianten der Ziele sowie exklusive Objekte wie Leuchtturm, Driftwood oder Mondbrunnen.

## Ziele und Verhalten

Moorflatterer, Schnellfeder, Korkenzieher, Panzerpelz, Goldschnabel, Nebelflüsterer, Täuscher, Schwarmvögel, Kurvensegler und Sturmvogel haben jeweils eigene Grafik, Silhouette, Flugbahn, Trefferform, Punktewerte und Soundvarianten. Panzerpelz und Mini-Bosse reagieren stufenweise auf Treffer. Drei Mini-Bosse mit mehreren Phasen sind enthalten: Panzer-Brummer, Windhechel und Mondflüsterer.

Flugbahnen werden datengetrieben unterstützt: Linie, Bézier, Sinus, Spirale, Sturz, Richtungswechsel, Luftstopp, Formation, Tiefenwechsel und Flucht nach Fehlschüssen. Der Spawn Director nutzt einen Seed-basierten Mulberry32-Zufallsgenerator und einen festen 60-Hz-Simulationsschritt.

## Punkte, Combo und Umgebung

Punkte berücksichtigen Basiswert, Tempo, scheinbare Tiefe, Größe, Präzision, Combo, Restzeit, Eventmultiplikator sowie Longshot-, Trickshot-, Multikill- und Schwarmboni. Perfect Hits liegen im inneren Trefferbereich. Fehlschüsse halbieren die Combo, statt die gesamte Runde zu zerstören.

Windräder, Laternen, Dosen, Glocken, Eimer, Pilze, Kürbisse, Wasser, Baumhöhlen, Wetterfahnen und weitere Objekte sind schießbar. Mehrere echte zeitgesteuerte Kettenreaktionen sind implementiert, darunter:

- Windrad → Dosen → Eimer → Glocke → Schwarm
- Laterne → Glühwürmchen → Geisterlicht → Bonuszeit/Multiplikator
- Pilz → Kürbis → Vogelscheuche → Schilf → Massenstart
- Wetterfahne → Sturm → Wagen → Goldschnabel
- Baumhöhle → Geisterlicht → Mondbrunnen → Goldschnabel

Events werden angekündigt und verändern Sichtbarkeit, Wind, Wetter, Spawns, Musikintensität oder Multiplikator.

## Architektur

- `src/core/`: deterministische Spiellogik, Konfiguration, RNG, Spawn/Event/Difficulty, Score, Combo, Weapon, Ergebnis-Metadaten, Save, Achievements und i18n
- `src/game/`: Phaser-Szene, Ziel-/Objektgrafik, Objekt-Layouts, Flugbahnen, Partikel, Wetter, Audio, Debug-Overlay und Szenen-Bridge
- `src/ui/`: responsive HTML-Menüs, HUD, Einstellungen und Ergebnisansichten
- `src/main.ts`: Phaser-/Vite-Bootstrap
- `src/style.css`: eigenständiges Cartoon-UI und responsive Layouts

Die Simulation läuft mit festem Schritt; Darstellung und Input bleiben davon getrennt. Häufig genutzte Ziele und Partikel werden gepoolt. Savegames sind versioniert (`version: 2`) und werden in `localStorage` unter `moorland-mayhem-save` gespeichert. Audio wird erst nach der ersten Nutzerinteraktion initialisiert.

## Assets und Audio

Alle Assets sind eigene prozedurale Arbeiten in diesem Repository:

- Canvas-Hintergründe und parallaxartige Landschaftsebenen
- Phaser-Graphics für Figuren, Objekte, Waffen und Effekte
- ein eigenständiges SVG-Feder-Wappen
- Web-Audio-Oscillatoren, Filter und generierter Noise für Schuss, Treffer, Musik und Umgebung

Es werden keine Bilder, Schriften, Musikstücke oder Sounds aus dem Internet geladen.

## Debug-Modus

Im Entwicklungsmodus `F3` zeigt FPS, Zustand, aktive/gepoolte Ziele, Partikel, Phase, Difficulty, Seed, Event, Munition und Combo. Zusätzlich werden Trefferkreis-Hitboxen gezeichnet. Der Debug-Modus und das Development-Inspektionsobjekt werden im Produktionsbuild nicht erzeugt.

## Tests

Die Vitest-Suite deckt Punkte, Combo, Ränge, Seed und Daily-Seeds, Difficulty-Grenzen, Spawnregeln, Flugbahnen, Munition/Nachladen, Savegame-Migration/Persistenz, Erfolge/Herausforderungen und Lokalisierungs-Fallbacks ab. Zusätzlich wurden im Browser Menü, Rundenstart, Treffer, Fehlschüsse, Reload, Pause, Tutorial, Ergebnisse, alle Modi/Karten, Events und Objektketten geprüft.

## Bekannte Einschränkungen

- Highscores, Erfolge und Fortschritt sind bewusst nur lokal auf dem aktuellen Browser/Profil gespeichert; es gibt kein Cloud-Backend.
- Der Daily-Seed verwendet den lokalen Kalendertag und wird pro Schauplatz separat bewertet.
- Gamepad-Unterstützung ist nicht enthalten. Touch-Eingaben über Pointer Events sind implementiert, aber auf kleinen Displays weniger präzise als eine Maus.
- Musik und Sounds sind synthetisch erzeugt und nicht als aufgenommenes Soundtrack-Material vorhanden.
- Auf sehr schwacher Software-Rendering-Hardware kann die Grafikqualität manuell auf „Niedrig“ reduziert werden; die Spiellogik bleibt fest getaktet.

## Erweiterungsmöglichkeiten

Neue Ziele lassen sich über `TARGETS` und eine eigene Grafik-/Bewegungskomponente ergänzen. Neue Flugbahnen in `core/paths.ts`, neue Events in `core/events.ts`, neue Ketten in `game/chains.ts` und neue Karten in `core/config.ts` plus `game/backdrop.ts`. Savegame-Änderungen sollten über eine neue Schema-Version und `migrateSave` erfolgen.
