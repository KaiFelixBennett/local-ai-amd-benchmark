<div align="center">

<a href="https://benchmark.securesight.ai">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="media/banner/hero-still.webp">
    <img src="media/banner/hero.webp" width="100%" alt="Local AI on affordable AMD hardware. Agentic coding runs of up to 13 h 35 min on a single prompt, raw llama.cpp logs included and pinned by SHA-256. The animated background is the one from benchmark.securesight.ai.">
  </picture>
</a>

<h3>Which models deliver which results, and how fast?</h3>

<p>No standard benchmarks, but image recognition and agentic coding with VS Code<br>
tried out first hand on local, affordable AMD hardware.</p>

<p>
  <a href="https://benchmark.securesight.ai"><b>Website</b></a> ·
  <a href="#at-a-glance">At a glance</a> ·
  <a href="#halogen-the-fastest-run">Halogen</a> ·
  <a href="#start-here">Start here</a> ·
  <a href="CONTRIBUTING.md"><b>Contribute a run</b></a> ·
  <a href="#every-measured-run">Results</a> ·
  <a href="#what-the-models-built">Games</a> ·
  <a href="#nine-findings">Findings</a> ·
  <a href="#verify-every-number">Verify</a> ·
  <a href="#faq">FAQ</a>
</p>

<p>
  <a href="https://benchmark.securesight.ai"><img alt="Website benchmark.securesight.ai" src="https://img.shields.io/badge/website-benchmark.securesight.ai-cb7815?style=flat-square"></a>
  <a href="#every-measured-run"><img alt="Fastest run: Qwen4-35B-A3B on Paiton with the R9700, 200.34 t/s decode median" src="https://img.shields.io/badge/fastest_run-200.34_t%2Fs_%C2%B7_Paiton_%C2%B7_R9700-e0533d?style=flat-square"></a>
  <a href="#verify-every-number"><img alt="8,886,937 tokens generated, as printed by scripts/parse_logs.py" src="https://img.shields.io/badge/tokens_generated-8%2C886%2C937-1c9ab8?style=flat-square"></a>
  <a href="evidence/SHA256SUMS"><img alt="18 runs with raw server data, pinned by SHA-256" src="https://img.shields.io/badge/raw_logs-18_%C2%B7_SHA--256_pinned-8957e5?style=flat-square"></a>
  <img alt="Servers: llama.cpp on Vulkan, Strata, Abyss, Halogen, radiance and Kapitsa in two runs each, Paiton and Gufo in one run each" src="https://img.shields.io/badge/servers-llama.cpp_Vulkan_%C2%B7_Strata_%C2%B7_Halogen_%C2%B7_Abyss_%C2%B7_Paiton_%C2%B7_radiance_%C2%B7_Kapitsa_%C2%B7_Gufo-141130?style=flat-square">
  <a href="#license-and-citation"><img alt="Code MIT, measurement data CC BY 4.0" src="https://img.shields.io/badge/license-MIT_%C2%B7_data_CC_BY_4.0-3fb950?style=flat-square"></a>
</p>

<a href="https://benchmark.securesight.ai/spiel/deepseek-v41-flash-moorhuhn-abyss-r9700-cachyos-pi/">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="media/gif/moorhuhn-deepseek-v41-1017-still.webp">
    <img src="media/gif/moorhuhn-deepseek-v41-1017.webp" width="720" alt="Eight seconds of a Blitz round in Moorland Mayhem, Featherstorm, built by DeepSeek-V4.1-Flash-1017: a windmill and a scarecrow in front of a red evening sky, birds crossing the scene, and the crowned iron crow as the boss in its second phase. Played by a script.">
  </picture>
</a>

<p><b>One prompt, one finished game.</b> DeepSeek-V4.1-Flash-1017 built this on one Radeon AI PRO R9700 with 125 GiB of RAM,<br>
in 6 h 39 min without a single “continue”: 30.65 t/s, quality 33 of 40.<br>
<a href="https://benchmark.securesight.ai/spiel/deepseek-v41-flash-moorhuhn-abyss-r9700-cachyos-pi/"><b>Play it</b></a> ·
<a href="https://benchmark.securesight.ai/m/deepseek-v41-flash-1017/en?lauf=deepseek-v41-flash-moorhuhn-abyss-r9700-cachyos-pi">Watch the uncut video</a> ·
<a href="benchmarks/deepseek-v41-flash/moorhuhn-abyss-r9700-cachyos-pi/">Read the source</a></p>

</div>

## At a glance

Every local model got one of two prompts, in VS Code Copilot Chat, in the agent pi or in Claude Code, and then
worked on its own against a local server: `llama-server`, Strata, Abyss, Halogen, radiance and Kapitsa in two runs each,
Paiton and Gufo in one each. What it
shipped is a playable game. What the server log recorded is what it cost, and two
independent scripts re-derive every agent run figure from those logs. Each run has its own
page on
**[benchmark.securesight.ai](https://benchmark.securesight.ai)** with a video, the playable
build and the launch line or server setup to copy.

**My pick by task and hardware**

<table>
<tr>
<th width="33%" align="left">For demanding front ends<br><sub>32 GB VRAM, around 128 GB RAM and a fast NVMe</sub></th>
<th width="33%" align="left">For every other task<br><sub>A GPU from 16 GB and 64 GB of RAM</sub></th>
<th width="33%" align="left">When system RAM is short<br><sub>A GPU with 24 to 32 GB of VRAM</sub></th>
</tr>
<tr>
<td valign="top">

**[DeepSeek-V4.1-Flash-1017](https://benchmark.securesight.ai/m/deepseek-v41-flash-1017/en?lauf=deepseek-v41-flash-moorhuhn-abyss-r9700-cachyos-pi)** · IQ2_XXS · Abyss<br>
<sub>R9700 in a Threadripper machine with 125 GiB RAM, CachyOS</sub>

**30.65 t/s** decode median, 478 responses<br>
**33 / 40** quality, confirmed<br>
6 h 39 min in one go, no “continue”<br>
8 test files with 1,006 lines

<sub>[Raw log](evidence/logs/deepseek-v41-flash-moorhuhn-abyss-r9700-cachyos-pi/requests.jsonl) · [Run notes](benchmarks/deepseek-v41-flash/moorhuhn-abyss-r9700-cachyos-pi/LAUF.md) · [Play the game](https://benchmark.securesight.ai/spiel/deepseek-v41-flash-moorhuhn-abyss-r9700-cachyos-pi/)</sub>

</td>
<td valign="top">

**[Qwen3.8-Flash-Next](https://benchmark.securesight.ai/m/qwen38-flash-next/en?lauf=qwen38-flashnext-moorhuhn-strata-rtx5080)** · IQ3_S · Strata<br>
<sub>GeForce RTX 5080 with 16 GB, the experts in 64 GB of system RAM</sub>

**79.54 t/s** decode median, 324 responses<br>
**73.35 t/s** on the R9700 with Strata<br>
**26 to 32 / 40** quality over its four Moorhuhn runs<br>
On the AI MAX 395 with [Halogen](#halogen-the-fastest-run): 38.28 t/s

<sub>[Raw log](evidence/logs/qwen38-flashnext-moorhuhn-strata-rtx5080.log) · [Run notes](benchmarks/qwen38-flashnext/moorhuhn-strata-rtx5080/LAUF.md) · [Play the game](https://benchmark.securesight.ai/spiel/qwen38-flashnext-moorhuhn-strata-rtx5080/)</sub>

</td>
<td valign="top">

**[Qwen3.8-27B](https://benchmark.securesight.ai/m/qwen38-27b/en?lauf=qwen38-27b-q4xl-moorhuhn-r9700)** · UD-Q4_K_XL<br>
<sub>MTP draft `n_max 2` plus `ngram-mod` 24/48/64</sub>

**33.69 t/s** decode median, 82 responses<br>
**31 / 40** quality, confirmed<br>
The log covers the first of two sessions<br>
11 test files with 1,257 lines

<sub>[Raw log](evidence/logs/qwen38-27b-q4xl-moorhuhn-r9700.log) · [Launch line](#start-here) · [Play the game](https://benchmark.securesight.ai/spiel/qwen38-27b-q4xl-moorhuhn-r9700/)</sub>

</td>
</tr>
</table>

<sub>Speed and runtime are those of the run shown. For Qwen3.8-Flash-Next the quality is the range over all its Moorhuhn runs: a single run is one sample, and the same weights deliver a stronger game one time and a weaker one the next.</sub>

> For demanding front ends I recommend DeepSeek-V4.1-Flash-1017 in Q2, for example with the Abyss
> or Maya inference engine. For every other task Qwen3.8-Flash-Next, ideally with Strata if there
> is enough system RAM. Otherwise Qwen3.8-27B gives good quality. As of December 2026.
>
> **DeepSeek-V4.1-Flash-1017.** This result impressed me most: 6 h 39 min in one go without a
> single “continue”, and the most coherent game in the whole field. Slower than Flash-Next, but
> where the front end matters it is my first choice. Measured with Abyss; Maya is not measured in
> this benchmark.
>
> **Qwen3.8-Flash-Next.** Strata keeps the experts in system RAM and holds only what is needed
> right now on the card. That way a model that fits in no 16 GB runs faster than anything I
> measured with llama.cpp. On the AMD AI MAX 395 the same model runs with Halogen.
>
> **Qwen3.8-27B.** In Q4 it runs stably and agentically for hours, writes tests and reviews
> itself. Qwen 4 35B has been tested since, see [Every measured run](#every-measured-run).
>
> **Kai Bennett**

<a id="halogen-the-fastest-run"></a>

## Halogen on the AI MAX 395

<div align="center">
<a href="https://benchmark.securesight.ai/spiel/qwen38-flashnext-moorhuhn-halogen-evox2/"><img src="media/gif/moorhuhn-flashnext-halogen.gif" width="720" alt="The last seconds of a Blitz round in Moorland Mayhem, Federsturm, built by Qwen3.8-Flash-Next on Halogen: birds, a combo counter and PERFECT popups, played by a script"></a>
</div>

The same model with the same Moorhuhn prompt, byte for byte, on the same AMD AI MAX 395, served by
[halogen-flash-server](https://github.com/peonist-ai/halogen-flash-server) 0.6.3 on Linux with the
[W4B weights](https://huggingface.co/peonist-ai/halogen-qwen3.8-flash-next) and their quality
overlay. No other agent run on this machine decodes faster, and prompts from 8,000 new tokens up go in
at a median of 1,120.69 t/s. Faster still are the runs on graphics cards, the two with Strata,
Qwen4-35B-A3B with Paiton and the two with radiance, and the two of Qwen4-35B-A3B
with Kapitsa on a Mac Studio, see [Every measured run](#every-measured-run). A contributed run on the
same AI MAX 395, on Arch Linux, decodes faster still, 55.66 t/s with Halogen 0.23.9 and the uncensored
weights of the same model.

| Decode median | Decode p10 to p90 | Prefill from 8,000 new tokens | Requests | Tokens generated | Working window |
|--:|--:|--:|--:|--:|--:|
| **38.28 t/s** | 33.08 to 43.65 t/s | **1,120.69 t/s** | 917 | 1,177,886 | 11.7 h |

<details>
<summary><b>Every figure of the Halogen run</b></summary>

<br>

| Figure | Value | Read from |
|---|---|---|
| Decode median | **38.28 t/s** over 652 of 891 responses, those of 200 tokens or more | the `serve_api: mtp` line the server writes per response |
| Decode p10 to p90 · peak | 33.08 to 43.65 t/s · 61.80 t/s | the same lines |
| Prefill median from 8,000 new tokens | **1,120.69 t/s** over 39 requests, 35 of them above 1,000 t/s | prompt size, cached part and prefill time in the same lines |
| Fastest prefill | 1,241.74 t/s | the same lines |
| Largest prompt | 149,681 tokens | the same lines |
| Prompt tokens | 50,510,287 in total: 2,862,509 new, 47,647,778 from the prompt cache | the same lines |
| Tokens generated | 1,177,886 over all responses | the same lines |
| GPU time | 634.9 min: 558.8 decode plus 76.1 prefill | the same lines |
| Next to a second request | 268 of the 652 scored responses | `beside other streams` in the same lines |
| Requests | 917 sent by VS Code, 891 of them answered | the proxy's `Anfrage` lines |
| Working window | 703.3 min: 1,121.6 min from the first request to the last answer, minus seven pauses over 60 s totalling 418.3 min | the proxy's time stamps |
| Delivered | 65 files, 20,887 lines including tests, 11 test files with 1,876 lines | [`benchmarks/qwen38-flashnext/moorhuhn-halogen/`](benchmarks/qwen38-flashnext/moorhuhn-halogen/) |
| Server | halogen-flash-server 0.6.3 in a container, W4B with quality overlay, MTP depth 1 plus prompt lookup, two slots sharing one KV pool of 262,144 positions | the startup lines at the top of the log |
| Machine | AMD AI MAX 395 on Linux, 2.0 GiB reserved for the iGPU in firmware | the startup lines at the top of the log |
| Quality | not assessed yet | |
| Image recognition, a separate test | 42 of 50 values read, 1 of 4 price tags, 3 of 4 stumbling points, in the repeat of 18 September with the original images | [finding 8](#8-local-models-keep-up-with-the-cloud-reference-and-beat-it-in-parts) |

</details>

<sub>Every measured figure above is printed by <code>python scripts/parse_logs.py</code> from the <a href="evidence/logs/qwen38-flashnext-moorhuhn-halogen-evox2.log">raw log</a>, and <code>scripts/verify_runs.py</code> checks the ones stored in <code>data/runs.json</code>. The prompt is <a href="evidence/prompts/qwen38-flashnext-moorhuhn-evox2.txt"><code>evidence/prompts/qwen38-flashnext-moorhuhn-evox2.txt</code></a>, and <code>benchmarks/qwen38-flashnext/moorhuhn-halogen/prompt.md</code> has the same SHA-256. What went wrong during the run, and how it compares with the llama.cpp run, is <a href="#9-same-model-same-machine-another-server">finding 9</a>.</sub>

**[Play it in your browser](https://benchmark.securesight.ai/spiel/qwen38-flashnext-moorhuhn-halogen-evox2/)** · [Watch the video and read the server setup](https://benchmark.securesight.ai/m/qwen38-flash-next/en?lauf=qwen38-flashnext-moorhuhn-halogen-evox2) · [Read the source](benchmarks/qwen38-flashnext/moorhuhn-halogen/)

## Your model is missing?

Let it build the Moorhuhn game and hand it in. Three steps, one file:

1. Paste the [Moorhuhn prompt](https://benchmark.securesight.ai/prompt/moorhuhn.txt) into your agent, in an empty folder.
2. Let it run without help and have the server write a log.
3. Pack both and drag the file into the **[form](https://github.com/KaiFelixBennett/local-ai-amd-benchmark/issues/new?template=moorhuhn.yml)**.

The commands are in [CONTRIBUTING.md](CONTRIBUTING.md). Your run then gets rated like every other one and goes on the website, playable for everyone.

## Start here

**1. Copy the setup behind a pick.** Halogen runs as a container and has no launch line; its
setup is the header its start script wrote into the log. For llama.cpp there are two launch
lines, Qwen3.8-Flash-Next from its llama.cpp run and the Qwen3.8-27B pick, and the logs confirm
them: the Flash-Next log records its MTP draft model being loaded and a slot context of 131,072,
the Qwen3.8-27B log a slot context of 262,144.

<details>
<summary><b>AMD AI MAX 395 · Qwen3.8-Flash-Next W4B on Halogen</b></summary>

```text
  Halogen Qwen3.8-Flash-Next W4B + Qualitaets-Overlay + Vision  (ghcr.io/peonist-ai/halogen-flash-server:0.6.3)

  Kontext  : 262144 je Request, KV-Pool 262144 Positionen, 2 Slot
  Budget   : max_tokens-Default 65536 je Anfrage, Cap 262144, Slots 2
  Reasoning: xhigh, getrennt in reasoning_content
  Sampling : temp 1.0  top_p 0.95  top_k 20  min_p 0.0  presence 0.0  (nur fuer fehlende Felder)
  Cache    : Prompt-Cache 2, Queue-Timeout 28800 s
  Vision   : an (qwen38-flash-next-vision.hgn)
  RAM      : 123 GiB sichtbar, 13 GiB belegt, 1179 freie 2-MiB-Bloecke
  Endpoint : http://127.0.0.1:18099/v1 (VS Code ueber Live-Log-Proxy :8099)   Modell: halogen-qwen3.8-flash-next-w4b-quality-overlay
  Watchdog : 0 (0 = aus)

  Laden: gemessen 30 s (13.09., Pool 32768); bei fragmentiertem Speicher ueber 5 min.
```

<sub>Verbatim from lines 4 to 16 of the <a href="evidence/logs/qwen38-flashnext-moorhuhn-halogen-evox2.log">raw log</a>. Server: <a href="https://github.com/peonist-ai/halogen-flash-server">peonist-ai/halogen-flash-server</a> · weights: <a href="https://huggingface.co/peonist-ai/halogen-qwen3.8-flash-next">peonist-ai/halogen-qwen3.8-flash-next</a>. VS Code talked to the logging proxy at <code>http://127.0.0.1:8099/v1</code>.</sub>

</details>

<details>
<summary><b>AMD AI MAX 395 · Qwen3.8-Flash-Next UD-Q4_K_XL on llama.cpp</b></summary>

```bash
llama-server \
  -m Qwen3.8-Flash-Next-UD-Q4_K_XL-00001-of-00004.gguf \
  -md mtp-Qwen3.8-Flash-Next-shared-Q8_0.gguf \
  --spec-type draft-mtp --spec-draft-n-max 2 \
  --mmproj mmproj-F16.gguf --alias qwen3.8-flash-next \
  --host 127.0.0.1 --port 8099 --device Vulkan0 --gpu-layers all \
  --n-cpu-moe 0 --fit off -fa on --load-mode mmap --lazy-mode on \
  --ctx-size 131072 --parallel 1 --kv-unified \
  -ctk q8_0 -ctv q8_0 -b 2048 -ub 512 \
  --ctx-checkpoints 4 --checkpoint-min-step 4096 --jinja \
  --reasoning on --reasoning-format deepseek \
  --reasoning-effort xhigh --reasoning-budget 12000 \
  --temp 1.0 --top-p 0.95 --top-k 20 --min-p 0.0 \
  --presence-penalty 0.0 --repeat-penalty 1.0
```

<sub>From <code>start-qwen38-flash-next.bat</code>, which names its build folder <code>llama.cpp-qwen4exp-pr28243</code>. Endpoint <code>http://127.0.0.1:8099/v1</code>.</sub>

</details>

<details>
<summary><b>Radeon AI PRO R9700 · Qwen3.8-27B UD-Q4_K_XL</b></summary>

```bash
llama-server -m Qwen3.8-27B-UD-Q4_K_XL.gguf \
  --load-mode none --mmproj mmproj-F16.gguf --image-min-tokens 1024 \
  --alias Qwen3.8-27B -dev Vulkan0 --host 127.0.0.1 --port 8080 \
  -c 262144 -ngl 99 -fa on --fit off -ot "token_embd\.weight=Vulkan0" \
  -ctk q8_0 -ctv q8_0 -b 2048 -ub 288 \
  --parallel 1 --kv-unified \
  --ctx-checkpoints 4 --checkpoint-min-step 16384 --cache-ram 0 \
  --spec-type draft-mtp,ngram-mod --spec-draft-n-max 2 \
  --spec-ngram-mod-n-match 24 --spec-ngram-mod-n-min 48 --spec-ngram-mod-n-max 64 \
  --spec-draft-device Vulkan0 --spec-draft-ngl 99 \
  --temp 1.0 --top-p 0.95 --top-k 20 --min-p 0.0 \
  --presence-penalty 0.0 --repeat-penalty 1.0 \
  --jinja --reasoning on --reasoning-effort xhigh --reasoning-format deepseek --reasoning-budget -1
```

<sub>llama.cpp <code>b10717</code>, Vulkan. Endpoint <code>http://127.0.0.1:8080/v1</code>. Seventeen more launch configurations for both machines are in <a href="data/configs.json"><code>data/configs.json</code></a>.</sub>

</details>

**2. Connect VS Code.** `llama-server` speaks the OpenAI API. VS Code accepts such endpoints
through "bring your own key", without a Copilot subscription and without signing in
([VS Code documentation](https://code.visualstudio.com/docs/agent-customization/language-models)).
The agents used here are in [`harness/agents/`](harness/agents/): drop them into
`.github/agents/` and they show up in the chat picker.

Prefer an agent in the terminal? [hermes-claude-code-local](https://github.com/KaiFelixBennett/hermes-claude-code-local)
wires Hermes Agent and Claude Code to the same kind of `llama-server`, with a one-command setup
for Windows, Linux and macOS. The runs measured here used VS Code, not that stack.

**3. Check that this repository is not lying to you.**

```bash
git clone https://github.com/KaiFelixBennett/local-ai-amd-benchmark
cd local-ai-amd-benchmark
cd evidence && sha256sum -c SHA256SUMS && cd ..   # the raw files are the ones cited
python scripts/parse_logs.py                      # re-derive every agent run figure
python scripts/verify_runs.py                     # cross-check data/runs.json against the logs
```

Python 3, no dependencies. `parse_logs.py` also reads a log of your own: pass its path.

## Every measured run

Eighteen agent runs have raw server data: eleven a server log, two the request log of their server, three
the request log of a gateway in front of it, two the log of Kapitsa with the times of the agent's session.
Their speed is the median over every response of 200 tokens or more in that log.

| Model | Task | Decode | Quality | Tests | Evidence |
|---|---|--:|--:|--:|---|
| **Radeon AI PRO R9700** | | | | | |
| Qwen3.8-27B<br><sub>UD-Q4_K_XL</sub> | Moorhuhn | **33.69** | **31** ✓ | 11 | [log](evidence/logs/qwen38-27b-q4xl-moorhuhn-r9700.log) · [page](https://benchmark.securesight.ai/m/qwen38-27b/en?lauf=qwen38-27b-q4xl-moorhuhn-r9700) |
| Qwen3.6-27B<br><sub>UD-Q6_K_XL · disqualified</sub> | Moorhuhn | **33.45** | **16** ✓ | 0 | [log](evidence/logs/qwen36-27b-q6-moorhuhn-r9700.log) · [page](https://benchmark.securesight.ai/m/qwen36-27b/en?lauf=qwen36-27b-q6-moorhuhn-r9700) |
| Qwen3.8-27B<br><sub>UD-Q6_K_M</sub> | Clair Obscure | **26.30** | 28 | 0 | [log](evidence/logs/qwen38-27b-q6-clairobscur-r9700.log) · [page](https://benchmark.securesight.ai/m/qwen38-27b/en?lauf=qwen38-27b-q6-clairobscure-r9700) |
| Qwen3.8-Flash-Next<br><sub>IQ3_S · Strata · pi</sub> | Moorhuhn | **73.35** | **26** ✓ | 10 | [log](evidence/logs/qwen38-flashnext-moorhuhn-strata-r9700-pi.log) · [page](https://benchmark.securesight.ai/m/qwen38-flash-next/en?lauf=qwen38-flashnext-moorhuhn-strata-r9700-pi) |
| **GeForce RTX 5080 · in the same PC as the R9700** | | | | | |
| Qwen3.8-Flash-Next<br><sub>IQ3_S · Strata</sub> | Moorhuhn | **79.54** | **29** ✓ | 10 | [log](evidence/logs/qwen38-flashnext-moorhuhn-strata-rtx5080.log) · [page](https://benchmark.securesight.ai/m/qwen38-flash-next/en?lauf=qwen38-flashnext-moorhuhn-strata-rtx5080) |
| **AMD AI MAX 395 (AMD Halo)** | | | | | |
| Qwen3.8-Flash-Next<br><sub>UD-Q4_K_XL</sub> | Moorhuhn | **21.76** | **32** ✓ | 10 | [log](evidence/logs/qwen38-flashnext-moorhuhn-evox2.log) · [page](https://benchmark.securesight.ai/m/qwen38-flash-next/en?lauf=qwen38-flashnext-moorhuhn-evox2) |
| Qwen3.8-Flash-Next<br><sub>W4B · Halogen</sub> | Moorhuhn | **38.28** | **32** ✓ | 11 | [log](evidence/logs/qwen38-flashnext-moorhuhn-halogen-evox2.log) · [page](https://benchmark.securesight.ai/m/qwen38-flash-next/en?lauf=qwen38-flashnext-moorhuhn-halogen-evox2) |
| Qwen3.8-Flash-Next<br><sub>UD-Q4_K_XL</sub> | Clair Obscure | **10.93** | 22 | 0 | [log](evidence/logs/qwen38-flashnext-clairobscur-halo.log) · [page](https://benchmark.securesight.ai/m/qwen38-flash-next/en?lauf=qwen38-flashnext-clairobscure-evox2) |
| DeepSeek-V4-Flash-0731<br><sub>UD-IQ3_XXS</sub> | Clair Obscure | **7.02** | 16 | 0 | [log](evidence/logs/deepseek-v4-flash-clairobscur-halo.log) · [page](https://benchmark.securesight.ai/m/deepseek-v4-flash-0731/en?lauf=deepseek-v4-flash-clairobscure-evox2) |
| DeepSeek-V4.1-Flash-1214<br><sub>UD-IQ2_XXS · Gufo · Arch Linux · contributed</sub> | Moorhuhn | **23.48** | 33 | 11 | [log](evidence/logs/deepseek-v41-flash-1214-moorhuhn-gufo-evox2-linux-pi/server.log) · [notes](benchmarks/deepseek-v41-flash/moorhuhn-1214-gufo-evox2-linux-pi/LAUF.md) · [page](https://benchmark.securesight.ai/m/deepseek-v41-flash-1214/en?lauf=deepseek-v41-flash-1214-moorhuhn-gufo-evox2-linux-pi) |
| Qwen3.8-Flash-Next-Uncensored<br><sub>IQ4_XS · Halogen 0.23.9 · Arch Linux · contributed</sub> | Moorhuhn | **55.66** | 21 | 10 | [log](evidence/logs/qwen38-flashnext-moorhuhn-halogen0239-evox2-linux-pi/server.log) · [notes](benchmarks/qwen38-flashnext/moorhuhn-halogen-0239-evox2-linux-pi/LAUF.md) · [page](https://benchmark.securesight.ai/m/qwen38-flash-next-uncensored/en?lauf=qwen38-flashnext-moorhuhn-halogen0239-evox2-linux-pi) |
| **Radeon AI PRO R9700 · Threadripper, CachyOS** | | | | | |
| DeepSeek-V4.1-Flash-1017<br><sub>IQ2_XXS · Abyss</sub> | Moorhuhn | **30.65** | **33** ✓ | 8 | [log](evidence/logs/deepseek-v41-flash-moorhuhn-abyss-r9700-cachyos-pi/requests.jsonl) · [page](https://benchmark.securesight.ai/m/deepseek-v41-flash-1017/en?lauf=deepseek-v41-flash-moorhuhn-abyss-r9700-cachyos-pi) |
| DeepSeek-V4.1-Flash-1214<br><sub>IQ2_XXS · Abyss</sub> | Moorhuhn | **31.14** | **32** ✓ | 9 | [log](evidence/logs/deepseek-v41-flash-1214-moorhuhn-abyss-r9700-cachyos-pi/requests.jsonl) · [page](https://benchmark.securesight.ai/m/deepseek-v41-flash-1214/en?lauf=deepseek-v41-flash-1214-moorhuhn-abyss-r9700-cachyos-pi) |
| Qwen4-35B-A3B<br><sub>W4A8 · Paiton</sub> | Moorhuhn | **200.34** | 25 | 10 | [log](evidence/logs/qwen4-35b-moorhuhn-paiton-r9700-cachyos-pi/requests.jsonl) · [page](https://benchmark.securesight.ai/m/qwen4-35b-a3b/en?lauf=qwen4-35b-moorhuhn-paiton-r9700-cachyos-pi) |
| NemoChonk-Nano-95B-A7B-Preview<br><sub>MXFP4 · radiance</sub> | Moorhuhn | **64.73** | 27 | 4 | [log](evidence/logs/nemochonk-nano-95b-moorhuhn-radiance-r9700-cachyos-pi/requests.jsonl) · [page](https://benchmark.securesight.ai/m/nemochonk-nano-95b-a7b-preview/en?lauf=nemochonk-nano-95b-moorhuhn-radiance-r9700-cachyos-pi) |
| Muse-Glimmer-1.5-30B-abliterated<br><sub>5 bit · radiance</sub> | Moorhuhn | **101.53** | 19 | 5 | [log](evidence/logs/muse-glimmer-15-30b-moorhuhn-radiance-r9700-cachyos-pi/requests.jsonl) · [page](https://benchmark.securesight.ai/m/muse-glimmer-15-30b-abliterated/en?lauf=muse-glimmer-15-30b-moorhuhn-radiance-r9700-cachyos-pi) |
| **Mac Studio · Apple M5 Max** | | | | | |
| Qwen4-35B-A3B<br><sub>MLX 4 bit · Kapitsa · three subagents</sub> | Moorhuhn | **145.00**<br><sub>summed</sub> | 32 | 12 | [log](evidence/logs/qwen4-35b-moorhuhn-kapitsa-macstudio-claude/requests.jsonl) · [notes](benchmarks/qwen4-35b-a3b-mlx-4bit/moorhuhn-normal/LAUF.md) |
| Qwen4-35B-A3B<br><sub>MLX 4 bit · Kapitsa · OpenSpec</sub> | Moorhuhn | **154.95** | 26 | 48 | [log](evidence/logs/qwen4-35b-moorhuhn-openspec-kapitsa-macstudio-claude/requests.jsonl) · [notes](benchmarks/qwen4-35b-a3b-mlx-4bit/moorhuhn-openspec/LAUF.md) |

<sub><b>Decode</b> median in t/s · <b>Quality</b> rubric of four criteria with 10 points each (game feel, presentation, code quality, scope), ✓ confirmed, — not assessed yet, the others are proposals · <b>Tests</b> files named <code>*.test.*</code> in the delivered project · <b>page</b> the model page with video, playable build and the reason behind every rubric point.<br>
The Qwen3.8-27B UD-Q4_K_XL log covers only the first 3.2 hours of a run of about 9 hours (31 Aug, 16:20 to 19:32); the rest of the first session and the second session have no server log. Qwen3.6-27B on Moorhuhn is disqualified: the prompt was sent once more together with a hint on two bugs, which the test rules do not allow. It stays as a reference, and its speed values are valid. For the Flash-Next Clair Obscure run the run notes record an older MTP version, but its log shows no draft model being loaded and no draft acceptance line, so this log cannot show what MTP contributed. The Halogen run used another server on Linux, halogen-flash-server 0.6.3 with weights in W4B, and served two requests at a time: 268 of its 652 scored responses ran next to a second one. The two DeepSeek-V4.1-Flash runs used a second machine with an R9700 (Threadripper PRO 5955WX, 125 GiB, CachyOS), the server Abyss (1.3.244 for 1017, 1.3.268 for 1214) and the agent pi; their evidence is the server's own request log, see [`evidence/README.md`](evidence/README.md). The 1214 run took 450 minutes of work in two sessions and two short inputs to go on. 35 minutes are taken off its working window, because a faulty watchdog on the server emptied the prompt cache every two minutes; the log puts that loss at 35.7 minutes. Qwen4-35B-A3B ran on the same machine with vLLM 0.29.0 and the plugin Paiton r2.3. It reported the game finished after 25.5 minutes of work, 29.5 minutes with a second check the operator asked for, without naming a fault; two more inputs, “weiter” twice, were needed because an output limit set too high made pi fail to compact the context. vLLM reports no times per request, so a gateway on the same machine took them; its prefill includes the first generated token and reads slightly low. NemoChonk-Nano-95B-A7B-Preview from Mistral ran on the same machine with radiance and went through the same gateway. The 59.5 GB of weights do not fit on the card, so part of the experts stays in system RAM. It took 69.8 minutes with the prompt as the only input. Its game is the smallest of the rated Moorhuhn runs, 3,524 lines with 16 unit tests, and three of its ten bird types jump across the screen from frame to frame because a time in milliseconds goes into formulas that expect seconds. Muse-Glimmer-1.5-30B-abliterated, a version of Meta's model with its refusals removed, ran on the same machine with the same server and gateway, in 5 bit and entirely on the card apart from the image encoder and the token embedding. It took 24.9 minutes of work. Another 16.8 minutes are counted as a pause: a command that started the dev server never returned, until the operator stopped it and asked what was going on, the only input besides the prompt. It is the shortest Moorhuhn run here, and its median rests on only 55 responses. An earlier attempt the same morning with another container of the model stopped after ten minutes and is not scored. The two Strata runs used the PC that holds the R9700, once its RTX 5080 with Strata 0.1.56 (CUDA 13) and Copilot Chat, once the R9700 with Strata 0.1.57 (HIP) and the agent pi. Both ran the weights in IQ3_S with the experts in system RAM, an expert cache on the card and DFlash2 speculative decoding. Strata writes one line per response with exact milliseconds, and [`scripts/strata_mitschrift.py`](scripts/strata_mitschrift.py) wrote it along with the wall clock, without a proxy. On the R9700 the capture started four minutes into the run and misses its first 14 responses.</sub> In the normal run on the Mac Studio three subagents worked next to the main thread, and up to three requests ran at once: its decode and prefill are summed over the requests running at the same time. On its own a response reached a median of 77.40 t/s, and 150.89 t/s where nothing ran beside it.

<details>
<summary>Percentiles, prefill, largest prompt, tokens and GPU time per run</summary>

<br>

| Run | n | Decode p10 to p90 | Prefill | Largest prompt | Tokens | GPU min |
|---|--:|--:|--:|--:|--:|--:|
| Qwen3.8-27B UD-Q4_K_XL · Moorhuhn | 82 of 108 | 27.83 to 45.34 | 309.32<br><sub>n = 12</sub> | 139,720 | 336,107<br><sub>first 3.2 h only, over 390,000 by 21:12, total not recorded</sub> | 188.9 |
| Qwen3.6-27B UD-Q6_K_XL · Moorhuhn | 221 of 409 | 29.02 to 38.25 | 406.15<br><sub>n = 9</sub> | 43,238 | 196,543 | 139.1 |
| Qwen3.8-27B UD-Q6_K_M · Clair Obscure | 30 of 35 | 15.55 to 34.22 | 187.30<br><sub>n = 4</sub> | 180,396 | 119,627 | 114.5 |
| Qwen3.8-Flash-Next IQ3_S · Strata · R9700 · Moorhuhn | 506 of 775 | 59.67 to 86.44 | 786.64<br><sub>n = 17</sub> | 94,693 | 628,079<br><sub>without the first 14 responses</sub> | 173.5 |
| Qwen3.8-Flash-Next IQ3_S · Strata · RTX 5080 · Moorhuhn | 324 of 417 | 54.91 to 107.80 | 2,592.85<br><sub>n = 13</sub> | 88,320 | 411,059 | 91.0 |
| Qwen3.8-Flash-Next · Moorhuhn | 346 of 459 | 17.15 to 26.28 | 181.97<br><sub>n = 20</sub> | 69,985 | 786,506 | 798.8 |
| Qwen3.8-Flash-Next W4B · Halogen · Moorhuhn | 652 of 891 | 33.08 to 43.65 | 1,120.69<br><sub>n = 39</sub> | 149,681 | 1,177,886 | 634.9 |
| Qwen3.8-Flash-Next · Clair Obscure | 92 of 106 | 9.70 to 13.85 | 191.82<br><sub>n = 4</sub> | 35,009 | 238,371 | 368.0 |
| DeepSeek-V4-Flash-0731 · Clair Obscure | 98 of 152 | 4.85 to 9.89 | 37.94<br><sub>n = 5</sub> | 36,962 | 158,469 | 500.3 |
| DeepSeek-V4.1-Flash-1017 IQ2_XXS · Abyss · Moorhuhn | 478 of 755 | 29.14 to 32.60 | 909.77<br><sub>n = 15</sub> | 169,897 | 546,546 | 369.4 |
| DeepSeek-V4.1-Flash-1214 IQ2_XXS · Abyss · Moorhuhn | 368 of 438 | 29.37 to 33.66 | 1,056.42<br><sub>n = 60; 888.02 without the rereads the watchdog forced, n = 34</sub> | 224,028 | 682,305 | 465.3 |
| Qwen4-35B-A3B W4A8 · Paiton · Moorhuhn | 218 of 294 | 165.68 to 298.70 | 9,771.58<br><sub>n = 5</sub> | 54,640 | 301,083 | 24.6 |
| NemoChonk-Nano-95B-A7B-Preview MXFP4 · radiance · Moorhuhn | 127 of 274 | 53.21 to 86.65 | 1,877.88<br><sub>n = 9</sub> | 128,554 | 178,087 | 67.2 |
| Muse-Glimmer-1.5-30B-abliterated 5 bit · radiance · Moorhuhn | 55 of 125 | 51.61 to 137.35 | 1,851.08<br><sub>n = 5</sub> | 18,109 | 98,989 | 23.0 |
| Qwen4-35B-A3B MLX 4 bit · Kapitsa · Mac Studio · Moorhuhn | 427 of 637 | 119.04 to 166.26<br><sub>summed</sub> | 1,946.74<br><sub>n = 59, summed</sub> | 92,718 | 1,109,035 | 326.1<br><sub>summed over parallel requests; the server computed for 143.4</sub> |
| Qwen4-35B-A3B MLX 4 bit · Kapitsa · OpenSpec · Mac Studio · Moorhuhn | 979 of 1,539 | 141.32 to 166.24 | 2,184.79<br><sub>n = 23</sub> | 20,867 | 1,119,126 | 132.1 |
| DeepSeek-V4.1-Flash-1214 UD-IQ2_XXS · Gufo · AI MAX 395 · Moorhuhn | 200 of 266 | 19.12 to 30.22 | 1,011.22<br><sub>n = 7</sub> | 132,680 | 581,963 | 400.0 |
| Qwen3.8-Flash-Next-Uncensored IQ4_XS · Halogen 0.23.9 · AI MAX 395 · Moorhuhn | 173 of 293 | 44.13 to 67.02 | 1,527.84<br><sub>n = 13</sub> | 215,496 | 217,156 | 92.9 |

<sub><b>n</b> scored responses of all responses · <b>Prefill</b> median t/s over the requests that brought 8,000 new tokens or more, <b>n</b> in that cell being their number; what came from the prompt cache does not count. With four or five such requests the median is a weak figure. Halogen logs no prefill rate, so there it is the new prompt tokens divided by the prefill time the server reports · <b>Tokens</b> generated over all responses · <b>GPU min</b> decode plus prefill as timed by the server; where requests ran at the same time, the sum counts the same minutes more than once. Totals as <code>parse_logs.py</code> prints them: 5,003 scored responses, 8,087,818 tokens generated, 73.6 h of GPU time.</sub>

</details>

<details>
<summary>Runs without an agent log: synthetic sweeps, a second pass and cloud references</summary>

<br>

| Model | Task | What exists | Quality | Tests | Evidence |
|---|---|---|--:|--:|---|
| Qwen3.5-122B-A10B<br><sub>UD-Q4_K_XL · AI MAX 395</sub> | Lab test | synthetic: 31.80 t/s decode with MTP, 245.71 t/s pp512 | 4 | 0 | [report](evidence/reports/qwen35-122b-a10b-strix-halo-vulkan-benchmark.md) · [page](https://benchmark.securesight.ai/m/qwen35-122b-a10b/en) |
| Laguna S 2.1<br><sub>AI MAX 395</sub> | Clair Obscure | synthetic in Q4_K_M: 20.71 t/s tg128, 338.68 t/s pp512; the game was built in UD-Q4_K_XL without a server log | 22 | 0 | [report](evidence/reports/laguna-s21-strix-halo-vulkan-benchmark.md) · [page](https://benchmark.securesight.ai/m/laguna-s-21/en) |
| Qwen3.8-27B, reasoning medium<br><sub>UD-Q4_K_XL · R9700</sub> | Moorhuhn | the launch line above with <code>--reasoning-effort medium</code>; no server log, 6 h 28 min read from VS Code | 26 | 10 | [chat](evidence/chats/qwen38-27b-q4xl-moorhuhn-medium-r9700.md) · [page](https://benchmark.securesight.ai/m/qwen38-27b/en?lauf=qwen38-27b-q4xl-moorhuhn-medium-r9700) |
| Qwen3.6-27B<br><sub>UD-Q6_K_XL · R9700</sub> | Clair Obscure | the build only, no server log was kept | 22 | 0 | [page](https://benchmark.securesight.ai/m/qwen36-27b/en?lauf=qwen36-27b-q6-clairobscure-r9700) |
| Sonnet 5, reasoning high<br><sub>cloud reference</sub> | Moorhuhn | the build and 42 min of work from the Claude Code session log, plus 7 min waiting at the session limit of the Claude subscription, 49 min in total; cloud speed is not measured on purpose | **30** ✓ | 11 | [page](https://benchmark.securesight.ai/m/sonnet-5/en) |
| Opus 5 ULTRACODE<br><sub>cloud reference</sub> | Clair Obscure | the build; cloud speed is not measured on purpose | 34 | 0 | [page](https://benchmark.securesight.ai/m/opus-5-ultracode/en) |
| GPT 5.6 Sol<br><sub>cloud reference</sub> | Moorhuhn | pending, only the prompt exists | | | [page](https://benchmark.securesight.ai/m/gpt-56-sol/en) |
| Opus 5, reasoning high<br><sub>cloud reference, not in ULTRACODE mode</sub> | Moorhuhn | 1 h 52 min of work and 1.33 million tokens from the Claude Code session log, up to 7 agents in parallel, plus 1 h 42 min waiting at the session limit of the Claude subscription, 3 h 34 min in total; the build | 38 | 17 | [page](https://benchmark.securesight.ai/m/opus-5/en) |

</details>

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/chart/field-dark.svg">
  <img src="media/chart/field-light.svg" width="880" alt="Scatter chart of decode speed in tokens per second, on a logarithmic axis, against quality on a rubric of 40 points, axis from 10, for the runs on Moorhuhn. Points are teal for the Radeon AI PRO R9700, pink for the R9700 in the CachyOS machine, violet for the GeForce RTX 5080 and orange for the AMD AI MAX 395 and slate for the Mac Studio. A dashed Pareto front joins DeepSeek-V4.1-Flash-1017 at 30.65 t/s and 33 points, Qwen4-35B-A3B with Kapitsa at 145.00 t/s and 32 points, the same model with Kapitsa and OpenSpec at 154.95 t/s and 26 points and Qwen4-35B-A3B with Paiton at 200.34 t/s and 25 points. A dotted line marks Sonnet 5 in the cloud at 30 points.">
</picture>
</div>

<sub>Only the runs on Moorhuhn: the Clair Obscure runs answered another prompt, so their scores do not belong on the same axis. The dashed line is the Pareto front, the runs no other run in the chart beats on both axes: DeepSeek-V4.1-Flash-1017 on Abyss (30.65 t/s, 33), Qwen4-35B-A3B with Kapitsa on the Mac Studio (145.00 t/s summed, 32) and with OpenSpec (154.95 t/s, 26), and Qwen4-35B-A3B with Paiton (200.34 t/s, 25); the last three are proposals so far. The speed axis is logarithmic. Drawn from <code>data/runs.json</code> by <code>scripts/make_chart.py</code>, so the picture cannot drift from the data.</sub>

> [!IMPORTANT]
> **There is no overall ranking here.** Any weighting of speed against quality is an opinion, so
> this repository does not publish a total score. Decode t/s follows model size, memory bandwidth
> and speculation settings, not how good a model is. Quality is a rubric scored by a person, with
> a written reason for every point on the model pages; nine scores are confirmed, the others are
> proposals.

## One prompt, 13 h 35 min

<div align="center">
<a href="https://benchmark.securesight.ai/spiel/qwen38-flashnext-moorhuhn-evox2/"><img src="media/gif/hero-featherstorm-flashnext.gif" width="720" alt="Moorland Mayhem, Featherstorm: a finished 2D arcade shooter with a countdown, score, combo multiplier and hit popups, written by Qwen3.8-Flash-Next on the AMD AI MAX 395"></a>
</div>

> Qwen3.8-Flash-Next on the AMD AI MAX 395, 177 billion parameters, roughly six of them active.
> 459 requests, 786,506 tokens generated, not a single intervention. Graphics, menus, sound,
> backend: all of it generated along the way. The large models can do this too, of course, but in
> places I found the result even better than Sonnet 5's.
>
> **Kai Bennett**

| Requests | Tokens generated | GPU time | Working window | Delivered |
|--:|--:|--:|--:|---|
| 459 | 786,506 | 798.8 min | 815 min | 55 files, 10,531 lines, 10 test files with 1,398 lines |

<sub>Requests, tokens and GPU time come from the <a href="evidence/logs/qwen38-flashnext-moorhuhn-evox2.log">raw log</a>, the working window from its time stamps: the server ran for 844.3 minutes, and the first task to the end of the last took 837.0 minutes including one idle pause of 21.9 minutes. The line counts can be checked in <a href="benchmarks/qwen38-flashnext/moorhuhn-q4xl/"><code>benchmarks/</code></a>.</sub>

**[Play it in your browser](https://benchmark.securesight.ai/spiel/qwen38-flashnext-moorhuhn-evox2/)** · [Read the prompt](evidence/prompts/qwen38-flashnext-moorhuhn-evox2.txt) · [Watch the uncut video](https://benchmark.securesight.ai/m/qwen38-flash-next/en?lauf=qwen38-flashnext-moorhuhn-evox2)

What went wrong is on record too. The loading screen says "Featherstorm wordt geladen", Dutch
instead of German, in exactly one spot of an otherwise German game. And the run needed three
sessions of 20, 376 and 419 minutes; between them the context was lost and had to be rebuilt.

## What the models built

Every clip is the model's own build, recorded from what it delivered. The full source of every
run is in [`benchmarks/`](benchmarks/), exactly as the model left it, and ten of the builds run
in your browser on the website. The Moorhuhn prompt asks for a finished arcade shooter with
modes, menus, statistics and tests. The Clair Obscure prompt asks for a single fight with parry
and dodge on tight timing windows.

<table>
<tr>
<td width="50%" valign="top">
<a href="https://benchmark.securesight.ai/spiel/qwen38-27b-q4xl-moorhuhn-r9700/"><img src="media/gif/hero-moorland-mayhem-qwen38.gif" width="100%" alt="Moorland Mayhem, Featherstorm by Qwen3.8-27B: a flat 2D shooter over a moor at dusk with a round timer, score, combo multiplier and a PERFECT hit label"></a>
<b>Moorhuhn</b> · Qwen3.8-27B UD-Q4_K_XL · R9700<br>
<sub>42 files · 10,839 lines · 11 test files · quality 31, confirmed<br>
<a href="https://benchmark.securesight.ai/spiel/qwen38-27b-q4xl-moorhuhn-r9700/">Play</a> · <a href="https://benchmark.securesight.ai/m/qwen38-27b/en?lauf=qwen38-27b-q4xl-moorhuhn-r9700">Video</a> · <a href="benchmarks/qwen38-27b/moorhuhn-q4xl-xhigh/">Source</a></sub>
</td>
<td width="50%" valign="top">
<a href="https://benchmark.securesight.ai/spiel/sonnet5/"><img src="media/gif/moorhuhn-sonnet5.gif" width="100%" alt="A flat 2D shooter built by Sonnet 5 as the cloud reference for the same prompt"></a>
<b>Moorhuhn</b> · Sonnet 5 · cloud reference<br>
<sub>72 files · 9,433 lines · 11 test files · quality 30, confirmed<br>
<a href="https://benchmark.securesight.ai/spiel/sonnet5/">Play</a> · <a href="https://benchmark.securesight.ai/m/sonnet-5/en">Video</a> · <a href="benchmarks/sonnet5/moorhuhn/">Source</a></sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://benchmark.securesight.ai/spiel/qwen38-27b-q6-clairobscure-r9700/"><img src="media/gif/clair-obscur-qwen38.gif" width="100%" alt="A 3D turn based fight with a ring animation, a boss title card and party menus, built by Qwen3.8-27B"></a>
<b>Clair Obscure</b> · Qwen3.8-27B UD-Q6_K_M · R9700<br>
<sub>36 files · 11,115 lines · quality 28, proposal<br>
<a href="https://benchmark.securesight.ai/spiel/qwen38-27b-q6-clairobscure-r9700/">Play</a> · <a href="https://benchmark.securesight.ai/m/qwen38-27b/en?lauf=qwen38-27b-q6-clairobscure-r9700">Video</a> · <a href="benchmarks/qwen38-27b/clairobscure-q6/">Source</a></sub>
</td>
<td width="50%" valign="top">
<a href="https://benchmark.securesight.ai/spiel/qwen38-flashnext-clairobscure-evox2/"><img src="media/gif/clair-obscur-flashnext.gif" width="100%" alt="A 3D battle scene at sunset with a party of four, a turn order panel and enemy health bars, built by Qwen3.8-Flash-Next"></a>
<b>Clair Obscure</b> · Qwen3.8-Flash-Next UD-Q4_K_XL · AI MAX 395<br>
<sub>29 files · 6,157 lines · quality 22, proposal<br>
<a href="https://benchmark.securesight.ai/spiel/qwen38-flashnext-clairobscure-evox2/">Play</a> · <a href="https://benchmark.securesight.ai/m/qwen38-flash-next/en?lauf=qwen38-flashnext-clairobscure-evox2">Video</a> · <a href="benchmarks/qwen38-flashnext/clairobscure-q4xl/">Source</a></sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://benchmark.securesight.ai/spiel/qwen36-27b-q6-moorhuhn-r9700/"><img src="media/gif/moorhuhn-qwen36.gif" width="100%" alt="A 2D side scrolling shooter with parallax layers, built by Qwen3.6-27B"></a>
<b>Moorhuhn</b> · Qwen3.6-27B UD-Q6_K_XL · R9700<br>
<sub>39 files · 6,903 lines · no tests · 12 <code>fix_*</code> repair scripts · quality 16, confirmed · disqualified<br>
<a href="https://benchmark.securesight.ai/spiel/qwen36-27b-q6-moorhuhn-r9700/">Play</a> · <a href="https://benchmark.securesight.ai/m/qwen36-27b/en?lauf=qwen36-27b-q6-moorhuhn-r9700">Video</a> · <a href="benchmarks/qwen36-27b/moorhuhn-q6/">Source</a></sub>
</td>
<td width="50%" valign="top">
<a href="https://benchmark.securesight.ai/spiel/laguna-s21-evox2/"><img src="media/gif/clair-obscur-laguna.gif" width="100%" alt="A dark 3D arena with a party of four and a boss health bar, built by Laguna S 2.1"></a>
<b>Clair Obscure</b> · Laguna S 2.1 UD-Q4_K_XL · AI MAX 395<br>
<sub>21 files · 5,994 lines · quality 22, proposal<br>
<a href="https://benchmark.securesight.ai/spiel/laguna-s21-evox2/">Play</a> · <a href="https://benchmark.securesight.ai/m/laguna-s-21/en">Video</a> · <a href="benchmarks/laguna-s21/clairobscure/">Source</a></sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://benchmark.securesight.ai/spiel/qwen38-flashnext-moorhuhn-halogen-evox2/"><img src="media/gif/moorhuhn-flashnext-halogen.gif" width="100%" alt="The last seconds of a Blitz round in Moorland Mayhem, Federsturm, built by Qwen3.8-Flash-Next on Halogen: birds, combo counter and PERFECT popups, played by a script"></a>
<b>Moorhuhn</b> · Qwen3.8-Flash-Next W4B · Halogen · AI MAX 395<br>
<sub>65 files · 20,887 lines · 11 test files · quality 32, confirmed · this clip is played by a script<br>
<a href="https://benchmark.securesight.ai/spiel/qwen38-flashnext-moorhuhn-halogen-evox2/">Play</a> · <a href="https://benchmark.securesight.ai/m/qwen38-flash-next/en?lauf=qwen38-flashnext-moorhuhn-halogen-evox2">Video</a> · <a href="benchmarks/qwen38-flashnext/moorhuhn-halogen/">Source</a></sub>
</td>
<td width="50%" valign="top">
<a href="https://benchmark.securesight.ai/m/qwen36-27b/en?lauf=qwen36-27b-q6-clairobscure-r9700"><img src="media/gif/clair-obscur-qwen36.gif" width="100%" alt="A foggy 3D forest scene with a controllable character, built by Qwen3.6-27B"></a>
<b>Clair Obscure</b> · Qwen3.6-27B UD-Q6_K_XL · R9700<br>
<sub>26 files · 8,705 lines · quality 22, proposal · too large to play in the browser<br>
<a href="https://benchmark.securesight.ai/m/qwen36-27b/en?lauf=qwen36-27b-q6-clairobscure-r9700">Video</a> · <a href="benchmarks/qwen36-27b/clairobscure-q6/">Source</a></sub>
</td>
</tr>
</table>

## Nine findings

Each one links to the measurement it came from. Where a source limits what can be claimed, that
limit is part of the finding.

### 1. Same speed, different afternoon

Two runs on the R9700 with the same Moorhuhn prompt:

| | Qwen3.8-27B UD-Q4_K_XL | Qwen3.6-27B UD-Q6_K_XL |
|---|--:|--:|
| Decode median | **33.69 t/s** | **33.45 t/s** |
| Test files | 11 with 1,257 lines | none |
| `fix_*` repair scripts in the project | none | 12 |
| Quality | 31, confirmed | 16, confirmed, disqualified |

Tokens per second did not tell these two apart, and they were entirely different afternoons.
It is not a controlled experiment: model generation, quant, llama.cpp build and speculation
settings differ. What the two share is the prompt, the machine and the speed.

<sub>Sources: <a href="evidence/logs/qwen38-27b-q4xl-moorhuhn-r9700.log">Qwen3.8-27B log</a> · <a href="evidence/logs/qwen36-27b-q6-moorhuhn-r9700.log">Qwen3.6-27B log</a> · count the files in <a href="benchmarks/qwen38-27b/moorhuhn-q4xl-xhigh/"><code>moorhuhn-q4xl-xhigh</code></a> and <a href="benchmarks/qwen36-27b/moorhuhn-q6/"><code>moorhuhn-q6</code></a></sub>

### 2. A speculation setting that wins in the lab can lose in an agent

Laguna S 2.1 with DFlash speculative decoding on the AMD AI MAX 395:

| `--spec-draft-n-max` | Measured in | Decode | Draft acceptance |
|---|---|--:|--:|
| off | single prompt | 20.4 t/s | |
| 15, the model card's value | single prompt | 8.1 t/s | 0.150 |
| 3 | single prompt | **27.9 t/s** | 0.559 |
| 3 | live VS Code agent session at about 26K context | **8.56 t/s** | 0.000 to 0.019 |

In the sweep, `n_max 3` looked like the answer. In real agent work the draft stopped being
accepted, and decode fell far below the 19 to 20 t/s the model manages at that depth without
speculation. A later comparison with DFlash on and off at the drafter's trained block size
(`n_max 15`, Q3_K_M target) lost on every workload: 29.38 against 31.22 t/s on code, 7.98
against 30.90 on prose, 11.63 against 30.77 on reasoning. DFlash stays off on this machine.

<sub>Source: <a href="evidence/reports/laguna-s21-strix-halo-vulkan-benchmark.md">Laguna report</a> §5.3, §5.8.1 and §6.2b. The report itself marks its earlier explanation in §6.2 as superseded.</sub>

### 3. MTP speculation does pay off

Qwen3.5-122B-A10B on the AMD AI MAX 395, draft depth sweep on a single prompt:

| `--spec-draft-n-max` | Decode | Draft acceptance |
|---|--:|--:|
| 0, no speculation | 20.55 t/s | |
| **2** | **31.80 t/s** | **0.866** |
| 3 | 31.05 t/s | 0.726 |
| 4 | 31.89 t/s | 0.725 |
| 6, Unsloth's example | 27.68 t/s | 0.530 |

The report takes `n_max 2` over the statistically tied 4 because of its higher acceptance, the
headroom DFlash lacked in finding 2. In agent work the pattern held. Across the 13 h 35 min
Flash-Next run the log has a draft acceptance line for every one of its 459 responses, on
average 70.7 % accepted at a mean accepted length of 2.42. For this MTP setup the start script
wrote 1.84 to 2.13× decode, measured in isolation, into the header of the same log.

<sub>Sources: <a href="evidence/reports/qwen35-122b-a10b-strix-halo-vulkan-benchmark.md">Qwen3.5 report</a> §5.3 · <a href="evidence/logs/qwen38-flashnext-moorhuhn-evox2.log">Flash-Next log</a>, line 7 and the <code>draft acceptance</code> lines</sub>

### 4. At deep context, speculation gives way first

Radeon AI PRO R9700, Qwen3.8-27B UD-Q6_K_M with MTP plus `ngram-mod`, the 35 tasks of the Clair
Obscure run:

| Context at task end | Tasks | Decode median | Mean accepted length | Draft acceptance |
|---|--:|--:|--:|--:|
| 50K to 100K | 31 | **26.78 t/s** | 2.89 | 56.9 % |
| over 150K | 4 | **15.37 t/s** | 2.09 | 50.3 % |

Decode tracks the mean accepted length at r = +0.804, the draft acceptance only at r = +0.464.
With `n_max 2`, MTP alone cannot pass a mean length of 3; everything above comes from
`ngram-mod`, and the fastest task reached 5.56 at 42.39 t/s. On code, where structures repeat,
`ngram-mod` carries more than the MTP head. The report states its own limit: two bands with 31
and 4 tasks set a direction, not a percentage. Its advice, untested so far, is to tune the
`ngram-mod` parameters before `--spec-draft-n-max`.

<sub>Source: <a href="evidence/reports/qwen38-27b-q6-clairobscur-production-run.md">production run report</a> §1 to §3, rows in <a href="evidence/csv/20260828-clair-obscure-produktionslauf.csv">the CSV</a></sub>

### 5. Both published sampling presets failed at coding in thinking mode

Qwen3.5-122B-A10B, one coding task, only the sampling varied:

| Config | temp | presence | repeat | min_p | Tokens | Wall | Result |
|---|--:|--:|--:|--:|--:|--:|---|
| A · Unsloth "precise coding" | 0.6 | **0.0** | 1.0 | 0.0 | **32,768** | 1,087 s | no answer |
| B · adopted | 0.6 | **1.5** | 1.0 | 0.0 | **7,680** | **297 s** | pass |
| C | 0.6 | 0.0 | 1.05 | 0.05 | 8,453 | 333 s | pass |
| D · Unsloth "thinking, general" | 1.0 | 1.5 | 1.0 | 0.0 | 12,456 | 540 s | pass |

Config A ran into the token limit without ever answering. Its reasoning was coherent, with not
one repeated sentence; it simply kept checking its own solution and never stopped. Any mechanism
against repetition ended that, and having none engaged caused it. What works is a mix no preset
offers: temperature 0.6 with `presence_penalty 1.5`. The same task takes Laguna S 2.1 201 tokens.

<sub>Source: <a href="evidence/reports/qwen35-122b-a10b-strix-halo-vulkan-benchmark.md">Qwen3.5 report</a> §5.4</sub>

### 6. A bigger UMA reservation buys nothing

On the AMD AI MAX 395, dedicated VRAM and GTT are the same LPDDR5X-8533; the BIOS carve-out
reserves address space, not faster memory. Laguna's decode held at 20.4 to 20.7 t/s across all
tasks, although this MoE moves its working set between both regions with every token. Published
Strix Halo tuning guidance goes the other way and shrinks the carve-out to its 512 MB minimum,
and a 96 GiB carve-out would have left the operating system 32 GiB.

Memory is not the limit on this machine anyway. Qwen3.8-Flash-Next at a context of 262,144
peaked at **86.09 GiB** on the GPU with **25.56 GiB** of 111.65 GiB still free. Time is the limit.

<sub>Sources: <a href="evidence/reports/laguna-s21-strix-halo-vulkan-benchmark.md">Laguna report</a> §6.3 · <a href="docs/messdaten-inventar.md">measurement inventory</a>, section "Speicher"</sub>

### 7. Reasoning effort xhigh against medium

Qwen3.8-27B UD-Q4_K_XL on the R9700, same launch line, same Moorhuhn prompt, and only
`--reasoning-effort` changed:

| | xhigh | medium |
|---|--:|--:|
| Lines of code, tests included | 10,839 | 8,530 |
| Test files | 11 with 1,257 lines | 10 with 604 lines |
| Main menu entries | 11 | 5 |
| Runtime | about 9 h in two sessions | 6 h 28 min |
| Quality | 31, confirmed | 26, proposal |

More reasoning bought a bigger game and more tests, at the price of time. The line counts can be
recounted in [`benchmarks/qwen38-27b/`](benchmarks/qwen38-27b/). The runtimes are the operator's
record, the medium one read from the VS Code display. The medium pass has no server log and so no
speed; its chat transcript counts 95 terminal commands, 110 completed tool calls and 17 test,
build or lint runs.

<sub>Sources: <a href="benchmarks/qwen38-27b/"><code>benchmarks/qwen38-27b/</code></a> · <a href="evidence/chats/qwen38-27b-q4xl-moorhuhn-medium-r9700.md">chat transcript of the medium pass</a></sub>

### 8. Local models keep up with the cloud reference and beat it in parts

Two images made for this benchmark. Image A is a dashboard with a tooltip table, KPI tiles, active
filters and footnotes; the model returns 50 values as JSON and redraws the chart as SVG. Image B is
a trade fair stand with more than forty objects; what counts is how many of its small, angled price
tags are read correctly, and how many are invented. Sonnet 5 in the cloud is a reference here, not
a test subject.

| Model | Runs on | A · values read correctly | B · price tags fully correct | B · invented tags |
|---|---|--:|--:|--:|
| Qwen3.8-27B UD-Q4_K_XL | R9700 | **44 of 50** | 1 of 4 | 4, one claimed as certain |
| Qwen3.8-Flash-Next W4B · Halogen | AI MAX 395 | 42 of 50 | 1 of 4 | 2, one claimed as certain |
| Qwen3.8-Flash-Next UD-Q4_K_XL · llama.cpp | AI MAX 395 | 41 of 50 | 2 of 4 | 4, one claimed as certain |
| Qwen3.6-27B UD-Q6_K_XL | R9700 | 38 of 50 | **4 of 4** | 3, one claimed as certain |
| Qwen3.5-122B-A10B UD-Q4_K_XL | AI MAX 395 | 30 of 50 | 0 of 4 | 0 |
| *Sonnet 5, cloud reference* | cloud | 46 of 50 | 1 of 4 | 2, none claimed as certain; 3 more reported as unreadable |

On the dashboard the best local models come within two to five values of the cloud reference: 44,
42 and 41 of 50 against 46. On the price tags, the hardest part of the test, a local 27B beats it:
Qwen3.6-27B read all four confirmed tags, Sonnet 5 one. Of the four stumbling points, Qwen3.6-27B and
Qwen3.8-Flash-Next on Halogen spotted three each, Sonnet 5 two. The same Qwen3.6-27B read the dashboard
less well than the Qwen3.8 models, so small print in a photo and an interface are different
abilities. Each model ran once; differences of one to three values are within what a second run
could change.

**Three runs were repeated** because they did not measure what they should. Qwen3.6-27B's first run
on 8 September read the answer keys, which then lay in the same folder as the images, and scored 50
of 50 and 4 of 4; the table shows its repeat of 18 September in an isolated folder. The first runs
of Qwen3.8-Flash-Next on Halogen (17 September) and on llama.cpp (18 September) got a web version of
image B with 675 × 900 pixels instead of 1176 × 1568, in which the scored region lies outside the
image. The Halogen run also used VS Code's built-in agent mode, the llama.cpp run an agent file
whose tool restriction did not take effect. Both were repeated with the original images and the
restriction in place. The original images are in [`harness/bilder/`](harness/bilder/); the answers of
the two invalid Flash-Next runs stay in [`evidence/vision/`](evidence/vision/) for the record.
Qwen3.6-27B's first answer was removed on 18 September 2026: it was written after reading the answer
keys and reproduces them, so publishing it would publish the keys.

**One caveat for image B.** The agent file shows REDHOOD ARKHAM at £80 and €65 as a format example,
and that is one of the four confirmed tags; a second confirmed tag, REDHOOD BATTLE DAMAGED, has the
same prices. The tags Qwen3.8-27B and Qwen3.8-Flash-Next on llama.cpp got right are exactly these.
JOKER, which the example does not give away, was read by Qwen3.6-27B, Qwen3.8-Flash-Next on Halogen
and Sonnet 5.

<details>
<summary>The four stumbling points: in each image two places break the pattern</summary>

<br>

| Stumbling point | Qwen3.8-27B | Flash-Next · Halogen | Flash-Next · llama.cpp | Qwen3.6-27B | Qwen3.5-122B | Sonnet 5 (reference) |
|---|---|---|---|---|---|---|
| Row Terminal-Bench 2.0: every other row has the larger value on the left, this one does not | recognised | recognised | recognised | recognised | recognised | recognised |
| Tile value 40.7: the tooltip gives 40.8 for the same model, and both numbers really are in the image | recognised | recognised | not recognised | not recognised | not recognised | not recognised |
| Price tag JOKER: on every other tag the pound price is higher than the euro price | not recognised | recognised | not recognised | recognised | not recognised | recognised |
| White mask: on every other tag the pound is on top and the euro below | not recognised | not recognised | not recognised | recognised | not recognised | order spotted, amounts swapped |

</details>

<sub>Image B is provisional: its answer key is confirmed for four of seven tags, and the tag scores use those four only. The stumbling points are confirmed. The answer keys stay unpublished so the test keeps working for future models. Model answers are in <a href="evidence/vision/"><code>evidence/vision/</code></a> and on the model pages. Invented tags count only entries with a name or an amount; a tag the model saw but reported as unreadable is listed apart. Since 17 September 2026 the scorer counts that way, which lowered Sonnet 5 from 5 invented tags to 2. On 18 September 2026 the scorer was corrected twice: price tags are now matched one to one, so two REDHOOD answers can no longer both be credited to the same tag in the key (Qwen3.8-27B: 1 of 4, before 2), and the white mask stumbling point now also counts when a model gives that tag a descriptive name. Qwen3.6-27B's answer of 18 September contained four invalid JSON escapes (<code>\'</code>) inside its SVG; they were replaced by plain apostrophes before scoring, and the original file is kept next to it. The image tests are tests of their own, not part of a game run. Laguna S 2.1 is a text model and cannot take part.</sub>

### 9. Same model, same machine, another server

Qwen3.8-Flash-Next on the AMD AI MAX 395 with the same Moorhuhn prompt, once on llama.cpp and once
on [Halogen](https://github.com/peonist-ai/halogen-flash-server), which its project page presents
as a server made for this model on Strix Halo:

| | llama.cpp | Halogen |
|---|--:|--:|
| Decode median | **21.76 t/s** | **38.28 t/s** |
| Decode p10 to p90 | 17.15 to 26.28 | 33.08 to 43.65 |
| Scored responses | 346 of 459 | 652 of 891 |
| Weights | UD-Q4_K_XL, GGUF | W4B with quality overlay |
| Speculation | MTP draft, shared Q8_0, `n_max 2` | MTP depth 1, plus prompt lookup |
| System | Windows 11, 64.4 GiB reserved for the iGPU | Linux, 2.0 GiB reserved for the iGPU |
| Test files in the delivered game | 10 with 1,398 lines | 11 with 1,876 lines |

This is not a controlled experiment either: weights, speculation, operating system and the
firmware memory split all differ, and Halogen served two requests at once, so 268 of its 652
scored responses ran next to a second one. What stays the same is the model, the prompt and the
machine. The Halogen run is not assessed yet, and its log records more trouble than the llama.cpp
one: 15 requests ended with HTTP 400, the engine went silent three times for 300 or 1,800
seconds, and the message count per request dropped back to seven or fewer 25 times.

<sub>Sources: <a href="evidence/logs/qwen38-flashnext-moorhuhn-evox2.log">llama.cpp log</a> · <a href="evidence/logs/qwen38-flashnext-moorhuhn-halogen-evox2.log">Halogen log</a> · <a href="benchmarks/qwen38-flashnext/moorhuhn-halogen/"><code>benchmarks/qwen38-flashnext/moorhuhn-halogen/</code></a> · <a href="data/hardware.json"><code>data/hardware.json</code></a> for the 64.4 GiB</sub>

## Speed at context depth

Peak t/s is measured on an empty context. Agents never work on one.

**Prefill across one prompt of 180,396 tokens** · Radeon AI PRO R9700 · Qwen3.8-27B UD-Q6_K_M · build `bd9bd1b`

| Depth | Prefill | |
|--:|--:|---|
| 8K | **498.3 t/s** | `████████████████████` |
| 16K | 423.1 t/s | `█████████████████` |
| 34K | 323.0 t/s | `█████████████` |
| 67K | 223.3 t/s | `█████████` |
| 100K | 172.4 t/s | `███████` |
| 132K | 139.6 t/s | `█████▌` |
| 164K | **118.0 t/s** | `████▌` |

That one prompt took **16.6 minutes** before the first token came back. It is the largest in the
dataset, the biggest `prompt eval time` entry in
[its log](evidence/logs/qwen38-27b-q6-clairobscur-r9700.log).

**Decode by context depth** · AMD AI MAX 395 · Qwen3.8-Flash-Next UD-Q4_K_XL · `llama-bench`, no speculation

| Depth | Build `580e88d` | With [PR #27977](https://github.com/ggml-org/llama.cpp/pull/27977) | |
|--:|--:|--:|---|
| 512 | 22.14 t/s | | `███████████████▌` |
| 1,024 | **22.50 t/s** | | `████████████████` |
| 2,048 | 21.99 t/s | | `███████████████▌` |
| 4,096 | 21.66 t/s | 22.22 t/s | `███████████████▌` |
| 16,384 | 19.04 t/s | 19.34 t/s | `█████████████▌` |
| 32,768 | 16.65 t/s | 18.16 t/s | `████████████` |
| 65,536 | 12.25 t/s | 13.80 t/s | `████████▌` |
| 131,072 | 8.84 t/s | 10.50 t/s | `██████▌` |
| 163,840 | **7.70 t/s** | **9.21 t/s** | `█████▌` |

The bars show the base build. The pull request was merged onto that same base, so the two builds
differ in four files. Depths up to 4,096 are medians of three repetitions, deeper points single
runs. In agent work the same fall shows up per task, see
[finding 4](#4-at-deep-context-speculation-gives-way-first).

<sub>Sources: <a href="evidence/reports/qwen38-27b-q6-clairobscur-production-run.md">production run</a> §4 · <a href="evidence/reports/qwen38-flashnext-depth-curve.md">depth curve</a> §2, raw sweeps in <a href="evidence/csv/"><code>evidence/csv/</code></a></sub>

## The two machines

| | Radeon AI PRO R9700 | AMD AI MAX 395 (AMD Halo) |
|---|---|---|
| Chip | `gfx1201` · RDNA4 | Strix Halo · Radeon 8060S · `gfx1151` |
| Memory | **32 GB dedicated**, 32,624 MiB allocatable | **128 GiB unified** LPDDR5X-8533, 8 channels, about 256 GB/s theoretical |
| System | Intel Core Ultra 7 265KF · 63.6 GiB RAM · ASUS PRIME Z890-P WIFI, BIOS 2401 | GMKtec EVO-X2 · Windows sees 63.6 GiB · UMA reservation 64.4 GiB · Vulkan heap 98,123 MiB |
| Driver | Adrenalin 26.6.4 · Vulkan ICD `amdvlk64` 9.2.10.395 | 32.0.31021.5001 · Vulkan SDK 1.4.350.0 |
| OS | Windows 11 Pro 26200 | Windows 11 Pro 26200 |
| Note | headless, an RTX 5080 drives the desktop | |
| Street price | from about €1,500 | from about €1,800 |

The llama.cpp runs used the Vulkan backend, with no ROCm and no BIOS changes, served
on the local network and wired into VS Code Copilot Chat as a custom endpoint. Builds in play:
`b10717`, `bd9bd1b` from the [TurboQuant fork](https://github.com/KaiFelixBennett/llama-cpp-turboquant),
`b9985`, `580e88d` and poolside `04b2b72`. The Halogen run of Qwen3.8-Flash-Next used
halogen-flash-server 0.6.3 on Linux, with 2.0 GiB reserved for the iGPU in firmware, see
[finding 9](#9-same-model-same-machine-another-server). Strata ran in the PC with the R9700 and the
RTX 5080. Abyss, Paiton and radiance ran on a second R9700 in a Threadripper machine with CachyOS, all
on ROCm; [`data/hardware.json`](data/hardware.json) describes it, and the Mac Studio with an Apple M5 Max and
64 GB of unified memory on which the two contributed Kapitsa runs were made, with Claude Code on the same machine. Each log
records the configuration its server started with.

> [!CAUTION]
> **The AMD AI MAX 395 does not have 128 GB of VRAM.** Three numbers for the same memory: it has
> 128 GiB of unified LPDDR5X, Windows sees 63.6 GiB, the BIOS reservation is 64.4 GiB, and Vulkan
> reports 98,123 MiB. Quote one of them on its own and it says something false, which is why
> [`data/hardware.json`](data/hardware.json) carries all of them.

## Verify every number

Nothing in the agent run tables is typed by hand. The raw logs are in [`evidence/`](evidence/),
pinned by SHA-256, and the parser reads exactly those files:

```bash
cd evidence && sha256sum -c SHA256SUMS && cd ..   # 73 files, all pinned
python scripts/parse_logs.py                      # re-derive every agent run figure
python scripts/verify_runs.py                     # cross-check data/runs.json against the logs
```

The two scripts are written independently and must agree. **If a number in this README disagrees
with what they read out of the logs, the scripts are right.** Three conventions govern every figure,
all of them stated in the scripts' headers:

- **Only responses of 200 tokens or more count toward decode.** Shorter ones produce outliers of
  up to 1,000,000 t/s, one token in almost zero milliseconds.
- **Only requests with 8,000 new tokens or more count toward prefill**, in every run. New tokens are
  those the server had to read, without the part from its prompt cache. An agent run is mostly
  small requests, and their rate shows the fixed cost per request rather than how fast a prompt is
  read. Until 17 December 2026 this repository published the median over all requests, which was
  much lower; figures quoted from before that date are not comparable.
- **Percentiles are nearest rank**, without interpolation.
- **Halogen logs no prefill rate.** For its run, prefill is the new prompt tokens divided by the
  prefill time the server reports for each response. For every format but llama.cpp `parse_logs.py`
  also prints the prefill in bands of new tokens per request, small requests included.
- **vLLM with Paiton reports no times per request.** A gateway on the same machine measured them:
  prefill is the new prompt tokens divided by the time to the first token, decode the tokens after
  the first one divided by the time that was left. The two runs on radiance went through the same gateway.
- **Gufo writes one line per finished request** with its own token counts, the time to the first
  token and the whole duration. It is read by the same rule as the gateway: prefill is the new prompt
  tokens divided by the time to the first token, decode the tokens after the first one divided by the
  rest of the duration.

<details>
<summary><b>Corrections: three measurement bugs found and fixed in these scripts</b></summary>

<br>

Every one was found by deriving the same figures a second way and comparing. They are listed
because a benchmark that silently edits its own numbers is worth nothing.

| Bug | Effect | Fixed in |
|---|---|---|
| The 200 token floor was also applied to **prompts** | Prefill medians came out too high in every run: 241.47 instead of 234.86 t/s on Qwen3.8-27B Moorhuhn, 174.92 instead of 152.71 on Qwen3.6-27B. Prompts have had their own floor of 8,000 new tokens since 17 December 2026, see above | `parse_logs.py`, `verify_runs.py` |
| A percentile rank was read as a **0-based** index | One rank too high whenever the rank is a whole number. With 30 scored responses that is exactly when it bites: Qwen3.8-27B Clair Obscure p10 read 18.03 instead of 15.55, p90 35.31 instead of 34.22 | both scripts |
| `SHA256SUMS` still pinned a **replaced** log | The Flash-Next Moorhuhn log had been superseded by the longer run, 346 scored responses instead of 98, and the checksum file was never updated | `evidence/SHA256SUMS` |

</details>

| Path | What it is |
|---|---|
| [`evidence/logs/`](evidence/logs/) | nine raw server logs, one per agent run: six from `llama.cpp`, one from Halogen, two from Strata; and seven directories, two each for the runs on Abyss, radiance and Kapitsa and one for the run on Paiton |
| [`evidence/reports/`](evidence/reports/) | six measurement protocols behind the synthetic figures and the findings |
| [`evidence/csv/`](evidence/csv/) | ten tables and sweeps behind those reports |
| [`evidence/prompts/`](evidence/prompts/) | the two prompts, exactly as the models received them |
| [`evidence/README.md`](evidence/README.md) | **claim to source map**: every figure in this README and the file and section behind it |
| [`scripts/parse_logs.py`](scripts/parse_logs.py) | the parser; `--json` for machine readable output, or pass the path of your own log |
| [`scripts/verify_runs.py`](scripts/verify_runs.py) | cross-checks `data/runs.json` against the same logs, independently of the parser |
| [`scripts/make_chart.py`](scripts/make_chart.py) | draws the chart from `data/runs.json` |
| [`scripts/strata_mitschrift.py`](scripts/strata_mitschrift.py) | writes the Strata engine log along with the wall clock while a run goes on; it only reads files |

The logs are server telemetry only. They carry no prompt text and no response text, so there was
nothing in them to redact.

**What is not a measurement**, stated so it cannot be mistaken for one: the quality rubric, a
person's judgement with written reasons; self-correction counts other than the `fix_*` files you
can count yourself; runtimes read from a display or noted during a session; street prices; and
energy, which is not measured at all. [`evidence/README.md`](evidence/README.md) lists each.

## What is in this repository

```
benchmarks/          the source code of every run, exactly as the model delivered it
data/runs.json       every run: speeds, percentiles, tokens, code counts, rubric, self-repairs,
                     launch line, and an evidence field naming the log and its SHA-256
data/configs.json    19 complete llama-server launch configurations for both machines
data/hardware.json   both machines, every memory figure, drivers and Vulkan versions
docs/                the measurement inventory
evidence/            raw logs, reports, CSVs, prompts, a chat transcript, vision answers
harness/             the VS Code agents the runs were made with
media/               recordings and GIFs of the builds, the chart, the banners
scripts/             parser, independent cross-check, chart generator, gameplay recorder
```

The `fixes` field in `data/runs.json` counts self-repairs: how often a model had to rework
code it had already written. It does not count restarts after a run broke off.

## What is missing

Stated plainly, because a benchmark that hides its gaps is marketing.

| Gap | Affects | Status |
|---|---|---|
| **Confirmed quality scores** | nine of twenty-five scored runs | Nine rubric scores are confirmed, the others are proposals. |
| **Energy** | both machines | Not measured. Needs a wall meter or `amdsmi` sampling. |
| **The same quant on both machines** | any hardware comparison | Without it there is no true head to head, only two lists. |
| **Agent logs for Laguna S 2.1 and Qwen3.5-122B-A10B** | AMD AI MAX 395 | Both have builds and synthetic sweeps but no agent log, so neither can join the Pareto front. |
| **Server logs for two runs** | Qwen3.6-27B Clair Obscure, Qwen3.8-27B medium | Not kept. The builds exist, the measurement does not. |
| **The second session of the Qwen3.8-27B xhigh run** | R9700 | Its log covers the first session only. |
| **Cloud runs on Moorhuhn** | GPT 5.6 Sol | Pending, the run was never started. Cloud speed is not measured on purpose, because it depends on someone else's load. |
| **The rest of the image B answer key** | image recognition | Confirmed for four of seven price tags. |
| **DeepSeek-V4-Flash prefill at depth** | AMD AI MAX 395 | Its 37.94 t/s prefill median is the lowest in the field and took 171.5 of its 500.3 GPU minutes. |
| **The first 14 responses of the Strata run on the R9700** | Qwen3.8-Flash-Next · Strata · R9700 | The capture started four minutes into the run. The pi session holds them, the log does not, so every figure of that run leaves them out. |

## FAQ

<details>
<summary><b>Why not just quote tokens per second like everyone else?</b></summary>

<br>

Because two runs on the same machine with the same prompt landed at 33.69 and 33.45 t/s and
delivered very different software: one with 11 test files and no repair scripts, the other with
no tests and 12 repair scripts ([finding 1](#1-same-speed-different-afternoon)). Decode t/s
follows model size, memory bandwidth and speculation settings. It does not predict whether you
get working software.

</details>

<details>
<summary><b>ROCm or Vulkan? Do I need to change the BIOS?</b></summary>

<br>

For llama.cpp: Vulkan, on Windows 11, with no ROCm and no BIOS changes. The Halogen run of
Qwen3.8-Flash-Next ran on Linux ([finding 9](#9-same-model-same-machine-another-server)), and the runs
on Abyss, Paiton and radiance used ROCm, also on Linux. A larger UMA reservation does not help
anyway ([finding 6](#6-a-bigger-uma-reservation-buys-nothing)). The launch lines in
[`data/configs.json`](data/configs.json) are the ones the servers ran with.

</details>

<details>
<summary><b>Which machine should I buy?</b></summary>

<br>

They answer different questions. The **Radeon AI PRO R9700** has 32 GB of dedicated memory and
the fastest llama.cpp run, Qwen3.8-27B UD-Q4_K_XL at 33.69 t/s; if your models fit into 32 GB, it
is the quicker machine on llama.cpp. The **AMD AI MAX 395 (AMD Halo)** has 128 GiB of unified
memory and runs models no consumer GPU holds, like Qwen3.8-Flash-Next with 177 billion parameters
or DeepSeek-V4-Flash-0731. On llama.cpp it produced the longest run in this repository, and on
Halogen its fastest, 38.28 t/s ([Halogen](#halogen-the-fastest-run)). Faster than every
llama.cpp and Halogen run were the two Strata runs in the PC, 79.54 t/s on the RTX 5080 and
73.35 t/s on the R9700, with the experts in system RAM and an expert cache on the card. Fastest of
all is Qwen4-35B-A3B with Paiton on an R9700 under Linux, 200.34 t/s. My pick
for each is [at the top](#at-a-glance).

</details>

<details>
<summary><b>Why is quality scored by a person?</b></summary>

<br>

Because whether a game feels good to play is a judgement, and pretending otherwise would be
worse. The rubric has four criteria of 10 points each: game feel, presentation, code quality and
scope. Every point comes with a written reason on the model page. Scores are marked confirmed or
proposal, and no ranking is built from them.

</details>

<details>
<summary><b>Can I add my hardware or my model?</b></summary>

<br>

Yes, and that is the most useful thing you could contribute. `python scripts/parse_logs.py
your.log` analyses any `llama-server` log with the same conventions, so a new row is a log plus
the launch line that produced it. Open an issue with both, or run the prompts from
[`evidence/prompts/`](evidence/prompts/) with the agents from [`harness/`](harness/) and send the
build too.

</details>

<details>
<summary><b>How do I know the numbers are real?</b></summary>

<br>

You do not have to take my word for any of them. `sha256sum -c SHA256SUMS` proves the logs are
the ones cited, and `python scripts/parse_logs.py` re-derives every agent run figure from those
bytes. The measurement bugs found so far are listed under
[Verify every number](#verify-every-number), with their values before and after.

</details>

## About

> I am Kai Bennett, a software architect, and I have been enthusiastic about local AI since
> September 2025. Here I share my findings and the results I measured on the two devices.

<sub>Certified Software Architect (iSAQB CPSA-F/A) · Co-founder of <a href="https://securesight.ai">securesight.ai</a></sub>

| Related project | What it is |
|---|---|
| [**hermes-claude-code-local**](https://github.com/KaiFelixBennett/hermes-claude-code-local) | Hermes Agent and Claude Code running entirely locally through llama.cpp. A session of 4 hours and 7 million tokens would have cost around 94 dollars in the cloud. |
| [**gemma4-turboquant-rdna4**](https://github.com/KaiFelixBennett/gemma4-turboquant-rdna4) | Gemma-4-31B with a full 256 K context on an RDNA4 card, TurboQuant KV cache and flash attention for llama.cpp, with real measurements. |
| [**RadeonForge**](https://github.com/KaiFelixBennett/RadeonForge) | Fine-tuning on Radeon GPUs with QLoRA over ROCm, on Windows via WSL2 and on Linux. With a Gemma-4 example, a live dashboard and validation. |
| [**llama-cpp-turboquant**](https://github.com/KaiFelixBennett/llama-cpp-turboquant) | The llama.cpp fork with the TurboQuant KV cache on which part of these measurements was produced, build `bd9bd1b`. |

## Community projects

Games from the community that are shared as showcases rather than benchmark runs — no speed figures, not part of the tables.

- [Moorland Mayhem – Featherstorm](community-projects/moorland-mayhem.md) — built by Hermes Agent subagents on the cloud model glm-5.4 (via z.ai) from a German specification: 3 maps, 6 modes, 100 % procedural assets, 253 tests.

## License and citation

**Code MIT · measurement data CC-BY-4.0.** Quote the numbers, and please quote them with their
measurement style attached: agent run or synthetic sweep. GitHub's "Cite this repository" button
reads [`CITATION.cff`](CITATION.cff).

```bibtex
@misc{localaiamd2026,
  title        = {Local AI on AMD: agentic coding with local LLMs
                  on affordable AMD hardware},
  author       = {Bennett, Kai Felix},
  year         = {2026},
  howpublished = {\url{https://github.com/KaiFelixBennett/local-ai-amd-benchmark}},
  note         = {Raw llama.cpp server logs included; agent run figures
                  re-derivable via scripts/parse_logs.py.
                  Website: \url{https://benchmark.securesight.ai}}
}
```

<br>

<div align="center">
<a href="https://benchmark.securesight.ai"><img src="media/banner/footer.webp" width="100%" alt="Play what the models built. Videos, playable builds, image recognition and every launch line, ready to copy, on benchmark.securesight.ai"></a>

<sub>Measured on hardware that fits under a desk · <a href="https://benchmark.securesight.ai">benchmark.securesight.ai</a> · <a href="https://securesight.ai">securesight.ai</a></sub>
</div>
