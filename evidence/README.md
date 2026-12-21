# Evidence

Every speed figure of an agent run in this repository is derived from a file in this
directory, and the two scripts that derive them read these files directly. If a number in
the top level [`README.md`](../README.md) disagrees with what the scripts read out of the
logs, the logs win.

## Verify it yourself

```bash
# 1. confirm the raw files are the ones the numbers came from
cd evidence && sha256sum -c SHA256SUMS && cd ..

# 2. re-derive every agent run figure from the logs
python scripts/parse_logs.py

# 3. cross-check data/runs.json against the same logs, independently of the parser
python scripts/verify_runs.py
```

Both need only Python 3. `parse_logs.py` checks each log against `SHA256SUMS` as it goes.

## What is here

| Path | Contents |
|---|---|
| `logs/*.log` | Nine raw server logs, unedited, one per agent run: six from `llama.cpp`, one from Halogen written through a logging proxy, two from Strata written along by `scripts/strata_mitschrift.py`. |
| `logs/deepseek-v41-flash-1214-moorhuhn-abyss-r9700-cachyos-pi/` | The second run on the Abyss server: `requests.jsonl`, the measurement, the gateway's request log, the watchdog's log, server and engine log, `/v1/status` snapshots and the configuration. |
| `logs/deepseek-v41-flash-moorhuhn-abyss-r9700-cachyos-pi/` | The capture of the run on the Abyss server, unedited: `requests.jsonl`, the measurement, plus server and engine log with times, `/v1/status` snapshots and the server's configuration. |
| `logs/qwen4-35b-moorhuhn-paiton-r9700-cachyos-pi/` | The run on vLLM with Paiton: `requests.jsonl`, the measurement, written by a gateway in front of the server, the engine log with times, the times of the watchdog, and in `config/` the start script, the gateway's source and the checksums of the weights. |
| `logs/nemochonk-nano-95b-moorhuhn-radiance-r9700-cachyos-pi/` | The first run on radiance: `requests.jsonl`, the measurement, written by the same gateway, the engine log with times, `counters.log` with draft counters, VRAM and power once a minute, the times of the watchdog, and in `config/` the configuration, the start script and the gateway's source. |
| `logs/muse-glimmer-15-30b-moorhuhn-radiance-r9700-cachyos-pi/` | The second run on radiance: `requests.jsonl`, the measurement, written by the same gateway, the engine log with times, `counters.log` with the draft counters after the run, the times of the watchdog, and in `config/` the configuration, the start script, the gateway's source, the conversion recipe and the checksum of the weights. |
| `logs/qwen4-35b-moorhuhn-kapitsa-macstudio-claude/`, `logs/qwen4-35b-moorhuhn-openspec-kapitsa-macstudio-claude/` | The two runs on the Mac Studio with Kapitsa: `kapitsa.log`, the engine's own log, and `requests.jsonl`, built from it and the times of the Claude Code session by `scripts/kapitsa_timeline.py`. |
| `reports/*.md` | Six measurement protocols: the two Strix Halo sweeps (Laguna S 2.1, Qwen3.5-122B-A10B), the R9700 quant evaluation, the R9700 production run, the R9700 decode depth comparison and the Qwen3.8-Flash-Next depth curve. |
| `csv/*` | Ten files behind those reports: per task rows, `llama-bench` depth sweeps and their logs. |
| `prompts/*.txt` | The two prompts every game came from, exactly as the models received them. |
| `chats/*.md` | The chat transcript of the one run that has no server log. |
| `vision/*.json` | Model answers to the image recognition test. The answer keys are not published. |
| `SHA256SUMS` | Checksums of the 73 files under `logs/`, `reports/` and `csv/`. |

The logs are `llama-server` telemetry: `print_timing` slot lines, load and config output, and
the header the start script wrote above them. They carry no prompt text and no response text.
Every line starts with the time elapsed since the server started, so working windows and
pauses can be read from the log as well.

The Halogen log looks different. A proxy between VS Code and the server writes one line per
event with the wall clock time in front, the server adds one `serve_api: mtp` line per response
with tokens, time, rate, prompt size, cached part and prefill time, and the startup messages
stand at the top. It too carries no prompt text and no response text, only counts.

The two Strata logs are Strata's own engine log, written along during the run by
`scripts/strata_mitschrift.py` with the wall clock in front. The script only reads files and
does not touch the server. Its header names the engine version, the full launch line, the run
config, the GPU and the free RAM. Per response Strata writes one `strata serve: prompt` line
with the prompt tokens, the part reused from its conversation cache, the part read, the time for
reading and for generating in whole milliseconds, and the accepted drafts; both scripts read
these lines and nothing else. The line's wall clock is the end of the request, its start lies
reading plus generating time before it. Lines from the server log are marked `[server]`, among
them one `done` line per response sent to the client. There is no proxy, so only answered
requests appear. The capture of the R9700 run started at 19:14:13, four minutes after the task:
its first 14 responses are missing from the log and from every figure drawn from it. The pi
session holds them, see `benchmarks/qwen38-flashnext/moorhuhn-strata-r9700-pi/LAUF.md`. No
prompt text and no response text, only counts, tool names and status lines.

The Abyss run is a directory, written on the inference server by a capture service while
the run went on. Its `requests.jsonl` holds one JSON line per answered request, taken from
the server's `/metrics`: start time, wall time, prompt tokens and the part reused from the
cache, output tokens, prompt and decode milliseconds, drafts and expert cache hit rate. That
file is the measurement; both scripts read it and nothing else. It lists every request the
server answered, including one test request before the run began, so both scripts start
the run at the request that carried the task (`ABYSS_RUN_START` in `parse_logs.py`,
`ABYSS_LAUFBEGINN` in `verify_runs.py`). Server and engine log lie next to it with the
capture's wall clock in front; lines written before the capture started all carry its
start time. No prompt text and no response text, only counts and status lines.

The second Abyss run, DeepSeek-V4.1-Flash-1214 on 16 December, has the same layout with three
differences. The capture service had been running since 3 December, so the files are the lines of
the run's own hours, copied unchanged. Server and engine log carry no times, because the service
still followed the files of the older model, and they also cover starts before the run. And two
files are new: `gateway-requests.jsonl`, written by a small gateway in front of the server, names
for every request the model that answered and the model the client asked for. The client showed
`qwen3.8-flash-next-iq3_s` all the way, the answers came from `deepseek-v4.1-flash-1214`. The
client also sent that entry's sampling values, `top_k 20` where the 1017 run had `top_k 0`.
`watchdog.log` is the log of a service that checked the server every two minutes by sending it a
request of its own. Those 132 probes are in `requests.jsonl` and left out of every figure. Each
one also replaced the single conversation the server keeps in its prompt cache, so the agent's next
request had to read everything again, and at 16:10:36 the watchdog took a long answer for a hang
and restarted the server. It was repaired at 16:22:17. `parse_logs.py` lists the 24 rereads before
the restart and what they cost, 35.7 minutes; the operator takes 35 minutes off the working window
for them (`OPERATOR_DEDUCTION`, in `verify_runs.py` `ABZUG`).

The Paiton run, Qwen4-35B-A3B on 17 December, is a directory as well, with another kind of
measurement. vLLM prints averages every ten seconds and no times per request, so a small gateway on
the same machine took them: `config/llm-meter.mjs` passes every request through unchanged and writes
one line to `requests.jsonl` with its start in UTC, the token counts the server reported, the time to
the first token and the time from there to the end. The time to the first token holds reading the
prompt and one generation step, so the prefill rate is a lower bound, and decode counts the tokens
after the first. Eight lines have status 400: the server refused them because pi asked for more
output than the context had room for, and they carry no tokens. Two lines at 13:35 local time are a
replay of one of those requests by the operator, to test the corrected limit; the one that was
answered is left out by name (`METER_LEFT_OUT` in `parse_logs.py`, `METER_FREMD` in
`verify_runs.py`). The watchdog asked 16 times during this run too, but with a limit of one token,
which the gateway does not record, and the prompt cache survived each time. `engine.log` shows these
requests and that never more than one was running. The start script is unchanged except for the home
directory, which reads `$HOME`.

The radiance run, NemoChonk-Nano-95B-A7B-Preview on 18 December, went through the same gateway and is read by
the same rule. `requests.jsonl` holds exactly the 274 lines of this run, taken unchanged from the
gateway's running log; none was refused and none came from anyone but the agent. radiance also prints
one line per response with rounded rates. In `engine.log` all 274 requests appear with the same token
counts, and the engine's own medians are 63.0 t/s decode and 1,921 t/s prefill, against 64.73 and
1,877.88 at the gateway. `counters.log` starts 24 minutes into the run; the draft counters in it count
from the start of the service at 11:32:56 and so include 21 earlier requests. The watchdog asked 34
times during the run with a limit of one token. In the files the home directory reads `$HOME`.

The two Kapitsa runs on the Mac Studio, Qwen4-35B-A3B on 17 and 18 December, were contributed by Max.
Kapitsa prints one line per answer with the prompt, its cached part, the prefill and the decode time,
but no wall clock time. `scripts/kapitsa_timeline.py` takes the times from the agent's Claude Code
session and writes `requests.jsonl` in the format above, with two more fields, `thread` and `time`.
550 and 1,538 answers find their partner in the session token by token. 87 and 1 side requests of
Claude Code, which the session does not record, get an estimated end between their neighbours; the 20
lines after the OpenSpec run belong to another conversation and are left out. In the normal run three
subagents worked next to the main thread, and up to three requests ran at once, so decode and prefill
are summed over the requests running at the same time (note 10 in `parse_logs.py`, rule 9 in
`verify_runs.py`). The session holds the whole conversation and is not published.

## Agent runs: figure to log

| Run | Log | Decode median | n | Prefill median (requests) | Tokens, all responses | GPU time |
|---|---|--:|--:|--:|--:|--:|
| Qwen3.8-27B UD-Q4_K_XL · R9700 · Moorhuhn | [`qwen38-27b-q4xl-moorhuhn-r9700.log`](logs/qwen38-27b-q4xl-moorhuhn-r9700.log) | 33.69 t/s | 82 | 309.32 t/s (12) | 336,107 (first 3.2 h of about 9 h only) | 188.9 min |
| Qwen3.6-27B UD-Q6_K_XL · R9700 · Moorhuhn | [`qwen36-27b-q6-moorhuhn-r9700.log`](logs/qwen36-27b-q6-moorhuhn-r9700.log) | 33.45 t/s | 221 | 406.15 t/s (9) | 196,543 | 139.1 min |
| Qwen3.8-27B UD-Q6_K_M · R9700 · Clair Obscur | [`qwen38-27b-q6-clairobscur-r9700.log`](logs/qwen38-27b-q6-clairobscur-r9700.log) | 26.30 t/s | 30 | 187.30 t/s (4) | 119,627 | 114.5 min |
| Qwen3.8-Flash-Next IQ3_S · Strata · R9700 · Moorhuhn | [`qwen38-flashnext-moorhuhn-strata-r9700-pi.log`](logs/qwen38-flashnext-moorhuhn-strata-r9700-pi.log) | 73.35 t/s | 506 | 786.64 t/s (17) | 628,079 (without the first 14 responses) | 173.5 min |
| Qwen3.8-Flash-Next IQ3_S · Strata · RTX 5080 · Moorhuhn | [`qwen38-flashnext-moorhuhn-strata-rtx5080.log`](logs/qwen38-flashnext-moorhuhn-strata-rtx5080.log) | 79.54 t/s | 324 | 2,592.85 t/s (13) | 411,059 | 91.0 min |
| Qwen3.8-Flash-Next UD-Q4_K_XL · AI MAX 395 · Moorhuhn | [`qwen38-flashnext-moorhuhn-evox2.log`](logs/qwen38-flashnext-moorhuhn-evox2.log) | 21.76 t/s | 346 | 181.97 t/s (20) | 786,506 | 798.8 min |
| Qwen3.8-Flash-Next W4B · Halogen · AI MAX 395 · Moorhuhn | [`qwen38-flashnext-moorhuhn-halogen-evox2.log`](logs/qwen38-flashnext-moorhuhn-halogen-evox2.log) | 38.28 t/s | 652 | 1,120.69 t/s (39) | 1,177,886 | 634.9 min |
| Qwen3.8-Flash-Next UD-Q4_K_XL · AI MAX 395 · Clair Obscur | [`qwen38-flashnext-clairobscur-halo.log`](logs/qwen38-flashnext-clairobscur-halo.log) | 10.93 t/s | 92 | 191.82 t/s (4) | 238,371 | 368.0 min |
| DeepSeek-V4-Flash-0731 UD-IQ3_XXS · AI MAX 395 · Clair Obscur | [`deepseek-v4-flash-clairobscur-halo.log`](logs/deepseek-v4-flash-clairobscur-halo.log) | 7.02 t/s | 98 | 37.94 t/s (5) | 158,469 | 500.3 min |
| DeepSeek-V4.1-Flash-1017 IQ2_XXS · Abyss · R9700 (CachyOS) · Moorhuhn | [`requests.jsonl`](logs/deepseek-v41-flash-moorhuhn-abyss-r9700-cachyos-pi/requests.jsonl) | 30.65 t/s | 478 | 909.77 t/s (15) | 546,546 | 369.4 min |
| DeepSeek-V4.1-Flash-1214 IQ2_XXS · Abyss · R9700 (CachyOS) · Moorhuhn | [`requests.jsonl`](logs/deepseek-v41-flash-1214-moorhuhn-abyss-r9700-cachyos-pi/requests.jsonl) | 31.14 t/s | 368 | 1,056.42 t/s (60) | 682,305 | 465.3 min |
| Qwen4-35B-A3B W4A8 · Paiton · R9700 (CachyOS) · Moorhuhn | [`requests.jsonl`](logs/qwen4-35b-moorhuhn-paiton-r9700-cachyos-pi/requests.jsonl) | 200.34 t/s | 218 | 9,771.58 t/s (5) | 301,083 | 24.6 min |
| NemoChonk-Nano-95B-A7B-Preview MXFP4 · radiance · R9700 (CachyOS) · Moorhuhn | [`requests.jsonl`](logs/nemochonk-nano-95b-moorhuhn-radiance-r9700-cachyos-pi/requests.jsonl) | 64.73 t/s | 127 | 1,877.88 t/s (9) | 178,087 | 67.2 min |
| Muse-Glimmer-1.5-30B-abliterated 5 bit · radiance · R9700 (CachyOS) · Moorhuhn | [`requests.jsonl`](logs/muse-glimmer-15-30b-moorhuhn-radiance-r9700-cachyos-pi/requests.jsonl) | 101.53 t/s | 55 | 1,851.08 t/s (5) | 98,989 | 23.0 min |
| Qwen4-35B-A3B MLX 4 bit · Kapitsa · Mac Studio · Moorhuhn | [`requests.jsonl`](logs/qwen4-35b-moorhuhn-kapitsa-macstudio-claude/requests.jsonl) | 145.00 t/s, summed | 427 | 1,946.74 t/s (59), summed | 1,109,035 | 326.1 min; the server computed for 143.4 |
| Qwen4-35B-A3B MLX 4 bit · Kapitsa · OpenSpec · Mac Studio · Moorhuhn | [`requests.jsonl`](logs/qwen4-35b-moorhuhn-openspec-kapitsa-macstudio-claude/requests.jsonl) | 154.95 t/s | 979 | 2,184.79 t/s (23) | 1,119,126 | 132.1 min |

Totals as `parse_logs.py` prints them: **5,003 responses** of 200 tokens or more,
**7,795,672 tokens** in those responses and **8,087,818** over all responses, **73.6 h of GPU
time** (60.3 h decode plus 13.3 h prefill, each rounded on its own).

Decode is the median over responses of **200 tokens or more**; shorter ones produce outliers of
up to 1,000,000 t/s, one token in almost zero milliseconds. Prefill is the median over
requests with **8,000 new tokens or more**; the number of those requests stands in brackets. Percentiles are **nearest rank**, without interpolation. GPU time
is decode plus prefill as timed by the server, for the runs on Paiton and radiance as timed by the gateway, for the Kapitsa runs as Kapitsa prints it; where requests ran at the same time, that sum counts the same minutes more than once. Halogen logs no prefill rate; for its run the
prefill rate is the new prompt tokens (prompt minus cached) divided by the prefill time it
reports. For every format but llama.cpp `parse_logs.py` also prints the prefill in six bands of
new tokens per request, small requests included. On Halogen a request brings 654 new tokens in
the median, and requests with 32 to 511 new tokens took 1.46 s in the median; a median over all
requests would describe those small steps. That is why the floor exists. Until 17 December 2026
the figures here were medians over all requests.
`parse_logs.py` and `verify_runs.py` are written independently and must agree.

Log names end in `-halo` or `-evox2` for the AMD AI MAX 395 (AMD Halo); `data/runs.json` keys
those runs `…-evox2`. Each run there carries an `evidence` field naming its log and that log's
SHA-256, so the mapping is explicit rather than inferred from the file name.

## Findings: claim to source

| Claim in `README.md` | Source |
|---|---|
| Decode medians, percentiles, tokens and GPU time of the fifteen agent runs | the nine logs, the two Abyss `requests.jsonl` and those of the runs on Paiton, radiance and Kapitsa, read by `scripts/parse_logs.py` |
| Test files and `fix_*` repair scripts per run | count `*.test.*` and `fix_*` files in [`../benchmarks/`](../benchmarks/) |
| Finding 1: 33.69 against 33.45 t/s, 11 test files against none, 12 `fix_*` scripts | the two R9700 Moorhuhn logs; `benchmarks/qwen38-27b/moorhuhn-q4xl-xhigh/` and `benchmarks/qwen36-27b/moorhuhn-q6/` |
| Finding 2: DFlash at 20.4, 27.9 and 8.1 t/s in the sweep; 8.56 t/s at acceptance 0.000 to 0.019 in a live agent session; on and off at `n_max 15` | [`laguna-s21-strix-halo-vulkan-benchmark.md`](reports/laguna-s21-strix-halo-vulkan-benchmark.md) §5.3, §5.8.1, §6.2b |
| Finding 3: MTP from 20.55 to 31.80 t/s at acceptance 0.866; 27.68 at Unsloth's `6` | [`qwen35-122b-a10b-strix-halo-vulkan-benchmark.md`](reports/qwen35-122b-a10b-strix-halo-vulkan-benchmark.md) §5.3 |
| Finding 3: draft acceptance on all 459 responses, mean 70.7 %, mean accepted length 2.42 | the 459 `draft acceptance` lines in [`qwen38-flashnext-moorhuhn-evox2.log`](logs/qwen38-flashnext-moorhuhn-evox2.log) |
| Finding 3: 1.84 to 2.13× decode for this MTP setup, measured in isolation | the same log, line 7, written by the start script |
| Finding 4: 26.78 and 15.37 t/s by context band; r = +0.804 for mean length, +0.464 for acceptance | [`qwen38-27b-q6-clairobscur-production-run.md`](reports/qwen38-27b-q6-clairobscur-production-run.md) §1 to §3, rows in [`csv/20260828-clair-obscure-produktionslauf.csv`](csv/20260828-clair-obscure-produktionslauf.csv) |
| Finding 5: `presence_penalty 0.0` runs to 32,768 tokens without an answer, 1.5 finishes in 7,680 | Qwen3.5 report §5.4 |
| Finding 6: a larger UMA carve-out does not help | Laguna report §6.3 |
| Finding 6: 86.09 GiB GPU peak with 25.56 GiB free at ctx 262,144 | [`../docs/messdaten-inventar.md`](../docs/messdaten-inventar.md), section "Speicher" |
| Finding 7: xhigh against medium, line counts, test files and menu entries | `benchmarks/qwen38-27b/`; the medium run's [chat transcript](chats/qwen38-27b-q4xl-moorhuhn-medium-r9700.md) |
| Finding 8: image recognition scores | model answers in [`vision/`](vision/) and on the model pages; the scoring keys stay unpublished |
| Finding 9: 21.76 against 38.28 t/s; 268 of 652 scored responses next to a second request; 15 requests with HTTP 400, three silent engine stops, 25 drops in the message count | the two Flash-Next Moorhuhn logs; in [`qwen38-flashnext-moorhuhn-halogen-evox2.log`](logs/qwen38-flashnext-moorhuhn-halogen-evox2.log) the `beside other streams`, `fertig: HTTP 400`, `engine went silent` and `Anfrage` lines |
| Finding 9: 2.0 GiB reserved for the iGPU, W4B with quality overlay, halogen-flash-server 0.6.3 | the startup messages at the top of the Halogen log |
| Halogen prefill: 1,120.69 t/s from 8,000 new tokens up over 39 requests; 654 new tokens per request in the median; 1.46 s for 32 to 511 new tokens | the `serve_api` lines in [`qwen38-flashnext-moorhuhn-halogen-evox2.log`](logs/qwen38-flashnext-moorhuhn-halogen-evox2.log), read by `scripts/parse_logs.py` and checked by `scripts/verify_runs.py` |
| Halogen section at the top of `README.md`: 917 requests, working window 703.3 min, 50,510,287 prompt tokens with 2,862,509 new, 268 of 652 scored responses next to a second request | the proxy lines and the `serve_api` lines of [`qwen38-flashnext-moorhuhn-halogen-evox2.log`](logs/qwen38-flashnext-moorhuhn-halogen-evox2.log), printed by `scripts/parse_logs.py` (note 5); requests and working window checked by `scripts/verify_runs.py` |
| Both Flash-Next Moorhuhn runs had the same prompt, byte for byte | `sha256sum evidence/prompts/qwen38-flashnext-moorhuhn-evox2.txt benchmarks/qwen38-flashnext/moorhuhn-halogen/prompt.md` prints the same hash twice |
| Prefill from 498.3 to 118.0 t/s between 8K and 164K; 16.6 min for a prompt of 180,396 tokens | production run §4; the largest `prompt eval time` in [`qwen38-27b-q6-clairobscur-r9700.log`](logs/qwen38-27b-q6-clairobscur-r9700.log) |
| Decode by depth from 512 to 163,840 tokens, with and without PR #27977 | [`qwen38-flashnext-depth-curve.md`](reports/qwen38-flashnext-depth-curve.md) §2, sweeps in [`csv/`](csv/) |
| Synthetic figures: Qwen3.5 pp512 245.71 and decode 31.80 t/s; Laguna pp512 338.68 and tg128 20.71 t/s | Qwen3.5 report §1; Laguna report §5.6.1 |
| R9700 decode by depth, Q6 against Q4 | [`qwen38-27b-decode-depth-q6-vs-q4.md`](reports/qwen38-27b-decode-depth-q6-vs-q4.md) plus the three `decode-depth-lauf1` sweeps in [`csv/`](csv/) |

## What is not backed by evidence

Stated here so it cannot be mistaken for measurement:

- **Quality rubric scores.** Four criteria of 10 points each, assigned by a person, with a
  written reason per criterion on each model page. Nine scores are confirmed, the others are
  proposals. An informed opinion, not a measurement.
- **Self-corrections.** Only the 12 `fix_*` scripts of the Qwen3.6-27B Moorhuhn run can be
  counted in `benchmarks/`. The other counts in `data/runs.json` are the operator's record.
- **Runtimes without a server log.** The 6 h 28 min of the medium run come from the VS Code display,
  the 42 min of Sonnet 5 and the 1 h 52 min of Opus 5 from their Claude Code session logs (pauses at
  the subscription's session limit removed), the roughly 9 h of the Qwen3.8-27B xhigh
  run from the operator's notes. Its log covers the first of two sessions only.
- **What Halogen is.** That it is made for Qwen3.8-Flash-Next on Strix Halo is how its project
  page describes it. The log confirms version, container, weights, context and memory figures,
  not the claim.
- **Energy.** Not measured at all.
- **Street prices.** Retail observation, not a measurement.
- **The synthetic runs** (Qwen3.5-122B-A10B, Laguna S 2.1) have no agent log. Their figures come
  from `llama-bench` and single `llama-server` requests and are reported as a class of their own.

## Licence

Measurement data CC-BY-4.0. Quote it, and please quote the measurement style with it.
