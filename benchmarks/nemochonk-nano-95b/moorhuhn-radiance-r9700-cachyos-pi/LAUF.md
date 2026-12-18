# Mistral 5 Nano Preview (NemoChonk) · Moorhuhn · radiance · pi

| | |
|---|---|
| Slug | `nemochonk-nano-95b-moorhuhn-radiance-r9700-cachyos-pi` |
| Modell | Mistral 5 Nano Preview, `mistralai/NemoChonk-Nano-95B-A7B-Preview`, 95,2 Mrd. Parameter, davon 6,7 Mrd. aktiv |
| Quantisierung | Experten in MXFP4, Byte für Byte aus Mistrals Veröffentlichung, Trunk und LM-Head in 8 Bit (IQ8R) |
| Server | radiance, Pull Request 1394, Commit `bbf93b2`, ROCm 10.2 |
| Hardware | Radeon AI PRO R9700 im CachyOS-Rechner (Threadripper PRO 5955WX, 125 GiB RAM), in `data/hardware.json` als `r9700-cachyos` |
| Agent | pi 1.6.0 |
| Reasoning | max |
| Aufgabe | Moorhuhn |
| Datum | 2026-12-18 |
| Rohprotokoll | `evidence/logs/nemochonk-nano-95b-moorhuhn-radiance-r9700-cachyos-pi/` |

Der Auftragstext ist derselbe wie bei allen Moorhuhn-Läufen, hier als `prompt.txt`, Byte für Byte gleich (SHA-256 `cb902a5d…`).

## Aufbau

Derselbe Rechner wie bei den Läufen mit DeepSeek-V4.1-Flash und Qwen4-35B-A3B, aber ein anderer Server:

- **Server:** radiance mit einem Container von 59,5 GB. Er passt nicht in die 32 GB der Karte, ein Teil der Experten liegt deshalb im Arbeitsspeicher (Pool von 48 GiB). Kontext 262 144, Bildeingabe, Entwürfe aus dem MTP-Kopf des Modells mit 2 Tokens Vorgriff. Konfiguration und Startskript liegen unter `config/` im Rohprotokoll.
- **Sampling:** `temperature 1.0`, `top_p 1.0`, `min_p 0.005`, die Empfehlung aus Mistrals Modellkarte. Eigene Werte fürs Programmieren nennt sie nicht. Die Gedankengänge früherer Antworten gehen mit jeder Anfrage wieder mit.
- **Agent:** pi auf dem Windows-PC, angebunden über einen SSH-Tunnel. pi kompaktiert bei rund 252 000 Tokens.
- **Messung:** derselbe Messpunkt direkt vor dem Server wie beim Lauf mit Qwen4-35B-A3B (`config/llm-meter.mjs`).

## Ablauf

Uhrzeiten nach der Uhr des Servers.

| Uhrzeit | |
|---|---|
| 12:11:50 | Auftrag |
| 13:10:12 bis 13:12:32 | pi fasst den vollen Kontext zusammen, 128 554 Tokens werden dafür neu gelesen |
| 13:21:40 | **Das Modell meldet: fertig.** 16 Tests, Build und Lint sauber |

Eine einzige Eingabe, kein „weiter“, keine Nachfrage, keine Pause über 60 Sekunden.

## Messwerte

| | |
|---|---|
| Arbeitszeit nach der Regel dieses Repos | **69,8 min**, ohne Abzug |
| GPU-Zeit | 67,2 min: 40,8 min Decode und 26,4 min bis zum jeweils ersten Token |
| Anfragen | 274 beantwortet: 272 mit Werkzeugaufruf, 2 mit `stop` |
| Decode-Median | **64,73 t/s** (p10 53,21, p90 86,65, Minimum 47,55, Spitze 100,76) bei n = 127 Antworten ab 200 Tokens |
| Decode nach Prompt-Größe | 0 bis 64K: 82,23 (n = 22) · 64K bis 128K: 66,90 (n = 46) · 128K bis 192K: 60,17 (n = 29) · 192K bis 256K: 57,25 (n = 30) |
| Decode nach Antwortlänge | 200 bis 499 Tokens: 63,4 (n = 59) · 500 bis 1 999: 65,4 (n = 46) · ab 2 000: 79,8 (n = 22) |
| Prefill-Median | **1 877,88 t/s** über 9 Anfragen ab 8 000 neuen Tokens, Spitze 2 182,71 |
| Größter Prompt | 251 995 Tokens. Der größte komplett neu gelesene hatte 128 554. |
| Prompt-Tokens | 38 507 215, davon 768 719 neu gelesen und der Rest aus dem Cache |
| Erzeugte Tokens | 178 087, davon 166 189 in Antworten ab 200 Tokens |
| Drafts | 105 711 von 174 788 angenommen (60,5 %). Die Zähler laufen seit dem Start des Dienstes um 11:32:56 und enthalten auch 21 Anfragen aus der Zeit vor dem Lauf mit 15 313 erzeugten Tokens. |
| Belegter VRAM | 32 069 von 32 624 MiB |

**Gegenprobe:** radiance schreibt für jede Antwort eine eigene Zeile mit gerundeten Raten (`engine.log`). Alle 274 Anfragen stehen dort mit denselben Tokenzahlen. Die Mediane der Engine liegen bei 63,0 t/s Decode und 1 921 t/s Prefill. Veröffentlicht sind die Werte des Messpunkts, damit die Zahlen nach derselben Regel entstehen wie beim Lauf mit Qwen4-35B-A3B.

**Wache:** Alle zwei Minuten fragte ein Dienst auf dem Server mit einer eigenen kleinen Anfrage nach, ob das Modell antwortet, 34-mal während des Laufs. Diese Anfragen haben als Grenze ein einziges Token, der Messpunkt schreibt sie nicht mit.

**Sicht von pi:** 273 Antworten in einer Sitzung und eine Kompaktierung. Alle 273 stehen mit derselben Kennung und denselben Tokenzahlen in `requests.jsonl`, die 274. Zeile ist die Kompaktierung. 323 Werkzeugaufrufe, 22 davon mit Fehler.

## Ergebnis

Geprüft am 18.12.2026 in einer frischen Kopie mit `npm ci`:

- `vitest run`: 4 Dateien, **16 von 16 Tests grün**
- `tsc --noEmit` und `eslint .` ohne Befund
- `prettier --check`: 31 Dateien weichen von der Formatvorgabe ab, die das Projekt selbst mitbringt
- `vite build` fehlerfrei und identisch mit dem abgelieferten Build (JS 1 596 kB, gzip 376 kB)
- Umfang, gezählt wie in `data/runs.json`: 32 Dateien mit 3 524 Zeilen, darunter 4 Testdateien mit 181 Zeilen. Das sind die wenigsten Zeilen aller gewerteten Moorhuhn-Läufe, aber viele davon sind sehr lang. Mit Prettier einheitlich umbrochen (100 Zeichen) werden daraus 7 787 Zeilen, beim Lauf mit Qwen4-35B-A3B bleiben es dabei rund 12 200.

Im Browser gespielt mit einem Skript und echten Mausklicks: Classic Hunt auf Nebelmoor und Mondbruch, Blitz und Precision auf Sturmklippen, jeweils bis zur Wertung, dazu Tutorial, Pause, alle Menüs und die englische Startseite. Keine Laufzeitfehler, im Median 175 Bilder pro Sekunde. Die Tages-Challenge liefert bei zwei Starts dieselbe Folge von Vögeln.

Dabei gefundene Fehler:

- **Vögel springen statt zu fliegen:** `GameScene.ts` gibt die Zeit in Millisekunden an `sampleFlightPath`, die Formeln für Wellen, Spiralen und Formationen rechnen in Sekunden. Gemessen von Bild zu Bild im Median: Schnellfeder 68 Pixel, Korkenzieher 104, Schwarmvögel 63, ruhig fliegende Arten 1 bis 3. Das Skript klickte auf die aktuelle Position und traf Korkenzieher 4-mal bei 33 Versuchen und Schwarmvögel 40-mal bei 176. Der Test für die Flugbahnen ruft die Funktion mit der Zeit 1 auf und merkt deshalb nichts.
- **Fehlschuss versetzt alle Vögel:** Jeder Schuss daneben verschiebt alle Vögel im nächsten Bild um gut 120 Pixel, danach gleiten sie zurück.
- **Drei Bosse, eine Bewegung:** `spawn()` überschreibt die Flugbahn jedes Bosses. Alle drei zittern in der Bildmitte auf der Stelle, die Illusionen des Nachtflüsterers gibt es nicht.
- **Leeres Feld:** Solange das Boss-Ereignis läuft, erscheinen keine Vögel, auch wenn der Boss schon besiegt ist.
- **Uhr:** Sie zeigt „01:60“ und „00:60“.
- **Tutorial ohne Anleitung:** Es läuft eine Übungsrunde, die drei Hinweistexte sind angelegt, werden aber nie angezeigt.
- **Erfolge und Statistik:** Der Erfolg „Goldener Sturm“ ist unerreichbar, die Herausforderung dazu bleibt bei 0, und die versteckten Objekte in der Statistik werden nie gezählt.
- **Esc:** öffnet die Pause, beendet sie aber nicht.

## Bewertung: 27 von 40, Vorschlag

| Kriterium | Punkte | Grund |
|---|--:|---|
| Spielgefühl | 8 | Auf dem Feld ist durchgehend viel los: Combos, Kettenreaktionen und angekündigte Ereignisse geben gutes Feedback, und die Wertung erscheint von selbst. Abzug: Drei der zehn Vogelarten springen von Bild zu Bild um 60 bis 100 Pixel und sind schwer zu treffen, ein Fehlschuss versetzt alle Vögel, die Bosse zittern auf der Stelle, und nach einem schnellen Sieg bleibt das Feld leer. |
| Präsentation | 8 | Stimmungsvolle, gestaffelte Kulisse mit Wasser, Bäumen und Hügeln, dazu Startbildschirm, Menüs, Anzeigen und Wertung aus einem Guss. Abzug: Laterne, Eimer und Baumhöhle schweben frei in der Landschaft, alle drei Karten benutzen fast dieselben Objekte, der goldene Vogel ist nur ein einfarbiger Fleck. Die Uhr zeigt „01:60“, und auf dem Startbildschirm steht „Rettet den Moor“. |
| Codequalität | 5 | Klare Trennung von Regeln und Darstellung, kein `any`, Typprüfung, Lint und Build ohne Befund. Abzug: nur 16 Unittests, bei den übrigen Moorhuhn-Läufen mit Tests sind es 45 bis 169. Der schwerste Fehler liegt genau an einer Stelle, die ein Test zu prüfen scheint. Der Code ist stark zusammengedrängt und schwer zu lesen: Über 120 Zeilen sind länger als 200 Zeichen, und 31 von 32 Dateien verfehlen die eigene Formatvorgabe. |
| Umfang | 6 | Dem Namen nach fast alles da: sechs Modi, drei Schauplätze, drei Bosse, zehn Zielarten, 13 Ereignisse, zwölf Kettenreaktionen, acht Erfolge, Tages-Challenge, Deutsch und Englisch. Abzug: Vieles bleibt an der Oberfläche. Das Tutorial erklärt nichts, die Bosse unterscheiden sich nur im Aussehen, jede Karte spielt immer dieselben fünf Ereignisse zur selben Zeit ab, das Froschkonzert ist nur eine Überschrift, ein Erfolg ist unerreichbar. Gamepad fehlt, war im Auftrag aber optional. |

Die Bewertung ist ein Vorschlag nach demselben Verfahren wie bei den Läufen mit DeepSeek-V4.1-Flash und Qwen4-35B-A3B; der Betreiber hat sie noch nicht bestätigt. Die Fehler hat ein Skript beim Spielen gefunden. Sein erster Vorschlag lag bei 5 für Spielgefühl und 6 für Präsentation. Der Betreiber sieht das Spiel in beidem deutlich vor dem von Qwen4-35B-A3B, deshalb stehen dort jetzt je 8.

## Zu den Protokolldateien

- **`requests.jsonl`:** Eine Zeile je Anfrage aus Sicht des Messpunkts, unverändert. `at` ist der Beginn in UTC. Aus dem fortlaufenden Protokoll des Messpunkts sind genau die 274 Zeilen dieses Laufs übernommen.
- **`engine.log`:** Das Protokoll von radiance vom Start des Dienstes um 11:32 bis nach dem Lauf, mit Uhrzeit
- **`counters.log`:** Seit 12:36 einmal pro Minute die Zähler für Tokens und Entwürfe, dazu VRAM, Leistung und Temperatur der Karte
- **`watchdog.log`:** Wann die Wache anfragte
- **`config/`:** Konfiguration, Startskript, Messpunkt und `system.txt`

Der Benutzerordner ist in den Dateien durch `$HOME` ersetzt. Die Protokolle enthalten keine Prompt- oder Antworttexte. Das Chatprotokoll von pi enthält sie und liegt deshalb nicht im Repo.
