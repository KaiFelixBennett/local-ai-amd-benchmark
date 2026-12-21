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
// Tool-Schemas: siehe relaxSchema/flatSchema - nur gelockert, nie verschärft.
// Aufruf: llm-meter.mjs --listen 127.0.0.1:8080 --upstream http://127.0.0.1:8090 [--model qwen4]
import http from "node:http";
import { appendFile, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";

// ---- Tool-Schemas für Grammatik-Engines ------------------------------------------------------------
// radiance übersetzt jedes Tool-Schema in eine Grammatik für die Argumente. "not" geht als Grammatik
// nicht; radiance lehnt dann die GANZE Anfrage mit 400 ab ("Unsupported schema keyword \"not\"").
// pi schickt die Tools jede Runde mit -> die Sitzung ist tot, bis das Tool wieder weg ist.
// Anlass 19.12.2026: pi-agent-browser-native (agent_browser_qa/_action/_electron) drückt "url ODER
// attached, nicht beides" als anyOf [{..., not: {required: ["url"]}}, ...] aus.
// Abhilfe hier: betroffene Schemas nur LOCKERN, nie verschärfen. Jeder gültige Aufruf bleibt möglich;
// einen ungültigen weist pi selbst ab (validateToolArguments prüft gegen das Original-Schema) und das
// Modell korrigiert sich. Tools ohne "not" bleiben unverändert. response_format/json_schema bleibt
// unberührt: dort hat der Client die Strenge ausdrücklich verlangt.
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const SCHEMA_MAP = new Set(["properties", "patternProperties", "$defs", "definitions", "dependentSchemas"]);
const SCHEMA_SUB = new Set(["anyOf", "oneOf", "allOf", "prefixItems", "items", "additionalItems", "additionalProperties",
  "contains", "propertyNames", "if", "then", "else", "unevaluatedItems", "unevaluatedProperties"]);
const hasNot = (s) => Array.isArray(s) ? s.some(hasNot) : isObj(s) && Object.entries(s).some(([k, v]) =>
  k === "not" || (SCHEMA_MAP.has(k) && isObj(v) && Object.values(v).some(hasNot)) || (SCHEMA_SUB.has(k) && hasNot(v)));

// Schema ohne "not". Eine Union (anyOf/oneOf) neben "properties" übersetzt radiance allein - die Felder
// daneben fallen weg. Sind ihre Alternativen in sich vollständig (eigene properties,
// additionalProperties: false), bleibt sie. Sonst ist sie nur eine Querbedingung zwischen Feldern
// ("url ODER attached") und fällt weg; die Feldliste bleibt, dazu Felder, die nur in Alternativen
// stehen, und was jede Alternative verlangt.
function relaxSchema(s) {
  if (Array.isArray(s)) return s.map(relaxSchema);
  if (!isObj(s)) return s;
  const out = {};
  for (const [k, v] of Object.entries(s)) {
    if (k === "not") continue;
    if (SCHEMA_MAP.has(k) && isObj(v)) out[k] = Object.fromEntries(Object.entries(v).map(([n, x]) => [n, relaxSchema(x)]));
    else out[k] = SCHEMA_SUB.has(k) ? relaxSchema(v) : v; // Literale (enum, const, required, default, ...) unverändert
  }
  for (const u of ["anyOf", "oneOf"]) {
    const alts = out[u];
    if (!isObj(out.properties) || !Array.isArray(alts)) continue;
    if (alts.every((a) => isObj(a) && isObj(a.properties) && a.additionalProperties === false)) continue;
    for (const a of alts) {
      if (!isObj(a) || !isObj(a.properties) || out.additionalProperties === false) continue;
      for (const [n, x] of Object.entries(a.properties)) if (!(n in out.properties)) out.properties[n] = x;
    }
    const req = alts.map((a) => (isObj(a) && Array.isArray(a.required) ? a.required : []));
    const common = req.length ? req[0].filter((n) => req.every((r) => r.includes(n))) : [];
    if (common.length) out.required = [...new Set([...(Array.isArray(out.required) ? out.required : []), ...common])];
    delete out[u];
  }
  return out;
}

// Notfall, wenn die Engine ein Tool-Schema trotzdem ablehnt (anderer Grund, z.B. ein Regex-"pattern",
// das sie nicht kann): nur die oberste Ebene behalten - Feldnamen, Beschreibungen, einfache Typen,
// Pflichtfelder. Grob, aber die Sitzung läuft weiter; die Prüfung in pi bleibt die volle.
const FLAT_TYPES = new Set(["string", "number", "integer", "boolean", "array", "object"]);
function flatSchema(s) {
  if (!isObj(s) || !isObj(s.properties)) return { type: "object", additionalProperties: true };
  const properties = {};
  for (const [n, x] of Object.entries(s.properties)) {
    const p = {};
    if (isObj(x) && typeof x.description === "string") p.description = x.description;
    if (isObj(x) && FLAT_TYPES.has(x.type)) p.type = x.type;
    properties[n] = p;
  }
  const out = { type: "object", properties };
  if (Array.isArray(s.required)) out.required = s.required.filter((n) => n in properties);
  if (s.additionalProperties !== undefined && s.additionalProperties !== false) out.additionalProperties = true;
  return out;
}

// Wendet fn auf jedes Tool-Schema im Anfragekörper an (Chat Completions: function.parameters,
// Responses: parameters, Messages: input_schema), wenn want(schema) zutrifft. Liefert die Tool-Namen.
function rewriteTools(j, want, fn) {
  const names = [];
  for (const t of Array.isArray(j?.tools) ? j.tools : []) {
    const h = isObj(t?.function) ? t.function : t;
    const key = isObj(h?.parameters) ? "parameters" : isObj(h?.input_schema) ? "input_schema" : null;
    if (!key || !want(h[key])) continue;
    h[key] = fn(h[key]);
    names.push(String(h.name ?? "?"));
  }
  return names;
}
const SCHEMA_ERROR = /json[ _-]?schema/i; // radiance/llama.cpp: "JSON schema conversion failed: ..."
const relaxedSeen = new Set();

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
    let fallback = null; // Notfall-Körper mit flachen Tool-Schemas, nur bei Anfragen mit Tools
    if (req.method === "POST" && REWRITE.has(path)) {
      try {
        const j = JSON.parse(body.toString("utf8"));
        let changed = false;
        const relaxed = rewriteTools(j, hasNot, relaxSchema);
        if (relaxed.length) {
          changed = true;
          const neu = relaxed.filter((n) => !relaxedSeen.has(n));
          if (neu.length) { neu.forEach((n) => relaxedSeen.add(n)); console.warn(`llm-meter: Tool-Schema ohne "not" weitergereicht (gelockert): ${neu.join(", ")}`); }
        }
        if (Array.isArray(j.tools) && j.tools.length) fallback = () => {
          const flat = structuredClone(j);
          const names = rewriteTools(flat, () => true, flatSchema);
          return { names, body: Buffer.from(JSON.stringify(flat), "utf8") };
        };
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
    const onResponse = (pres) => {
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
    };
    const onError = (e) => {
      inflight.delete(m.key);
      if (!res.headersSent) res.writeHead(502, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: { message: `llm-meter: Server dahinter nicht erreichbar (${e.code || e.message})`, type: "bad_gateway", code: 502 } }));
    };
    // 400 bei einer Anfrage mit Tools: lehnt die Engine ein Tool-Schema ab, einmal mit flachen Schemas
    // wiederholen (flatSchema), statt die Sitzung sterben zu lassen. Andere 400 unverändert weiter.
    const onRejected = (pres, fb) => {
      const parts = [];
      pres.on("data", (c) => parts.push(c));
      pres.on("error", onError);
      pres.on("end", () => {
        const b = Buffer.concat(parts), text = b.toString("utf8");
        const alt = SCHEMA_ERROR.test(text) ? fb() : null;
        if (alt?.names.length) {
          console.warn(`llm-meter: Engine lehnt Tool-Schema ab, einmal mit flachen Schemas wiederholt (${alt.names.join(", ")}): ${text.slice(0, 400)}`);
          open(alt.body, null);
          return;
        }
        const h = { ...pres.headers, "content-length": String(b.length) };
        delete h["transfer-encoding"];
        res.writeHead(400, h);
        res.end(b);
        if (inflight.has(m.key)) finish(m, null, "http-400", 400, Date.now());
      });
    };
    let preq = null;
    const open = (payload, fb) => {
      const headers = { ...req.headers, host: up.host, "content-length": String(payload.length) };
      delete headers.connection;
      preq = http.request({ hostname: up.hostname, port: up.port, path: req.url, method: req.method, headers, agent },
        (pres) => (fb && pres.statusCode === 400 ? onRejected(pres, fb) : onResponse(pres)));
      preq.on("error", onError);
      preq.end(payload);
    };
    // Client bricht ab -> Anfrage am Server abbrechen (sonst rechnet vLLM weiter)
    res.on("close", () => { if (!res.writableFinished) { preq?.destroy(); if (inflight.has(m.key)) finish(m, null, "abort", 499, Date.now()); } });
    open(body, fallback);
  });
}).listen(Number(lport), lhost, () => console.log(`llm-meter: ${lhost}:${lport} -> ${up.href}`));
