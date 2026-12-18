# Qwen4-35B-A3B · Moorhuhn mit OpenSpec · Kapitsa · Mac Studio · Claude Code

| | |
|---|---|
| Slug | `qwen4-35b-moorhuhn-openspec-kapitsa-macstudio-claude` |
| Modell | Qwen4-35B-A3B, Gewichte `nace-ai/Qwen4-35B-A3B-MLX-4bit` (4 Bit Gruppe 64, Teile in 8 Bit) |
| Server | Kapitsa 0.2.43 (`ba83336`), Startbefehl in [`../README.md`](../README.md) |
| Hardware | Mac Studio mit Apple M5 Max, 40 GPU-Kerne, 64 GB Unified Memory, in `data/hardware.json` als `mac-studio` |
| Agent | Claude Code 2.1.352 auf demselben Rechner, mit den Skills von OpenSpec |
| Reasoning | Kapitsa meldet `thinking: xhigh` |
| Aufgabe | Moorhuhn |
| Datum | 2026-12-17 und 2026-12-18 |
| Beigesteuert von | Max (`maxones25`), PR #13 |
| Rohprotokoll | `evidence/logs/qwen4-35b-moorhuhn-openspec-kapitsa-macstudio-claude/` |

Der Auftragstext ist derselbe wie bei allen Moorhuhn-Läufen, hier als `prompt.md`, Byte für Byte gleich. Die einzige Eingabe war ein `/goal` mit der Anweisung, das Projekt vollständig nach dem Ablauf von OpenSpec umzusetzen: Anforderungen und Ist-Zustand analysieren, passende Änderungen planen und durchführen.

## Was anders ist

OpenSpec ist ein Ablauf für spezifikationsgetriebene Entwicklung. Zu jeder Änderung schreibt das Modell einen Vorschlag, einen Entwurf, die Spezifikation und eine Aufgabenliste, setzt sie um und archiviert sie. In diesem Lauf entstanden 19 Änderungen, von `add-project-scaffold` bis `add-readme-acceptance`. Sie liegen unter `openspec/changes/archive/`, die daraus gewachsenen Spezifikationen unter `openspec/specs/`.

## Ablauf

Uhrzeiten in MEZ.

| Uhrzeit | |
|---|---|
| 17.12. 21:36:36 | `/goal` mit der Anweisung zum Ablauf |
| 21:45 bis 00:24 | 19 Zusammenfassungen des Verlaufs |
| 18.12. 00:24:53 | letzte Antwort |

Eine einzige Eingabe, kein „weiter“. Keine Subagenten, die Anfragen liefen nacheinander.

## Messwerte

Wie beim normalen Lauf: Uhrzeiten aus der Sitzung von Claude Code, Tokens und Zeiten aus Kapitsa, zusammengelegt von `scripts/kapitsa_timeline.py`. 1 538 Antworten finden ihren Partner in der Sitzung, eine Nebenanfrage hat ein geschätztes Ende. Die 20 Zeilen nach der letzten Antwort gehören zu einem anderen Gespräch und zählen nicht.

| | |
|---|---|
| Arbeitszeit nach der Regel dieses Repos | **151,0 min**: 168,3 min Fenster, 10 Pausen über 60 s mit zusammen 17,2 min |
| Antworten | 1 539: 1 518 mit Werkzeugaufruf, 21 mit `stop` |
| Decode-Median | **154,95 t/s** (p10 141,32, p90 166,24) bei n = 979 Antworten ab 200 Tokens; summiert nach derselben Regel, nur zwei Antworten überschnitten sich |
| Prefill-Median | **2 184,79 t/s** über 23 Anfragen ab 8 000 neuen Tokens, Spitze 2 222,40 |
| Größter Prompt | 119 347 Tokens; der größte neu gelesene hatte 20 867 |
| Prompt-Tokens | 118 919 418, davon 1 035 942 neu gelesen |
| Erzeugte Tokens | 1 119 126, davon 1 052 471 in Antworten ab 200 Tokens |
| Rechenzeit | 132,1 min, davon 121,5 min Decode |

## Ergebnis

Geprüft am 18.12.2026 in einer frischen Kopie mit `npm ci`:

- `vitest run`: 48 Dateien, **321 von 321 Tests grün**
- `tsc --noEmit`, `eslint .` und `prettier --check .` ohne Befund
- `vite build` fehlerfrei, JS 1 658 kB (gzip 391 kB)
- Umfang, gezählt wie in `data/runs.json`: 152 Dateien mit 16 348 Zeilen, darunter 48 Testdateien mit 3 534 Zeilen; die größte Datei hat 872 Zeilen
- Testabdeckung: 87 % der Spiellogik ohne Phaser, die Phaser-Szenen gar nicht

Im Browser gespielt mit einem Skript und echten Mausklicks: Classic Hunt und Blitz auf Nebelmoor, jeweils bis zur Wertung. Keine Laufzeitfehler, 175 Bilder pro Sekunde, gleichmäßiger Flug.

Aufgefallen:

- **Treffer zählen am Fadenkreuz, nicht am Mauszeiger.** Das Fadenkreuz folgt der Maus geglättet und damit verzögert. Ein Skript, das sofort klickt, wenn die Maus auf dem Vogel ist, traf 28 %; mit 160 ms Wartezeit vor dem Schuss 66 %.
- Flache Farbbänder als Landschaft, frei schwebende Requisiten, Vögel als kleine, kaum erkennbare Formen.
- Menüs als schlichte Kästen in Festbreitenschrift; in der Wertung läuft die Zeile mit den erlegten Arten über den Rand.
- Bei Nebel wird das ganze Bild grau.

## Bewertung: 26 von 40, Vorschlag

| Kriterium | Punkte | Grund |
|---|--:|---|
| Spielgefühl | 5 | Die Runde läuft flüssig, Ereignisse und Combos geben Rückmeldung, die Wertung kommt von selbst. Abzug: Das Fadenkreuz hängt der Maus nach, und Treffer zählen an seiner Stelle; die Vögel sind klein und schwer zu erkennen, bei Nebel wird alles grau. |
| Präsentation | 4 | Die schwächste Szene der fertigen Läufe: flache Farbbänder, schwebende Requisiten, Vögel als kleine Formen, Menüs als schlichte Kästen in Festbreitenschrift. In der Wertung läuft eine Zeile über den Rand. |
| Codequalität | 9 | Der beste Code im Feld: Spiellogik strikt getrennt von Phaser, 321 Tests in 48 Dateien, die 87 % dieser Logik abdecken, keine Datei über 872 Zeilen, Typprüfung, Lint, Formatvorgabe und Build ohne Befund, dazu je Änderung Vorschlag, Entwurf und Spezifikation. Abzug: Die Phaser-Szenen sind ungetestet. |
| Umfang | 8 | Sechs Modi, drei Schauplätze, Mini-Bosse, Ereignisse, Kettenreaktionen, Fortschritt, Speicherstand, Tastenbelegung, Barrierefreiheit, Tutorial, Deutsch und Englisch. Abzug: Vieles davon wirkt im Spiel dünn, weil die Darstellung es kaum trägt. |

Gespielt hat ein Skript. Die Bewertung ist ein Vorschlag nach demselben Verfahren wie bei den übrigen Läufen; der Betreiber hat sie noch nicht bestätigt.

## Zu den Protokolldateien

- **`kapitsa.log`:** das Protokoll von Kapitsa, unverändert bis auf den Benutzerordner, der `$HOME` heißt. Die letzten 20 Antworten darin gehören nicht zum Lauf.
- **`requests.jsonl`:** eine Zeile je Antwort des Laufs im Format von llm-meter, dazu `thread` und `time`. Erzeugt mit `scripts/kapitsa_timeline.py`.

Die Sitzung von Claude Code enthält den ganzen Gesprächstext und liegt deshalb nicht im Repo.
