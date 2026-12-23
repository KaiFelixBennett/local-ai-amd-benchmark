# -*- coding: utf-8 -*-
"""Re-derive every published throughput figure from the raw server logs.

Run it from the repository root with no arguments:

    python scripts/parse_logs.py

It reads every log in evidence/logs/, prints the table published in README.md, and
verifies each log against the checksum recorded in evidence/SHA256SUMS. Nothing in
this repository is hand-typed: if a number in the README disagrees with this script,
the script is right.

    python scripts/parse_logs.py --json   emit machine-readable output
    python scripts/parse_logs.py <file>   analyse one log of your own

Seven log formats are read, and the script tells them apart by their lines:

  llama.cpp  "prompt eval time" and "eval time" lines of llama-server.
  Halogen    one "serve_api: mtp" line per response from halogen-flash-server,
             for example
               serve_api: mtp 1312 tok in 38.08s = 34.45 t/s | 827 rounds, ...
                 | prompt 127986 (127215 cached), prefill 1.99s | detok 47us/tok
             Decode is the rate the server prints. The line gives no prefill rate,
             only the prompt size, the part of it served from the cache and the
             prefill time; the prefill rate is therefore the new prompt tokens
             (prompt minus cached) divided by that time, which is how llama.cpp
             computes its own figure too.

             For Halogen the script also prints the prefill in bands of new
             tokens per request, see note 4, and what its logging proxy
             recorded: the requests VS Code sent and the working window, see
             note 5.
  Strata     one "strata serve: prompt" line per response, which the engine
             writes to its own log, for example
               strata serve: prompt 23055 tokens = 16384 reused + 6671 read in
                 4199 ms (1588.8 tok/s), 4452 generated in 99208 ms (44.9 tok/s),
                 drafts accepted 1236 of 2199, 2 checkpoints
             The line gives tokens and whole milliseconds for both sides. Decode
             is the generated tokens over the generation time and prefill the
             tokens read over the reading time, both computed here: the rates in
             brackets are rounded to one place. No proxy sits in the request
             path; scripts/strata_mitschrift.py copies the engine log line by
             line with the wall clock time in front, see note 6.
  Abyss      a directory evidence/logs/<run>/ written by the capture service on
             the inference server (abyss-capture). Its requests.jsonl holds one
             JSON line per answered request, taken from the server's /metrics,
             for example
               {"ts": "2026-12-03T21:48:34", "time": 1796330914.49,
                "duration_s": 20.3, "finish": "stop", "prompt_tokens": 252202,
                "reused": 251173, "output_tokens": 416, "prompt_ms": 5961.3,
                "decode_ms": 13906.0, "drafts_accepted": 31, ...}
             Decode is the output tokens over the decode time and prefill the
             new prompt tokens (prompt minus reused) over the prompt time, both
             computed here. Server and engine log lie next to it as evidence
             but are not read, see note 7. Name the requests.jsonl to analyse it.
  llm-meter  a directory evidence/logs/<run>/ as well, but its requests.jsonl was
             written by llm-meter.mjs, a small gateway in front of vLLM, which
             reports no times per request itself, or radiance. One JSON line per request:
               {"id": "chatcmpl-...", "at": "2026-12-17T12:16:42.915Z",
                "status": 200, "prompt": 16834, "reused": 0, "output": 78,
                "ttftS": 1.656, "decodeS": 0.4, "totalS": 2.056, ...}
             Token counts are the server's own, the times are the gateway's, on
             the same machine. Decode is the tokens after the first one over the
             time from the first token to the end, prefill the new prompt tokens
             over the time to the first token, see note 9. The gateway's source
             lies in the run's config/ directory.
  gufo       a server.log of "gufo serve llm", read from evidence/logs/<run>/. One
             "[http] ... event=completed" line per finished request carries the
             server's own token counts and times, for example
               2026-12-21 11:32:32 [INFO] [http] request=r2 event=completed method=POST
                 path=/v1/chat/completions status=200 duration_ms=21619.5 outcome=completed
                 prompt_tokens=8533 prefill_tokens=8533 generated_tokens=139 finish=stop
                 ... ttft_ms=16092.8 prefill_tps=531.2 decode_tps=25.1 ...
             Read by the rule of llm-meter, see note 11.
  Kapitsa    a directory evidence/logs/<run>/ with kapitsa.log, the engine's own
             log, and a requests.jsonl in the format of llm-meter, built by
             scripts/kapitsa_timeline.py from that log and the agent's Claude Code
             session: token counts and prefill and decode times from Kapitsa, the
             wall clock times from the session. Each line also carries "thread"
             and "time". Read like llm-meter, but rates are summed over requests
             that ran at the same time, see note 10.
"""
from __future__ import print_function
import io
import os
import re
import sys
import json
import glob
import hashlib
import math
import statistics

PROMPT = re.compile(r"prompt eval time\s*=\s*([\d.]+) ms /\s*(\d+) tokens.*?([\d.]+) tokens per second")
EVAL = re.compile(r"(?<!prompt )eval time\s*=\s*([\d.]+) ms /\s*(\d+) (?:tokens|runs).*?([\d.]+) tokens per second")

# Two conventions govern every number in this repository. They are shared verbatim
# with scripts/verify_runs.py, which cross-checks data/runs.json against these same
# logs -- the two scripts must never disagree.
#
# 1. Only RESPONSES of 200 tokens or more count. Shorter ones produce outliers up to
#    1,000,000 t/s in the log (one token in near-zero milliseconds); those lines are
#    a rounding artefact, not a measurement.
#
#    Prompts have their own floor, see note 4.
# 2. Percentiles are nearest-rank on the sorted list, not interpolated: p10 is the
#    ceil(0.10 * n)-th value, counting from 1.
#
#    This used to read floor(0.10 * n) as a 0-based index, which is one place too high
#    whenever n * fraction lands on a whole number. With 30 scored responses -- the
#    Qwen3.8-27B Clair Obscur run -- that is exactly when it bites: p10 read 18.03
#    instead of 15.55 and p90 35.31 instead of 34.22.
# 3. Halves round up. Python's round() rounds to even (21.755 -> 21.75) while the
#    JavaScript side of the project rounds up (21.76). Without a fixed rule the two
#    disagree on the same data, which is how you lose an afternoon.
# 4. Prefill counts only requests that brought PREFILL_MIN_TOKENS NEW tokens or more,
#    in every run and every log format. New tokens are those the server had to read; the
#    part served from its prompt cache does not count. An agent run is mostly small
#    steps: on the Halogen log a request brings 654 new tokens in the median, and
#    requests with 32 to 511 new tokens took 1.46 s in the median. A median over all
#    requests describes those small steps and the fixed cost per request, not how fast a
#    prompt is read. Until 17 December 2026 this repository published the median over all
#    requests and, for four runs, the median from 8,192 new tokens up next to it. The
#    floor of 8,000 replaces both. Every log has at least four such requests; n is
#    printed and stored, because a median over four is weaker than one over sixty.
#    For every format but llama.cpp the script also prints time and rate as medians in the
#    bands below, small requests included.
MIN_TOKENS = 200
DECODE_MIN_TOKENS = MIN_TOKENS
PREFILL_MIN_TOKENS = 8000       # see note 4: new tokens per request, all formats
BANDS = (1, 32, 512, 2048, 8000, 32768)   # lower bounds of the prefill bands, note 4

# 5. Halogen only: a logging proxy sits between VS Code and the server. It writes one line
#    per event with the wall clock time in front, and the log starts with the date. Its
#    "Anfrage" lines are the requests VS Code sent, including those that got no answer.
#    The working window runs from the first request to the last answer, minus every pause
#    of more than PAUSE_SECONDS in which no request was open.
#
# 6. Strata only: there is no proxy. scripts/strata_mitschrift.py follows the engine log
#    and writes every line with the wall clock time at which it appeared, so a response
#    line carries the time its request ENDED. It started that line's reading plus
#    generation time earlier; a request waiting for the single slot is not counted as
#    open. The working window is then built as in note 5: first start to last end,
#    minus every pause of more than PAUSE_SECONDS in which no request was open. Without
#    a proxy the requests VS Code sent are not seen, only those answered.
#
# 7. Abyss only: requests.jsonl comes from the server's own request records, so it holds
#    every request the server answered, not only those of the run. ABYSS_RUN_START names
#    per run directory the start of the request that carried the task; earlier lines are
#    left out and listed as such. For the DeepSeek-V4.1-Flash run that is one request at
#    15:59:15, a test while the harness was set up (see the run's LAUF.md). "time" is the
#    START of a request -- time plus duration_s meets the server log's "done" line -- and
#    duration_s its wall time, so a request counts as open from time to time + duration_s.
#    The working window is then built as in note 5. The server and engine logs in the same
#    directory are not read: lines written before the capture started all carry its start
#    time.
#
# 8. Abyss only: during the run of 16 December a watchdog on the server sent a probe every
#    two minutes, one request with about 30 prompt tokens and max_tokens 1. They are in
#    requests.jsonl, because the file is not edited, but they are not work of the agent:
#    is_probe() leaves them out of every figure. The server keeps one conversation in its
#    prompt cache, so each probe also threw out the agent's, and the next request had to
#    read the whole conversation again. "reread" lists those requests: the prompt
#    continues the previous one, yet less than half of it came from the cache. Their
#    prefill rates are real measurements and stay in the median; the script prints the
#    median without them as well. The time they cost is the fault of the setup, not of the
#    model or the engine. OPERATOR_DEDUCTION names the minutes the operator takes off the
#    working window for it: 35, against 35.7 computed here up to the watchdog's restart of
#    the server at 16:10:36. Two more rereads followed, one after that restart and one
#    after a last probe at 16:21; the watchdog was repaired at 16:22:17. They are not
#    deducted, but "without the rereads" leaves them out too.
#
# 9. llm-meter only: vLLM prints throughput averages, not times per request, so a gateway on
#    the same machine took them. Three things follow. The time to the first token holds the
#    prefill plus one decoding step and any waiting, so the prefill rate is a lower bound
#    (in this run no request ever waited: the engine log shows one running, none waiting).
#    The first token falls into that time, so decode counts the tokens after it. And the
#    file holds every request the gateway passed on: those the server refused (status 400,
#    no tokens) are not answers and left out, and METER_LEFT_OUT names requests that were
#    answered but not sent by the agent. In the run of 17 December that is one: a replay of
#    the failed compaction, sent by hand at 13:35:36 to test the corrected limit (see the
#    run's LAUF.md). Requests with max_tokens 1, the watchdog's probes among them, are not
#    recorded by the gateway at all. The runs on radiance of 18 and 21 December went through the
#    same gateway and are read by the same rule; radiance prints rounded rates per response of its
#    own, which serve as a cross-check only.
#
# 10. Kapitsa only: the engine prints no wall clock time, so requests.jsonl takes it from the
#    Claude Code session (scripts/kapitsa_timeline.py). In the run of 18 December three
#    subagents worked next to the main thread, and up to three requests ran on the server's
#    slots at once. A single response's rate then shows only its share of the machine. The
#    published decode is therefore the summed rate: a response's own rate plus the rates of
#    all responses decoding at the same time, each weighted by the share of its decode time
#    they overlap. Prefill is summed the same way over requests reading at the same time. A
#    run without overlap keeps its own rates. Lines the session does not record, side requests
#    of Claude Code, carry an estimated end ("time": "estimated") between their neighbours.
#
# 11. gufo only: each finished request has one "event=completed" line with the
#    server's own counts and times. prefill_tokens are the prompt tokens the server had
#    to read (prompt_tokens minus cached_tokens), ttft_ms the time to the first token and
#    duration_ms the time from receiving the request to its last token. They are read by
#    the rule of note 9: prefill is prefill_tokens over the time to the first token, a
#    lower bound; decode counts the tokens after the first over the rest of the duration.
#    gufo prints prefill_tps and decode_tps itself; they serve as a cross-check only
#    (its decode_tps counts the first token too). Requests that did not end with status
#    200 and outcome "completed" are not answers and are left out. A request is open from
#    its "event=received" line to its "event=completed" line; the log has whole seconds.
PAUSE_SECONDS = 60
METER_LEFT_OUT = {
    "qwen4-35b-moorhuhn-paiton-r9700-cachyos-pi": ("chatcmpl-9d51f94994c26157",),
}
ABYSS_RUN_START = {
    "deepseek-v41-flash-moorhuhn-abyss-r9700-cachyos-pi": "2026-12-03T16:06:47",
    "deepseek-v41-flash-1214-moorhuhn-abyss-r9700-cachyos-pi": "2026-12-16T13:44:46",
}
OPERATOR_DEDUCTION = {      # run: (minutes, rereads counted up to, last forced reread before, reason)
    "deepseek-v41-flash-1214-moorhuhn-abyss-r9700-cachyos-pi":
        (35, "2026-12-16T16:10:36", "2026-12-16T16:30:00", "watchdog probes emptied the prompt cache"),
}
LOG_START = re.compile(r"^===== Start (\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d) =====", re.M)
PROXY_LINE = re.compile(r"^(\d\d):(\d\d):(\d\d) (?:\[#(\d+)\] )?(.*)$")


def proxy_figures(txt):
    """Requests and working window from the proxy lines of a Halogen log, note 5."""
    import datetime
    start = LOG_START.search(txt)
    if not start:
        return None
    day = last = datetime.datetime.strptime(start.group(1) + " " + start.group(2), "%Y-%m-%d %H:%M:%S")
    marks = []
    for line in txt.splitlines():
        m = PROXY_LINE.match(line)
        if not m:
            continue
        t = day.replace(hour=int(m.group(1)), minute=int(m.group(2)), second=int(m.group(3)))
        while t < last - datetime.timedelta(hours=1):     # the clock passed midnight
            t += datetime.timedelta(days=1)
        last = t
        event = m.group(5)
        if event.startswith("Anfrage /v1/chat/completions:"):
            marks.append((t, 0, m.group(4) or ""))
        elif event.startswith("fertig:") or "FEHLER" in event or "getrennt" in event:
            marks.append((t, 1, m.group(4) or ""))
    requests = [x for x in marks if x[1] == 0]
    if not requests:
        return None
    marks.sort()
    open_ids, pauses, end = set(), [], None
    for t, kind, rid in marks:
        if kind == 0:
            if not open_ids and end is not None and (t - end).total_seconds() > PAUSE_SECONDS:
                pauses.append((t - end).total_seconds() / 60.0)
            open_ids.add(rid)
        else:
            open_ids.discard(rid)
            end = t
    span = (marks[-1][0] - requests[0][0]).total_seconds() / 60.0
    return {"requests": len(requests), "span_minutes": round(span, 1), "pauses": len(pauses),
            "pause_minutes": round(sum(pauses), 1), "working_minutes": round(span - sum(pauses), 1)}


def r2(x):
    """Round to two places, halves upward -- matches the JavaScript harness."""
    if x is None:
        return None
    return math.floor(x * 100 + 0.5) / 100.0

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOG_DIR = os.path.join(ROOT, "evidence", "logs")
SUMS = os.path.join(ROOT, "evidence", "SHA256SUMS")


def percentile(sorted_values, fraction):
    """Nearest-rank percentile -- no interpolation between neighbours.

    The rank is 1-based: the ceil(fraction * n)-th value. Identical to rang() in
    scripts/verify_runs.py; keep the two in step.
    """
    if not sorted_values:
        return None
    n = len(sorted_values)
    rank = int(math.ceil(n * fraction))
    return sorted_values[min(n - 1, max(0, rank - 1))]


# One line per response from halogen-flash-server; see the note at the top. The
# rounds part is missing when a response ran without speculation. Since 0.23 the
# cached part carries its share as well: "prompt 6987 (6898 cached, 98.7%)".
HALOGEN = re.compile(
    r"^serve_api: mtp (\d+) tok in ([\d.]+)s = ([\d.]+) t/s"
    r"(?: \| \d+ rounds, commit [\d.]+/round)?"
    r" \| prompt (\d+)(?: \((\d+) cached(?:, [\d.]+%)?\))?, prefill ([\d.]+)s", re.M)

# gufo, note 11: the request lines of its [http] channel, received and completed.
GUFO = re.compile(
    r"^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d) \[\w+\] \[http\] request=(\S+) event=(received|completed)"
    r" method=POST path=/v1/chat/completions(.*)$", re.M)
GUFO_FIELD = re.compile(r"(\w+)=(\S+)")

# One line per response in Strata's engine log, with the wall clock time in front when
# scripts/strata_mitschrift.py wrote the copy. Groups: 1-3 time, 4 prompt, 5 reused,
# 6 read, 7 read ms, 8 generated, 9 generation ms, 10/11 drafts accepted of drafted.
STRATA = re.compile(
    r"^(?:(\d\d):(\d\d):(\d\d) )?strata serve: prompt (\d+) tokens = (\d+) reused \+ (\d+) read"
    r" in (\d+) ms \([\d.]+ tok/s\), (\d+) generated in (\d+) ms \([\d.]+ tok/s\)"
    r"(?:, drafts accepted (\d+) of (\d+))?", re.M)
STRATA_HIT = re.compile(r"strata serve: decode expert cache hit rate: ([\d.]+)%")
STRATA_VRAM = re.compile(r"strata serve: WARNING: only \d+ MiB of VRAM free at the start of this request")
# From the server log, which strata_mitschrift.py writes as "[server]" lines: one "done"
# per response to VS Code, and the times the thinking hit a limit. A response whose
# thinking a budget closed is two engine lines, the thinking and then the answer.
STRATA_DONE = re.compile(r"\[server\] \[strata\] done: ")
STRATA_BUDGET = re.compile(r"\[server\] \[strata\] thinking budget reached")
STRATA_NO_ANSWER = re.compile(r"\[server\] \[strata\] the reply reached max tokens while still thinking")


def strata_window(txt, lines):
    """Requests answered and working window of a Strata log with times, note 6."""
    import datetime
    start = LOG_START.search(txt)
    if not start or not lines or lines[0].group(1) is None:
        return None
    day = last = datetime.datetime.strptime(start.group(1) + " " + start.group(2), "%Y-%m-%d %H:%M:%S")
    spans = []
    for m in lines:
        t = day.replace(hour=int(m.group(1)), minute=int(m.group(2)), second=int(m.group(3)))
        while t < last - datetime.timedelta(hours=1):     # the clock passed midnight
            t += datetime.timedelta(days=1)
        last = t
        busy = (int(m.group(7)) + int(m.group(9))) / 1000.0
        spans.append((t - datetime.timedelta(seconds=busy), t))
    spans.sort()
    pauses, end = [], None
    for s, e in spans:
        if end is not None and (s - end).total_seconds() > PAUSE_SECONDS:
            pauses.append((s - end).total_seconds() / 60.0)
        end = e if end is None else max(end, e)
    span = (end - spans[0][0]).total_seconds() / 60.0
    return {"requests": len(spans), "span_minutes": round(span, 1), "pauses": len(pauses),
            "pause_minutes": round(sum(pauses), 1), "working_minutes": round(span - sum(pauses), 1)}


def abyss_rows(path, txt):
    """The run's lines of an Abyss requests.jsonl and the lines before its start, note 7."""
    run = os.path.basename(os.path.dirname(os.path.abspath(path)))
    rows = sorted((json.loads(line) for line in txt.splitlines() if line.strip()),
                  key=lambda r: r["time"])
    start = ABYSS_RUN_START.get(run)
    if start is None:
        return run, None, rows, []
    return run, start, [r for r in rows if r["ts"] >= start], [r for r in rows if r["ts"] < start]


def is_probe(r):
    """A watchdog probe, note 8: a ping of a few tokens answered with one token."""
    return int(r["output_tokens"]) <= 1 and int(r["prompt_tokens"]) < 100


def abyss_rereads(rows):
    """Requests that read a known conversation again, with the minutes lost, note 8."""
    out, prev = [], None
    for r in rows:
        total, reused = int(r["prompt_tokens"]), int(r["reused"])
        if prev is not None:
            known = int(prev["prompt_tokens"])
            if reused < 0.5 * known and total >= 0.9 * known:
                need = max(0, total - known - int(prev["output_tokens"]))
                minutes = float(r["prompt_ms"]) / 60000.0
                out.append((r, minutes * (1.0 - need / float(total - reused))))
        prev = r
    return out


def abyss_window(rows):
    """Requests answered and working window of an Abyss run, notes 5 and 7."""
    if not rows:
        return None
    spans = sorted((float(r["time"]), float(r["time"]) + float(r["duration_s"])) for r in rows)
    pauses, end = [], None
    for s, e in spans:
        if end is not None and s - end > PAUSE_SECONDS:
            pauses.append((s - end) / 60.0)
        end = e if end is None else max(end, e)
    span = (end - spans[0][0]) / 60.0
    return {"requests": len(spans), "span_minutes": round(span, 1), "pauses": len(pauses),
            "pause_minutes": round(sum(pauses), 1), "working_minutes": round(span - sum(pauses), 1)}


def gufo_rows(txt):
    """The answered requests of a gufo log with the times they were open, note 11."""
    import datetime
    seen, rows, left_out = {}, [], 0
    for m in GUFO.finditer(txt):
        t = datetime.datetime.strptime(m.group(1), "%Y-%m-%d %H:%M:%S")
        if m.group(3) == "received":
            seen[m.group(2)] = t
            continue
        f = dict(GUFO_FIELD.findall(m.group(4)))
        if f.get("status") != "200" or f.get("outcome") != "completed":
            left_out += 1
            continue
        f["id"], f["end"] = m.group(2), t
        f["start"] = seen.get(m.group(2), t - datetime.timedelta(milliseconds=float(f["duration_ms"])))
        rows.append(f)
    return rows, left_out


def gufo_window(rows):
    """Requests answered and working window of a gufo log, notes 5 and 11."""
    if not rows:
        return None
    spans = sorted((r["start"], r["end"]) for r in rows)
    pauses, end = [], None
    for s, e in spans:
        if end is not None and (s - end).total_seconds() > PAUSE_SECONDS:
            pauses.append((s - end).total_seconds() / 60.0)
        end = e if end is None else max(end, e)
    span = (end - spans[0][0]).total_seconds() / 60.0
    return {"requests": len(spans), "span_minutes": round(span, 1), "pauses": len(pauses),
            "pause_minutes": round(sum(pauses), 1), "working_minutes": round(span - sum(pauses), 1)}


def is_meter(path, txt):
    """True for a requests.jsonl written by llm-meter.mjs, note 9."""
    return os.path.basename(path) == "requests.jsonl" and '"ttftS"' in txt[:2000]


def meter_rows(path, txt):
    """The agent's answered requests, those refused and those left out by name, note 9."""
    run = os.path.basename(os.path.dirname(os.path.abspath(path)))
    rows = sorted((json.loads(line) for line in txt.splitlines() if line.strip()),
                  key=lambda r: r["at"])
    foreign = METER_LEFT_OUT.get(run, ())
    refused = [r for r in rows if r["status"] != 200]
    left_out = [r for r in rows if r["id"] in foreign]
    return run, [r for r in rows if r["status"] == 200 and r["id"] not in foreign], refused, left_out


def meter_window(rows):
    """Requests answered and working window, notes 5 and 9; "at" is the start in UTC."""
    import datetime
    if not rows:
        return None
    spans = []
    for r in rows:
        s = datetime.datetime.strptime(r["at"], "%Y-%m-%dT%H:%M:%S.%fZ")
        spans.append((s, s + datetime.timedelta(seconds=float(r["totalS"]))))
    spans.sort()
    pauses, end = [], None
    for s, e in spans:
        if end is not None and (s - end).total_seconds() > PAUSE_SECONDS:
            pauses.append((s - end).total_seconds() / 60.0)
        end = e if end is None else max(end, e)
    span = (end - spans[0][0]).total_seconds() / 60.0
    return {"requests": len(spans), "span_minutes": round(span, 1), "pauses": len(pauses),
            "pause_minutes": round(sum(pauses), 1), "working_minutes": round(span - sum(pauses), 1)}


def summed_rates(rows):
    """Note 10: per request id, the summed prefill and decode rate."""
    import datetime
    epoch = datetime.datetime(1970, 1, 1)
    spans = []
    for r in rows:
        s = (datetime.datetime.strptime(r["at"], "%Y-%m-%dT%H:%M:%S.%fZ") - epoch).total_seconds()
        t, d = float(r["ttftS"]), float(r["decodeS"])
        out, new = int(r["output"]), int(r["prompt"]) - int(r["reused"])
        spans.append((r["id"], (s, s + t, new / t if new > 0 and t > 0 else None),
                      (s + t, s + t + d, (out - 1) / d if out > 1 and d > 0 else None)))

    def add_up(k):
        res = {}
        for rid, *own in spans:
            a, b, rate = own[k]
            if rate is None:
                continue
            total = rate
            for other, *theirs in spans:
                a2, b2, rate2 = theirs[k]
                if other != rid and rate2 is not None and min(b, b2) > max(a, a2):
                    total += rate2 * (min(b, b2) - max(a, a2)) / (b - a)
            res[rid] = total
        return res
    return add_up(0), add_up(1)


def analyse(path):
    """Return every published figure for one server log, whatever its format."""
    raw = io.open(path, "rb").read()
    txt = raw.decode("utf-8", "replace")

    # Both sides are lists of (rate in t/s, tokens, milliseconds).
    meter = is_meter(path, txt)
    abyss = os.path.basename(path) == "requests.jsonl" and not meter
    halogen = [] if (abyss or meter) else list(HALOGEN.finditer(txt))
    strata = [] if (abyss or meter or halogen) else list(STRATA.finditer(txt))
    gufo = not (abyss or meter or halogen or strata) and GUFO.search(txt) is not None
    if meter:
        kapitsa = '"thread"' in txt[:2000]
        fmt = "kapitsa" if kapitsa else "llm-meter"
        run, rows, refused, left_out = meter_rows(path, txt)
        pre_sum, dec_sum = summed_rates(rows) if kapitsa else ({}, {})
        decode, prefill, requests, finish = [], [], [], {}
        own_dec, own_pre = [], []
        for r in rows:
            out, dec_s = int(r["output"]), float(r["decodeS"])
            if out > 1 and dec_s > 0:
                decode.append((dec_sum.get(r["id"], (out - 1) / dec_s), out, dec_s * 1000.0))
                own_dec.append(((out - 1) / dec_s, out))
            new, first_s = int(r["prompt"]) - int(r["reused"]), float(r["ttftS"])
            if new > 0 and first_s > 0:
                prefill.append((pre_sum.get(r["id"], new / first_s), new, first_s * 1000.0))
                own_pre.append((new / first_s, new))
                requests.append((new, first_s))
            finish[r["finish"]] = finish.get(r["finish"], 0) + 1
        extra = {
            "run": run,
            "lines": len(rows) + len(refused) + len(left_out),
            "refused": len(refused),
            "left_out": [r["id"] for r in left_out],
            "prompt_tokens": sum(int(r["prompt"]) for r in rows),
            "new_prompt_tokens": sum(int(r["prompt"]) - int(r["reused"]) for r in rows),
            "reused_tokens": sum(int(r["reused"]) for r in rows),
            "largest_prompt_total": max(int(r["prompt"]) for r in rows) if rows else None,
            "new_tokens_median": statistics.median([int(r["prompt"]) - int(r["reused"]) for r in rows]) if rows else None,
            "finish": finish,
            "window": meter_window(rows),
        }
        if kapitsa:
            own_d = sorted(v for v, n in own_dec if n >= DECODE_MIN_TOKENS)
            own_p = sorted(v for v, n in own_pre if n >= PREFILL_MIN_TOKENS)
            extra["own_decode_median"] = r2(statistics.median(own_d)) if own_d else None
            extra["own_prefill_median"] = r2(statistics.median(own_p)) if own_p else None
            extra["estimated_times"] = sum(1 for r in rows if r.get("time") == "estimated")
            # The time the server computed at all: with parallel requests, less than the sum.
            import datetime
            iv = sorted((datetime.datetime.strptime(r["at"], "%Y-%m-%dT%H:%M:%S.%fZ"), float(r["totalS"])) for r in rows)
            busy, start, end = 0.0, None, None
            for s, d in iv:
                e = s + datetime.timedelta(seconds=d)
                if end is None or s > end:
                    busy += (end - start).total_seconds() if end else 0.0
                    start, end = s, e
                else:
                    end = max(end, e)
            extra["busy_minutes"] = round((busy + (end - start).total_seconds()) / 60.0, 1) if end else None
        prefill_ms = sum(float(r["ttftS"]) * 1000.0 for r in rows)
    elif abyss:
        fmt = "abyss"
        run, start, rows, before = abyss_rows(path, txt)
        probes = [r for r in rows if is_probe(r)]
        rows = [r for r in rows if not is_probe(r)]
        rereads = abyss_rereads(rows)
        deduction = OPERATOR_DEDUCTION.get(run)
        decode, prefill, requests = [], [], []
        for r in rows:
            out, dec_ms = int(r["output_tokens"]), float(r["decode_ms"])
            if out > 0 and dec_ms > 0:
                decode.append((out * 1000.0 / dec_ms, out, dec_ms))
            new, pr_ms = int(r["prompt_tokens"]) - int(r["reused"]), float(r["prompt_ms"])
            if new > 0 and pr_ms > 0:
                prefill.append((new * 1000.0 / pr_ms, new, pr_ms))
                requests.append((new, pr_ms / 1000.0))
        hits = sorted(100.0 * float(r["hit_rate"]) for r in rows if r.get("hit_rate") is not None)
        finish = {}
        for r in rows:
            finish[r["finish"]] = finish.get(r["finish"], 0) + 1
        extra = {
            "run": run,
            "start": start,
            "lines": len(rows) + len(before) + len(probes),
            "left_out_before_start": [r["ts"] for r in before],
            "probes_left_out": len(probes),
            "prompt_tokens": sum(int(r["prompt_tokens"]) for r in rows),
            "new_prompt_tokens": sum(int(r["prompt_tokens"]) - int(r["reused"]) for r in rows),
            "reused_tokens": sum(int(r["reused"]) for r in rows),
            "largest_prompt_total": max(int(r["prompt_tokens"]) for r in rows) if rows else None,
            "new_tokens_median": statistics.median([int(r["prompt_tokens"]) - int(r["reused"]) for r in rows]) if rows else None,
            "drafts_accepted": sum(int(r.get("drafts_accepted") or 0) for r in rows),
            "drafts": sum(int(r.get("drafts_offered") or 0) for r in rows),
            "expert_cache_hit_median": r2(statistics.median(hits)) if hits else None,
            "finish": finish,
            "window": abyss_window(rows),
        }
        if deduction:
            minutes, until, forced_until, reason = deduction
            known = [(r, lost) for r, lost in rereads if r["ts"] < until]
            skip = set(id(r) for r, _ in rereads if r["ts"] < forced_until)
            rest = [(int(r["prompt_tokens"]) - int(r["reused"])) * 1000.0 / float(r["prompt_ms"])
                    for r in rows if id(r) not in skip and float(r["prompt_ms"]) > 0
                    and int(r["prompt_tokens"]) - int(r["reused"]) >= PREFILL_MIN_TOKENS]
            extra["deduction"] = {
                "minutes": minutes, "reason": reason, "until": until,
                "rereads": len(known), "computed_minutes": round(sum(lost for _, lost in known), 1),
                "working_minutes": round(extra["window"]["working_minutes"] - minutes, 1),
                "prefill_without_rereads": {"n": len(rest), "median": r2(statistics.median(rest))},
            }
        prefill_ms = sum(float(r["prompt_ms"]) for r in rows)
    elif strata:
        fmt = "strata"
        decode, prefill, requests = [], [], []
        for m in strata:
            gen, gen_ms = int(m.group(8)), int(m.group(9))
            if gen > 0 and gen_ms > 0:
                decode.append((gen * 1000.0 / gen_ms, gen, float(gen_ms)))
            new, read_ms = int(m.group(6)), int(m.group(7))
            if new > 0 and read_ms > 0:
                prefill.append((new * 1000.0 / read_ms, new, float(read_ms)))
                requests.append((new, read_ms / 1000.0))
        hits = sorted(float(h) for h in STRATA_HIT.findall(txt))
        extra = {
            "lines": len(strata),
            "prompt_tokens": sum(int(m.group(4)) for m in strata),
            "new_prompt_tokens": sum(int(m.group(6)) for m in strata),
            "reused_tokens": sum(int(m.group(5)) for m in strata),
            "new_tokens_median": statistics.median([int(m.group(6)) for m in strata]),
            "drafts_accepted": sum(int(m.group(10) or 0) for m in strata),
            "drafts": sum(int(m.group(11) or 0) for m in strata),
            "expert_cache_hit_median": r2(statistics.median(hits)) if hits else None,
            "vram_warnings": len(STRATA_VRAM.findall(txt)),
            "server_done": len(STRATA_DONE.findall(txt)),
            "thinking_budget_reached": len(STRATA_BUDGET.findall(txt)),
            "no_answer_max_tokens": len(STRATA_NO_ANSWER.findall(txt)),
            "window": strata_window(txt, strata),
        }
        prefill_ms = sum(int(m.group(7)) for m in strata)
    elif halogen:
        fmt = "halogen"
        decode = [(float(m.group(3)), int(m.group(1)), float(m.group(2)) * 1000.0) for m in halogen]
        prefill = []
        requests = []           # (new prompt tokens, prefill seconds), for note 4
        for m in halogen:
            new, secs = int(m.group(4)) - int(m.group(5) or 0), float(m.group(6))
            if new > 0 and secs > 0:
                prefill.append((new / secs, new, secs * 1000.0))
                requests.append((new, secs))
        # Note 5: prompt sums, responses next to a second stream, and the proxy lines.
        extra = {
            "prompt_tokens": sum(int(m.group(4)) for m in halogen),
            "new_prompt_tokens": sum(int(m.group(4)) - int(m.group(5) or 0) for m in halogen),
            "new_tokens_median": statistics.median([int(m.group(4)) - int(m.group(5) or 0) for m in halogen]),
            "scored_beside_second_stream": sum(
                1 for m in halogen if int(m.group(1)) >= DECODE_MIN_TOKENS
                and "beside other streams" in txt[m.start():txt.find("\n", m.start())]),
            "proxy": proxy_figures(txt),
        }
        prefill_ms = sum(float(m.group(6)) * 1000.0 for m in halogen)
    elif gufo:
        fmt = "gufo"
        rows, left_out = gufo_rows(txt)
        decode, prefill, requests, finish, own = [], [], [], {}, []
        for r in rows:
            out, total, first = int(r["generated_tokens"]), float(r["duration_ms"]), float(r["ttft_ms"])
            if out > 1 and total > first:
                decode.append(((out - 1) * 1000.0 / (total - first), out, total - first))
                own.append(float(r["decode_tps"]))
            new = int(r["prefill_tokens"])
            if new > 0 and first > 0:
                prefill.append((new * 1000.0 / first, new, first))
                requests.append((new, first / 1000.0))
            finish[r["finish"]] = finish.get(r["finish"], 0) + 1
        scored = sorted(float(r["decode_tps"]) for r in rows if int(r["generated_tokens"]) >= DECODE_MIN_TOKENS)
        extra = {
            "lines": len(rows) + left_out,
            "left_out": left_out,
            "prompt_tokens": sum(int(r["prompt_tokens"]) for r in rows),
            "new_prompt_tokens": sum(int(r["prefill_tokens"]) for r in rows),
            "reused_tokens": sum(int(r["prompt_tokens"]) - int(r["prefill_tokens"]) for r in rows),
            "largest_prompt_total": max(int(r["prompt_tokens"]) for r in rows) if rows else None,
            "new_tokens_median": statistics.median([int(r["prefill_tokens"]) for r in rows]) if rows else None,
            "drafts_accepted": sum(int(r.get("draft_accepted") or 0) for r in rows),
            "drafts": sum(int(r.get("draft_proposed") or 0) for r in rows),
            "printed_decode_median": r2(statistics.median(scored)) if scored else None,
            "finish": finish,
            "window": gufo_window(rows),
        }
        prefill_ms = sum(float(r["ttft_ms"]) for r in rows)
    else:
        fmt = "llama.cpp"
        requests = None
        extra = None
        prefill = [(float(m.group(3)), int(m.group(2)), float(m.group(1))) for m in PROMPT.finditer(txt)]
        decode = [(float(m.group(3)), int(m.group(2)), float(m.group(1))) for m in EVAL.finditer(txt)]
        prefill_ms = sum(p[2] for p in prefill)

    dc = [d for d in decode if d[1] >= DECODE_MIN_TOKENS]
    pf = [p for p in prefill if p[1] >= PREFILL_MIN_TOKENS]
    rates = sorted(d[0] for d in dc)
    pf_rates = sorted(p[0] for p in pf)

    # Note 4, all formats but llama.cpp: time and rate as medians in bands of new tokens
    # per request. Seconds are taken as the log prints them, so the medians round exactly
    # like the website's own derivation.
    bands = None
    if requests is not None:
        bands = []
        for i, lo in enumerate(BANDS):
            hi = BANDS[i + 1] - 1 if i + 1 < len(BANDS) else None
            b = [(new, secs) for new, secs in requests if new >= lo and (hi is None or new <= hi)]
            bands.append({"from": lo, "to": hi, "n": len(b),
                          "median_seconds": r2(statistics.median([s for _, s in b])) if b else None,
                          "median_rate": r2(statistics.median([n / s for n, s in b])) if b else None})

    result = {
        # Abyss and llm-meter runs are directories; their requests.jsonl is named by run, see expected_sums().
        # So is every server.log in a run directory.
        "log": (extra["run"] + "/requests.jsonl") if (abyss or meter) else
               (os.path.basename(os.path.dirname(os.path.abspath(path))) + "/server.log")
               if os.path.basename(path) == "server.log" else os.path.basename(path),
        "format": fmt,
        "sha256": hashlib.sha256(raw).hexdigest(),
        "bytes": len(raw),
        "decode": {
            "n": len(dc),
            "median": r2(statistics.median(rates)) if rates else None,
            "p10": r2(percentile(rates, .10)) if rates else None,
            "p90": r2(percentile(rates, .90)) if rates else None,
            "min": r2(rates[0]) if rates else None,
            "peak": r2(rates[-1]) if rates else None,
        },
        "prefill": {
            "n": len(pf),
            "median": r2(statistics.median(pf_rates)) if pf_rates else None,
            "max": r2(pf_rates[-1]) if pf_rates else None,
            "min_new_tokens": PREFILL_MIN_TOKENS,
            "above_1000": sum(1 for v in pf_rates if v > 1000),
            "requests_all": len(prefill),
            "largest_prompt_tokens": max([p[1] for p in prefill]) if prefill else None,
        },
        "tokens_filtered": sum(d[1] for d in dc),
        "tokens_all": sum(d[1] for d in decode),
        "responses_all": len(decode),
        "decode_minutes": round(sum(d[2] for d in decode) / 60000.0, 1),
        "prefill_minutes": round(prefill_ms / 60000.0, 1),
    }
    if bands is not None:
        result["prefill"]["bands"] = bands
    if extra is not None:
        result[fmt] = extra
    return result


def expected_sums():
    """The checksums recorded in evidence/SHA256SUMS, keyed by basename and, for files
    in a run directory under logs/ (Abyss, llm-meter), also by the path below logs/."""
    out = {}
    if not os.path.exists(SUMS):
        return out
    for line in io.open(SUMS, encoding="utf-8"):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        parts = line.split(None, 1)
        if len(parts) == 2:
            name = parts[1].strip().lstrip("*")
            out[os.path.basename(name)] = parts[0]
            if name.startswith("logs/"):
                out[name[len("logs/"):]] = parts[0]
    return out


def main(argv):
    as_json = "--json" in argv
    argv = [a for a in argv if a != "--json"]

    if argv:
        paths = argv
        sums = {}
    else:
        paths = sorted(glob.glob(os.path.join(LOG_DIR, "*.log"))
                       + glob.glob(os.path.join(LOG_DIR, "*", "requests.jsonl"))
                       # A server.log in a run directory is read only when no requests.jsonl
                       # lies next to it: there it is evidence, not the source, see note 7.
                       + [p for p in glob.glob(os.path.join(LOG_DIR, "*", "server.log"))
                          if not os.path.exists(os.path.join(os.path.dirname(p), "requests.jsonl"))])
        sums = expected_sums()
        if not paths:
            print("No logs in %s" % LOG_DIR)
            return 1

    results = [analyse(p) for p in paths]

    if as_json:
        json.dump(results, sys.stdout, indent=1)
        print()
        return 0

    bad = 0
    for r in results:
        d, p = r["decode"], r["prefill"]
        want = sums.get(r["log"])
        if want is None:
            mark = "not in SHA256SUMS"
        elif want == r["sha256"]:
            mark = "checksum OK"
        else:
            mark = "CHECKSUM MISMATCH"
            bad += 1
        print("")
        print("=== %s   [%s]" % (r["log"], r["format"]))
        print("    %d KB   sha256 %s   (%s)" % (r["bytes"] / 1024, r["sha256"][:16], mark))
        print("    decode   n=%-4d median %-7s p10 %-7s p90 %-7s min %-7s peak %s   [>=%d tokens]"
              % (d["n"], d["median"], d["p10"], d["p90"], d["min"], d["peak"], DECODE_MIN_TOKENS))
        print("    prefill  n=%-4d median %-7s max %-7s   %d of them above 1000 t/s; largest prompt %s tokens   [>=%d new tokens, note 4]"
              % (p["n"], p["median"], p["max"], p["above_1000"], p["largest_prompt_tokens"], p["min_new_tokens"]))
        if "bands" in p:
            print("    prefill by new tokens per request, medians   [note 4]")
            for b in p["bands"]:
                span = ("%d to %d" % (b["from"], b["to"])) if b["to"] is not None else ("%d and more" % b["from"])
                if b["n"]:
                    print("             %-16s n=%-4d %6.2f s  %8.2f t/s"
                          % (span, b["n"], b["median_seconds"], b["median_rate"]))
                else:
                    print("             %-16s n=0" % span)
        print("    tokens   %d in the filter, %d over all %d responses"
              % (r["tokens_filtered"], r["tokens_all"], r["responses_all"]))
        print("    GPU time %.1f min decoding + %.1f min prefill = %.1f min"
              % (r["decode_minutes"], r["prefill_minutes"], r["decode_minutes"] + r["prefill_minutes"]))
        if "halogen" in r:
            h = r["halogen"]
            print("    prompts  %d tokens in total, %d of them new, %d from the prompt cache; %s new tokens per request in the median   [note 5]"
                  % (h["prompt_tokens"], h["new_prompt_tokens"], h["prompt_tokens"] - h["new_prompt_tokens"], h["new_tokens_median"]))
            print("    beside   %d of the %d scored responses ran next to a second stream"
                  % (h["scored_beside_second_stream"], d["n"]))
            x = h["proxy"]
            if x:
                print("    requests %d sent by VS Code through the logging proxy, %d answered with a serve_api line   [note 5]"
                      % (x["requests"], r["responses_all"]))
                print("    window   %.1f min from the first request to the last answer, %d pauses over %d s totalling %.1f min: working window %.1f min"
                      % (x["span_minutes"], x["pauses"], PAUSE_SECONDS, x["pause_minutes"], x["working_minutes"]))
        if "strata" in r:
            s = r["strata"]
            print("    prompts  %d tokens in total, %d of them read, %d reused from the conversation cache; %s read per request in the median"
                  % (s["prompt_tokens"], s["new_prompt_tokens"], s["reused_tokens"], s["new_tokens_median"]))
            print("    drafts   %d of %d accepted (%s)   expert cache hit rate median %s %%   VRAM warnings %d"
                  % (s["drafts_accepted"], s["drafts"],
                     ("%.1f %%" % (100.0 * s["drafts_accepted"] / s["drafts"])) if s["drafts"] else "none",
                     s["expert_cache_hit_median"], s["vram_warnings"]))
            print("    server   %d responses sent to the client ([server] done lines), %d engine lines; thinking budget reached %d, cut off while thinking %d"
                  % (s["server_done"], s["lines"], s["thinking_budget_reached"], s["no_answer_max_tokens"]))
            x = s["window"]
            if x:
                print("    window   %d requests answered; %.1f min from the first start to the last answer, %d pauses over %d s totalling %.1f min: working window %.1f min   [note 6]"
                      % (x["requests"], x["span_minutes"], x["pauses"], PAUSE_SECONDS, x["pause_minutes"], x["working_minutes"]))
            else:
                print("    window   none: the log has no times (run scripts/strata_mitschrift.py)   [note 6]")
        if "kapitsa" in r:
            a = r["kapitsa"]
            print("    summed   rates summed over requests running at the same time; on their own: decode median %s, prefill median %s; %d ends estimated; the server computed for %s min   [note 10]"
                  % (a["own_decode_median"], a["own_prefill_median"], a["estimated_times"], a["busy_minutes"]))
        if "llm-meter" in r or "kapitsa" in r:
            a = r.get("llm-meter") or r["kapitsa"]
            print("    run      %d lines; left out %d refused by the server and %d not sent by the agent   [note 9]"
                  % (a["lines"], a["refused"], len(a["left_out"])))
            print("    prompts  %d tokens in total, %d of them new, %d reused; %s new per request in the median; largest prompt %s tokens in total"
                  % (a["prompt_tokens"], a["new_prompt_tokens"], a["reused_tokens"], a["new_tokens_median"],
                     a["largest_prompt_total"]))
            print("    finish   %s" % ", ".join("%s %d" % kv for kv in sorted(a["finish"].items())))
            x = a["window"]
            if x:
                print("    window   %d requests answered; %.1f min from the first start to the last answer, %d pauses over %d s totalling %.1f min: working window %.1f min   [notes 5, 9]"
                      % (x["requests"], x["span_minutes"], x["pauses"], PAUSE_SECONDS, x["pause_minutes"], x["working_minutes"]))
        if "gufo" in r:
            a = r["gufo"]
            print("    run      %d answered requests; %d lines left out (not status 200 and completed)   [note 11]"
                  % (a["lines"] - a["left_out"], a["left_out"]))
            print("    prompts  %d tokens in total, %d of them new, %d reused; %s new per request in the median; largest prompt %s tokens in total"
                  % (a["prompt_tokens"], a["new_prompt_tokens"], a["reused_tokens"], a["new_tokens_median"],
                     a["largest_prompt_total"]))
            print("    drafts   %d of %d accepted (%s)   gufo's own decode_tps median %s, first token included   finish %s"
                  % (a["drafts_accepted"], a["drafts"],
                     ("%.1f %%" % (100.0 * a["drafts_accepted"] / a["drafts"])) if a["drafts"] else "none",
                     a["printed_decode_median"], ", ".join("%s %d" % kv for kv in sorted(a["finish"].items()))))
            x = a["window"]
            if x:
                print("    window   %d requests answered; %.1f min from the first start to the last answer, %d pauses over %d s totalling %.1f min: working window %.1f min   [notes 5, 11]"
                      % (x["requests"], x["span_minutes"], x["pauses"], PAUSE_SECONDS, x["pause_minutes"], x["working_minutes"]))
        if "abyss" in r:
            a = r["abyss"]
            if a["start"]:
                print("    run      starts %s; %d of %d lines before it left out: %s   [note 7]"
                      % (a["start"], len(a["left_out_before_start"]), a["lines"],
                         ", ".join(a["left_out_before_start"]) or "none"))
            else:
                print("    run      no start recorded in ABYSS_RUN_START: all %d lines counted   [note 7]" % a["lines"])
            if a["probes_left_out"]:
                print("    probes   %d watchdog probes left out   [note 8]" % a["probes_left_out"])
            print("    prompts  %d tokens in total, %d of them new, %d reused; %s new per request in the median; largest prompt %s tokens in total"
                  % (a["prompt_tokens"], a["new_prompt_tokens"], a["reused_tokens"], a["new_tokens_median"],
                     a["largest_prompt_total"]))
            print("    drafts   %d of %d accepted (%s)   expert cache hit rate median %s %%   finish %s"
                  % (a["drafts_accepted"], a["drafts"],
                     ("%.1f %%" % (100.0 * a["drafts_accepted"] / a["drafts"])) if a["drafts"] else "none",
                     a["expert_cache_hit_median"],
                     ", ".join("%s %d" % kv for kv in sorted(a["finish"].items()))))
            x = a["window"]
            if x:
                print("    window   %d requests answered; %.1f min from the first start to the last answer, %d pauses over %d s totalling %.1f min: working window %.1f min   [notes 5, 7]"
                      % (x["requests"], x["span_minutes"], x["pauses"], PAUSE_SECONDS, x["pause_minutes"], x["working_minutes"]))
            y = a.get("deduction")
            if y:
                print("    deducted %d min by the operator, %s: %d rereads before %s cost %.1f min; published window %.1f min   [note 8]"
                      % (y["minutes"], y["reason"], y["rereads"], y["until"], y["computed_minutes"], y["working_minutes"]))
                print("    prefill  n=%-4d median %-7s without the rereads the probes forced   [note 8]"
                      % (y["prefill_without_rereads"]["n"], y["prefill_without_rereads"]["median"]))

    if len(results) > 1:
        gpu = sum(r["decode_minutes"] + r["prefill_minutes"] for r in results)
        print("")
        print("=" * 72)
        print("TOTALS over %d logs" % len(results))
        print("  responses >=%d tokens : %d" % (DECODE_MIN_TOKENS, sum(r["decode"]["n"] for r in results)))
        print("  tokens in the filter  : %d" % sum(r["tokens_filtered"] for r in results))
        print("  tokens over all       : %d" % sum(r["tokens_all"] for r in results))
        print("  GPU time              : %.1f h  (%.1f h decode + %.1f h prefill)"
              % (gpu / 60, sum(r["decode_minutes"] for r in results) / 60,
                 sum(r["prefill_minutes"] for r in results) / 60))

    if bad:
        print("\n%d log(s) do not match evidence/SHA256SUMS." % bad)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
