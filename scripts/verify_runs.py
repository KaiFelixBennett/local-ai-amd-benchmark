# -*- coding: utf-8 -*-
"""Rechnet jede veroeffentlichte Zahl aus dem Rohprotokoll nach.

Aufruf:
    python -X utf8 scripts/verify_runs.py            # pruefen
    python -X utf8 scripts/verify_runs.py --write    # data/runs.json neu schreiben

Der Sinn: wer den Zahlen auf benchmark.securesight.ai nicht glaubt, laedt dieses
Repo, laesst das Skript laufen und bekommt dieselben Werte - oder eben nicht.

Zwei Regeln, die jede Zahl hier bestimmen:

1. Nur Antworten ab 200 Tokens zaehlen. Kurze Antworten erzeugen im Protokoll
   Ausreisser bis zu 1 000 000 t/s (ein Token in nahezu null Millisekunden).
   Solche Zeilen sind keine Messung, sondern ein Rundungsartefakt.

   Fuer Prompts gilt eine eigene Schwelle, siehe Regel 3.

2. Perzentile nach Rangplatz (nearest-rank) auf der sortierten Liste, nicht
   interpoliert. p10 ist der ceil(0,10 * n)-te Wert, einsbasiert gezaehlt.

   Hier stand frueher floor(0,10 * n) auf einem nullbasierten Feld. Das ist um
   einen Platz daneben, sobald n * anteil glatt aufgeht - bei 30 gewerteten
   Antworten und p10 also genau dann, wenn es zaehlt. Nachgemessen beim
   Clair-Obscure-Lauf von Qwen3.8-27B: p10 stand bei 18,03 statt 15,55, p90
   bei 35,31 statt 34,22.

3. Beim Prefill zaehlen nur Anfragen mit mindestens GROSS NEUEN Tokens, in
   jedem Lauf und jedem Protokollformat. Neu heisst: vom Server wirklich
   gelesen, ohne den Teil aus dem Prompt-Cache. Im Agentenbetrieb bringt eine
   Anfrage meist nur wenige hundert neue Tokens mit; ein Median ueber alle
   beschreibt diese kleinen Schritte und nicht, wie schnell ein Prompt gelesen
   wird. Bis zum 17.12.2026 stand hier der Median ueber alle Anfragen und bei
   vier Laeufen daneben der ab 8192 neuen Tokens. Beides ersetzt die Grenze
   von 8000. Geprueft werden Median, Maximum, Anzahl und die Grenze selbst.

4. Beim Lauf mit Halogen schreibt ein Proxy zwischen VS Code und Server jede
   Anfrage mit Uhrzeit ins Protokoll. Daraus kommen die gesendeten Anfragen und
   das Arbeitsfenster: erste Anfrage bis letzte Antwort, ohne die Pausen ueber
   60 Sekunden, in denen keine Anfrage offen war.

5. Beim Lauf mit Strata gibt es keinen Proxy. Die Engine schreibt je Antwort
   selbst eine Zeile mit Tokens und ganzen Millisekunden fuer Lesen und
   Erzeugen; Decode und Prefill werden daraus hier gerechnet (die Raten in
   Klammern sind auf eine Stelle gerundet). scripts/strata_mitschrift.py
   schreibt die Zeilen mit Uhrzeit mit. Die Uhrzeit ist das ENDE der Anfrage,
   ihr Beginn liegt Lese- plus Erzeugungszeit davor. Daraus das Arbeitsfenster
   wie in Regel 4; die Anfragen sind die beantworteten, gesendete sieht ohne
   Proxy niemand.

6. Beim Lauf mit Abyss liegt der Beleg als Ordner unter evidence/logs/. Gelesen
   wird nur requests.jsonl: je beantwortete Anfrage eine JSON-Zeile aus /metrics
   des Servers. Decode sind output_tokens durch decode_ms, Prefill die neuen
   Prompt-Tokens (prompt_tokens minus reused) durch prompt_ms. "time" ist der
   BEGINN der Anfrage, duration_s ihre Dauer; offen ist sie also von time bis
   time + duration_s, das Arbeitsfenster folgt daraus wie in Regel 4. Die Datei
   enthaelt alle Anfragen des Servers, auch solche vor dem Lauf. Wo der Lauf
   beginnt, steht in ABYSS_LAUFBEGINN - beim DeepSeek-V4.1-Flash-Lauf mit der
   Auftragsanfrage um 16:06:47; die Anfrage um 15:59:15 war ein Test beim
   Einrichten und zaehlt nicht.

7. Beim Abyss-Lauf vom 16.12.2026 schickte eine Wache auf dem Server alle zwei
   Minuten eine Probe: rund 30 Prompt-Tokens, ein Ausgabetoken. Sie stehen in
   requests.jsonl, weil die Datei nicht bearbeitet ist, zaehlen aber nirgends
   mit. Jede Probe warf ausserdem den Prompt-Cache des Agenten hinaus, und der
   musste sein Gespraech neu einlesen. Dafuer zieht der Betreiber ABZUG Minuten
   vom Arbeitsfenster ab. Was das Neueinlesen wirklich gekostet hat, rechnet
   scripts/parse_logs.py nach (Note 8): 35,7 Minuten.

8. Beim Lauf mit Paiton (vLLM) nennt der Server keine Zeiten je Anfrage. Gemessen
   hat sie ein kleiner Messpunkt auf demselben Rechner, config/llm-meter.mjs im
   Belegordner. requests.jsonl hat je Anfrage eine Zeile: "at" ist der Beginn in
   UTC, ttftS die Zeit bis zum ersten Token, decodeS die Zeit von da bis zum
   Ende, totalS die ganze Dauer. Decode sind die Tokens NACH dem ersten durch
   decodeS, Prefill die neuen Prompt-Tokens (prompt minus reused) durch ttftS.
   Darin steckt auch der erste Erzeugungsschritt, die Prefill-Rate ist also
   eher zu niedrig. Nicht gezaehlt werden vom Server abgelehnte Anfragen (Status
   ungleich 200) und die in METER_FREMD genannten, die nicht vom Agenten kamen.
   Fuer die beiden Laeufe mit radiance gilt dieselbe Regel. radiance schreibt zwar eigene
   Raten ins Protokoll, aber gerundet; sie dienen nur als Gegenprobe (LAUF.md).

9. Die Laeufe mit Kapitsa auf dem Mac Studio haben dasselbe Format, erzeugt von
   scripts/kapitsa_timeline.py: Tokens und Zeiten aus dem Protokoll von Kapitsa,
   die Uhrzeit aus der Sitzung von Claude Code; jede Zeile traegt zusaetzlich
   "thread". Im Lauf vom 18.12.2026 liefen bis zu drei Anfragen gleichzeitig.
   Dann zaehlt fuer jede Antwort die Summe: ihre eigene Rate plus die Raten aller
   Antworten, die zur selben Zeit liefen, jede gewichtet mit dem Anteil der
   Ueberschneidung. Prefill ebenso ueber gleichzeitig einlesende Anfragen.

10. Die Laeufe mit gufo liegen als server.log in einem Belegordner. Je fertige
   Anfrage gibt es eine Zeile "event=completed" mit den Zahlen des Servers:
   prefill_tokens sind die neu gelesenen Prompt-Tokens, ttft_ms die Zeit bis zum
   ersten Token, duration_ms die ganze Dauer. Gelesen wird wie in Regel 8:
   Prefill sind prefill_tokens durch ttft_ms, Decode die Tokens NACH dem ersten
   durch duration_ms minus ttft_ms. gufos eigene prefill_tps und decode_tps
   dienen nur als Gegenprobe. Zaehlen nur Anfragen mit status=200 und
   outcome=completed. Offen ist eine Anfrage von ihrer Zeile "event=received"
   bis "event=completed"; das Arbeitsfenster folgt daraus wie in Regel 4.
"""
import io
import os
import re
import csv
import sys
import json
import hashlib
import statistics as st

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# "prompt eval time" enthaelt ebenfalls "eval time" - der Lookbehind trennt beide.
DECODE = re.compile(
    r"(?<!prompt )eval time\s*=\s*[\d.]+ ms /\s*(\d+) tokens.*?([\d.]+) tokens per second")
PREFILL = re.compile(
    r"prompt eval time\s*=\s*[\d.]+ ms /\s*(\d+) tokens.*?([\d.]+) tokens per second")

# Halogen schreibt je Antwort genau eine Zeile, Decode und Prefill zusammen:
#   serve_api: mtp 1312 tok in 38.08s = 34.45 t/s | 827 rounds, commit 1.59/round
#     | prompt 127986 (127215 cached), prefill 1.99s | detok 47us/tok
# Die Rundenangabe fehlt, wenn die Antwort ohne Spekulation lief. Eine
# Prefill-Rate steht nicht darin; sie ist hier die Zahl der neuen Prompt-Tokens
# (prompt minus cached) geteilt durch die gemeldete Prefill-Zeit.
# Seit Halogen 0.23 steht hinter den gecachten Tokens ihr Anteil: "(6898 cached, 98.7%)".
HALOGEN = re.compile(
    r"^serve_api: mtp (\d+) tok in [\d.]+s = ([\d.]+) t/s"
    r"(?: \| \d+ rounds, commit [\d.]+/round)?"
    r" \| prompt (\d+)(?: \((\d+) cached(?:, [\d.]+%)?\))?, prefill ([\d.]+)s", re.M)

# gufo (Regel 10): die Anfragezeilen seines Kanals [http], eingegangen und fertig.
GUFO = re.compile(
    r"^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d) \[\w+\] \[http\] request=(\S+) event=(received|completed)"
    r" method=POST path=/v1/chat/completions(.*)$", re.M)

# Strata schreibt je Antwort eine Zeile in sein Engine-Protokoll, mit Uhrzeit
# davor, wenn scripts/strata_mitschrift.py sie mitgeschrieben hat (Regel 5).
# Gruppen: 1-3 Uhrzeit, 4 Prompt, 5 wiederverwendet, 6 gelesen, 7 Lese-ms,
# 8 erzeugt, 9 Erzeugungs-ms. Gleichlautend mit STRATA in scripts/parse_logs.py.
STRATA = re.compile(
    r"^(?:(\d\d):(\d\d):(\d\d) )?strata serve: prompt (\d+) tokens = (\d+) reused \+ (\d+) read"
    r" in (\d+) ms \([\d.]+ tok/s\), (\d+) generated in (\d+) ms \([\d.]+ tok/s\)"
    r"(?:, drafts accepted (\d+) of (\d+))?", re.M)

MINDEST = 200
GROSS = 8000        # Regel 3, neue Tokens je Anfrage, alle Formate
PAUSE = 60          # Regel 4, Sekunden

# Regel 6: Beginn des Laufs je Abyss-Belegordner (Uhrzeit "ts" der Auftragsanfrage).
# Unabhaengig von ABYSS_RUN_START in scripts/parse_logs.py gefuehrt.
ABYSS_LAUFBEGINN = {
    "deepseek-v41-flash-moorhuhn-abyss-r9700-cachyos-pi": "2026-12-03T16:06:47",
    "deepseek-v41-flash-1214-moorhuhn-abyss-r9700-cachyos-pi": "2026-12-16T13:44:46",
}

# Regel 7: Minuten, die der Betreiber vom Arbeitsfenster abzieht.
ABZUG = {
    "deepseek-v41-flash-1214-moorhuhn-abyss-r9700-cachyos-pi": 35,
}

# Regel 8: beantwortete Anfragen, die nicht vom Agenten kamen. Beim Lauf vom
# 17.12.2026 der Nachbau der gescheiterten Zusammenfassung um 13:35:36.
METER_FREMD = {
    "qwen4-35b-moorhuhn-paiton-r9700-cachyos-pi": {"chatcmpl-9d51f94994c26157"},
}

STARTZEILE = re.compile(r"^===== Start \d{4}-\d\d-\d\d (\d\d):(\d\d):(\d\d) =====", re.M)
PROXYZEILE = re.compile(r"^(\d\d):(\d\d):(\d\d) (?:\[#(\d+)\] )?(.*)$", re.M)


def proxy(text):
    """Regel 4: gesendete Anfragen und Arbeitsfenster aus den Zeilen des Proxys."""
    s = STARTZEILE.search(text)
    if not s:
        return None
    vorher = int(s.group(1)) * 3600 + int(s.group(2)) * 60 + int(s.group(3))
    tage = 0
    marken = []
    for m in PROXYZEILE.finditer(text):
        sek = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + int(m.group(3)) + tage * 86400
        if sek < vorher - 3600:          # Mitternacht
            tage += 1
            sek += 86400
        vorher = sek
        was = m.group(5)
        if was.startswith("Anfrage /v1/chat/completions:"):
            marken.append((sek, 0, m.group(4) or ""))
        elif was.startswith("fertig:") or "FEHLER" in was or "getrennt" in was:
            marken.append((sek, 1, m.group(4) or ""))
    anfragen = [x for x in marken if x[1] == 0]
    if not anfragen:
        return None
    marken.sort()
    offen, pausen, ende = set(), 0.0, None
    for sek, art, nr in marken:
        if art == 0:
            if not offen and ende is not None and sek - ende > PAUSE:
                pausen += sek - ende
            offen.add(nr)
        else:
            offen.discard(nr)
            ende = sek
    return {"anfragen": len(anfragen),
            "arbeitsfenster_min": (marken[-1][0] - anfragen[0][0] - pausen) / 60.0}

def strata_fenster(text, zeilen):
    """Regel 5: beantwortete Anfragen und Arbeitsfenster aus den Uhrzeiten der Mitschrift."""
    s = STARTZEILE.search(text)
    if not s or not zeilen or zeilen[0].group(1) is None:
        return None
    vorher = int(s.group(1)) * 3600 + int(s.group(2)) * 60 + int(s.group(3))
    tage = 0
    spannen = []
    for m in zeilen:
        sek = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + int(m.group(3)) + tage * 86400
        if sek < vorher - 3600:          # Mitternacht
            tage += 1
            sek += 86400
        vorher = sek
        spannen.append((sek - (int(m.group(7)) + int(m.group(9))) / 1000.0, sek))
    spannen.sort()
    pausen, ende = 0.0, None
    for anfang, schluss in spannen:
        if ende is not None and anfang - ende > PAUSE:
            pausen += anfang - ende
        ende = schluss if ende is None else max(ende, schluss)
    return {"anfragen": len(spannen),
            "arbeitsfenster_min": (ende - spannen[0][0] - pausen) / 60.0}


def gufo_anfragen(text):
    """Regel 10: beantwortete Anfragen mit Beginn und Ende in Sekunden."""
    from datetime import datetime
    beginn, anfragen = {}, []
    for m in GUFO.finditer(text):
        t = datetime.strptime(m.group(1), "%Y-%m-%d %H:%M:%S").timestamp()
        if m.group(3) == "received":
            beginn[m.group(2)] = t
            continue
        f = dict(re.findall(r"(\w+)=(\S+)", m.group(4)))
        if f.get("status") == "200" and f.get("outcome") == "completed":
            f["anfang"] = beginn.get(m.group(2), t - float(f["duration_ms"]) / 1000.0)
            f["ende"] = t
            anfragen.append(f)
    return anfragen


def gufo_fenster(anfragen):
    """Regel 10: offen von event=received bis event=completed; Pausen wie in Regel 4."""
    if not anfragen:
        return None
    spannen = sorted((a["anfang"], a["ende"]) for a in anfragen)
    pausen, ende = 0.0, None
    for anfang, schluss in spannen:
        if ende is not None and anfang - ende > PAUSE:
            pausen += anfang - ende
        ende = schluss if ende is None else max(ende, schluss)
    return {"anfragen": len(spannen),
            "arbeitsfenster_min": (ende - spannen[0][0] - pausen) / 60.0}


def abyss_anfragen(pfad):
    """Regel 6: die Anfragen des Laufs aus requests.jsonl, ab ABYSS_LAUFBEGINN."""
    ordner = os.path.basename(os.path.dirname(pfad))
    beginn = ABYSS_LAUFBEGINN.get(ordner, "")
    anfragen = []
    with io.open(pfad, encoding="utf-8") as f:
        for zeile in f:
            if not zeile.strip():
                continue
            a = json.loads(zeile)
            probe = a["prompt_tokens"] < 100 and a["output_tokens"] <= 1      # Regel 7
            if a["ts"] >= beginn and not probe:
                anfragen.append(a)
    return anfragen


def abyss_fenster(anfragen):
    """Regel 6: offen von time bis time + duration_s; Pausen wie in Regel 4."""
    if not anfragen:
        return None
    spannen = sorted((a["time"], a["time"] + a["duration_s"]) for a in anfragen)
    pausen, ende = 0.0, None
    for anfang, schluss in spannen:
        if ende is not None and anfang - ende > PAUSE:
            pausen += anfang - ende
        ende = schluss if ende is None else max(ende, schluss)
    return {"anfragen": len(spannen),
            "arbeitsfenster_min": (ende - spannen[0][0] - pausen) / 60.0}


def meter_anfragen(pfad):
    """Regel 8: beantwortete Anfragen des Agenten; None, wenn die Datei kein llm-meter ist."""
    ordner = os.path.basename(os.path.dirname(pfad))
    with io.open(pfad, encoding="utf-8") as f:
        zeilen = [json.loads(z) for z in f if z.strip()]
    if not zeilen or "ttftS" not in zeilen[0]:
        return None
    fremd = METER_FREMD.get(ordner, set())
    return [z for z in zeilen if z["status"] == 200 and z["id"] not in fremd]


def summen(anfragen):
    """Regel 9: je Anfrage die summierte Prefill- und Decode-Rate, nach id."""
    from datetime import datetime
    sp = []
    for a in anfragen:
        t0 = datetime.fromisoformat(a["at"].replace("Z", "+00:00")).timestamp()
        t1 = t0 + a["ttftS"]; t2 = t1 + a["decodeS"]; neu = a["prompt"] - a["reused"]
        sp.append((a["id"], t0, t1, neu / a["ttftS"] if neu > 0 and a["ttftS"] > 0 else None,
                   t1, t2, (a["output"] - 1) / a["decodeS"] if a["output"] > 1 and a["decodeS"] > 0 else None))
    pre, dec = {}, {}
    for i, (kennung, p0, p1, rp, d0, d1, rd) in enumerate(sp):
        if rp is not None:
            pre[kennung] = rp + sum(x[3] * (min(p1, x[2]) - max(p0, x[1])) / (p1 - p0)
                                    for j, x in enumerate(sp) if j != i and x[3] is not None and min(p1, x[2]) > max(p0, x[1]))
        if rd is not None:
            dec[kennung] = rd + sum(x[6] * (min(d1, x[5]) - max(d0, x[4])) / (d1 - d0)
                                    for j, x in enumerate(sp) if j != i and x[6] is not None and min(d1, x[5]) > max(d0, x[4]))
    return pre, dec


def meter_fenster(anfragen):
    """Regel 8: offen von at bis at + totalS; Pausen wie in Regel 4."""
    from datetime import datetime
    spannen = []
    for a in anfragen:
        t = datetime.fromisoformat(a["at"].replace("Z", "+00:00")).timestamp()
        spannen.append((t, t + a["totalS"]))
    spannen.sort()
    pausen, ende = 0.0, None
    for anfang, schluss in spannen:
        if ende is not None and anfang - ende > PAUSE:
            pausen += anfang - ende
        ende = schluss if ende is None else max(ende, schluss)
    return {"anfragen": len(spannen),
            "arbeitsfenster_min": (ende - spannen[0][0] - pausen) / 60.0}


# Welcher Lauf haengt an welchem Rohprotokoll
BELEGE = {
    "qwen36-27b-q6-moorhuhn-r9700":         "evidence/logs/qwen36-27b-q6-moorhuhn-r9700.log",
    "qwen38-27b-q4xl-moorhuhn-r9700":       "evidence/logs/qwen38-27b-q4xl-moorhuhn-r9700.log",
    "qwen38-27b-q6-clairobscure-r9700":     "evidence/logs/qwen38-27b-q6-clairobscur-r9700.log",
    "qwen38-flashnext-moorhuhn-evox2":      "evidence/logs/qwen38-flashnext-moorhuhn-evox2.log",
    "qwen38-flashnext-moorhuhn-halogen-evox2": "evidence/logs/qwen38-flashnext-moorhuhn-halogen-evox2.log",
    "qwen38-flashnext-moorhuhn-strata-rtx5080": "evidence/logs/qwen38-flashnext-moorhuhn-strata-rtx5080.log",
    "qwen38-flashnext-moorhuhn-strata-r9700-pi": "evidence/logs/qwen38-flashnext-moorhuhn-strata-r9700-pi.log",
    "qwen38-flashnext-clairobscure-evox2":  "evidence/logs/qwen38-flashnext-clairobscur-halo.log",
    "deepseek-v4-flash-clairobscure-evox2": "evidence/logs/deepseek-v4-flash-clairobscur-halo.log",
    "deepseek-v41-flash-moorhuhn-abyss-r9700-cachyos-pi":
        "evidence/logs/deepseek-v41-flash-moorhuhn-abyss-r9700-cachyos-pi/requests.jsonl",
    "deepseek-v41-flash-1214-moorhuhn-abyss-r9700-cachyos-pi":
        "evidence/logs/deepseek-v41-flash-1214-moorhuhn-abyss-r9700-cachyos-pi/requests.jsonl",
    "qwen4-35b-moorhuhn-paiton-r9700-cachyos-pi":
        "evidence/logs/qwen4-35b-moorhuhn-paiton-r9700-cachyos-pi/requests.jsonl",
    "nemochonk-nano-95b-moorhuhn-radiance-r9700-cachyos-pi":
        "evidence/logs/nemochonk-nano-95b-moorhuhn-radiance-r9700-cachyos-pi/requests.jsonl",
    "muse-glimmer-15-30b-moorhuhn-radiance-r9700-cachyos-pi":
        "evidence/logs/muse-glimmer-15-30b-moorhuhn-radiance-r9700-cachyos-pi/requests.jsonl",
    "qwen4-35b-moorhuhn-kapitsa-macstudio-claude":
        "evidence/logs/qwen4-35b-moorhuhn-kapitsa-macstudio-claude/requests.jsonl",
    "qwen4-35b-moorhuhn-openspec-kapitsa-macstudio-claude":
        "evidence/logs/qwen4-35b-moorhuhn-openspec-kapitsa-macstudio-claude/requests.jsonl",
    "deepseek-v41-flash-1214-moorhuhn-gufo-evox2-linux-pi":
        "evidence/logs/deepseek-v41-flash-1214-moorhuhn-gufo-evox2-linux-pi/server.log",
    "qwen38-flashnext-moorhuhn-halogen0239-evox2-linux-pi":
        "evidence/logs/qwen38-flashnext-moorhuhn-halogen0239-evox2-linux-pi/server.log",
}

# Laeufe aus llama-bench: eine Kennzahl je Einstellung, keine Verteilung. Die
# Zahlen stehen im Messbericht, es gibt kein Serverprotokoll dazu.
BERICHTE = {
    "laguna-s21-evox2":       "evidence/reports/laguna-s21-strix-halo-vulkan-benchmark.md",
    "qwen35-122b-a10b-evox2": "evidence/reports/qwen35-122b-a10b-strix-halo-vulkan-benchmark.md",
}


def r2(x):
    """Auf zwei Stellen, halbe Werte aufwaerts.

    Pythons eingebautes round() rundet zur geraden Zahl: round(21.755, 2)
    ergibt 21.75, JavaScript ergibt 21.76. Ohne feste Regel widersprechen sich
    verify_runs.py und harness/werkzeuge/lauf.mjs bei denselben Daten - und
    dann ist die ganze Nachrechnung wertlos.
    """
    from decimal import Decimal, ROUND_HALF_UP
    return float(Decimal(repr(x)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def rang(sortiert, anteil):
    """Perzentil nach Rangplatz - kein Interpolieren zwischen Nachbarn.

    Einsbasiert: der ceil(anteil * n)-te Wert. Gleichlautend mit percentile()
    in scripts/parse_logs.py; die beiden muessen im Gleichschritt bleiben.
    """
    import math
    n = len(sortiert)
    platz = int(math.ceil(n * anteil))
    return sortiert[min(n - 1, max(0, platz - 1))]


def aus_tabelle(pfad):
    """Messtabelle: eine Zeile je Aufgabe, Spalten wie im Serverprotokoll."""
    zeilen = list(csv.DictReader(io.open(pfad, encoding="utf-8-sig")))
    dec = [(int(z["gen_tokens"]), float(z["decode_ts"])) for z in zeilen if z.get("decode_ts")]
    pre = [(int(z["prompt_tokens"]), float(z["prefill_ts"])) for z in zeilen if z.get("prefill_ts")]
    return dec, pre


def messwerte(pfad):
    halogen, strata, abyss, gufo = [], [], [], []
    meter = meter_anfragen(pfad) if os.path.basename(pfad) == "requests.jsonl" else None
    if pfad.lower().endswith(".csv"):
        dec, pre = aus_tabelle(pfad)
    elif meter:
        spre, sdec = summen(meter) if "thread" in meter[0] else ({}, {})      # Regel 9
        dec = [(a["output"], sdec.get(a["id"], (a["output"] - 1) / a["decodeS"]))
               for a in meter if a["output"] > 1 and a["decodeS"] > 0]
        pre = [(a["prompt"] - a["reused"], spre.get(a["id"], (a["prompt"] - a["reused"]) / a["ttftS"]))
               for a in meter if a["prompt"] > a["reused"] and a["ttftS"] > 0]
    elif os.path.basename(pfad) == "requests.jsonl":
        abyss = abyss_anfragen(pfad)
        dec = [(a["output_tokens"], a["output_tokens"] * 1000.0 / a["decode_ms"])
               for a in abyss if a["output_tokens"] > 0 and a["decode_ms"] > 0]
        pre = []
        for a in abyss:
            neu = a["prompt_tokens"] - a["reused"]
            if neu > 0 and a["prompt_ms"] > 0:
                pre.append((neu, neu * 1000.0 / a["prompt_ms"]))
    else:
        text = io.open(pfad, encoding="utf-8", errors="replace").read()
        halogen = list(HALOGEN.finditer(text))
        strata = [] if halogen else list(STRATA.finditer(text))
        gufo = [] if (halogen or strata) else gufo_anfragen(text)
        if gufo:
            dec = [(int(a["generated_tokens"]),
                    (int(a["generated_tokens"]) - 1) * 1000.0 / (float(a["duration_ms"]) - float(a["ttft_ms"])))
                   for a in gufo if int(a["generated_tokens"]) > 1 and float(a["duration_ms"]) > float(a["ttft_ms"])]
            pre = [(int(a["prefill_tokens"]), int(a["prefill_tokens"]) * 1000.0 / float(a["ttft_ms"]))
                   for a in gufo if int(a["prefill_tokens"]) > 0 and float(a["ttft_ms"]) > 0]
        elif strata:
            dec = [(int(m.group(8)), int(m.group(8)) * 1000.0 / int(m.group(9)))
                   for m in strata if int(m.group(8)) > 0 and int(m.group(9)) > 0]
            pre = [(int(m.group(6)), int(m.group(6)) * 1000.0 / int(m.group(7)))
                   for m in strata if int(m.group(6)) > 0 and int(m.group(7)) > 0]
        elif halogen:
            dec = [(int(m.group(1)), float(m.group(2))) for m in halogen]
            pre = []
            for m in halogen:
                neu, sek = int(m.group(3)) - int(m.group(4) or 0), float(m.group(5))
                if neu > 0 and sek > 0:
                    pre.append((neu, neu / sek))
        else:
            dec = [(int(m.group(1)), float(m.group(2))) for m in DECODE.finditer(text)]
            pre = [(int(m.group(1)), float(m.group(2))) for m in PREFILL.finditer(text)]

    dg = sorted(v for n, v in dec if n >= MINDEST)
    # Regel 3: pre zaehlt in jedem Format die NEUEN Tokens je Anfrage. Auch
    # llama.cpp nennt in "prompt eval time" nur die wirklich gelesenen.
    pg = sorted(v for n, v in pre if n >= GROSS)
    if not dg:
        return None

    ergebnis = {
        "decode": {
            "median": r2(st.median(dg)),
            "p10": r2(rang(dg, 0.10)),
            "p90": r2(rang(dg, 0.90)),
            "peak": r2(dg[-1]),
            "n": len(dg),
        },
        "prefill": {
            "median": r2(st.median(pg)) if pg else None,
            "max": r2(pg[-1]) if pg else None,
            "n": len(pg),
            "min_new_tokens": GROSS,
        },
        # Tokens nur aus den gewerteten Antworten - dieselbe Grundmenge wie oben
        "tokens": sum(n for n, _ in dec if n >= MINDEST),
        "antworten_gesamt": len(dec),
    }
    if halogen:
        ergebnis["proxy"] = proxy(text)
    elif strata:
        ergebnis["proxy"] = strata_fenster(text, strata)
    elif meter:
        ergebnis["proxy"] = meter_fenster(meter)
    elif abyss:
        ergebnis["proxy"] = abyss_fenster(abyss)
    elif gufo:
        ergebnis["proxy"] = gufo_fenster(gufo)
    return ergebnis


def pruefsumme(pfad):
    h = hashlib.sha256()
    with open(pfad, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def main():
    schreiben = "--write" in sys.argv
    pfad = os.path.join(REPO, "data", "runs.json")
    runs = json.load(io.open(pfad, encoding="utf-8"))

    abweichungen = 0
    for r in runs:
        rel = BELEGE.get(r["slug"])
        if not rel:
            continue
        voll = os.path.join(REPO, rel.replace("/", os.sep))
        if not os.path.exists(voll):
            print("FEHLT: %s" % rel)
            abweichungen += 1
            continue

        m = messwerte(voll)
        if not m:
            print("KEINE MESSWERTE: %s" % rel)
            abweichungen += 1
            continue

        print("\n%s" % r["slug"])
        print("  Beleg: %s" % rel)
        for feld in ("median", "p10", "p90", "peak", "n"):
            alt, neu = (r.get("decode") or {}).get(feld), m["decode"][feld]
            gleich = alt == neu
            if not gleich:
                abweichungen += 1
            print("    decode.%-7s %-10s %s %s" % (feld, alt, neu, "ok" if gleich else "<- neu"))
        gleich = r.get("tokens") == m["tokens"]
        if not gleich:
            abweichungen += 1
        print("    %-15s %-10s %s %s" % ("tokens", r.get("tokens"), m["tokens"],
                                         "ok" if gleich else "<- neu"))
        for feld in ("median", "max", "n", "min_new_tokens"):
            alt, neu = (r.get("prefill") or {}).get(feld), m["prefill"][feld]
            gleich = alt == neu
            if not gleich:
                abweichungen += 1
            print("    prefill.%-14s %-10s %s %s" % (feld, alt, neu, "ok" if gleich else "<- neu"))
        # Regel 4: Anfragen und Arbeitsfenster, soweit das Protokoll einen Proxy hat.
        px = m.get("proxy")
        if px:
            px["arbeitsfenster_min"] -= ABZUG.get(r["slug"], 0)      # Regel 7
            for feld, neu in (("requests", px["anfragen"]), ("wall_minutes", int(round(px["arbeitsfenster_min"])))):
                alt = r.get(feld)
                gleich = alt == neu
                if not gleich:
                    abweichungen += 1
                print("    %-15s %-10s %s %s" % (feld, alt, neu, "ok" if gleich else "<- neu"))

        if schreiben:
            r["decode"] = m["decode"]
            r["prefill"] = m["prefill"]
            r["tokens"] = m["tokens"]
            r["evidence"] = {
                "log": rel,
                "sha256": pruefsumme(voll),
                "bytes": os.path.getsize(voll),
                "antworten_gesamt": m["antworten_gesamt"],
                "gewertet": m["decode"]["n"],
                "regel": "Antworten ab %d Tokens; Perzentile nach Rangplatz" % MINDEST,
            }

    # Die llama-bench-Laeufe bekommen ihren Messbericht als Beleg
    if schreiben:
        for r in runs:
            rel = BERICHTE.get(r["slug"])
            if not rel:
                continue
            voll = os.path.join(REPO, rel.replace("/", os.sep))
            if not os.path.exists(voll):
                print("FEHLT: %s" % rel)
                continue
            r["evidence"] = {
                "log": rel,
                "sha256": pruefsumme(voll),
                "bytes": os.path.getsize(voll),
                "regel": "Messbericht llama-bench pp512/tg128 mit allen Rohwerten",
            }

    if schreiben:
        io.open(pfad, "w", encoding="utf-8").write(
            json.dumps(runs, ensure_ascii=False, indent=1) + "\n")
        print("\ndata/runs.json neu geschrieben.")
    else:
        print("\n%d Abweichungen." % abweichungen)
        print("Mit --write werden die gemessenen Werte uebernommen.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
