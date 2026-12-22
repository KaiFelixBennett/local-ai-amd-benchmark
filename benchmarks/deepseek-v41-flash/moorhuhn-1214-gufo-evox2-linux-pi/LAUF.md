# DeepSeek-V4.1-Flash-1214 · Moorhuhn · EVO-X2 (Linux) · pi

| | |
|---|---|
| Slug | `deepseek-v41-flash-1214-moorhuhn-gufo-evox2-linux-pi` |
| Modell | DeepSeek-V4.1-Flash-1214 |
| Quantisierung | UD-IQ2_XXS (Unsloth, 6 Teile, 280 GiB), nicht die 132-GB-Variante von Kai |
| Server | gufo (Engine-Revision `b4ffa66`), Container `ghcr.io/gufo-org/toolboxes/gufo-runtime@sha256:c4595aab…`, ROCm (HIP), Experten-Cache automatisch, Entwurfsmodell DSpark (Q2K-Q4K, 4,9 GB; Quelle `Lucebox/DeepSeek-V4.1-Flash-1214-ROCMFP-GGUF`) |
| Hardware | EVO-X2 (GMKtec NucBox, Ryzen AI Max+ 395, Radeon 8060S, 123 GiB LPDDR5X), Arch Linux, Kernel 7.2.11, Mesa/RADV 26.2.5, 1 Gbit LAN. In `data/hardware.json` gibt es `evox2` nur für den Windows-Aufbau, dieser Lauf ist ein zweiter Aufbau derselben Maschine. |
| Agent | pi 1.10.0 (`pi -p --mode json`, Aufruf unten) |
| Reasoning | **Pi-Stufe `off`, nicht `xhigh`** (siehe „Abweichungen“). Tatsächlich wirksam: Serverstandard (Thinking an, Aufwand `auto`), kein `xhigh` |
| Aufgabe | Moorhuhn |
| Datum | 2026-12-21 12:32 bis 2026-12-21 19:19 (MEZ) |
| Rohprotokoll | `evidence/logs/deepseek-v41-flash-1214-moorhuhn-gufo-evox2-linux-pi/` |

Der Auftragstext ist derselbe wie bei allen Moorhuhn-Läufen, hier als `prompt.txt`, Byte für Byte gleich (SHA-256 `cb902a5d…`). Quelle der Gewichte: https://huggingface.co/unsloth/DeepSeek-V4.1-Flash-1214-GGUF/tree/d84dcdef7b153330554f89c54070152486b12b8f/UD-IQ2_XXS

## Ergebnis laut Lauf

- Dauer 6 h 47 min, 263 Antworten, 282 Werkzeugaufrufe, 566,748 Ausgabetoken (Summe der Antworten).
- Letzter Stopp: `stop`. Das Modell hat von selbst aufgehört. **Kein „weiter“ und keine andere Eingabe von mir.**
- Quelltext im Ordner: 23,198 Zeilen in 77 Dateien (ohne `node_modules` und `dist`).
- `npm install`: ok, `npm run build`: ok, `npm run test -- --run`: ok. Diese drei Befehle habe ich nach dem Lauf selbst ausgeführt, das Modell wurde nicht dazu aufgefordert.
- **Nicht bewertet.** Ich habe das Spiel nicht nach deinen vier Kriterien beurteilt. Eine spielbare Fassung steht in der PR-Beschreibung.

## Messwerte

Dekodieren (Antworten ab 200 Token, n=200): Median 23.6 t/s, Spanne 16.0–38.3. Prefill (Neu-Tokens ab 8 000, n=7): Median 1011 t/s. DSpark-Entwurfsquote 79%. Diese Zahlen habe ich aus den Zeilen `decode_tps=` und `prefill_tps=` des gufo-Logs selbst berechnet, `scripts/parse_logs.py` kennt dieses Format nicht.

## Aufbau

- Start des Servers: `gufo serve llm -m /m/DeepSeek-V4.1-Flash-1214-UD-IQ2_XXS-00001-of-00006.gguf --served-model-name deepseek-v4.1-flash-orig -i 0.0.0.0 -p 8080 -c 262144 --speculative dspark --dspark-model /m/DeepSeek-V4.1-Flash-1214-DSpark-draft-Q2K-Q4K.gguf`
- Aufruf von pi, immer im leeren Ordner `moorhuhn`: `pi -p --mode json --session-dir <ordner> --no-context-files --no-skills --no-extensions -e bench-provider.mjs --model bench/<alias> --thinking xhigh "<Auftragstext>"`
- Die Erweiterung `bench-provider.mjs` meldet pi nur Adresse, Kontextfenster 262 144 und höchstens 32 768 Token je Antwort. Beide Skripte (`bench-moorhuhn-kai.mjs`, `bench-provider.mjs`) stehen im Repository AncientVoid unter `scripts/evo/`.
- Im Rohprotokoll liegen Server-Log, `lauf.json` (Kennzahlen und Verlauf je Antwort) und der Startbefehl. Das Verlaufsprotokoll von pi (`pi-session.jsonl`) habe ich auf Wunsch nicht ins Repository gelegt.

## Abweichungen von deinem Protokoll (ehrlich aufgelistet)

1. **Reasoning:** Ich habe `--thinking xhigh` übergeben. Die Erweiterung hatte das Modell aber ohne `reasoning: true` eingetragen, deshalb hat pi die Stufe auf `off` gesetzt (`thinking_level_change: off` im Verlaufsprotokoll von pi). Die Modelle haben trotzdem gedacht, weil Chat-Vorlage beziehungsweise Server das standardmäßig einschalten. Ein Reasoning-Aufwand `xhigh` wurde nur dort wirksam, wo der Server ihn selbst als Standard setzt (Halogen). Die Reasoning-Spalte ist daher **nicht** mit deinen `xhigh`-Läufen vergleichbar.
2. **pi-Aufruf:** ohne Projektdateien, Skills und Erweiterungen (`--no-context-files --no-skills --no-extensions`), damit keine Dateien des Rechners in den Auftrag gelangen. Nicht interaktiv (`-p`). pi 1.10.0 statt 1.6.0.
3. **Sampling:** `temperature 1.0` und `top_p 0.95` am Server gesetzt (llama.cpp-Modelle), `top_k` und `min_p` blieben beim Standard des Servers.
4. **Hardware:** andere Maschine als deine R9700-Läufe, Gewichte teils größer oder kleiner quantisiert. Zahlen sind untereinander vergleichbar (gleiche Maschine, gleicher Agent), mit deinen Läufen nur als grober Anhaltspunkt.
5. Während der Läufe lief nichts anderes auf der GPU. Der Rechner hing am Netz, hat aber keine Anfragen von außen bedient.
