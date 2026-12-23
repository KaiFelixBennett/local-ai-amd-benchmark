# Inkling 2 Mini · Moorhuhn · EVO-X2 (Linux) · pi

| | |
|---|---|
| Slug | `inkling-2-mini-moorhuhn-gufo-evox2-linux-pi` |
| Modell | Inkling 2 Mini |
| Quantisierung | UD-Q4_K_XL (Unsloth), Entwurfsmodell DFlash2 Q4_K_M (`gufo-org/Inkling-2-Mini-DFlash2-GGUF`) |
| Server | gufo 0.43.0 (Engine-Revision `b4ffa66`), Container `ghcr.io/gufo-org/toolboxes/gufo-runtime@sha256:c4595aab…`, ROCm (HIP), DFlash2 |
| Hardware | EVO-X2 (GMKtec NucBox, Ryzen AI Max+ 395, Radeon 8060S, 123 GiB LPDDR5X), Arch Linux, Kernel 7.2.11, Mesa/RADV 26.2.5, 1 Gbit LAN. In `data/hardware.json` gibt es `evox2` nur für den Windows-Aufbau, dieser Lauf ist ein zweiter Aufbau derselben Maschine. |
| Agent | pi 1.10.0 (`pi -p --mode json`, Aufruf unten) |
| Reasoning | Pi-Stufe `xhigh`, in der Sitzung bestätigt (`thinking_level_change`). Server: `xhigh` (pi-Stufe `xhigh`, Serverstandard `xhigh`) |
| Aufgabe | Moorhuhn |
| Datum | 2026-12-22 18:49 bis 2026-12-22 21:43 (MEZ) |
| Rohprotokoll | `evidence/logs/inkling-2-mini-moorhuhn-gufo-evox2-linux-pi/` |

Der Auftragstext ist derselbe wie bei allen Moorhuhn-Läufen, hier als `prompt.txt`, Byte für Byte gleich (SHA-256 `cb902a5d…`). Quelle der Gewichte: https://huggingface.co/unsloth/Inkling-2-Mini-GGUF

## Ergebnis laut Lauf

- Dauer 2 h 54 min, 421 Antworten, 420 Werkzeugaufrufe, 416,853 Ausgabetoken (Summe der Antworten).
- Letzter Stopp: `stop`. Das Modell hat von selbst aufgehört. **Kein „weiter“ und keine andere Eingabe von mir.**
- Quelltext im Ordner: 9,593 Zeilen in 49 Dateien (ohne `node_modules` und `dist`).
- `npm install`: ok, `npm run build`: ok, `npm run test -- --run`: ok. Diese drei Befehle habe ich nach dem Lauf selbst ausgeführt, das Modell wurde nicht dazu aufgefordert.
- **Nicht bewertet.** Ich habe das Spiel nicht nach deinen vier Kriterien beurteilt. Eine spielbare Fassung steht in der PR-Beschreibung.

## Messwerte

Dekodieren (Antworten ab 200 Token, n=248): Median 45.3 t/s, Spanne 27.6–143.5. Prefill (Neu-Tokens ab 8 000, n=4): Median 1929 t/s. DSpark-Entwurfsquote 67%. Diese Zahlen habe ich aus den Zeilen `decode_tps=` und `prefill_tps=` des gufo-Logs selbst berechnet, `scripts/parse_logs.py` kennt dieses Format nicht.

## Aufbau

- Start des Servers: `gufo serve llm -m /m/unsloth/Inkling-2-Mini-GGUF/Inkling-2-Mini-UD-Q4_K_XL.gguf --served-model-name inkling-2-mini-gufo -i 0.0.0.0 -p 8080 -c 262144 --speculative dflash2 --dflash-model /m/gufo-org/drafter/inkling/Inkling-2-Mini-DFlash2-Q4_K_M.gguf --reasoning-effort xhigh`
- Aufruf von pi, immer im leeren Ordner `moorhuhn`: `pi -p --mode json --session-dir <ordner> --no-context-files --no-skills --no-extensions -e bench-provider.mjs --model bench/<alias> --thinking xhigh "<Auftragstext>"`
- Die Erweiterung `bench-provider.mjs` meldet pi nur Adresse, Kontextfenster 262 144 und höchstens 32 768 Token je Antwort. Beide Skripte (`bench-moorhuhn-kai.mjs`, `bench-provider.mjs`) stehen im Repository AncientVoid unter `scripts/evo/`.
- Im Rohprotokoll liegen Server-Log, `lauf.json` (Kennzahlen und Verlauf je Antwort) und der Startbefehl. Das Verlaufsprotokoll von pi (`pi-session.jsonl`) habe ich auf Wunsch nicht ins Repository gelegt.

## Abweichungen von deinem Protokoll (ehrlich aufgelistet)

1. **Reasoning:** Die Erweiterung trägt das Modell mit `reasoning: true` und `thinkingLevelMap` ein, pi hat die Stufe `xhigh` gesetzt (im Verlaufsprotokoll bestätigt). Zusätzlich steht `--reasoning-effort` am Server auf demselben Wert.
2. **pi-Aufruf:** ohne Projektdateien, Skills und Erweiterungen (`--no-context-files --no-skills --no-extensions`), damit keine Dateien des Rechners in den Auftrag gelangen. Nicht interaktiv (`-p`). pi 1.10.0 statt 1.6.0.
3. **Sampling:** `temperature 1.0` und `top_p 0.95` am Server gesetzt (llama.cpp-Modelle), `top_k` und `min_p` blieben beim Standard des Servers.
4. **Hardware:** andere Maschine als deine R9700-Läufe, Gewichte teils größer oder kleiner quantisiert. Zahlen sind untereinander vergleichbar (gleiche Maschine, gleicher Agent), mit deinen Läufen nur als grober Anhaltspunkt.
5. Während der Läufe lief nichts anderes auf der GPU. Der Rechner hing am Netz, hat aber keine Anfragen von außen bedient.
