# Moorland Mayhem – Featherstorm

Ein originales Arcade-Shoot-'em-up im Stil klassischer Moorhuhn-Spielen – komplett **eigens entwickelt, ohne externe Assets**: sämtliche Grafiken werden prozedural auf Canvas gezeichnet, sämtliche Sounds und Musik zur Laufzeit per Web-Audio synthetisiert.

## Tech-Stack

- [Vite 7](https://vitejs.dev/) + [TypeScript 5.8](https://www.typescriptlang.org/) (strict)
- [Phaser 3.90](https://phaser.io/) (Rendering/Szene) + DOM/CSS für Menüs & HUD
- [Vitest](https://vitest.dev/) für Unit-Tests, [ESLint](https://eslint.org/) + [Prettier](https://prettier.io/)
- LocalStorage für Savegames (versioniertes Schema mit Migration)

## Installation & Skripte

```bash
npm install     # Abhängigkeiten installieren
npm run dev     # Dev-Server (Standard: http://localhost:5173)
npm run build   # Typcheck + Produktions-Build nach dist/
npm run preview # Produktions-Build lokal ausliefern
npm run test    # Unit-Tests (Vitest)
npm run test:watch
npm run lint    # ESLint
npm run format  # Prettier
```

## Steuerung

| Eingabe | Aktion |
| --- | --- |
| Maus bewegen | Fadenkreuz |
| Linksklick | Schießen |
| Rechtsklick oder **R** | Nachladen (abbrechbar) |
| **Esc** | Pause (Fortsetzen / Neustart / Einstellungen / Menü) |
| **F3** | Debug-Overlay (nur im Dev-Modus) |

Leeres Magazin → Auto-Reload (außer im Modus *Precision*: dort manuell, mit begrenzter Reserven-Munition).

## Spielrunden

- 120 Sekunden (Klassisch) mit Phasen (Ruhige Minute → Anziehen → Intensiv → Finale) und Runden-Events
- **16 Runden-Events** (u. a. Gänsemarkt, Nebelbank, Goldrausch, Sturm der Täuscher, Zeitrisse, Kettenfieber) mit Wetter-, Wind-, Musik- und Score-Effekten
- **13 Zielarten** mit eigenen Flugpfaden, Rüstungen, Perfect-Hit-Zonen – inkl. Täuscher (Deception-Strafen) und Schwärmen (Gruppen-Bonus)
- **Kettenreaktionen** über interaktive props (Windmühle → Eimer → Glocke → Wagen …, pro Karte unterschiedlich, teils versteckte Stationen)
- **3 Mini-Bosse** mit Phasen, Illusionskopien und Escort-Spawns
- Schwierigkeits-Director passt Spawn-Rate, Tempo und Gewichte live an Trefferquote/Combo an

### Modi

| Modus | Beschreibung | Freischaltung |
| --- | --- | --- |
| Klassische Jagd | 120 s, volles Rundendrama | Start |
| Zen-Jagd | 240 s ohne Druck, sanfte Strafen | Start |
| Tutorial | 2 min guided Tour | Start |
| Blitz | 60 s Chaos | Level 2 |
| Precision | Limitierte Munition, keine Auto-Reloads | Level 3 |
| Tagesherausforderung | Für alle identische Seeds, Tagesbestenliste | Level 3 |
| Endlos | Steigende Schwierigkeit, 12-Fehlschuss-Budget | Level 4 |

### Karten

Nebelmoor (Start), Sturmklippen (Level 3), Mondbruch (Level 5) – jeweils eigene prozedurale Ebenen, Wetter, props, Ketten und versteckte Objekte.

### Zielarten

| Ziel | Verhalten |
| --- | --- |
| Moorflatterer | Gemütlicher Standardvogel zum Aufwärmen |
| Schnellfeder | Klein, rasend, abrupte Richtungswechsel |
| Korkenzieher | Wellen, Spiralen, Schleifen |
| Panzerpelz | Rüstung, stufenweise zerschlagbar |
| Goldschnabel | Seltener Jackpot mit Schimmer |
| Nebelflüsterer | Nur bei Nebel kurz klar sichtbar |
| Täuscher | Sieht teuer aus, bestraft stattdessen (Punkte/Combo/Zeit) |
| Schwarmvogel | Formationsflug; schnelle Serie → Schwarmbonus |
| Kurvensegler | Wechselt tief zwischen vorn und hinten (Tiefen-Bonus) |
| Sturmvogel | Nur bei Wetter-Events aktiv |
| Schilfpfeifer | Nur im Nebelmoor |
| Klippensprinter | Rennvogel der Sturmklippen |
| Mondflügel | Geisthafter Nachtschwärmer im Mondbruch |

## Wertung

- Combo-Fenster mit Multiplikator, Milestones, Multikill-/Schwarm-/Trickshot-/Longshot-Boni, Perfect Hits (trefferzonenbasiert)
- Ränge D → SSS pro Modus (Score-Schwellen), XP + Federmünzen, Level-Aufstiege
- Fortschritt: Kosmetiken (Fadenkreuze, HUD-Styles, Waffentöne), 16 Erfolge, 10 Challenges, Highscore-Listen pro Modus/Karte, Tagesrekorde

## Architektur

```
src/
  core/        Pure-Logik, frame-unabhängig & getestet:
               rng, scoring, combo, weapon, difficulty, spawnRules, stats,
               achievements, save (Migration v1→v3), settings, i18n, audio (WebAudio-Synth),
               eventBus, gameEvents, dailySeed
  config/      Balancing & Inhalte als Daten: balance, modes, targetTypes, maps,
               roundEvents, bosses, unlocks
  art/         Prozedural: palette, birds, props, particles, crosshair,
               textures (Canvas-Textur-Cache), backgrounds
  entities/    Target (+Pool), flight (Flugpfade), Boss, InteractableObj
  game/        AppContext (DI-Container), fx, weather, spawnDirector, audio-Wrapper
  scenes/      menuBg (animierter Menü-Hintergrund), GameScene (Runden-Loop)
  ui/          UiManager (DOM-Screens, HUD, Coach, Toasts), strings (DE/EN)
  main.ts      Boot: Save, Audio, Bus-Flows, Phaser-Game
tests/         Vitest-Unit-Tests für die core-Module (rng, scoring, combo, weapon,
               difficulty, spawn, save, achievements, daily, i18n)
```

Designprinzipien:

- **Dedizierte RNG**: Alle Spawn-/Event-Entscheidungen laufen über `Rng(seed)`; Runden-Seed wird gespeichert → Revanche/Tages-Seeds reproduzierbar.
- **Logik = reine Module**: Scoring/Combo/Waffen etc. kennen kein Phaser und sind unit-getestet.
- **Events entkoppelt** über typisierten `EventBus` (UI ↔ Szene ↔ Main).
- **Zeitmodell**: Logische Zeit (`now`) friert bei Pause/Countdown ein; Hit-Stop/Slow-Motion skaliert nur die Bewegungen von Entitäten, nicht die Runden-Stoppuhr.

## Sprache & Barrierefreiheit

- DE/EN-Umschaltung zur Laufzeit (Browser-Erkennung beim Erststart, Deutsch als Fallback)
- Rot-Grün-Hilfsmodus, kontrastreiche Trefferanzeige, reduzierte Bewegung/Lichtblitze
- Vollbild, konfigurierbare Fadenkreuzgröße/-farbe, Tastatur-Shortcuts

## Debug-Overlay (nur Entwicklung)

**F3** zeigt FPS, Szenen-State, Seed, Ziel-/Partikelzahlen, Phase, Director-Faktor, Event, Kettenstatus, Combo, Restzeit und Slow-Faktor. In Produktions-Builds deaktiviert.

## Erweitern

- Neue Zielart: Eintrag in `config/targetTypes.ts` (+ ggf. `art/birds.ts`-Form), Spawn-Gewicht setzt die KI-Director-Tabellen automatisch in Gang.
- Neues Event: `config/roundEvents.ts` + optional `EventId`-Phase in `modes.ts`.
- Neue Karte: `config/maps.ts` (Ebenen-Farben, props, Kette, Wetter) + Farbwerte in `art/backgrounds.ts`.
- Neuer Boss/Modus: `config/bosses.ts` bzw. `modes.ts` – Balancing zentral in `config/balance.ts`.

## Bekannte Grenzen

- Savegames sind lokal (kein Sync mehrerer Geräte).
- Audio-Start erfolgt aus Browsergründen erst nach der ersten Nutzerinteraktion.
- Die Tagesherausforderung nutzt das UTC-Datum als Seed; „identisch für alle“ gilt pro Tag, plattformübergreifend, nicht geräte-synchron in Echtzeit.

## Lizenz

Alle Inhalte (Code, Grafik, Audio) wurden für dieses Projekt original erstellt; angelehnt an das Genre klassischer Moor-Arcade-Shooter, ohne fremde Assets oder Markeninhalte.
