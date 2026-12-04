# DeepSeek-V4.1-Flash-1017 · Moorhuhn · Abyss · pi

| | |
|---|---|
| Slug | `deepseek-v41-flash-moorhuhn-abyss-r9700-cachyos-pi` |
| Modell | DeepSeek-V4.1-Flash-1017 |
| Quantisierung | IQ2_XXS, Variante 132G (LDLQ), GGUF von zephel01 |
| Server | Abyss 1.3.244 mit der Engine Strata (HIP) |
| Hardware | Radeon AI PRO R9700 im CachyOS-Rechner (Threadripper PRO 5955WX, 125 GiB RAM), in `data/hardware.json` als `r9700-cachyos`. Das ist nicht der Desktop-PC aus dem Eintrag `r9700`. |
| Agent | pi 1.6.0 |
| Reasoning | xhigh |
| Aufgabe | Moorhuhn |
| Datum | 2026-12-03 |
| Rohprotokoll | `evidence/logs/deepseek-v41-flash-moorhuhn-abyss-r9700-cachyos-pi/` |

Der Auftragstext ist derselbe wie bei allen Moorhuhn-Läufen: `evidence/prompts/qwen38-flashnext-moorhuhn-evox2.txt`, hier im Ordner als `prompt.txt`, Byte für Byte gleich (SHA-256 `cb902a5d…`). Er ging ohne vorangestellte Zeile in den Chat.

## Aufbau

- **Server:** Abyss 1.3.244 (`server.py --engine strata`) unter CachyOS, Kernel 7.3.5-2-cachyos. Die R9700 hängt an PCIe 4.0 x16. Die Experten liegen in drei Stufen: ein Cache im VRAM, eine RAM-Stufe von 92 GB (`STRATA_GLM_RAM_GB=92`), der Rest kommt von der NVMe.
- **Kontext und Slots:** Kontext 262 144, ein Slot. Abyss meldet ein Denkbudget von 32 768 Tokens und höchstens 32 768 Tokens je Antwort. Keine Antwort stieß an diese Grenze.
- **Sampling:** In der Abyss-Config `temperature 1.0` und `top_p 0.95`. pi schickte dieselben Werte, dazu `top_k 0` und `min_p 0` aus seiner `models.json`.
- **Vision:** `strata-vision` (Build b12950) auf der CPU mit 24 Threads, mmproj in BF16.
- **Agent:** pi 1.6.0 auf dem Windows-Desktop. Die Verbindung lief über einen SSH-Tunnel von `127.0.0.1:18080` zu `cachyos-ai:8080`, aufgebaut von `pi-ki.js`. Geladene Erweiterungen: pi-telegram, pi-agent-browser-native, pi-image-tools und server-model-autodetect. pi kompaktiert bei rund 252 000 Tokens (`reserveTokens` 10 144).
- **Mitschrift:** `abyss-capture.service`, ein systemd-User-Dienst auf dem Server. Er übernimmt Server- und Engine-Protokoll mit Zeitstempel, schreibt `/v1/status` bei jeder Änderung mit und trägt jede abgeschlossene Anfrage aus `/metrics` als Zeile in `requests.jsonl` ein. Es gibt keinen Proxy.
- **Einstellungen:** Die vollständigen Werte stehen unter `config/` im Rohprotokoll.

## Ablauf

| Uhrzeit | |
|---|---|
| 15:47 | Abyss gestartet |
| 15:51 | pi gestartet. Zwei Testfragen, noch unter dem Qwen-Eintrag. DeepSeek antwortete bereits, aber das gehört nicht zum Lauf. |
| 15:54 bis 15:59 | Testanfragen beim Einrichten der pi-Konfiguration. In `requests.jsonl` steht davon nur die Anfrage um 15:59:15. |
| 16:06:37 | pi auf `deepseek-v4.1-flash-1017` umgestellt |
| 16:06:47 | Auftrag. Die erste Anfrage hat 20 680 Prompt-Tokens. |
| 16:24:50 | Die Mitschrift startet. Um 16:26:00 wurde sie einmal neu gestartet und setzte im selben Ordner fort. |
| 18:23, 19:34 | pi kompaktiert bei 254 259 und 252 147 Tokens. |
| 20:13:51 | Eine Anfrage scheitert im Server mit HTTP 500: `FileNotFoundError` für eine Bilddatei unter `/tmp/strata-vision-…`. pi verwirft die Antwort und fragt neu an. |
| 20:44, 22:02 | pi kompaktiert bei 253 897 und 252 675 Tokens. |
| 22:45:34 | Letzte Antwort mit der Abschlussmeldung des Agenten |

Außer dem Auftrag gab es keine Eingabe, auch kein „weiter“.

## Messwerte

Die Werte sind aus `requests.jsonl` berechnet, nach den Regeln aus `evidence/README.md`:

- **Decode:** erzeugte Tokens geteilt durch die Decode-Zeit, über Antworten ab 200 Tokens. Das ergibt dieselben Werte wie das Feld `decode_tok_s` der Engine.
- **Prefill:** neu gelesene Tokens (`prompt_tokens − reused`) geteilt durch die Prefill-Zeit.
- **Perzentile:** nach Rangplatz.

| | |
|---|---|
| Arbeitsfenster | **398,8 min**, von 16:06:47 bis 22:45:34. Es gab keine Pause über 60 s ohne offene Anfrage. |
| GPU-Zeit | 369,4 min, die Summe aus 292,1 min Decode und 77,3 min Prefill, wie `parse_logs.py` sie bildet |
| Anfragen | 755 beantwortet, alle mit `stop` |
| Decode-Median | **30,65 t/s** (p10 29,14, p90 32,60, Minimum 27,48, Spitze 38,00) bei n = 478 Antworten ab 200 Tokens |
| Decode nach Prompt-Größe | 0 bis 64K: 31,33 (n = 38) · 64K bis 128K: 31,41 (n = 167) · 128K bis 192K: 30,37 (n = 152) · 192K bis 256K: 29,77 (n = 121) |
| Prefill-Median | 185,99 t/s über alle 755 Anfragen. **909,77 t/s** ab 8 192 neuen Tokens (n = 15), Spitze 1 148,44. |
| Größter Prompt | 252 202 Tokens. Der größte komplett neu gelesene Prompt hatte 169 897 Tokens; das ist der Wert, den `largest_prompt_tokens` in `data/runs.json` wie bei den anderen Läufen meint. |
| Prompt-Tokens | 112 472 201, davon 1 676 368 neu gelesen und der Rest aus dem Cache |
| Erzeugte Tokens | 546 546, davon 511 602 in Antworten ab 200 Tokens |
| Drafts | 44 498 von 60 555 angenommen (73,5 %) |
| Experten-Cache | Trefferquote im Median 73,9 % |
| GPU laut `/v1/status` | höchstens 68 °C, 335 W und 31 950 MiB VRAM |

Dieselben Zahlen leitet `scripts/parse_logs.py` aus `requests.jsonl` ab, und `scripts/verify_runs.py` rechnet sie unabhängig davon nach. Beide beschreiben das Abyss-Format im Kopf der Datei, den Laufbeginn führen sie als `ABYSS_RUN_START` bzw. `ABYSS_LAUFBEGINN`. Die Zahlen stehen in `data/runs.json`; `verify_runs.py` meldet für den Eintrag 0 Abweichungen. Die Testanfrage um 15:59:15 zählt nicht, beide Skripte beginnen mit der Auftragsanfrage um 16:06:47. Nicht von den Skripten geprüft sind die Werte nach Prompt-Größe und die GPU-Werte aus `/v1/status`.

**Sicht von pi:**
- 751 Antworten, alle mit `xhigh`, davon eine mit Fehler (20:13:51), dazu 4 Kompaktierungen.
- 768 Werkzeugaufrufe, davon 27 mit Fehler: agent_browser 364, bash 339, write 52, read 12, edit 1.
- pi kommt auf 750 + 4 = 754 Modellaufrufe, der Server auf 755. Den Unterschied von einer Anfrage konnte ich nicht klären.

## Ergebnis

Selbst geprüft am 03.12.2026 um 23:30 im Arbeitsordner:

- `vitest run`: 8 Dateien, **79 von 79 Tests grün**
- `tsc --noEmit` ohne Fehler, `eslint .` sauber
- `vite build` fehlerfrei (JS 1 713 kB, gzip 407 kB)
- Umfang, gezählt wie in `data/runs.json`: alle `.ts`, `.js`, `.cjs`, `.mjs`, `.css` und `.html` ohne `node_modules/` und `dist/`, Tests und Konfig-Skripte eingeschlossen. Das sind 45 Dateien mit 15 356 Zeilen, darunter 8 Testdateien mit 1 006 Zeilen.

Den Funktionsumfang und die bekannten Einschränkungen beschreibt der Agent in `README.md` und `PROGRESS.md`. Die Qualitätsbewertung ist bestätigt: 33 von 40 Punkten (Spielgefühl 8, Präsentation 9, Codequalität 7, Umfang 9), die Begründungen stehen auf der Modellseite.

## Zu den Protokolldateien

- **`requests.jsonl`:** Eine Zeile je abgeschlossene Anfrage. `time` ist der Beginn der Anfrage. Geprüft: Bei 744 von 755 Anfragen fällt `time + duration_s` auf ±2 s mit der `done`-Zeile in `server.log` zusammen, bei gleicher Tokenzahl. Die erste Zeile (15:59:15) ist eine Testanfrage vor dem Lauf und zählt nicht.
- **`engine.log` und `server.log`:** Die Zeitstempel stammen von der Mitschrift. Alle Zeilen, die zwischen dem Serverstart um 15:47 und dem Start der Mitschrift um 16:24:50 entstanden, tragen die Zeit 16:24:50. Für diesen Abschnitt gelten die Zeiten aus `requests.jsonl`.
- **`status.jsonl`:** `/v1/status` bei jeder Änderung, also GPU-Last, Temperatur, Leistung, VRAM und RAM. Die Datei wächst im Leerlauf weiter. Die Kopie stammt vom 03.12.2026 um 23:29:35.
- **`metrics-at-start.jsonl`:** Stand von `/metrics` beim Start der Mitschrift
- **`requests.jsonl.vor-bereinigung`:** Zwischenstand vom ersten Start der Mitschrift mit 84 Zeilen (16:22:39 bis 16:24:17). Alle 84 Zeilen stehen unverändert auch in `requests.jsonl`.
- **`config/`:** Abyss-Config, Startskript und `system.txt`. Ein API-Schlüssel ist nicht enthalten.

Die Protokolle enthalten keine Prompt- oder Antworttexte, nur Zahlen und Statuszeilen. Alle Dateien außer `status.jsonl` stimmen per SHA-256 mit dem Stand auf dem Server überein.

Das Chatprotokoll von pi liegt nicht im Repo. Es ist 79 MB groß und enthält alle Texte. Es liegt unter `%USERPROFILE%\.pi\agent\sessions\--E--Coding-benchmarks-R9700-Moohrhuhn deepseek v4.1 flash 1017--\2026-12-03T14-51-15-607Z_01a23c63-6116-7504-a26e-893ba95db670.jsonl`.

## Nicht in diesem Ordner

Hier fehlen `node_modules/`, `dist/` und `shots/` (100 Arbeits-Screenshots des Agenten, 51 MB). Das Spiel entstand in `E:\Coding\benchmarks\R9700\Moohrhuhn deepseek v4.1 flash 1017`, dort liegt alles vollständig. Die Screenshots, auf die die README verweist, liegen unter `docs/screenshots/` und sind hier mit dabei.
