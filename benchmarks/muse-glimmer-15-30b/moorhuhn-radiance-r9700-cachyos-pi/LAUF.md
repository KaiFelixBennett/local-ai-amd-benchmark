# Muse-Glimmer-1.5-30B-abliterated · Moorhuhn · radiance · pi

| | |
|---|---|
| Slug | `muse-glimmer-15-30b-moorhuhn-radiance-r9700-cachyos-pi` |
| Modell | `mrfakename/Muse-Glimmer-1.5-30B-abliterated`, eine Abwandlung von Metas `Muse-Glimmer-1.5-30B` ohne dessen Verweigerungen. 29,6 Mrd. Parameter, dicht: bei jedem Token sind alle aktiv |
| Quantisierung | 5 Bit (u5, Gruppen zu 128), Ausgabekopf und Entwurfsmodell in 8 Bit, selbst umgewandelt mit `rad-convert` |
| Server | radiance, Pull Request 1394, Commit `bbf93b2`, ROCm 10.2 |
| Hardware | Radeon AI PRO R9700 im CachyOS-Rechner (Threadripper PRO 5955WX, 125 GiB RAM), in `data/hardware.json` als `r9700-cachyos` |
| Agent | pi auf dem Windows-PC |
| Reasoning | xhigh |
| Aufgabe | Moorhuhn |
| Datum | 2026-12-21 |
| Rohprotokoll | `evidence/logs/muse-glimmer-15-30b-moorhuhn-radiance-r9700-cachyos-pi/` |

Der Auftragstext ist derselbe wie bei allen Moorhuhn-Läufen, hier als `prompt.txt`, Byte für Byte gleich (SHA-256 `cb902a5d…`).

## Aufbau

Derselbe Rechner und derselbe Server wie beim Lauf mit NemoChonk-Nano-95B-A7B-Preview:

- **Server:** radiance mit einem Container von 27,6 GB. Er passt auf die Karte, Bild-Encoder und Token-Embedding liegen im Arbeitsspeicher. Kontext 262 144, KV-Cache in 8 Bit, Bildeingabe an, Entwürfe aus Metas DFlash-2-Modell mit bis zu 7 Tokens Vorgriff.
- **Modell:** Grundlage sind die Gewichte von `mrfakename`, umgewandelt nach dem Rezept `config/muse15-u5.recipe`. Laut Modellkarte ist nur die Verweigerung herausgerechnet, in den Ausgängen von Attention und MLP aller 52 Schichten. Das Entwurfsmodell ist Metas Original.
- **Sampling:** `temperature 1.0`, `top_p 1.0`, `min_p 0.005`, dazu `top_k 64` aus dem Container. Meta empfiehlt `temperature 1.0`, `top_p 0.95`, `top_k 64`. Der Lauf weicht also bei `top_p` und `min_p` davon ab.
- **Agent:** pi auf dem Windows-PC, angebunden über einen SSH-Tunnel.
- **Messung:** derselbe Messpunkt direkt vor dem Server wie bei den Läufen mit Qwen4-35B-A3B und NemoChonk (`config/llm-meter.mjs`).

## Ablauf

Uhrzeiten nach der Uhr des Servers.

| Uhrzeit | |
|---|---|
| 09:25:46 | Auftrag, der Ordner enthielt nur `prompt.txt` |
| 09:44:24 | Alle Dateien geschrieben, 22 Tests grün. Das Modell will den Dev-Server starten, der Befehl kehrt nicht zurück |
| 10:01:12 | Der Betreiber bricht den Befehl ab und fragt: „was machst du grade seit 16min?“ |
| 10:01:36 | Der Dev-Server läuft. Das Modell prüft das Spiel im Browser und behebt dabei abgeschnittene Vögel und verschobene Menüs |
| 10:07:25 | **Das Modell meldet: fertig.** 22 Tests, Lint und Build sauber |

Neben dem Auftrag gab es diese eine Eingabe. Sie enthält keinen Hinweis auf einen Fehler im Spiel. Die 16,8 Minuten, in denen der Befehl hing, zählen nach der Regel dieses Repos als Pause, weil in der Zeit keine Anfrage lief.

**Erster Versuch, nicht gewertet:** Am selben Morgen lief derselbe Auftrag ab 08:40 mit einem anderen Container, `Danielkgr/Muse-Glimmer-1.5-30B-Uncensored-IQ4R-Radiance`. Nach zehn Minuten schrieb das Modell seine Steuerzeichen und einen Werkzeugaufruf als Text in die Antwort und blieb stehen, nach zwei Nachfragen noch einmal. Danach begann der gewertete Lauf in einem leeren Ordner. Auch in ihm stehen solche Steuerzeichen vor vielen Antworten; radiance hat die Aufrufe trotzdem erkannt.

## Messwerte

| | |
|---|---|
| Arbeitszeit nach der Regel dieses Repos | **24,9 min**. Von der ersten Anfrage bis zur letzten Antwort sind es 41,7 min, abgezogen ist eine Pause von 16,8 min |
| GPU-Zeit | 23,0 min: 18,9 min Decode und 4,1 min bis zum jeweils ersten Token |
| Anfragen | 125 beantwortet: 124 mit Werkzeugaufruf, 1 mit `stop` |
| Decode-Median | **101,53 t/s** (p10 51,61, p90 137,35, Minimum 44,71, Spitze 152,75) bei n = 55 Antworten ab 200 Tokens |
| Decode nach Prompt-Größe | 0 bis 64K: 101,16 (n = 21) · 64K bis 128K: 109,63 (n = 31) · 128K bis 192K: 52,36 (n = 3) |
| Decode nach Antwortlänge | 200 bis 499 Tokens: 100,51 (n = 26) · 500 bis 1 999: 104,15 (n = 20) · ab 2 000: 101,16 (n = 9) |
| Prefill-Median | **1 851,08 t/s** über 5 Anfragen ab 8 000 neuen Tokens, Spitze 2 477,55 |
| Größter Prompt | 135 035 Tokens. Der größte neu gelesene Teil hatte 18 109. |
| Prompt-Tokens | 12 027 487, davon 265 823 neu gelesen und der Rest aus dem Cache |
| Erzeugte Tokens | 98 989, davon 91 391 in Antworten ab 200 Tokens |
| Drafts | 75 180 von 135 805 angenommen (55,4 %). Die Zähler laufen seit dem Start des Dienstes um 09:19:43 und enthalten auch 2 Anfragen aus der Zeit vor dem Lauf mit 359 erzeugten Tokens. |
| Belegter VRAM | 26 390 von 32 624 MiB |

Die Geschwindigkeit schwankt stark, von 45 bis 153 t/s, und hängt weniger an der Länge des Kontexts als daran, wie gut das Entwurfsmodell den Text vorhersagt. Es ist der kürzeste Moorhuhn-Lauf, der Median steht deshalb auf nur 55 Antworten.

**Gegenprobe:** radiance schreibt für jede Antwort eine eigene Zeile mit gerundeten Raten (`engine.log`). Alle 125 Anfragen stehen dort mit denselben Tokenzahlen. Die Mediane der Engine liegen bei 100,3 t/s Decode und 1 882 t/s Prefill.

**Wache:** Alle zwei Minuten fragte ein Dienst auf dem Server mit einer eigenen kleinen Anfrage nach, ob das Modell antwortet, 21-mal während des Laufs. Diese Anfragen haben als Grenze ein einziges Token, der Messpunkt schreibt sie nicht mit.

**Sicht von pi:** 125 Antworten in einer Sitzung und der eine Abbruch, keine Kompaktierung. Alle 125 stehen mit derselben Kennung und denselben Tokenzahlen in `requests.jsonl`. 131 Werkzeugaufrufe, 4 davon mit Fehler, der abgebrochene mitgezählt.

## Ergebnis

Geprüft am 21.12.2026 in einer frischen Kopie mit `npm ci`:

- `vitest run`: 5 Dateien, **22 von 22 Tests grün**
- `tsc --noEmit` und `eslint .` ohne Befund
- `prettier --check`: 28 Dateien weichen von der Formatvorgabe ab, die das Projekt selbst mitbringt
- `vite build` fehlerfrei und identisch mit dem abgelieferten Build (JS 1 608 kB, gzip 377 kB)
- Umfang, gezählt wie in `data/runs.json`: 27 Dateien mit 6 852 Zeilen, darunter 5 Testdateien mit 164 Zeilen. Rund 770 der Zeilen sind englische Textschlüssel, die nichts mit dem Spiel zu tun haben, siehe unten.

Im Browser gespielt mit einem Skript und echten Mausklicks, im abgelieferten Build: Classic und Blitz auf Nebelmoor, Blitz auf Sturmklippen und Precision auf Mondbruch bis zur Wertung, Endless auf Mondbruch bis in die Pause, dazu alle Menüs auf Deutsch und Englisch. Keine Laufzeitfehler, im Median 175 Bilder pro Sekunde, und jeder gezielte Schuss traf. Die Tages-Challenge liefert bei zwei Starts dieselbe Folge von Vögeln.

Dabei gefundene Fehler:

- **Pause wirft Vögel weg:** Die Pause hält die Uhr der Runde an, aber nicht die der Vögel. Nach fünf Sekunden Pause waren fünf von sechs Vögeln verschwunden, der sechste sprang quer über den Schirm.
- **Pausenmenü kaum lesbar:** „Weiter“, „Neustart“ und „Zum Hauptmenü“ liegen hinter ihren eigenen Knöpfen.
- **Nebel ohne Nebel:** Das Ereignis wird angekündigt, zeigt aber nichts. Die Fläche dafür hat die Deckkraft 0, und nur ihr Alphawert wird verändert.
- **Bosse fliegen durch:** Ab Sekunde 20 schickt das Spiel statt eines Vogels mit 18 % Wahrscheinlichkeit einen Boss. In der Runde Classic waren es 14, jeder höchstens 3 Sekunden im Bild, 10 davon entkamen. Die Meldung „Mini-Boss-Alarm!“ erscheint auch, wenn er verschwindet.
- **Kettenreaktionen nur als Text:** Ein Treffer auf Kürbis, Pilz oder Flasche zeigt eine Meldung und gibt 10 Punkte, sonst passiert nichts. Der Gegenstand bleibt stehen: 24 Schüsse auf denselben Kürbis zählten als 24 Kettenreaktionen. Nur die Glocke lässt einen Vogel starten.
- **Englisch halb deutsch:** 82 Texte fehlen in der englischen Fassung, darunter die Überschriften von Statistik, Erfolgen und Fortschritt. Umgekehrt steht in den deutschen Einstellungen „click to cycle“.
- **Texte aus dem Ruder:** In der Wertung liegen „Neuer Rekord!“ und der Rang übereinander, lange Ereignismeldungen sind links und rechts abgeschnitten.
- **Einstellungen ohne Wirkung:** „Qualität“, „Reduzierte Bewegung“ und „Reduzierte Lichtblitze“ werden gespeichert, aber nirgends benutzt.
- **Leere Texte im Code:** Die englische Textdatei enthält rund 770 Schlüssel ohne Verwendung, von `ui_password` über `ui_spindle` bis `ui_core_dump_name`.

## Bewertung: 19 von 40, Vorschlag

| Kriterium | Punkte | Grund |
|---|--:|---|
| Spielgefühl | 5 | Läuft flüssig, die Vögel sind groß und gut zu erkennen, Treffer zählen genau dort, wo das Fadenkreuz steht, Combos und Punkte geben Rückmeldung, und die Wertung kommt von selbst. Abzug: Es ist wenig los, in 120 Sekunden war das Feld 18 Sekunden leer. Bosse kommen fast ohne Pause und sind nach drei Sekunden wieder weg, der Nebel ist unsichtbar, Gegenstände reagieren nicht, und nach einer Pause sind fast alle Vögel verschwunden. |
| Präsentation | 4 | Stimmungsvolle Farbverläufe und saubere, unterscheidbare Vögel. Abzug: Die Kulisse besteht aus zwei Reihen gleicher Hügel und wenigen einfachen Formen, auf allen drei Karten fast dieselben, die Laterne schwebt über der Glocke. Die Menüs sind Text in Kästen, das Pausenmenü ist kaum lesbar, Meldungen werden abgeschnitten oder liegen übereinander, und Deutsch und Englisch sind gemischt. |
| Codequalität | 4 | Spielregeln wie Punkte, Waffe und Zufall liegen getrennt von der Darstellung, kein `any`, Typprüfung, Lint und Build ohne Befund. Abzug: nur 22 kurze Tests, `PlayScene.ts` trägt mit 1 891 Zeilen fast das ganze Spiel. Die Auswahl der Vögel steht doppelt im Code, einmal als eigenes Modul, das niemand benutzt. Dazu rund 770 sinnlose Textschlüssel, und 28 Dateien verfehlen die eigene Formatvorgabe. |
| Umfang | 6 | Sechs Modi, drei Karten, zehn Zielarten, drei Bosse, neun Ereignisse, 17 Erfolge, Level, Highscores, Statistik, Tages-Challenge, ein Tutorial mit Übungsvogel, Deutsch und Englisch. Abzug: Vieles ist nur dem Namen nach da, vor allem Kettenreaktionen, Nebel und die Eigenheiten der Bosse. Drei weitere Ereignisse sind angelegt, kommen aber nie vor, das Menü zeigt nur neun der 17 Erfolge, und Blitz hat dieselbe Combo-Zeit wie alle anderen Modi, obwohl das Menü eine kürzere verspricht. |

Die Bewertung ist ein Vorschlag nach demselben Verfahren wie bei den übrigen Moorhuhn-Läufen, nach einem Bildvergleich mit den Nachbarn in der Rangfolge; der Betreiber hat sie noch nicht bestätigt. Sie liegt unter allen fertigen Moorhuhn-Läufen und über dem disqualifizierten von Qwen3.6-27B.

## Zu den Protokolldateien

- **`requests.jsonl`:** Eine Zeile je Anfrage aus Sicht des Messpunkts, unverändert. `at` ist der Beginn in UTC. Aus dem fortlaufenden Protokoll des Messpunkts sind genau die 125 Zeilen dieses Laufs übernommen.
- **`engine.log`:** Das Protokoll von radiance vom Start des Dienstes um 09:19 bis nach dem Lauf, mit Uhrzeit
- **`counters.log`:** Die Zähler für Tokens und Entwürfe, einmal nach dem Lauf abgefragt
- **`watchdog.log`:** Wann die Wache anfragte
- **`config/`:** Konfiguration, Startskript, Messpunkt, Rezept der Umwandlung, Prüfsumme der Gewichte und `system.txt`

Der Benutzerordner ist in den Dateien durch `$HOME` ersetzt. Die Protokolle enthalten keine Prompt- oder Antworttexte. Das Chatprotokoll von pi enthält sie und liegt deshalb nicht im Repo. `dev.log` aus dem Projektordner fehlt hier, weil es Netzwerkadressen enthält.
