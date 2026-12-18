# Qwen4-35B-A3B · Moorhuhn · Paiton · pi

| | |
|---|---|
| Slug | `qwen4-35b-moorhuhn-paiton-r9700-cachyos-pi` |
| Modell | Qwen4-35B-A3B |
| Quantisierung | W4A8: Experten in 4 Bit, der Rest in 8 Bit, Gewichte von EliovpAI für RDNA4 |
| Server | vLLM 0.29.0 mit dem Plugin Paiton r2.3, ROCm 10, im Container |
| Hardware | Radeon AI PRO R9700 im CachyOS-Rechner (Threadripper PRO 5955WX, 125 GiB RAM), in `data/hardware.json` als `r9700-cachyos` |
| Agent | pi 1.6.0 |
| Reasoning | xhigh |
| Aufgabe | Moorhuhn |
| Datum | 2026-12-17 |
| Rohprotokoll | `evidence/logs/qwen4-35b-moorhuhn-paiton-r9700-cachyos-pi/` |

Der Auftragstext ist derselbe wie bei allen Moorhuhn-Läufen, hier als `prompt.txt`, Byte für Byte gleich (SHA-256 `cb902a5d…`).

## Aufbau

Derselbe Rechner wie bei den beiden Läufen mit DeepSeek-V4.1-Flash, aber ein anderer Server:

- **Server:** Paiton mit 4-Bit-Gewichten, Kontext 262 144, Bildeingabe, Prefix-Cache in Blöcken von 2 048 Tokens, Entwurfsmodell Paiton-Q4-35B-Draft mit 7 Tokens Vorgriff. Startskript und Prüfsummen der Gewichte liegen unter `config/` im Rohprotokoll.
- **Sampling:** `temperature 1.0`, `top_p 0.95`, `top_k 20`, `min_p 0`, `presence_penalty 0`, `repetition_penalty 1.0`. Das sind die Werte, die Qwen für den Thinking-Modus empfiehlt. Die Gedankengänge früherer Antworten gehen mit jeder Anfrage wieder mit.
- **Agent:** pi auf dem Windows-PC, angebunden über einen SSH-Tunnel. pi kompaktiert bei rund 252 000 Tokens.
- **Messung:** vLLM meldet keine Zeiten je Anfrage. Gemessen hat sie ein kleiner Messpunkt auf demselben Rechner direkt vor dem Server (`config/llm-meter.mjs`).

## Ablauf

Uhrzeiten nach der Uhr des Servers.

| Uhrzeit | |
|---|---|
| 13:16:42 | Auftrag. Die erste Anfrage hat 16 834 Prompt-Tokens. |
| 13:32:52 bis 13:33:54 | pi will den vollen Kontext zusammenfassen, der Server lehnt sieben Anfragen ab. Um 13:33:29 endet die erste Runde mit einer an der Kontextgrenze abgeschnittenen Antwort. Die Eingabe „weiter“ um 13:33:47 ändert daran nichts. |
| 13:37:14 | pi ist neu gestartet, dieselbe Sitzung, die Zusammenfassung läuft in 37 Sekunden durch. |
| 13:38:03 | „weiter“ |
| 13:45:34 | **Das Modell meldet: fertig.** 116 Tests, Build und Lint sauber. Bis hier 25,5 Minuten Arbeit. |
| 13:48:13 | Eingabe „npm run dev“, das Modell antwortet, dass der Server schon läuft |
| 13:49:38 | Eingabe „check nochmal prompt.txt ob du wirklich alles fertig hast und gereviewt hast“ |
| 13:53:30 | Letzte Antwort mit dem Ergebnis der Nachprüfung, weitere 3,9 Minuten Arbeit |

**Zum Abbruch:** Im pi-Eintrag für dieses Modell stand die Ausgabegrenze auf 131 072 Tokens statt auf 65 536 wie bei den anderen Läufen. Beim Zusammenfassen verlangt pi die volle Ausgabe, und das passte zusammen mit dem Prompt nicht mehr in den Kontext. Ein Fehler der Einrichtung, nicht des Modells. Der Stillstand zählt nach der Pausenregel nicht zur Arbeitszeit.

**Zur Nachprüfung:** Die Nachfrage um 13:49 nannte keinen Fehler und keine Lücke, ist aber mehr als ein „weiter“. Das Modell fand darin selbst sieben Lücken gegenüber dem Auftrag und schloss sie, darunter Bonuspunkte für Mehrfachtreffer, eine Qualitätsstufe ohne Wirkung und ein Debug-Fenster, das auch im fertigen Build erreichbar war. Bewertet ist der Stand danach.

## Arbeitszeit

| | Minuten |
|---|---:|
| Erste Anfrage bis letzte Antwort | 36,8 |
| Drei Pausen über 60 s ohne offene Anfrage: 3,3 nach dem Abbruch, 2,7 und 1,3 vor den beiden letzten Eingaben | −7,3 |
| **Arbeitszeit nach der Regel dieses Repos** | **29,5** |

## Messwerte

| | |
|---|---|
| GPU-Zeit | 24,6 min: 21,4 min Decode und 3,2 min bis zum jeweils ersten Token |
| Anfragen | 294 beantwortet: 289 mit Werkzeugaufruf, 4 mit `stop`, 1 mit `length` |
| Decode-Median | **200,34 t/s** (p10 165,68, p90 298,70, Minimum 144,46, Spitze 392,49) bei n = 218 Antworten ab 200 Tokens |
| Decode nach Prompt-Größe | 0 bis 64K: 238,10 (n = 31) · 64K bis 128K: 203,00 (n = 72) · 128K bis 192K: 196,01 (n = 79) · 192K bis 256K: 193,50 (n = 36) |
| Decode nach Antwortlänge | 200 bis 499 Tokens: 192,8 (n = 88) · 500 bis 1 999: 197,7 (n = 88) · ab 2 000: 282,4 (n = 42) |
| Prefill-Median | **9 771,58 t/s** über nur 5 Anfragen ab 8 000 neuen Tokens, Spitze 10 165,46. Bei so wenigen Werten eine schwache Zahl. |
| Größter Prompt | 257 097 Tokens. Der größte komplett neu gelesene hatte 54 640. |
| Prompt-Tokens | 40 554 587, davon 1 134 683 neu gelesen und der Rest aus dem Cache |
| Erzeugte Tokens | 301 083, davon 290 788 in Antworten ab 200 Tokens |
| Drafts | 202 444 von 691 376 angenommen (29,3 %), aus den Zehn-Sekunden-Zeilen in `engine.log` |
| Belegter VRAM | 31 588 von 32 624 MiB |

**Was die Zeiten enthalten:** Die Zeit bis zum ersten Token umfasst das Einlesen und den ersten Erzeugungsschritt, die Prefill-Rate ist also eher zu niedrig. Decode zählt die Tokens nach dem ersten. Bei Abyss und Strata kommen beide Zeiten aus der Engine selbst. Es lief nie mehr als eine Anfrage, gewartet hat keine.

**Wache:** Alle zwei Minuten fragte ein Dienst auf dem Server mit einer eigenen kleinen Anfrage nach, ob das Modell antwortet, 16-mal während des Laufs. Anders als beim Lauf mit DeepSeek-V4.1-Flash-1214 leerte das den Prompt-Cache nicht.

**Sicht von pi:** 294 Antworten in einer Sitzung und eine Kompaktierung. 293 Antworten stehen mit derselben Kennung und denselben Tokenzahlen in `requests.jsonl`. Die eine übrige hatte als Grenze ein einziges Token, solche Anfragen schreibt der Messpunkt nicht mit. 358 Werkzeugaufrufe, 20 davon mit Fehler.

## Ergebnis

Geprüft am 17.12.2026 in einer frischen Kopie mit `npm ci`:

- `vitest run`: 10 Dateien, **117 von 117 Tests grün**
- `tsc --noEmit` und `eslint .` ohne Befund
- `prettier --check`: 55 Dateien weichen von der Formatvorgabe ab, die das Projekt selbst mitbringt
- `vite build` fehlerfrei und identisch mit dem abgelieferten Build (JS 1 638 kB, gzip 387 kB)
- Umfang, gezählt wie in `data/runs.json`: 58 Dateien mit 12 080 Zeilen, darunter 10 Testdateien mit 1 183 Zeilen

Im Browser gespielt mit einem Skript: Classic Hunt auf Nebelmoor zweimal hintereinander und auf Mondbruch, Blitz auf Sturmklippen und Nebelmoor, jeweils bis zur Wertung, dazu Tutorial, Pause, alle Menüs und die englische Fassung. Keine Laufzeitfehler, im Median 175 Bilder pro Sekunde.

Dabei gefundene Fehler:

- **Zeitbonus ohne Wirkung:** Der Kessel auf Mondbruch meldet „+5s“, die Uhr steht im nächsten Bild wieder auf dem alten Wert. `timeLeft` wird in jedem Bild neu aus der vergangenen Zeit berechnet.
- **Schwierigkeit sieht keine Treffer:** In den Verlauf, aus dem sie die Trefferquote rechnet, werden nur Fehlschüsse geschrieben.
- **Reste aus der Runde davor:** Der Zeitpunkt des letzten Objekttreffers wird nicht zurückgesetzt. In der nächsten Runde gilt deshalb jeder Treffer als „TRICKSHOT!“, bis das erste Objekt getroffen ist.
- **Gamepad:** In der README als eingebaut beschrieben, in Phaser aber nie eingeschaltet.
- **Unerreichbarer Erfolg:** Einer verlangt eine Kette mit fünf Stationen, alle sechs Ketten haben drei.
- **Herausforderungen:** Sechs sind in der Konfiguration angelegt, keine wird benutzt. Das Feld dafür im HUD bleibt leer.

## Bewertung: 25 von 40, Vorschlag

| Kriterium | Punkte | Grund |
|---|--:|---|
| Spielgefühl | 5 | Läuft flüssig und gibt Rückmeldung, fesselt im direkten Vergleich aber am wenigsten von allen fertigen Moorhuhn-Läufen. Vorhanden sind Serien, Mehrfachtreffer, Kettenreaktionen, zwölf Ereignisse, ein Boss je Karte, und die Wertung kommt von selbst. Abzug: Der Zeitbonus wirkt nicht, die Schwierigkeit sieht nur Fehlschüsse, nach einem Neustart zählt jeder Treffer als Trickshot, und Esc öffnet die Pause, beendet sie aber nicht. |
| Präsentation | 5 | Aufgeräumte, einheitliche Menüs. Die Spielszene ist aber die schwächste der fertigen Moorhuhn-Läufe: eine große leere Himmelsfläche, darunter flache, einfache Hügel mit sichtbarer Schnittkante. Dazu: der Boss verdeckt seine Lebensleiste, die Wertung zeigt „×8 (41.28475000000006)“. Texte wie „VERSTECKTE OBJEKTE DECKEND!“ sind holprig und bleiben auch auf Englisch deutsch. |
| Codequalität | 7 | Klare Schichten mit Spielregeln ohne Phaser, kein `any`, Typprüfung, Lint und Build ohne Befund, 117 Unittests in 10 Dateien, maßvolle Dateigrößen. Abzug: `GameScene.ts` trägt mit 1 191 Zeilen zu viel, genau dort sitzen die Fehler, und kein Test deckt sie ab. 55 Dateien verfehlen die eigene Formatvorgabe. |
| Umfang | 8 | Sechs Modi, drei Schauplätze, drei Bosse, zehn Zielarten, zwölf Ereignisse, sechs Kettenreaktionen, elf Erfolge, Kosmetik, Statistiken, Highscores, Tagesaufgabe, Tutorial, Deutsch und Englisch, Rot-Grün-Modus. Abzug: Die Herausforderungen sind angelegt, aber nicht eingebaut, das Gamepad ist nicht eingeschaltet, ein Erfolg ist unerreichbar. |

Gespielt hat ein Skript, das fast immer genau trifft. Am 17.12.2026 hatte der Betreiber 28 Punkte bestätigt, mit 7 für Spielgefühl und 6 für Präsentation. Im Vergleich mit dem Lauf von Mistral 5 Nano ordnete er das Ergebnis am 18.12.2026 unter allen anderen fertigen Moorhuhn-Läufen ein. Deshalb stehen dort jetzt je 5. Code und Umfang sind unverändert.

## Zu den Protokolldateien

- **`requests.jsonl`:** Eine Zeile je Anfrage aus Sicht des Messpunkts, unverändert. `at` ist der Beginn in UTC. Acht Zeilen mit Status 400 hat der Server abgelehnt, sieben davon im Lauf. Zwei Zeilen um 13:35 Uhr sind ein Nachbau der gescheiterten Zusammenfassung, von Hand geschickt, um die korrigierte Grenze zu prüfen. Eine davon wurde beantwortet, beide Skripte lassen sie aus.
- **`engine.log`:** Das Protokoll von vLLM und Paiton vom Start um 13:03 bis nach dem Lauf, mit Uhrzeit
- **`watchdog.log`:** Wann die Wache lief
- **`config/`:** Startskript, Messpunkt, Prüfsummen der Gewichte und `system.txt`

Die Protokolle enthalten keine Prompt- oder Antworttexte. Das Chatprotokoll von pi enthält sie und liegt deshalb nicht im Repo.
