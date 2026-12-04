# -*- coding: utf-8 -*-
"""Schreibt das Engine-Protokoll von Strata mit Uhrzeit mit, ohne den Server anzufassen.

Aufruf, bevor der Lauf beginnt (Strata laeuft schon):

    python -X utf8 scripts/strata_mitschrift.py --out evidence/logs/<slug>.log
    python -X utf8 scripts/strata_mitschrift.py --profil iq3_s-200k-r9700 --out evidence/logs/<slug>.log

Ohne --profil liest es das Preset "IQ3_S 200K" (RTX 5080), mit --profil iq3_s-200k-r9700
das Preset "IQ3_S 200K R9700" (R9700). Beenden mit Strg+C, wenn der Lauf vorbei ist.

Strata schreibt je Anfrage selbst eine Zeile mit exakten Millisekunden in sein
Engine-Protokoll (launch/<profil>.engine.log), zum Beispiel

    strata serve: prompt 23055 tokens = 16384 reused + 6671 read in 4199 ms
      (1588.8 tok/s), 4452 generated in 99208 ms (44.9 tok/s), drafts accepted
      1236 of 2199, 2 checkpoints

Diese Zeilen sind die Messung. Was ihnen fehlt, ist die Uhrzeit, und die braucht
das Arbeitsfenster. Dieses Skript liest die Dateien nur: es haengt sich nicht
zwischen VS Code und Server, schickt keine Anfrage an Strata und aendert an den
Dateien nichts. Jede neue Zeile landet unveraendert in --out, mit der Uhrzeit davor,
zu der sie in der Datei erschien (Abfrage alle 0,5 s). Das Format folgt dem
Halogen-Protokoll: erste Zeile "===== Start JJJJ-MM-TT HH:MM:SS =====", danach
"HH:MM:SS <Zeile>".

Dazu kommt das Protokoll des Servers (runtime/launch-<profil>.server.log), dessen
Zeilen als "HH:MM:SS [server] <Zeile>" erscheinen. Es hat je Antwort an VS Code
genau eine Zeile "[strata] done: ...", und es sagt, wenn das Denken an eine Grenze
stiess ("thinking budget reached", "reached max tokens while still thinking").
Eine Antwort, deren Denken ein Budget schloss, steht im Engine-Protokoll als zwei
Zeilen: erst das Denken, dann der Abschluss mit der Antwort.

Davor steht ein Kopf mit "# ": die letzte Startzeile der Engine (vollstaendige
Kommandozeile), die Engine-Version, Grafikkarte und Treiber, freier Speicher,
die Einstellungen aus der Run-Config, die den Lauf bestimmen, und die Version von
VS Code. Den API-Schluessel schreibt das Skript nicht mit.
"""
import argparse
import ctypes
import datetime
import io
import json
import os
import subprocess
import sys
import time

STRATA = os.path.join(os.environ.get("LOCALAPPDATA", ""), "Strata", "launch")
CONFIG_KEYS = ("model_name", "port", "gpu", "answer_room", "reasoning_effort", "reasoning_budget_tokens",
               "sampling", "parallel", "max_tokens")


def now():
    return datetime.datetime.now()


def run(cmd):
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, timeout=20, shell=isinstance(cmd, str))
        return out.stdout.strip()
    except Exception as e:                     # der Kopf ist Beiwerk; ein fehlendes Werkzeug haelt nichts auf
        return "nicht lesbar (%s)" % e


def ram():
    class MS(ctypes.Structure):
        _fields_ = [("dwLength", ctypes.c_ulong), ("dwMemoryLoad", ctypes.c_ulong),
                    ("ullTotalPhys", ctypes.c_ulonglong), ("ullAvailPhys", ctypes.c_ulonglong),
                    ("ullTotalPageFile", ctypes.c_ulonglong), ("ullAvailPageFile", ctypes.c_ulonglong),
                    ("ullTotalVirtual", ctypes.c_ulonglong), ("ullAvailVirtual", ctypes.c_ulonglong),
                    ("ullAvailExtendedVirtual", ctypes.c_ulonglong)]
    try:
        m = MS()
        m.dwLength = ctypes.sizeof(MS)
        ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m))
        return "%.1f GiB frei von %.1f GiB" % (m.ullAvailPhys / 2 ** 30, m.ullTotalPhys / 2 ** 30)
    except Exception as e:
        return "nicht lesbar (%s)" % e


def last_engine_start(engine_log):
    """Die letzte Zeile "[strata] <Zeit> engine started: <exe> --serve ..." der Datei."""
    found = None
    with io.open(engine_log, encoding="utf-8", errors="replace") as f:
        for line in f:
            if "] " in line and " engine started: " in line:
                found = line.rstrip("\n")
    return found


def engine_version(start_line):
    if not start_line:
        return None
    exe = start_line.split(" engine started: ", 1)[1].split(" --serve", 1)[0]
    try:
        return json.load(io.open(os.path.join(os.path.dirname(exe), "BUILD.json"), encoding="utf-8")).get("version")
    except Exception:
        return None


def header(engine_log, config):
    lines = []
    start = last_engine_start(engine_log)
    lines.append("Engine-Protokoll: %s" % engine_log)
    lines.append("Engine-Version: %s" % engine_version(start))
    lines.append("Letzter Engine-Start: %s" % (start or "keiner in der Datei"))
    try:
        cfg = json.load(io.open(config, encoding="utf-8"))
        lines.append("Run-Config %s: %s" % (os.path.basename(config),
                                            json.dumps({k: cfg.get(k) for k in CONFIG_KEYS if k in cfg},
                                                       ensure_ascii=False)))
    except Exception as e:
        lines.append("Run-Config nicht lesbar (%s)" % e)
    # Die Karte, die die Engine treibt: das Paket steht im Pfad der Startzeile (...-cuda-cuda13, ...-hip-rx9070).
    # nvidia-smi kennt nur die NVIDIA-Karte; fuer AMD fragt das Skript Windows nach Name, Treiber und belegtem VRAM.
    if start and "-hip-" in start.split(" --serve", 1)[0]:
        lines.append("GPU: %s" % " ".join(run(
            ["powershell", "-NoProfile", "-Command",
             "$v=Get-CimInstance Win32_VideoController | Where-Object { $_.PNPDeviceID -like 'PCI\\VEN_1002*' };"
             "$u=(Get-Counter '\\GPU Adapter Memory(*)\\Dedicated Usage').CounterSamples | Sort-Object CookedValue -Descending;"
             "'{0}, Treiber {1}, belegt je Adapter (GiB): {2}' -f ($v.Name -join '/'), ($v.DriverVersion -join '/'),"
             " (($u | ForEach-Object { [math]::Round($_.CookedValue/1GB,2) }) -join ' / ')"]).split()))
    else:
        lines.append("GPU: %s" % run(["nvidia-smi", "--query-gpu=name,driver_version,memory.total,memory.used,"
                                      "memory.free,pcie.link.gen.max,pcie.link.width.max", "--format=csv,noheader"]))
    lines.append("RAM: %s" % ram())
    lines.append("VS Code: %s" % " ".join(run("code --version").split()))
    lines.append("Mitschrift: %s, Abfrage alle 0,5 s, Zeilen unveraendert" % os.path.basename(__file__))
    return ["# " + x for x in lines]


class Tail:
    """Eine Datei ab ihrem jetzigen Ende, Zeile fuer Zeile. Wird sie neu angelegt (kleiner
    als gelesen), geht es am Anfang weiter; fehlt sie noch, wird spaeter erneut geschaut."""

    def __init__(self, path, prefix):
        self.path, self.prefix, self.f, self.pos, self.rest = path, prefix, None, 0, b""
        if os.path.exists(path):
            self.f = io.open(path, "rb")
            self.f.seek(0, os.SEEK_END)
            self.pos = self.f.tell()

    def lines(self):
        if not os.path.exists(self.path):
            return []
        if self.f is None or os.path.getsize(self.path) < self.pos:
            if self.f is not None:
                self.f.close()
            self.f, self.pos, self.rest = io.open(self.path, "rb"), 0, b""
        chunk = self.f.read()
        if not chunk:
            return []
        self.pos = self.f.tell()
        self.rest += chunk
        *done, self.rest = self.rest.split(b"\n")
        return [self.prefix + raw.decode("utf-8", "replace").rstrip("\r") for raw in done]

    def close(self):
        if self.f is not None:
            self.f.close()


def follow(tails, out, interval=0.5):
    n = 0
    try:
        while True:
            stamp = now().strftime("%H:%M:%S")
            wrote = False
            for t in tails:
                for line in t.lines():
                    out.write("%s %s\n" % (stamp, line))
                    wrote = True
                    if line.startswith("strata serve: prompt "):
                        n += 1
            if wrote:
                out.flush()
            time.sleep(interval)
    except KeyboardInterrupt:
        pass
    finally:
        for t in tails:
            t.close()
    return n


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--out", required=True, help="Zieldatei, z. B. evidence/logs/<slug>.log")
    ap.add_argument("--profil", default="iq3_s-200k",
                    help="Kurzname des Launch-Presets: iq3_s-200k (RTX 5080, CUDA) oder iq3_s-200k-r9700 (R9700, HIP); "
                         "daraus folgen die drei Pfade unten, wenn sie nicht eigens angegeben sind")
    ap.add_argument("--engine-log", default=None)
    ap.add_argument("--server-log", default=None)
    ap.add_argument("--config", default=None)
    a = ap.parse_args()
    a.engine_log = a.engine_log or os.path.join(STRATA, a.profil + ".engine.log")
    a.server_log = a.server_log or os.path.join(os.path.dirname(STRATA), "runtime", "launch-%s.server.log" % a.profil)
    a.config = a.config or os.path.join(STRATA, a.profil + ".json")
    if not os.path.exists(a.engine_log):
        sys.exit("Engine-Protokoll nicht gefunden: %s" % a.engine_log)
    if not os.path.exists(a.server_log):
        print("Hinweis: Server-Protokoll %s fehlt noch; es wird mitgeschrieben, sobald es da ist." % a.server_log)
    if os.path.exists(a.out) and os.path.getsize(a.out) > 0:
        sys.exit("%s gibt es schon. Ein Lauf, eine Datei: anderen Namen waehlen oder die alte wegraeumen." % a.out)

    with io.open(a.out, "w", encoding="utf-8", newline="\n") as out:
        out.write("===== Start %s =====\n" % now().strftime("%Y-%m-%d %H:%M:%S"))
        for line in header(a.engine_log, a.config):
            out.write(line + "\n")
        out.write("# Server-Protokoll: %s (Zeilen mit [server])\n" % a.server_log)
        out.flush()
        print("Mitschrift laeuft: %s + %s -> %s" % (a.engine_log, a.server_log, a.out))
        print("Beenden mit Strg+C, wenn der Lauf vorbei ist.")
        n = follow([Tail(a.engine_log, ""), Tail(a.server_log, "[server] ")], out)
        out.write("===== Ende %s, %d Antworten mitgeschrieben =====\n" % (now().strftime("%Y-%m-%d %H:%M:%S"), n))
    print("\nFertig: %d Antworten in %s" % (n, a.out))


if __name__ == "__main__":
    main()
