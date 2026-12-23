# Moorland Mayhem – Featherstorm

Ein cartoonhafter, schneller 2D-Arcade-Schießstand für den Browser – inspiriert von den
klassischen Moorhuhn-Spielen, aber mit **eigenen, komplett prozedural erzeugten** Grafiken
(Canvas 2D) und Sounds (Web Audio). Keine externen Assets, keine Original-Inhalte.

Technologie: **Vite · TypeScript (strict) · Phaser 3.90 · Vitest · ESLint (strictTypeChecked) · Prettier**

---

## Schnellstart

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # Typcheck + Produktionsbuild nach dist/
npm run preview    # Build lokal ansehen (http://localhost:4173)
npm test           # Vitest (115 Tests, logiknah ohne Phaser)
npm run lint       # ESLint inkl. Prettier
npm run typecheck  # tsc --noEmit
```

Node ≥ 20 empfohlen. Das Spiel läuft komplett clientseitig; Speicherstand liegt im
`localStorage` (Schlüssel `moorland-mayhem-featherstorm.save`, siehe `SAVE_KEY` in
`src/core/savegame.ts`). Export/Import als JSON-Datei in den Einstellungen.

---

## Spielprinzip

- **Runde:** ~120 s in sechs Phasen – _Einstieg → erste Beschleunigung → Mitte-Event →
  Beruhigung → Finale → großes Finale_. Jede Phase erhöht Spawnrate, Tempo und
  Punktemultiplikator; in der Mitte und im Finale gibt es immer ein Event.
- **Ziele:** 10 Vogeltypen + Luftballons + 3 Mini-Bosse (Eisenmoor, Akrobat, Nachtschatten).
  Jeder Typ hat eigene Flugbahnen (linear, Bezier, Sinus, Spiraldive, Zickzack, Hover,
  Tiefenwechsel, Formation …), eigene Punkte, Eigenheiten (Rüstung, Nebelschleier,
  Täuscher, Goldvogel, Sturmvogel) und eigene Stimmen.
- **Treffer:** Punktwolke aus Grundpunkten × Combo-Multiplikator × Phase × Event × Modus,
  dazu Boni für Perfect Hits (Zentrum), Longshot, Trickshot, Multikill, Serien ohne
  Fehlschuss, schnelle Reaktion und Swarm-Clears. Misses brechen die Combo.
- **Umgebung:** interaktive Objekte (Eimer, Karren, Zaun, Leuchtturm, Boje, drei Steine,
  Brunnen, Vogelscheuche, Laternen, Schilf, Nistkästen, Baumhöhlen, Zeitriss, Dose …) mit
  **5 Kettenreaktionen** pro Karten-Set (z. B. Leuchtturm → Nebelhorn → Boje → Bonus-Vögel
  oder drei Steine → Mond-Boost → Glühwürmchen-Nacht) und versteckten Objekten.
- **Events (15):** Nebel, Wind, Gewitter, Goldschwarm, Vollmond, Schilf-Rauschen,
  Ballonregen, Wandernde Regenfront, Froschkonzert, Glühwürmchen-Nacht, Zeitriss,
  Mini-Boss, Federsturm, Schneesturm … inkl. Karten-exklusiver Events.

### Modi

| Modus     | Dauer | Magazin | Besonderheit                                             | Freischaltung |
| --------- | ----- | ------- | -------------------------------------------------------- | ------------- |
| Klassisch | 120 s | 6       | Der Standard                                             | sofort        |
| Blitz     | 60 s  | 6       | Nur Finale-Phasen, hektisch                              | sofort        |
| Präzision | 90 s  | 6       | Begrenzte Reserve – ohne Munition ist Schluss            | sofort        |
| Endlos    | ∞     | 6       | 60-s-Zyklen mit steigender Schwierigkeit                 | sofort        |
| Täglich   | 120 s | 6       | Seed aus dem Datum, feste Karte, eigene Bestliste        | sofort        |
| Zen       | 240 s | 8       | Keine Bosse, ruhige Events, softes Scoring               | sofort        |
| **Chaos** | 100 s | 6       | 1,45× Spawn & Punkte, halbe Abzüge, Event-Intensität 2,2 | Level 4       |

### Karten

| Karte         | Wetter              | Exklusives Event                | Freischaltung |
| ------------- | ------------------- | ------------------------------- | ------------- |
| Nebelmoor     | Nebel, Feuerfliegen | Froschkonzert / Glühwürmchen    | sofort        |
| Sturmklippen  | Regen, Blitz        | Wandernde Regenfront / Gewitter | sofort        |
| Mondbruch     | Mondnacht           | Vollmond / Zeitriss             | sofort        |
| **Frostmoor** | Schnee              | Schneesturm                     | Level 3       |

---

## Steuerung

| Aktion                      | Eingabe                                                                 |
| --------------------------- | ----------------------------------------------------------------------- |
| Zielen / Schießen           | Maus (Linke Maustaste), Touch-Tippen, Gamepad-Stick + A                 |
| Nachladen                   | **R**, rechte Maustaste, Gamepad **X** (automatisch bei leerem Magazin) |
| Pause                       | **Esc** / **P**, Gamepad **Start**                                      |
| Fadenkreuz/Waffe umschalten | **C**                                                                   |
| Vollbild                    | **F**                                                                   |
| Debug-Overlay               | **F3** (nur Entwicklungsumgebung / `?debug`)                            |

Tasten für Nachladen, Pause und Fadenkreuz lassen sich in den Einstellungen ändern
(Tastenkürzel anpassen). Bei Fensterwechsel pausiert das Spiel automatisch.

---

## Fortschritt

- **XP & Level:** XP aus Punkten, Treffern, Combos, Perfect Hits, Bossen und Ketten; Level
  schalten Kosmetik, die vierte Karte **Frostmoor** (Level 3) und den Modus **Chaos**
  (Level 4) frei.
- **Münzen** kaufen Kosmetik (Fadenkreuz-Stile, HUD-Themes, Waffen-Skins).
- **Erfolge** (25) und **täglich wechselnde Herausforderungen** (3 gleichzeitig, deterministisch
  aus dem Datum) mit Fortschrittsanzeige im HUD.
- **Ränge** D bis SSS relativ zum Par-Wert der Runde (`rankForScore`), Highscores pro
  Modus × Karte, Statistiken, Spielstand-Export/Import (JSON) in den Einstellungen.

---

## Barrierefreiheit

Farbenblind-Modus, hoher Kontrast für Treffer-Marker, reduzierte Bewegung (kein
Screenshake, weniger Partikel), reduzierte Blitze, Screenshake-Regler,
Partikel-Dichte-Regler, Fadenkreuzgröße & -farbe, FPS-Anzeige, Qualität (niedrig/mittel/hoch),
UI-Skalierung 16:9, deutsche und englische Oberfläche (Automatik anhand der Browsersprache).

---

## Architektur

```
index.html               Alle UI-Ansichten (HTML/CSS-Overlays), HUD, Toasts, Debug, Ladebildschirm
src/style.css            Komplettes Stylesheet (HUD-Themes, Colorblind, Reduced Motion)
src/main.ts              Einstiegspunkt: App + UI + Phaser
src/core/                Deterministische, Phaser-freie Logik (in Vitest getestet)
  types.ts config.ts     Balancing (Ziele, Modi, Phasen, Events, Bosse, Freischaltungen)
  rng.ts                 Seeded RNG (Mulberry32 + String-/Datum-Seeds)
  events.ts              Typisiertes EventBus
  paths.ts spawn.ts      Flugbahnen & Spawn-Regie
  round.ts               RoundSim: Zustandsmaschine, Treffer, Scoring, Events, Bosse
  scoring.ts combo.ts rank.ts difficulty.ts weapon.ts
  daily.ts challenges.ts achievements.ts progress.ts savegame.ts storage.ts localization.ts
src/audio/               Web-Audio-Synthese (synth.ts), prozedurale Musik (music.ts), AudioManager (~50 SFX, Stimmen, Ambiente)
src/render/              Phaser-Rendering: textures.ts (prozedurale Texturen), background.ts (Parallax, Wetter),
                         environment.ts (interaktive Umgebung + Ketten), targets.ts (Objekt-Pooling),
                         fx.ts (Partikel, Popups, Hitmarker), weapon-view.ts, maps.ts, env-art.ts
src/game/                app.ts (App-Kontext, SceneBridge), bridge.ts (Phaser-Konfiguration), scenes.ts (Boot/Menu),
                         game-scene.ts (Spiel-Szene: Simulation ↔ Feedback), debug.ts
src/ui/                  hud.ts, menus.ts (Navigation, Karten, Einstellungen), results.ts
tests/                   Vitest-Tests für Core-Logik (RNG, Spawn, Runde, Scoring, Waffe, Savegame, Lokalisierung, Fortschritt)
```

**Datenfluss:** Die `RoundSim` in `src/core` kennt kein Phaser. Die `GameScene` ruft pro
Frame `sim.update(dt)` und bei Klick `sim.fire(x, y)` auf und reagiert auf die Events des
`EventBus` (`hit`, `miss`, `comboMilestone`, `eventStarted`, `bossSpawned`, `roundEnded` …)
mit Partikeln, Sound, HUD-Anzeigen und Screenshake. Alle Zufallsentscheidungen laufen über
den seeded RNG → gleicher Seed, gleiches Rundenverlauf (Grundlage des Tagesmodus und der
Determinismus-Tests).

**Objekt-Pooling:** Ziele, Partikel, Popups und Hitmarker werden wiederverwendet; beim
Szenen-Wechsel werden alle Timer, Emitter, Texturen-Referenzen und EventBus-Handler
freigegeben (`cleanup()`).

---

## Debug-Modus

- `npm run dev` und **F3** (oder `Strg+´`) blendet das Debug-Overlay ein: FPS, aktive Ziele
  und Pool-Größe, Partikel, Phase, Schwierigkeit, Seed, Combo – plus Hitbox-Anzeige der Ziele.
- `http://localhost:5173/?debug` startet direkt mit Overlay.
- In der Browser-Konsole ist das Spiel über `window.__game` erreichbar, z. B.
  `__game.scene.getScene('game').round` für den aktuellen Simulationszustand.

---

## Bekannte Einschränkungen

- Gamepad-Unterstützung beschränkt sich auf Zielen (linker Stick), Schießen (A), Nachladen (X)
  und Pause (Start); Touch ohne Gamepad nutzt das automatische Nachladen.
- Der Spielstand liegt im `localStorage` des Browsers (Private-Mode-Sitzungen verlieren ihn);
  Export/Import in den Einstellungen.
- Grafik und Audio werden zur Laufzeit erzeugt; auf sehr schwachen Geräten empfiehlt sich die
  Qualitätsstufe „niedrig“.
- Alle Namen, Grafiken und Sounds sind eigene, prozedural erzeugte Inhalte – das Projekt steht
  in keiner Verbindung zu den Rechten des originalen Moorhuhn.

## Lizenz

Originalprojekt zu Lern- und Demonstrationszwehen. Alle Inhalte (Code, prozedurale Grafik,
prozedurales Audio) wurden für dieses Projekt neu erstellt.
