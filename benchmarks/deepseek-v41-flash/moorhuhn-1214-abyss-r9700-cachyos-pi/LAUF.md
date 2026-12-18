# DeepSeek-V4.1-Flash-1214 · Moorhuhn · Abyss · pi

| | |
|---|---|
| Slug | `deepseek-v41-flash-1214-moorhuhn-abyss-r9700-cachyos-pi` |
| Modell | DeepSeek-V4.1-Flash-1214 |
| Quantisierung | IQ2_XXS, Variante 132G (LDLQ), GGUF von zephel01 |
| Server | Abyss 1.3.268 mit der Engine Strata (HIP) |
| Hardware | Radeon AI PRO R9700 im CachyOS-Rechner (Threadripper PRO 5955WX, 125 GiB RAM), in `data/hardware.json` als `r9700-cachyos` |
| Agent | pi 1.6.0 |
| Reasoning | xhigh |
| Aufgabe | Moorhuhn |
| Datum | 2026-12-16 |
| Rohprotokoll | `evidence/logs/deepseek-v41-flash-1214-moorhuhn-abyss-r9700-cachyos-pi/` |

Der Auftragstext ist derselbe wie bei allen Moorhuhn-Läufen, hier als `prompt.txt`, Byte für Byte gleich (SHA-256 `cb902a5d…`).

## Aufbau

Derselbe Rechner und dieselbe Quantisierung wie beim Lauf mit der Version 1017 (`../moorhuhn-abyss-r9700-cachyos-pi/LAUF.md`). Anders sind:

- **Server:** Abyss 1.3.268 statt 1.3.244, sonst dieselben Grundwerte: Kontext 262 144, ein Slot, RAM-Stufe 92 GB, `temperature 1.0`, `top_p 0.95`. Alle Werte stehen unter `config/` im Rohprotokoll.
- **Gateway:** Vor Abyss sitzt ein kleiner Messpunkt. Er hält je Anfrage fest, welches Modell geantwortet hat und welches der Client verlangte (`gateway-requests.jsonl`).
- **Wache:** Ein Dienst auf dem Server prüfte alle zwei Minuten mit einer eigenen Anfrage, ob das Modell antwortet.

**Zum Modellnamen:** pi zeigte den ganzen Lauf über `qwen3.8-flash-next-iq3_s` an, weil dieser Eintrag eingestellt war. Geantwortet hat laut Gateway immer `deepseek-v4.1-flash-1214`. Mitgeschickt hat pi aber die Einstellungen des Qwen-Eintrags: `top_k 20`, `min_p 0`, `presence_penalty 0`, `repeat_penalty 1`. Beim Lauf mit 1017 war es `top_k 0`. Beide Läufe sind im Sampling also nicht ganz gleich.

## Ablauf

Uhrzeiten der Anfragen nach der Uhr des Servers.

| Uhrzeit | |
|---|---|
| 13:44:46 | Auftrag. Die erste Anfrage hat 18 161 Prompt-Tokens. |
| 13:52 bis 16:06 | Die Proben der Wache leeren den Prompt-Cache. 24-mal liest das Modell das ganze Gespräch neu ein. |
| 16:10:36 | Die Wache hält eine lange Antwort für einen Hänger und startet den Server neu. Die laufende Anfrage geht verloren. |
| 16:18:38 | Weiter nach einer kurzen Eingabe („weiter“, vertippt) |
| 16:22:17 | Die Wache ist repariert. Sie fragt nicht mehr dazwischen, solange das Modell arbeitet. |
| 16:47 und 18:03 | Zwei Antworten brechen an der Kontextgrenze ab (`length`), pi kompaktiert danach um 16:51 und 18:16. |
| 18:51:15 | Ende der ersten Sitzung, eine Anfrage wird abgebrochen |
| 20:45:21 | Zweite Sitzung, neu gestartet mit „weiter“. Das Modell liest `PROGRESS.md` und den Auftrag und macht dort weiter. |
| 21:49, 22:33, 23:28 | pi kompaktiert bei 252 084, 252 007 und 255 522 Tokens. |
| 23:56:13 | Letzte Antwort mit der Abschlussmeldung des Agenten |

Außer dem Auftrag gab es zwei Eingaben, beide nur zum Weitermachen.

## Arbeitszeit

| | Minuten |
|---|---:|
| Erste Anfrage bis letzte Antwort | 611,4 |
| Pausen über 60 s ohne offene Anfrage: 114,1 zwischen den Sitzungen, 11,9 um den Serverneustart | −126,0 |
| Arbeitsfenster nach der Regel dieses Repos | 485,5 |
| Abzug für die fehlerhafte Wache | −35,0 |
| **Arbeitszeit** | **450,5** |

Den Abzug hat der Betreiber festgelegt. Nachgerechnet kostete das erzwungene Neueinlesen bis zum Serverneustart **35,7 Minuten**: je betroffene Anfrage die Prefill-Zeit, abzüglich des Anteils, der wirklich neu war. Zwei weitere Neueinlesungen um 16:18 und 16:23 mit zusammen 9,0 Minuten sind nicht abgezogen.

## Messwerte

| | |
|---|---|
| GPU-Zeit | 465,3 min: 363,2 min Decode und 102,1 min Prefill |
| Anfragen | 438, davon 435 mit `stop`, 2 mit `length`, 1 abgebrochen. 132 Proben der Wache zählen nicht. |
| Decode-Median | **31,14 t/s** (p10 29,37, p90 33,66, Minimum 25,38, Spitze 39,99) bei n = 368 Antworten ab 200 Tokens |
| Decode nach Prompt-Größe | 0 bis 64K: 31,73 (n = 39) · 64K bis 128K: 31,15 (n = 123) · 128K bis 192K: 31,22 (n = 112) · 192K bis 256K: 30,80 (n = 94) |
| Prefill-Median | **1 056,42 t/s** über 60 Anfragen ab 8 000 neuen Tokens, Spitze 1 448,57. Ohne die 26 erzwungenen Neueinlesungen 888,02 t/s (n = 34). |
| Größter Prompt | 251 671 Tokens. Der größte komplett neu gelesene hatte 224 028. |
| Prompt-Tokens | 63 717 072, davon 5 039 754 neu gelesen und der Rest aus dem Cache |
| Erzeugte Tokens | 682 305, davon 672 856 in Antworten ab 200 Tokens |
| Drafts | 40 329 von 56 802 angenommen (71,0 %) |
| Experten-Cache | Trefferquote im Median 77,6 % |
| GPU laut `/v1/status` | höchstens 68 °C, 346 W und 32 304 MiB VRAM |

Der höhere Prefill-Median gegenüber 1017 (909,77 t/s) heißt nicht, dass 1214 schneller liest: Die erzwungenen Neueinlesungen waren meist sehr große Prompts, und die laufen pro Token schneller.

**Sicht von pi:** 436 Antworten in zwei Sitzungen, davon 4 mit Fehler rund um den Serverneustart und 1 abgebrochen, dazu 5 Kompaktierungen. Das sind 437 Modellaufrufe, die den Server erreichten; der zählt 438. Den Unterschied von einer Anfrage konnte ich nicht klären. Werkzeugaufrufe mit Fehler: 18.

## Ergebnis

Geprüft am 17.12.2026 in einer frischen Kopie mit `npm ci`:

- `vitest run`: 9 Dateien, **45 von 45 Tests grün**
- `tsc --noEmit`, `eslint .` und `prettier --check` ohne Befund
- `vite build` fehlerfrei und identisch mit dem abgelieferten Build (JS 1 539 kB, gzip 421 kB)
- Umfang, gezählt wie in `data/runs.json`: 46 Dateien mit 21 059 Zeilen, darunter 9 Testdateien mit 704 Zeilen

Im Browser gespielt mit einem Skript: Blitz, Classic Hunt und Featherstorm bis zur Wertung, zwei Mini-Bosse, Tutorial, Pause, Lautstärkeregler, Sprachwechsel und Speicherstand. Keine Laufzeitfehler.

## Bewertung: 32 von 40, bestätigt

| Kriterium | Punkte | Grund |
|---|--:|---|
| Spielgefühl | 8 | Abwechslungsreich und flüssig: sichtbare Flinte, Kettenreaktionen, zwölf Ereignisse, drei Bosse mit Phasen, und die Wertung kommt von selbst. Abzug: Jeder Fehlschuss kostet Zeit, eine Blitz-Runde mit acht Fehlschüssen war nach 43 statt 60 Sekunden vorbei. Und der Fortschritt ist zu schnell, eine einzige gute Runde hob das Profil von Level 1 auf 12. |
| Präsentation | 9 | Zusammen mit DeepSeek-V4.1-Flash-1017 die aufwendigste Spielszene aller Moorhuhn-Läufe, dazu sehr einheitliche Menüs mit Vorschaubildern der Schauplätze. Abzug: Nach einem Treffer liegen Punktetexte übereinander und sind kaum lesbar, das Banner des Bosses verdeckt seine eigene Lebensleiste, und als Icons dienen durchweg Emoji. Das Tutorial beginnt mit „Schritt 0 von 5“. |
| Codequalität | 6 | Saubere Aufteilung in config, core, game und ui, kein `any`, Typprüfung, Lint, Formatprüfung und Build ohne Befund. Abzug: nur 45 Unittests, und vier Dateien sind viel zu groß: `styles.css` mit 3 487 Zeilen, `GameScene.ts` mit 2 761, `artCore.ts` mit 2 342, `gameUI.ts` mit 2 085. |
| Umfang | 9 | Sieben Modi, vier Schauplätze, drei Bosse, 15 Zielarten, zwölf Ereignisse, acht Kettenreaktionen, 13 Erfolge, Kosmetik, Statistiken, Highscores, Tages-Challenge, Tutorial, Deutsch und Englisch, Rot-Grün-Modus, frei belegbare Tasten. Gamepad fehlt, war im Auftrag aber optional. |

Gespielt hat ein Skript, das immer genau trifft. Wie es sich mit der Maus in der Hand anfühlt, ist damit nicht beurteilt. Der Betreiber hat die Bewertung am 17.12.2026 bestätigt. Am 18.12.2026 hob er die Präsentation nach einem direkten Vergleich aller Moorhuhn-Läufe von 8 auf 9.

## Zu den Protokolldateien

- **`requests.jsonl`:** Eine Zeile je Anfrage, `time` ist ihr Beginn. Die Zeilen des Laufs sind unverändert aus der fortlaufenden Mitschrift des Servers übernommen, die Proben der Wache eingeschlossen.
- **`gateway-requests.jsonl`:** Dieselben Anfragen aus Sicht des Gateways, mit beantwortendem und verlangtem Modell. `at` ist das Ende der Anfrage in UTC. Eine abgebrochene Verbindung erscheint dort als zwei Zeilen.
- **`watchdog.log`:** Das Protokoll der Wache während des Laufs
- **`engine.log` und `server.log`:** Ohne Uhrzeiten, weil die Mitschrift noch den Dateien der Version 1017 folgte. Sie enthalten auch Starts vor dem Lauf.
- **`status.jsonl`:** `/v1/status` bei jeder Änderung, von 13:44 bis Mitternacht
- **`config/`:** Abyss-Config, Startskript und `system.txt`, erfasst am 17.12.2026 vom noch laufenden Server

Die Protokolle enthalten keine Prompt- oder Antworttexte. Die Chatprotokolle von pi enthalten sie und liegen deshalb nicht im Repo.
