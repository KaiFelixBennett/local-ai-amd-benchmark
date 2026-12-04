# Qwen3.8-Flash-Next · Moorhuhn · Strata · R9700 · pi

| | |
|---|---|
| Slug | `qwen38-flashnext-moorhuhn-strata-r9700-pi` |
| Modell | Qwen3.8-Flash-Next |
| Quantisierung | GSQ-RCO-IQ3_S |
| Server | Strata 0.1.57 (HIP) |
| Hardware | r9700 |
| Aufgabe | Moorhuhn |
| Datum | 2026-11-05 |
| Rohprotokoll | `evidence/logs/qwen38-flashnext-moorhuhn-strata-r9700-pi.log` |

Der Auftragstext ist derselbe wie bei den Läufen mit llama.cpp, Halogen und Strata auf der RTX 5080: `evidence/prompts/qwen38-flashnext-moorhuhn-evox2.txt`. Hier im Ordner steht er als `prompt.md`, mit der Zeile, die im Chat davor stand, wörtlich: „WICHTIG - du darfst nur im aktuellen Verzeichnis und Unterverzeichnisse suchen und arbeiten  - aber nicht auf höhreren ebenen“. Danach ist der Text Zeichen für Zeichen gleich. Die Messwerte stehen in `data/runs.json`.

## Aufbau

- Server: Strata 0.1.57 auf der Radeon AI PRO R9700 (32 GB), HIP-Build `0.1.57-windows-x86_64-hip-rx9070`, Treiber 32.0.32015.2008. Die Karte steckt im selben PC wie die RTX 5080, die den Bildschirm treibt. Die Experten liegen im Arbeitsspeicher, dazu ein Experten-Cache auf der Karte.
- Spekulativ: DFlash2, `--spec 6`, `--draft-conf 0.35`.
- Kontext: 204 800, KV in int8, davon 32 768 Positionen im VRAM. Ein Slot.
- Denken ohne Grenze: `"answer_room": false` in der Run-Config `iq3_s-200k-r9700.json`; die Denkstufe `xhigh` kommt von pi. Die vollständige Kommandozeile steht im Kopf des Rohprotokolls.
- Agent: pi Coding Agent im Ordner `E:\Coding\moorhuhn-strata-r9700-pi`, Provider `strata`, Modell `qwen3.8-flash-next-iq3_s`, Denkstufe `xhigh`. Mit der Erweiterung `agent-browser` konnte das Modell das Spiel im Browser öffnen und Bildschirmfotos ansehen.
- Kein Proxy. Das Rohprotokoll ist Stratas eigenes Engine-Protokoll mit der Uhrzeit davor, mitgeschrieben von `scripts/strata_mitschrift.py`. Dazu kommen die Zeilen des Serverprotokolls, markiert mit `[server]`.

## Ablauf

| Uhrzeit | |
|---|---|
| 19:10:05 | Auftrag in pi |
| 19:14:13 | Die Mitschrift beginnt, mitten in der 15. Antwort |
| 19:34:11 | Die erste Runde endet. Die letzte Antwort enthält nur Denken (264 Tokens), keinen Text und keinen Werkzeugaufruf; pi wertet das als Ende. |
| 19:46:27 | „weiter“ |
| 22:39:17 | letzte Antwort, das Modell schreibt seinen Abschlussbericht |

Außer „weiter“ gab es keine Eingaben, also keine Hinweise.

pi hat siebenmal kompaktiert, jeweils bei 161 000 bis 164 000 Tokens im Prompt: um 19:55, 20:20, 20:45, 21:10, 21:34, 22:01 und 22:28. Für jede Zusammenfassung schickt pi eine eigene Anfrage mit 71 605 bis 94 693 Tokens, die Strata ganz neu liest. Die nächste Anfrage mit dem gekürzten Gespräch liest Strata noch einmal weitgehend neu, 47 498 bis 77 147 Tokens. Diese 14 großen Lesevorgänge brauchten zusammen 21,0 Minuten. Der größte Prompt hatte 163 986 Tokens, der größte ganz neu gelesene 94 693.

## Was im Protokoll fehlt

Die Mitschrift startete erst um 19:14:13. Die ersten 14 Antworten, von 19:10:31 bis 19:13:58, stehen deshalb nur in der pi-Session, nicht im Rohprotokoll. Alle Werte in `data/runs.json` stammen aus dem Rohprotokoll und lassen diese 14 Antworten aus.

Abgleich mit der pi-Session: pi speichert 781 Antworten des Modells, 14 davon vor der Mitschrift. Das Protokoll hat 775 Antworten. 767 davon finden sich in der pi-Session wieder, mit gleicher Uhrzeit und gleicher Zahl erzeugter Tokens. Die übrigen 8 speichert pi nicht als Nachricht: die 7 Zusammenfassungen beim Kompaktieren und eine Antwort um 20:17:48 kurz vor der zweiten Kompaktierung. Zusammen sind es 789 Antworten.

## Arbeitsfenster

Laut Protokoll: von der ersten mitgeschriebenen Anfrage (Beginn 19:13:58) bis zur letzten Antwort um 22:39:17 sind es 205,3 Minuten. Abgezogen wird eine Pause über 60 Sekunden ohne offene Anfrage, 19:34:11 bis 19:46:27, 12,3 Minuten. Bleiben 193,0 Minuten; dieser Wert steht in `data/runs.json`.

Laut pi-Session: vom Auftrag um 19:10:05 bis 22:39:17 sind es 209,2 Minuten, ohne dieselbe Pause 196,9 Minuten. Die 3,9 Minuten Unterschied sind die Zeit vor der Mitschrift.

Ohne Proxy sieht das Protokoll nur beantwortete Anfragen. Das Serverprotokoll hat für jede der 775 Engine-Zeilen genau eine Zeile `done`. Das Denken stieß nie an eine Grenze, und es gab keine VRAM-Warnung. 22-mal konnte der Cache den Gesprächsstand nicht ablegen („skip parking“).

## Unterschiede zum Lauf auf der RTX 5080

- Agent: pi statt GitHub Copilot Chat. pi kompaktiert erst bei rund 164 000 Tokens, VS Code fasste schon bei 130 000 bis 143 000 Tokens zusammen.
- Karte: R9700 mit 32 GB statt RTX 5080 mit 16 GB. Der Experten-Cache traf im Median 93,8 % statt 75,9 %.
- Server: Strata 0.1.57 (HIP) statt 0.1.56 (CUDA 13).
- Spekulativ: `--draft-conf 0.35` statt 0.7. Angenommen wurden 64,4 % der Drafts statt 77,7 %.
- Gewichte, Kontext, KV und Auftrag sind gleich.

## Nachgeprüft

Am 04.12.2026 nachgeprüft, mit den Abhängigkeiten aus `package-lock.json`: `npm run lint` meldet keine Befunde, `npm test` hat 151 Tests in 10 Dateien grün, und `npm run build` baut ohne Fehler. Das deckt sich mit dem Abschlussbericht des Modells.

Beim Spielen fallen auf:

- Wenn die Zeit abläuft, bleibt die Runde bei 0:00 stehen, und es erscheint keine Wertung. `RoundController.update` ruft `endRound('time')` auf, verwirft aber das Ergebnis; nur „Runde beenden“ in der Pause führt zur Wertung.
- Bei Mehrfachtreffern steht „x{n} MULTIKILL“ im Bild, bei Serien „SERIE {n}“: Die Platzhalter werden nicht ersetzt.
- Die deutsche Oberfläche mischt Englisch hinein, etwa „Classic Hunt“ oder „steigender difficulty“.

## Nicht in diesem Ordner

- `node_modules/`, der gebaute Stand unter `dist/` und das Protokoll des Entwicklungsservers `dev.log`. Die eigene `.gitignore` des Spiels schließt sie aus.
- `.artifacts/`: 62 Bildschirmfotos, die das Modell beim Prüfen im Browser gemacht hat, zusammen 31 MB. Sie liegen außerhalb des Repos.

Das Spiel entstand in `E:\Coding\moorhuhn-strata-r9700-pi`, außerhalb dieses Repos, und ist hierher kopiert.
