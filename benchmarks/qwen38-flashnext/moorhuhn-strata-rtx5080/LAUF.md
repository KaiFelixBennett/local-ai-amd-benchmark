# Qwen3.8-Flash-Next · Moorhuhn · Strata

| | |
|---|---|
| Slug | `qwen38-flashnext-moorhuhn-strata-rtx5080` |
| Modell | Qwen3.8-Flash-Next |
| Quantisierung | GSQ-RCO-IQ3_S |
| Server | Strata 0.1.56 (CUDA 13) |
| Hardware | rtx5080 |
| Aufgabe | Moorhuhn |
| Datum | 2026-11-05 |
| Rohprotokoll | `evidence/logs/qwen38-flashnext-moorhuhn-strata-rtx5080.log` |

Der Auftragstext ist derselbe wie bei den Läufen mit llama.cpp und Halogen: `evidence/prompts/qwen38-flashnext-moorhuhn-evox2.txt`, hier im Ordner als `prompt.md`. Im Chat stand davor eine Zeile, wörtlich: „WICHTIG du darfst dich nicht in anderen Orndern als diesem Workspace umsehen“. Sonst ist der Text gleich, bis auf die Zeilenenden. Die Messwerte stehen in `data/runs.json`.

## Aufbau

- Server: Strata 0.1.56 auf der RTX 5080 (16 GB). Die Experten liegen im Arbeitsspeicher (37,5 GiB), dazu ein Experten-Cache auf der Karte. Was dort fehlt, liest die Karte über PCIe 5.0 nach.
- Spekulativ: DFlash2, `--spec 6`, `--draft-conf 0.7`.
- Kontext: 204 800, KV in int8, davon 32 768 Positionen im VRAM. Ein Slot.
- Denken ohne Grenze: `"answer_room": false` in der Run-Config; `reasoning_effort` xhigh kommt von VS Code. Die vollständige Kommandozeile steht im Kopf des Rohprotokolls.
- Agent: GitHub Copilot Chat 0.73.0 in VS Code 1.145.0, Agentenmodus, Modell über einen eigenen Endpunkt (`http://127.0.0.1:8080/v1`).
- Kein Proxy. Das Rohprotokoll ist Stratas eigenes Engine-Protokoll mit der Uhrzeit davor, mitgeschrieben von `scripts/strata_mitschrift.py`. Das Skript liest nur Dateien. Dazu kommen die Zeilen des Serverprotokolls, markiert mit `[server]`.

## Ablauf

| Uhrzeit | |
|---|---|
| 11:54:59 | Auftrag im Chat |
| 12:18:47 | Anfrage im Chat abgebrochen. Die laufende Antwort endet mit `disconnect, cancel=True` und zählt mit ihren 288 Tokens. |
| 12:49:10 | „weiter“ |
| 13:11:27 | „weiter“ |
| 14:19:59 | „weiter“ |
| 14:24:44 | letzte Antwort, der Agent meldet `task_complete` |

Außer „weiter“ gab es keine Eingaben, also keine Hinweise.

Der Prompt wurde siebenmal kürzer:

- Viermal mitten in einer Runde, bei 130 000 bis 143 000 Tokens: um 12:13, 13:03, 13:22 und 13:42. Dort fasste VS Code das Gespräch zusammen. Drei dieser Zusammenfassungen stehen im Chatprotokoll. Die vierte fiel in die abgebrochene erste Runde, für die VS Code keine speichert.
- Dreimal beim nächsten „weiter“: um 12:49, 13:11 und 14:20.

Jedes Mal las Strata den Prompt neu, bis auf die ersten 16 384 Tokens. Um 13:30:20 las Strata einen Prompt mit 88 320 Tokens ganz neu, in 28,3 s. Davor hatte der Cache den Gesprächsstand nicht ablegen können („skip parking“: Der Speicher reichte nicht für den Abzug). Der größte Prompt hatte 142 959 Tokens.

## Arbeitsfenster

Von der ersten Anfrage um 11:55:03 bis zur letzten Antwort um 14:24:44 sind es 149,7 Minuten. Zwei Pausen über 60 Sekunden ohne offene Anfrage werden abgezogen:

- 12:18:46 bis 12:49:11: 30,4 Minuten
- 13:55:51 bis 13:57:52: 2,0 Minuten

Bleiben 117,2 Minuten. Der Beginn einer Anfrage ist ihre Endzeit minus der Zeit fürs Lesen und Erzeugen; beides meldet Strata auf die Millisekunde.

Ohne Proxy sieht das Protokoll nur beantwortete Anfragen. Abgelehnte oder vor dem ersten Token abgebrochene Anfragen tauchen nicht auf. Das Serverprotokoll hat für jede der 417 Engine-Zeilen genau eine Zeile `done`. Das Denken stieß nie an eine Grenze, und es gab keine VRAM-Warnung.

## Unterschiede zu den Läufen auf dem EVO-X2

- Gewichte: IQ3_S statt UD-Q4_K_XL (llama.cpp) und W4B (Halogen).
- Speicher: Die Experten liegen nicht im gemeinsamen Speicher, sondern im Arbeitsspeicher des PCs. Die Karte holt sie über PCIe.
- Kontext: 204 800 statt 131 072 (llama.cpp) und 262 144 (Halogen).
- Die 5080 treibt zugleich den Bildschirm.

## Nachgeprüft

Am 04.12.2026 nachgeprüft, mit den Abhängigkeiten aus `package-lock.json`: `npm test` hat 72 Tests in 10 Dateien grün, `npm run lint` meldet keine Befunde, und `npm run build` baut ohne Fehler.

Beim Spielen fällt auf: Bei frischem Spielstand heißt der Hauptknopf im Titelmenü „Tutorial“, er führt aber zur Moduswahl. Nach Ablauf der Zeit erscheint der Rundenbericht von selbst.

Nicht in diesem Ordner: `node_modules/` und der gebaute Stand unter `dist/`. Das Spiel entstand in `E:\Coding\moorhuhn-strata`, außerhalb dieses Repos, und ist ohne diese beiden Ordner hierher kopiert.
