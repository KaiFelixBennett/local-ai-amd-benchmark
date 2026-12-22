# Qwen3.8-Flash-Next-Uncensored · Moorhuhn · EVO-X2 (Linux) · pi

| | |
|---|---|
| Slug | `qwen38-flashnext-moorhuhn-halogen0239-evox2-linux-pi` |
| Modell | Qwen3.8-Flash-Next-Uncensored |
| Quantisierung | IQ4_XS (davenetdev, Halogen-Format) |
| Server | halogen-flash-server 0.23.9 im Container, Kontext 262 144, zwei KV-Slots, Reasoning-Aufwand `xhigh` als Serverstandard |
| Hardware | EVO-X2 (GMKtec NucBox, Ryzen AI Max+ 395, Radeon 8060S, 123 GiB LPDDR5X), Arch Linux, Kernel 7.2.11, Mesa/RADV 26.2.5, 1 Gbit LAN. In `data/hardware.json` gibt es `evox2` nur für den Windows-Aufbau, dieser Lauf ist ein zweiter Aufbau derselben Maschine. |
| Agent | pi 1.10.0 (`pi -p --mode json`, Aufruf unten) |
| Reasoning | **Pi-Stufe `off`, nicht `xhigh`** (siehe „Abweichungen“). Tatsächlich wirksam: Serverstandard `xhigh` (Halogen) |
| Aufgabe | Moorhuhn |
| Datum | 2026-12-22 07:20 bis 2026-12-22 09:04 (MEZ) |
| Rohprotokoll | `evidence/logs/qwen38-flashnext-moorhuhn-halogen0239-evox2-linux-pi/` |

Der Auftragstext ist derselbe wie bei allen Moorhuhn-Läufen, hier als `prompt.txt`, Byte für Byte gleich (SHA-256 `cb902a5d…`). Quelle der Gewichte: https://huggingface.co/davenetdev/halogen-qwen3.8-flash-next-uncensored

## Ergebnis laut Lauf

- Dauer 1 h 44 min, 239 Antworten, 256 Werkzeugaufrufe, 209,467 Ausgabetoken (Summe der Antworten).
- Letzter Stopp: `stop`. Das Modell hat von selbst aufgehört. **Kein „weiter“ und keine andere Eingabe von mir.**
- Quelltext im Ordner: 9,827 Zeilen in 145 Dateien (ohne `node_modules` und `dist`).
- `npm install`: ok, `npm run build`: ok, `npm run test -- --run`: ok. Diese drei Befehle habe ich nach dem Lauf selbst ausgeführt, das Modell wurde nicht dazu aufgefordert.
- **Nicht bewertet.** Ich habe das Spiel nicht nach deinen vier Kriterien beurteilt. Eine spielbare Fassung steht in der PR-Beschreibung.

## Messwerte

Ausgabe von `python scripts/parse_logs.py` auf dem Log:

```
decode   n=12   median 49.5    p10 31.53   p90 61.45   min 30.74   peak 62.45   [>=200 tokens]
prefill  n=12   median 1531.36 max 1712.13   12 of them above 1000 t/s; largest prompt 215496 tokens   [>=8000 new tokens, note 4]
prefill by new tokens per request, medians   [note 4]
tokens   10690 in the filter, 11965 over all 30 responses
```

## Aufbau

- Start des Servers: `(Startskript des Eigentümers `start-halogen-uncensored.sh`, Standardwerte; temperature 1.0, top_p 0.95, top_k 20)`
- Aufruf von pi, immer im leeren Ordner `moorhuhn`: `pi -p --mode json --session-dir <ordner> --no-context-files --no-skills --no-extensions -e bench-provider.mjs --model bench/<alias> --thinking xhigh "<Auftragstext>"`
- Die Erweiterung `bench-provider.mjs` meldet pi nur Adresse, Kontextfenster 262 144 und höchstens 32 768 Token je Antwort. Beide Skripte (`bench-moorhuhn-kai.mjs`, `bench-provider.mjs`) stehen im Repository AncientVoid unter `scripts/evo/`.
- Im Rohprotokoll liegen Server-Log, `lauf.json` (Kennzahlen und Verlauf je Antwort) und der Startbefehl. Das Verlaufsprotokoll von pi (`pi-session.jsonl`) habe ich auf Wunsch nicht ins Repository gelegt.

## Abweichungen von deinem Protokoll (ehrlich aufgelistet)

1. **Reasoning:** Ich habe `--thinking xhigh` übergeben. Die Erweiterung hatte das Modell aber ohne `reasoning: true` eingetragen, deshalb hat pi die Stufe auf `off` gesetzt (`thinking_level_change: off` im Verlaufsprotokoll von pi). Die Modelle haben trotzdem gedacht, weil Chat-Vorlage beziehungsweise Server das standardmäßig einschalten. Ein Reasoning-Aufwand `xhigh` wurde nur dort wirksam, wo der Server ihn selbst als Standard setzt (Halogen). Die Reasoning-Spalte ist daher **nicht** mit deinen `xhigh`-Läufen vergleichbar.
2. **pi-Aufruf:** ohne Projektdateien, Skills und Erweiterungen (`--no-context-files --no-skills --no-extensions`), damit keine Dateien des Rechners in den Auftrag gelangen. Nicht interaktiv (`-p`). pi 1.10.0 statt 1.6.0.
3. **Sampling:** `temperature 1.0` und `top_p 0.95` am Server gesetzt (llama.cpp-Modelle), `top_k` und `min_p` blieben beim Standard des Servers.
4. **Hardware:** andere Maschine als deine R9700-Läufe, Gewichte teils größer oder kleiner quantisiert. Zahlen sind untereinander vergleichbar (gleiche Maschine, gleicher Agent), mit deinen Läufen nur als grober Anhaltspunkt.
5. Während der Läufe lief nichts anderes auf der GPU. Der Rechner hing am Netz, hat aber keine Anfragen von außen bedient.
