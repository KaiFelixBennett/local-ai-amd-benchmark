# -*- coding: utf-8 -*-
"""Build the requests.jsonl of a Kapitsa run from the engine log and the Claude Code session.

    python scripts/kapitsa_timeline.py <kapitsa.log> <session directory> <requests.jsonl>

Kapitsa prints one line per answer with the prompt, the cached part, the prefill
time, the tokens generated and the decode time, but no wall clock time. Claude
Code records when each request went out and when its answer came back, plus the
token counts, in its session files: <id>.jsonl, <id>/subagents/agent-*.jsonl for
subagents and <id>/subagents/model-calls/calls.jsonl.record for compactions.
The session directory holds them; it is not published, because it holds the
whole conversation.

Each Kapitsa line is paired with the session request that has the same prompt
size and the same number of tokens generated, in the order the answers came
back. The answer's end is the time Claude Code recorded it; its start is the
end minus Kapitsa's prefill and decode time. Lines without a partner are side
requests of Claude Code that the session does not record. They get the middle
between the two neighbouring answers as their end, marked "time": "estimated".
Lines after the last paired one belong to another conversation and are left
out. Only times and token counts are written, no text.

Output lines follow the format of llm-meter (see parse_logs.py, note 9), plus
"thread" (main, subagent, compaction or none) and "time" (session or estimated).
"""
from __future__ import print_function
import collections
import glob
import io
import json
import os
import re
import sys
from datetime import datetime, timezone

CHAT = re.compile(r"chat: prompt (\d+) \(cached (\d+)\) in ([\d.]+) ms .*?(\d+) tokens in ([\d.]+) ms "
                  r"\(([\d.]+) tok/s\), (\w+), thinking: (\w+)")


def stamp(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp()


def iso(t):
    return datetime.fromtimestamp(t, timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


def session_answers(folder):
    """Answers with end time, prompt size and output tokens from all session files."""
    out = []
    for path in sorted(glob.glob(os.path.join(folder, "**", "*.jsonl*"), recursive=True)):
        thread = "compaction" if path.endswith(".record") else ("subagent" if "subagents" in path else "main")
        requests, calls = {}, []
        for line in io.open(path, encoding="utf-8"):
            try:
                d = json.loads(line)
            except ValueError:
                continue
            t = d.get("type")
            if t == "api-request":
                requests.setdefault(d["id"], {})["start"] = stamp(d["timestamp"])
            elif t == "assistant" and d.get("requestRef"):
                u = d["message"].get("usage") or {}
                a = requests.setdefault(d["requestRef"], {})
                a["end"] = max(a.get("end", 0), stamp(d["timestamp"]))
                a["output"] = u.get("output_tokens")
                a["prompt"] = sum(u.get(k) or 0 for k in ("input_tokens", "cache_read_input_tokens",
                                                          "cache_creation_input_tokens"))
            elif t == "attachment" and (d.get("attachment") or {}).get("type") == "model_call":
                m = d["attachment"]
                if "sent" in m:
                    calls.append({})
                if "came" in m and calls:
                    u = m["came"].get("usage") or {}
                    calls[-1].update(end=stamp(d["timestamp"]), output=u.get("output_tokens"),
                                     prompt=sum(u.get(k) or 0 for k in ("input_tokens", "cache_read_input_tokens",
                                                                        "cache_creation_input_tokens")))
        for a in list(requests.values()) + calls:
            if "end" in a and a.get("output") is not None:
                out.append(dict(a, thread=thread))
    return sorted(out, key=lambda a: a["end"])


def main(log_path, folder, out_path):
    text = io.open(log_path, encoding="utf-8").read()
    lines = []
    for number, line in enumerate(text.splitlines(), 1):
        m = CHAT.search(line)
        if m:
            p, c, pms, k, dms, _, fin, think = m.groups()
            lines.append(dict(line=number, prompt=int(p), reused=int(c), prompt_ms=float(pms), output=int(k),
                              decode_ms=float(dms), finish=fin, thinking=think))
    free = collections.defaultdict(list)
    for z in lines:
        free[(z["prompt"], z["output"])].append(z)
    for a in session_answers(folder):
        bucket = free.get((a["prompt"], a["output"]))
        if bucket:
            z = bucket.pop(0)
            z["end"], z["thread"], z["time"] = a["end"], a["thread"], "session"
    paired = [i for i, z in enumerate(lines) if "end" in z]
    if not paired:
        sys.exit("no Kapitsa line matches the session")
    last = paired[-1]
    run = lines[:last + 1]
    for i, z in enumerate(run):
        if "end" not in z:
            before = max(lines[j]["end"] for j in paired if j < i)
            after = min(lines[j]["end"] for j in paired if j > i)
            z["end"], z["thread"], z["time"] = (before + after) / 2.0, "none", "estimated"
    with io.open(out_path, "w", encoding="utf-8", newline="\n") as f:
        for z in run:
            ttft, dec = z["prompt_ms"] / 1000.0, z["decode_ms"] / 1000.0
            row = collections.OrderedDict([
                ("id", "kapitsa-%d" % z["line"]), ("at", iso(z["end"] - ttft - dec)), ("status", 200),
                ("prompt", z["prompt"]), ("reused", z["reused"]), ("read", z["prompt"] - z["reused"]),
                ("output", z["output"]), ("ttftS", round(ttft, 4)), ("decodeS", round(dec, 4)),
                ("totalS", round(ttft + dec, 4)), ("finish", z["finish"]), ("thinking", z["thinking"]),
                ("thread", z["thread"]), ("time", z["time"])])
            f.write(json.dumps(row) + "\n")
    print("%d Kapitsa lines, %d paired with the session, %d estimated, %d after the run left out"
          % (len(lines), len(paired), len(run) - len(paired), len(lines) - len(run)))


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
