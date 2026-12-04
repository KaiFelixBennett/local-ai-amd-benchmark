# Moorland Mayhem – Featherstorm

Ein originalgetreu inspirierter, browserbasierter Arcade-Shooter im Geiste klassischer
Moorhuhn-Spiele – mit komplett eigenen Assets (prozedural gezeichnet & synthetisiert),
datengetriebenem Spawn-/Pfadssystem, Kettenreaktionen, Mini-Bossen, Events, Modi, Karten,
Progression, Challenges, Achievements, Highscores, Einstellungen, Barrierefreiheit und
Zweisprachigkeit (DE/EN).

- **Stack:** Vite + TypeScript (strict) + Phaser 3 + DOM/CSS für Menüs & HUD
- **Tests:** Vitest · **Lint/Format:** ESLint + Prettier · **Save:** LocalStorage
- **Keine externen Assets, kein Backend, kein CDN** – alles zur Laufzeit generiert

## Befehle

```bash
npm install
npm run dev        # Dev-Server (Standard: http://localhost:5173)
npm run build      # tsc --noEmit + Vite-Produktionsbuild -> dist/
npm run preview    # Produktionsbuild lokal ausliefern
npm run test       # Vitest (Unit-/Integritätstests)
npm run typecheck  # tsc --noEmit
npm run lint       # ESLint
npm run format     # Prettier
```

## Steuerung

| Aktion | Eingabe |
| --- | --- |
| Zielen | Maus bewegen |
| Schießen | Linksklick (oder Leertaste) |
| Nachladen | R / Rechtsklick (bricht laufendes Nachladen sofort ab) |
| Pause | P oder Esc |
| Stummschalten | M |
| Touch | Touch-Pointer zum Zielen/Schießen (best effort) |
| Gamepad | Analogstick zielen, A/RT schießen, X nachladen, Start pause |

Waffengefühl: 6-Schuss-Magazin, Nachladen mit Abbruch-Fenster, Rückstoß, Streuung,
Treffer-Stop (Hitstop), Screenshake, Mündungsblitz, animiertes Fadenkreuz mit
Munitions-Pips und Nachladen-Ring.

## Architektur

```
src/
  core/        seeded RNG, Mathe/Easing, EventBus, gemeinsame Typen
  config/      Balancing, Ziele, Modi, Karten, Events, Env-Objekte, Bosse,
               Challenges/Achievements, Kosmetik (rein datengetrieben)
  i18n/        DE/EN-Wörterbücher, Fallback, Interpolation, Spracherkennung
  save/        versioniertes Save-Schema (v3), Migrationen, SaveStore (LocalStorage)
  paths/      deterministische Flugpfade (line, bezier, sine, zigzag, spiral, dive,
               hover, formation) inkl. Wind/Wobble/Tiefenänderung
  systems/     scoring, combo, weapon, rank, difficultyDirector, spawnDirector,
               eventDirector, metrics, roundReward, chainRunner  (Phaser-frei, testbar)
  art/         prozedurale Canvas-Texturen: Vögel, Bosse, Karten, Wetter, Env, UI
  audio/       AudioDirector: Web-Audio-Synthese für SFX, adaptive Musik, Ambient-Beds
  game/
    entities/  Target, EnvProp, MiniBoss, Crosshair, Weather, Effects (Phaser)
    round/     RoundController – Rundregeln ohne Phaser (über RoundHost-Interface)
    scenes/    BootScene (Asset-Generierung), AttractScene (Menü-Backdrop),
               RoundScene (Input, Spawns, Hits, Rendering)
  ui/          DOM-Overlay: HUD, Screens (Menü/Results/Pause), Panels, styles.css
  main.ts      Komposition: Services + Phaser + DOM-UI verdrahten
```

Grundprinzip: **Regeln sind rein und testbar, Phaser ist Darstellung.**
`RoundController` kennt keine Phaser-Typen, sondern nur ein `RoundHost`-Interface
(`spawn`, `queryHit`, `announce`, `popup`, `sfx`, `setWeather`, …), das `RoundScene`
implementiert.

## Spielsysteme

- **Classic Hunt:** 120 s, drei Phasen (ruhig → hektisch → Finale), Zeit- und
  Kombobonus, Rang D–SSS.
- **Weitere Modi:** Blitz (kurz & schnell), Precision (wenige Ziele, Präzisionsbonus),
  Endless (Count-up, steigende Schwierigkeit), Daily (geteilter Tages-Seed), Zen
  (entspannt, keine Strafen).
- **Ziele:** 10+ Arten mit eigener Silhouette, Flugverhalten, Hitbox, Punkten,
  Sounds und Humor-Zitaten; Panzerung, Lockvögel (Punkteabzug), Nebelziele,
  Illusionsklone, Schwärme, Goldziele.
- **Scoring:** Basis × Größe/Tiefe/Präzision/Speed + Perfect-Hits + Combo-Fenster +
  Multikill + Schwarm- + Ketten- + Trickshot-/Longshot-/Nebeltreffer-Boni.
- **Schwierigkeits-Direktor:** passt Spawnrate, Tempo und Zielgröße an Trefferquote,
  Reaktionszeit, Fehlschüsse und Combo an (bounded, modusbias).
- **Kettenreaktionen (5+):** Env-Objekte (Windmühle, Dosen, Eimer+Glocke, Wagen,
  Vogelscheuche, Leuchtturm, Seilkiste, Geisterlichter …) starten zeitgesteuerte
  `ChainCommand`-Timelines mit Partikeln, Spawn-Bursts, Ansagen und Bonus.
- **Mini-Bosse:** 3 Bosse mit Phasen, Rüstungsplatten, Schwachstellen, Begleitschwärmen
  und Belohnungen (XP, Münzen, Zeit, Multiplikator).
- **Events:** Nebelbank, Sturmwind, Goldregen, Massenstart, Dunkelheit, Blitz u. a. –
  beeinflussen Wetter, Spawns und Punkte.
- **Fortschritt:** XP-Stufen, Münzen, Kosmetik-Shop (Fadenkreuze, HUD-Skins,
  Waffen-Skins), Karten-/Modus-Freischaltungen, Challenges, Achievements,
  Highscores (je Modus/Karte + Daily), Statistiken, Federvieh-Führer mit
  Entdeckungsstatus.

## Speichern

LocalStorage-Key `mmf_save_v3`, versioniertes Schema mit Migrationskette
(`src/save/migrations.ts`). Der `SaveStore` decommentet Schreiben (Debounce),
erkennt Tageswechsel für das Daily-Format und wendet Rundenergebnisse atomar an.
`createBrowserStore()` prüft, ob LocalStorage verfügbar ist, und fällt sonst auf
einen Speicher im RAM zurück.

## Barrierefreiheit & Lokalisierung

- Sprachumschalter DE/EN (Deutsch als Fallback), vollständige Key-Parität –
  ein Integritätstest prüft, dass **jeder** im Quellcode referenzierte Key in beiden
  Wörterbüchern existiert.
- Colourblind-Paletten (Deuteranopie/Protanopie/Tritanopie), reduzierte Bewegung,
  vergrößerte Hitboxen, HUD-Skalierung, Qualitätsstufen (Partikel/Lights),
  Tastatur-Pause, Tastatur-Prefills für Einstellungen.

## Debug-/QA-Hooks (nur im Dev-Modus)

`import.meta.env.DEV`-geschützt und beim Scene-Shutdown aufgeräumt:

- `window.__mmfGame` – Phaser-Instanz (bleibt auch im Build erhalten, für Support).
- `window.__mmfSave` – echtes `SaveStore`-Objekt (QA: Level/Münzen setzen).
- `window.__mmfAudio` – `AudioDirector` (QA: Track/Intensität/Ambient prüfen).
- `window.__mmf` – RoundDebug: `state()`, `session()`, `metrics()`, `targets()`,
  `props()`, `screen(x, y)`, `shoot(x, y)`, `spawnBoss(i)`, `reload()`, `pause()`, `end()`.
- `index.html` sammelt Laufzeitfehler in `window.__mmfErrors`.

Diese Hooks sind ausschließlich für automatisierte End-to-End-Prüfungen gedacht;
der Produktionsbuild enthielt bei der Verifikation **keine** `__mmf*`-APIs außer
`__mmfGame` und `__mmfErrors`.

## Tests

```
npm run test   # 10 Dateien, 151 Tests
```

Abgedeckt: RNG/Daily-Seed, Scoring, Combo, Waffe, Rang/Schwierigkeit, Spawn & Pfade,
Challenges/Chains/Events, Save/Migrationen/Shop, i18n (inkl. Interpolation und
Key-Parität), Content-Integrität (alle Modi, Karten, Ziele, Bosse, Env-Objekte,
Kosmetik und alle referenzierten Lokalisierungs-Keys).

## Verifiziert (Stand des Projekts)

- `npm run test`, `npm run lint`, `npm run typecheck`, `npm run build` laufen fehlerfrei.
- Browser-Checks (Chromium, 1280×720): Boot → Attract → Menü → Modus/Karte → Runde,
  Schießen/Treffen/Nachladen, Pause & Weiter & Runde beenden (mit Results),
  Abbruch zu Einstellungen, Shop-Kauf mit Münzabzug, Freischalt-Gating bis Level 12,
  Endless-Count-up, Mini-Boss-Kill (`bossKills: 1`), abgeschlossene Kettenreaktion
  (`chainsCompleted: 1`, `chainStationsMax: 5`), Event "Dichte Nebelbank" sichtbar,
  Menü-Musik + Ambient-Beds nach User-Geste, Persistenz über Reload (`mmf_save_v3`),
  und derselbe Ablauf erneut gegen den Produktionsbuild (`vite preview`) ohne
  Konsolenfehler.

## Bekannte Grenzen

- Gamepad/Touch sind zusätzlich, aber nicht gleichwertig getestet wie Maus.
- Die prozeduralen Assets sind bewusst schlicht gehalten; Detailschärfe ist
  Canvas-Look, kein Sprite-Artwork.
- `AudioDirector` synthetisiert vier Rausch-Beds (wind/water/rain/rumble); weitere
  Karten-Ambientenamen (`insects`, `owls`, `frogs`, `gulls`) werden bewusst ignoriert.
