# Qwen4-35B-A3B · Moorhuhn · Kapitsa · Mac Studio · Claude Code

| | |
|---|---|
| Slug | `qwen4-35b-moorhuhn-kapitsa-macstudio-claude` |
| Modell | Qwen4-35B-A3B, Gewichte `nace-ai/Qwen4-35B-A3B-MLX-4bit` (4 Bit Gruppe 64, Teile in 8 Bit) |
| Server | Kapitsa 0.2.43 (`ba83336`), Startbefehl in [`../README.md`](../README.md) |
| Hardware | Mac Studio mit Apple M5 Max, 40 GPU-Kerne, 64 GB Unified Memory, in `data/hardware.json` als `mac-studio` |
| Agent | Claude Code 2.1.352 auf demselben Rechner |
| Reasoning | Kapitsa meldet `thinking: xhigh` |
| Aufgabe | Moorhuhn |
| Datum | 2026-12-18 |
| Beigesteuert von | Max (`maxones25`), PR #13 |
| Rohprotokoll | `evidence/logs/qwen4-35b-moorhuhn-kapitsa-macstudio-claude/` |

Der Auftragstext ist derselbe wie bei allen Moorhuhn-Läufen, hier als `prompt.md`, Byte für Byte gleich. Er kam nicht eingefügt, sondern als Datei: Die einzige Eingabe war `/goal implement the prompt.md completely`.

## Aufbau

- **Server:** Kapitsa auf dem Mac Studio, Kontext 524 288, drei Slots, Entwürfe aus dem MTP-Kopf mit Tiefe 2, Prefix-Cache auf der SSD.
- **Agent:** Claude Code mit Kapitsa als eigenem Endpunkt. Es fasst den Verlauf bei einem Fenster von 150 000 Tokens zusammen (`autoCompactWindow`).
- **Subagenten:** Gegen 11:34 Uhr startete der Hauptfaden drei Subagenten im Hintergrund, für Texturen, Ton und die HTML-Oberfläche. Ab dann liefen bis zu drei Anfragen gleichzeitig auf den drei Slots.

## Ablauf

Uhrzeiten in MEZ.

| Uhrzeit | |
|---|---|
| 11:06:17 | `/goal implement the prompt.md completely` |
| 11:33 bis 11:36 | drei Subagenten starten |
| 11:16 bis 13:31 | neun Zusammenfassungen im Hauptfaden, vier in den Subagenten |
| 13:34:25 | Der Hauptfaden wartet auf eine Hintergrundaufgabe |
| 14:04:25 | Claude Code fragt von sich aus nach dem Stand des Ziels |
| 14:04:41 | letzte Antwort |

Eine einzige Eingabe, kein „weiter“.

## Messwerte

Kapitsa schreibt je Antwort eine Zeile mit Tokens und Zeiten, aber ohne Uhrzeit. Die Uhrzeiten kommen aus der Sitzung von Claude Code. `scripts/kapitsa_timeline.py` legt beides zu `requests.jsonl` zusammen: 550 Antworten finden ihren Partner in der Sitzung Token für Token, 87 Nebenanfragen von Claude Code stehen dort nicht und bekommen ein geschätztes Ende zwischen ihren Nachbarn.

Weil Anfragen parallel liefen, sind Decode und Prefill **summiert**: Für jede Antwort zählt ihre eigene Rate plus die Raten aller Antworten, die zur selben Zeit liefen, gewichtet mit der Überschneidung (Note 10 in `parse_logs.py`, Regel 9 in `verify_runs.py`).

| | |
|---|---|
| Arbeitszeit nach der Regel dieses Repos | **148,4 min**: 178,4 min Fenster, 2 Pausen über 60 s mit zusammen 30,0 min |
| Antworten | 637: 552 mit Werkzeugaufruf, 79 mit `stop`, 5 abgebrochen, 1 an der Längengrenze |
| Decode-Median, summiert | **145,00 t/s** (p10 119,04, p90 166,26, Spitze 210,59) bei n = 427 Antworten ab 200 Tokens |
| Decode-Median je Antwort | 77,40 t/s; nur die 187 Antworten, neben denen nichts lief: 150,89 t/s |
| Prefill-Median, summiert | **1 946,74 t/s** über 59 Anfragen ab 8 000 neuen Tokens, Spitze 3 765,26; je Anfrage 1 884,87 |
| Größter Prompt | 118 192 Tokens; der größte neu gelesene hatte 92 718 |
| Prompt-Tokens | 45 974 909, davon 2 436 477 neu gelesen |
| Erzeugte Tokens | 1 109 035, davon 1 087 392 in Antworten ab 200 Tokens |
| Rechenzeit | Der Server rechnete 143,4 min. Über die Anfragen summiert sind es 326,1 min, weil parallele Anfragen doppelt zählen. |

## Ergebnis

Geprüft am 18.12.2026 in einer frischen Kopie mit `npm ci`:

- `vitest run`: 12 Dateien, **133 von 133 Tests grün**
- `tsc --noEmit`, `eslint .` und `prettier --check .` ohne Befund
- `vite build` fehlerfrei, JS 1 788 kB (gzip 428 kB)
- Umfang, gezählt wie in `data/runs.json`: 73 Dateien mit 24 788 Zeilen, darunter 12 Testdateien mit 1 725 Zeilen
- Testabdeckung: die Hälfte der Spiellogik ohne Phaser, die Phaser-Szenen gar nicht

Im Browser gespielt mit einem Skript und echten Mausklicks: Klassisch und Blitz auf Nebelmoor, jeweils bis zur Wertung. Keine Laufzeitfehler, 175 Bilder pro Sekunde, gleichmäßiger Flug. Das Skript traf 78 % und 84 %.

Aufgefallen:

- Meldungen wie „Flüstert: Hier bin ich … oder auch nicht.“ stapeln sich unten rechts.
- Bei Nebel wird das ganze Bild milchig.
- Mehrere sehr große Dateien: `styles.css` 3 114 Zeilen, `textures/props.ts` 2 671, `ui/views.ts` 1 284, `scenes/hunt.ts` 1 217.

## Bewertung: 32 von 40, Vorschlag

| Kriterium | Punkte | Grund |
|---|--:|---|
| Spielgefühl | 8 | Viel los und gutes Feedback: Combos, Ereignisse wie Massenflug und Federsturm, ein Mini-Boss mit Lebensleiste, die Wertung kommt von selbst. Abzug: Meldungen stapeln sich unten rechts, und der Nebel macht das Bild milchig. |
| Präsentation | 8 | Gezeichnete Szene mit Mühle, Vogelscheuche, Karren und sichtbarer Flinte, Menüs und Wertung im selben Stil. Abzug: kleine Vögel, gestapelte Meldungen, milchiger Nebel. |
| Codequalität | 7 | Typprüfung, Lint, Formatvorgabe und Build ohne Befund, kein `any`, 133 Tests, die echtes Verhalten prüfen. Abzug: zehn Dateien über 500 Zeilen, darunter `styles.css` mit 3 114 und `hunt.ts` mit 1 217, und nur die Hälfte der Spiellogik ist getestet. |
| Umfang | 9 | Sechs Modi, drei Schauplätze, Mini-Bosse, viele Ereignisse und Zielarten, Erfolge, Fortschritt, Bestenliste, Statistik, Deutsch und Englisch. |

Gespielt hat ein Skript. Die Bewertung ist ein Vorschlag nach demselben Verfahren wie bei den übrigen Läufen; der Betreiber hat sie noch nicht bestätigt.

## Zu den Protokolldateien

- **`kapitsa.log`:** das Protokoll von Kapitsa, unverändert bis auf den Benutzerordner, der `$HOME` heißt.
- **`requests.jsonl`:** eine Zeile je Antwort im Format von llm-meter, dazu `thread` (main, subagent, compaction, none) und `time` (session oder estimated). Erzeugt mit `scripts/kapitsa_timeline.py`.

Die Sitzung von Claude Code enthält den ganzen Gesprächstext und liegt deshalb nicht im Repo.
