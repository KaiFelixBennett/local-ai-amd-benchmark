# Opus 5 · Moorhuhn

| | |
|---|---|
| Slug | `opus5-moorhuhn` |
| Modell | Opus 5 |
| Quantisierung | — |
| Hardware | cloud |
| Aufgabe | Moorhuhn |
| Agent | Claude Code, Effort high, nicht im ULTRACODE-Modus |
| Datum | 2026-09-15 |
| Arbeitszeit | 1 h 52 min, dazu 1 h 42 min Wartezeit am Sitzungslimit |
| Rohprotokoll | keins |

Der Auftragstext liegt unter `evidence/prompts/` und wortgleich als `prompt.txt` hier im Ordner, die Messwerte in `data/runs.json`.

## Geprüft am 21.12.2026

- `npm ci`, Typprüfung, ESLint und Prettier laufen ohne Fehler, alle 262 Tests in 16 Dateien sind grün.
- Je eine Runde Klassisch und Blitz mit echten Mausklicks bis zur Wertung gespielt: keine Fehler in der Konsole, 175 Bilder pro Sekunde.
- 173 Quelldateien mit 49 216 Zeilen, dazu 17 Testdateien mit 3 183 Zeilen.

Grafik und Ton entstehen vollständig im Code, es liegen keine Bild- oder Audiodateien bei.
