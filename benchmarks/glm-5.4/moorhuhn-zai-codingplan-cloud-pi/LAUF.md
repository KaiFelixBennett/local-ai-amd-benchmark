# GLM 5.4 (Z.ai) · Moorhuhn · EVO-X2 (Linux) · pi

| | |
|---|---|
| Slug | `glm-5.4-moorhuhn-zai-codingplan-cloud-pi` |
| Modell | GLM 5.4 (Z.ai) |
| Quantisierung | Gewichte nicht öffentlich (Cloud-API) |
| Server | Z.ai Coding Plan (Pro), OpenAI-kompatible Schnittstelle `/api/coding/paas/v4`, Modell-ID `glm-5.4`, Kontextfenster in pi auf 200 000 gesetzt (Annahme, nicht vom Anbieter bestätigt) |
| Hardware | keine lokale Hardware, Cloud-API. |
| Agent | pi 1.10.0 (`pi -p --mode json`, Aufruf unten) |
| Reasoning | Pi-Stufe `xhigh`, in der Sitzung bestätigt (`thinking_level_change`). Server: Pi-Stufe `xhigh`, was der Anbieter intern daraus macht, ist unbekannt |
| Aufgabe | Moorhuhn |
| Datum | 2026-12-22 21:51 bis 2026-12-22 23:37 (MEZ) |
| Rohprotokoll | `evidence/logs/glm-5.4-moorhuhn-zai-codingplan-cloud-pi/` |

Der Auftragstext ist derselbe wie bei allen Moorhuhn-Läufen, hier als `prompt.txt`, Byte für Byte gleich (SHA-256 `cb902a5d…`). Quelle der Gewichte: https://z.ai

## Ergebnis laut Lauf

- Dauer 1 h 46 min, 288 Antworten, 310 Werkzeugaufrufe, 330,473 Ausgabetoken (Summe der Antworten).
- Letzter Stopp: `stop`. Das Modell hat von selbst aufgehört. **Kein „weiter“ und keine andere Eingabe von mir.**
- Quelltext im Ordner: 19,942 Zeilen in 60 Dateien (ohne `node_modules` und `dist`).
- `npm install`: ok, `npm run build`: ok, `npm run test -- --run`: ok. Diese drei Befehle habe ich nach dem Lauf selbst ausgeführt, das Modell wurde nicht dazu aufgefordert.
- **Nicht bewertet.** Ich habe das Spiel nicht nach deinen vier Kriterien beurteilt. Eine spielbare Fassung steht in der PR-Beschreibung.

## Messwerte

Kein Server-Log, weil es eine Cloud-API ist. Geschwindigkeiten (Tokens je Sekunde, Vorabverarbeitung) sind deshalb nicht messbar und nicht mit den lokalen Läufen vergleichbar: Dauer enthält Netzlatenz und die Auslastung des Anbieters. Aussagekräftig sind Antworten, Werkzeugaufrufe, Token und das Ergebnis.

## Aufbau

- Start des Servers: `(Cloud-API, kein eigener Server) Basisadresse der Schnittstelle: https://api.z.ai/api/coding/paas/v4, Modell glm-5.4`
- Aufruf von pi, immer im leeren Ordner `moorhuhn`: `pi -p --mode json --session-dir <ordner> --no-context-files --no-skills --no-extensions -e bench-provider.mjs --model bench/<alias> --thinking xhigh "<Auftragstext>"`
- Die Erweiterung `bench-provider.mjs` meldet pi nur Adresse, Kontextfenster 262 144 und höchstens 32 768 Token je Antwort. Beide Skripte (`bench-moorhuhn-kai.mjs`, `bench-provider.mjs`) stehen im Repository AncientVoid unter `scripts/evo/`.
- Im Rohprotokoll liegen Server-Log, `lauf.json` (Kennzahlen und Verlauf je Antwort) und der Startbefehl. Das Verlaufsprotokoll von pi (`pi-session.jsonl`) habe ich auf Wunsch nicht ins Repository gelegt.

## Abweichungen von deinem Protokoll (ehrlich aufgelistet)

1. **Reasoning:** Die Erweiterung trägt das Modell mit `reasoning: true` und `thinkingLevelMap` ein, pi hat die Stufe `xhigh` gesetzt (im Verlaufsprotokoll bestätigt). Zusätzlich steht `--reasoning-effort` am Server auf demselben Wert.
2. **pi-Aufruf:** ohne Projektdateien, Skills und Erweiterungen (`--no-context-files --no-skills --no-extensions`), damit keine Dateien des Rechners in den Auftrag gelangen. Nicht interaktiv (`-p`). pi 1.10.0 statt 1.6.0.
3. **Sampling:** `temperature 1.0` und `top_p 0.95` am Server gesetzt (llama.cpp-Modelle), `top_k` und `min_p` blieben beim Standard des Servers.
4. **Hardware:** andere Maschine als deine R9700-Läufe, Gewichte teils größer oder kleiner quantisiert. Zahlen sind untereinander vergleichbar (gleiche Maschine, gleicher Agent), mit deinen Läufen nur als grober Anhaltspunkt.
5. Cloud-Lauf über den Coding Plan (Pro). Ein Ratenlimit wurde nicht ausgelöst, es gab keine Fehlerantworten (siehe `lauf.json`).
