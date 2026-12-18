#!/usr/bin/env node
// llm-meter - Messpunkt vor einem OpenAI-kompatiblen Server (Paiton/vLLM), der selbst keine
// Einzel-Requests meldet. Reicht jede Anfrage unverändert durch und misst pro Chat-/Completion-
// Anfrage: Prompt-Token, davon aus dem Prefix-Cache, gerechnete Token, Ausgabe-Token (alles aus der
// usage-Antwort des Servers), Zeit bis zum ersten Token, Decode-Dauer, Gesamtdauer, Ende-Grund.
//   Prefill-Tempo = gerechnete Token / Zeit bis zum ersten Token (enthält eine eventuelle Wartezeit)
//   Decode-Tempo  = (Ausgabe-Token - 1) / (Ende - erstes Token)
// Nicht-Streaming-Anfragen haben keinen ersten Token -> Prefill/Decode bleiben null (nichts geschätzt).
// Anfragen mit max_tokens <= 1 (Gesundheitsproben von llm-check/llm-rescue) werden nicht gezählt.
// Endpunkt: GET /meter/snapshot (JSON); dauerhaft: ~/.local/state/llm-meter/requests.jsonl
// --model ID: jeden angefragten Modellnamen auf ID umschreiben. vLLM lehnt fremde Namen mit 404 ab,
// Strata/Abyss nicht - so laufen alte pi-/AncientVoid-Sitzungen (Name fest beim Start) weiter.
// Aufruf: llm-meter.mjs --listen 127.0.0.1:8080 --upstream http://127.0.0.1:8090 [--model qwen4]
import http from "node:http";
import { appendFile, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";

const arg = (name, def) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : def; };
const [lhost, lport] = arg("--listen", "127.0.0.1:8080").split(":");
const up = new URL(arg("--upstream", "http://127.0.0.1:8090"));
const STATE = `${process.env.HOME}/.local/state/llm-meter`;
const KEEP = 500;
// "auto" (Standard): den Namen beim Server dahinter erfragen (/v1/models), alle 30 s auffrischen.
const MODEL_ARG = arg("--model", "auto");
let FORCE_MODEL = MODEL_ARG === "auto" ? "" : MODEL_ARG;
function refreshModel() {
  if (MODEL_ARG !== "auto") return;
  http.get({ hostname: up.hostname, port: up.port, path: "/v1/models", agent }, (r) => {
    let t = ""; r.setEncoding("utf8"); r.on("data", (c) => (t += c));
    r.on("end", () => { try { const id = JSON.parse(t)?.data?.[0]?.id; if (typeof id === "string" && id) FORCE_MODEL = id; } catch { /* Server lädt noch */ } });
  }).on("error", () => {});
}
setImmediate(refreshModel); // erst nach dem Anlegen von agent (weiter unten)
setInterval(refreshModel, 30_000).unref();
// Solange der Name noch unbekannt ist (Server laedt gerade), alle 2 s nachfragen: sonst gingen alte
// Sitzungen mit fremdem Modellnamen bis zu 30 s lang ungeaendert durch und bekaemen 404.
const fastRefresh = setInterval(() => { if (FORCE_MODEL || MODEL_ARG !== "auto") clearInterval(fastRefresh); else refreshModel(); }, 2_000);
fastRefresh.unref();
const agent = new http.Agent({ keepAlive: true, maxSockets: 64 });
const since = new Date().toISOString();
const recent = [];
const inflight = new Map();
const totals = { requests: 0, prompt: 0, reused: 0, read: 0, output: 0, timed: 0, timedRead: 0, timedPrefillS: 0, timedOutput: 0, timedDecodeS: 0 };
let model = null;
await mkdir(STATE, { recursive: true });

function record(r) {
  recent.unshift(r);
  if (recent.length > KEEP) recent.length = KEEP;
  totals.requests++;
  totals.prompt += r.prompt ?? 0; totals.reused += r.reused ?? 0; totals.read += r.read ?? 0; totals.output += r.output ?? 0;
  if (r.ttftS != null && r.read != null) { totals.timed++; totals.timedRead += r.read; totals.timedPrefillS += r.ttftS; }
  if (r.decodeS != null && r.output > 1) { totals.timedOutput += r.output - 1; totals.timedDecodeS += r.decodeS; }
  if (r.model) model = r.model;
  appendFile(`${STATE}/requests.jsonl`, JSON.stringify(r) + "\n").catch(() => {});
}

function finish(m, usage, finishReason, status, tEnd) {
  inflight.delete(m.key);
  if (m.skip) return;
  const prompt = usage?.prompt_tokens ?? null;
  const reused = usage?.prompt_tokens_details?.cached_tokens ?? (usage ? 0 : null);
  const output = usage?.completion_tokens ?? null;
  const read = prompt == null ? null : prompt - (reused ?? 0);
  const ttftS = m.tFirst ? (m.tFirst - m.t0) / 1000 : null;
  const decodeS = m.tFirst ? (tEnd - m.tFirst) / 1000 : null;
  record({
    id: m.id ?? m.key, at: new Date(m.t0).toISOString(), model: m.model, requested: m.requested ?? null, stream: m.stream, status,
    prompt, reused, read, output,
    ttftS, promptS: ttftS, decodeS, totalS: (tEnd - m.t0) / 1000,
    prefillTokS: ttftS && read ? read / ttftS : null,
    decodeTokS: decodeS && output > 1 ? (output - 1) / decodeS : null,
    finish: finishReason,
  });
}

function snapshot() {
  const now = Date.now();
  const live = [...inflight.values()].filter((m) => !m.skip);
  const cur = live[0];
  return {
    source: "llm-meter", upstream: up.href, since, model,
    totals: { ...totals,
      prefillTokS: totals.timedPrefillS > 0 ? totals.timedRead / totals.timedPrefillS : null,
      decodeTokS: totals.timedDecodeS > 0 ? totals.timedOutput / totals.timedDecodeS : null },
    live: { inFlight: live.length, phase: !cur ? "idle" : cur.tFirst ? "decode" : "prefill",
      elapsedS: cur ? (now - cur.t0) / 1000 : null },
    requests: recent.slice(0, 200),
  };
}

const MEASURED = new Set(["/v1/chat/completions", "/v1/completions"]);
const REWRITE = new Set(["/v1/chat/completions", "/v1/completions", "/v1/messages", "/v1/responses"]);

http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/meter/snapshot") {
    res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    res.end(JSON.stringify(snapshot()));
    return;
  }
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    let body = Buffer.concat(chunks);
    const path = (req.url || "/").split("?")[0];
    const m = { key: randomUUID(), t0: Date.now(), tFirst: 0, stream: false, injected: false, skip: true, model: null, id: null, requested: null };
    if (req.method === "POST" && REWRITE.has(path)) {
      try {
        const j = JSON.parse(body.toString("utf8"));
        let changed = false;
        if (FORCE_MODEL && typeof j.model === "string" && j.model !== FORCE_MODEL) { m.requested = j.model; j.model = FORCE_MODEL; changed = true; }
        // Stufen je Modell: Qwen4-Template kennt nur off/low/high/xhigh, Mistral 5 (NemoChonk) nur
        // none/low/high/max. Alte Sitzungen schicken beliebige Stufen - auf die naechste gueltige abbilden.
        const EFFORT = /nemochonk|mistral/i.test(FORCE_MODEL)
          ? { off: "none", minimal: "low", medium: "high", xhigh: "max" }
          : { none: "off", minimal: "low", medium: "high", max: "xhigh" };
        for (const o of [j, j.chat_template_kwargs]) {
          if (o && typeof o.reasoning_effort === "string" && EFFORT[o.reasoning_effort]) { o.reasoning_effort = EFFORT[o.reasoning_effort]; changed = true; }
        }
        if (!MEASURED.has(path)) { if (changed) body = Buffer.from(JSON.stringify(j), "utf8"); throw null; }
        m.skip = typeof j.max_tokens === "number" && j.max_tokens <= 1;
        m.stream = j.stream === true;
        m.model = typeof j.model === "string" ? j.model : null;
        if (m.stream && !(j.stream_options && j.stream_options.include_usage)) {
          j.stream_options = { ...(j.stream_options || {}), include_usage: true };
          m.injected = true;
          changed = true;
        }
        if (changed) body = Buffer.from(JSON.stringify(j), "utf8");
      } catch { /* kein JSON oder nicht gemessener Pfad: durchreichen, nicht messen */ }
      if (MEASURED.has(path)) inflight.set(m.key, m);
    }
    const headers = { ...req.headers, host: up.host, "content-length": String(body.length) };
    delete headers.connection;
    const preq = http.request({ hostname: up.hostname, port: up.port, path: req.url, method: req.method, headers, agent }, (pres) => {
      const measured = inflight.has(m.key);
      const sse = measured && m.stream && pres.statusCode === 200;
      const outHeaders = { ...pres.headers };
      if (sse || measured) delete outHeaders["content-length"];
      res.writeHead(pres.statusCode || 502, outHeaders);
      if (!measured) { pres.pipe(res); return; }
      let usage = null, fin = null, buf = "";
      const full = [];
      pres.setEncoding("utf8");
      pres.on("data", (txt) => {
        if (!sse) { full.push(txt); res.write(txt); return; }
        buf += txt;
        let i;
        while ((i = buf.indexOf("\n\n")) >= 0) {
          const ev = buf.slice(0, i); buf = buf.slice(i + 2);
          let forward = true;
          for (const line of ev.split("\n")) {
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (data === "[DONE]") continue;
            try {
              const o = JSON.parse(data);
              if (o.id && !m.id) m.id = o.id;
              if (o.model) m.model = o.model;
              if (o.usage) usage = o.usage;
              const c = Array.isArray(o.choices) ? o.choices[0] : null;
              const d = c?.delta ?? {};
              if (!m.tFirst && ((d.content ?? "") !== "" || (d.reasoning_content ?? "") !== "" || (d.reasoning ?? "") !== ""
                  || (Array.isArray(d.tool_calls) && d.tool_calls.length) || (c?.text ?? "") !== "")) m.tFirst = Date.now();
              if (c?.finish_reason) fin = c.finish_reason;
              // nur das Usage-Paket, das wir selbst angefordert haben, nicht an den Client weitergeben
              if (m.injected && Array.isArray(o.choices) && o.choices.length === 0 && o.usage) forward = false;
            } catch { /* fremde Zeile: unverändert weiter */ }
          }
          if (forward) res.write(ev + "\n\n");
        }
      });
      pres.on("end", () => {
        if (sse && buf) res.write(buf);
        if (!sse) {
          try {
            const o = JSON.parse(full.join(""));
            usage = o.usage ?? null; m.id = o.id ?? null; m.model = o.model ?? m.model;
            fin = o.choices?.[0]?.finish_reason ?? null;
          } catch { /* Fehlerantwort */ }
        }
        res.end();
        finish(m, usage, fin ?? (pres.statusCode === 200 ? null : `http-${pres.statusCode}`), pres.statusCode, Date.now());
      });
      pres.on("error", () => { res.end(); finish(m, usage, "upstream-error", pres.statusCode, Date.now()); });
    });
    preq.on("error", (e) => {
      inflight.delete(m.key);
      if (!res.headersSent) res.writeHead(502, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: { message: `llm-meter: Server dahinter nicht erreichbar (${e.code || e.message})`, type: "bad_gateway", code: 502 } }));
    });
    // Client bricht ab -> Anfrage am Server abbrechen (sonst rechnet vLLM weiter)
    res.on("close", () => { if (!res.writableFinished) { preq.destroy(); if (inflight.has(m.key)) finish(m, null, "abort", 499, Date.now()); } });
    preq.end(body);
  });
}).listen(Number(lport), lhost, () => console.log(`llm-meter: ${lhost}:${lport} -> ${up.href}`));
