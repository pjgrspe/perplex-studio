#!/usr/bin/env node
/**
 * gen-image.mjs: generated stills through the Higgsfield API, inside a budget the user approved (same key, limits and
 * spend log as gen-video.mjs). For exploration boards, first frames, scene plates and look moods; never the product's face.
 *
 *   node gen-image.mjs --model soul --prompt "<the image brief>" --out explore/slope.png --count 4 --limit 5
 *   node gen-image.mjs --model grok --prompt "…" --ref their-photo.jpg --ref look.png --out frames/s1-first.png --limit 5
 *
 *   --model     soul  Higgsfield Soul V2: photographic, cheapest (about $0.006 each); 1 or 4 at once; no reference images
 *               grok  Grok Image 2.0: finished frames; up to 10 --ref images; --res 1k or 2k; --quality low or medium
 *               qwen  Qwen Image 3: edits a --ref (1 to 3) or makes one from text; --negative and --seed; --res 1k or 2k
 *   --prompt    the image brief (ai-cinema.md section 4b), pasted whole
 *   --out       file path; with --count 4 the images are saved as name-1.png … name-4.png
 *   --aspect    9:16 (default), 16:9, 3:4, 4:3, 1:1, 2:3, 3:2 (no 4:5: make 3:4 and crop)
 *   --limit     the job's approved spend in USD (required to generate); --spend the job's log (default ./spend.json)
 *   --estimate  price only, free; --dry-run writes grey placeholders and spends nothing
 * Prices come from Higgsfield's estimate before every call; the job limit and the monthly cap both apply.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { key, call, upload, readJSON, month, globalLog, budgetCheck, spentIn, TYPES, UsageError } from "./gen-video.mjs";

export const MODELS = {
  soul: { endpoint: "higgsfield-ai/soul/v2/standard", aspects: ["9:16", "16:9", "4:3", "3:4", "1:1", "2:3", "3:2"], res: ["720p", "1080p"], defRes: "1080p", maxRefs: 0, counts: [1, 4] },
  grok: { endpoint: "xai/grok-imagine-image-2.0", aspects: ["9:16", "16:9", "4:3", "3:4", "1:1", "2:3", "3:2", "1:2", "2:1", "auto"], res: ["1k", "2k"], defRes: "2k", maxRefs: 10, counts: [1] },
  qwen: { endpoint: "alibaba/qwen-image-3/edit", t2i: "alibaba/qwen-image-3/text-to-image", aspects: ["9:16", "16:9", "4:3", "3:4", "1:1", "2:3", "3:2", "21:9"], res: ["1k", "2k"], defRes: "2k", maxRefs: 3, counts: [1] },
};

export function parseArgs(argv) {
  const o = { model: "soul", aspect: "9:16", count: 1, refs: [], spend: "spend.json", quality: "medium" };
  const val = (i) => { if (argv[i + 1] == null || argv[i + 1].startsWith("--")) throw new UsageError(`${argv[i]} needs a value`); return argv[i + 1]; };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") o.dryRun = true;
    else if (a === "--estimate") o.estimate = true;
    else if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--ref") { o.refs.push(val(i)); i++; }
    else if (["--model", "--prompt", "--out", "--aspect", "--res", "--count", "--seed", "--negative", "--quality", "--limit", "--spend"].includes(a)) { o[a.slice(2)] = val(i); i++; }
    else throw new UsageError(`unknown option ${a}`);
  }
  o.count = Number(o.count);
  if (o.limit != null) o.limit = Number(o.limit);
  return o;
}

export function validate(o) {
  const m = MODELS[o.model];
  if (!m) throw new UsageError(`--model must be ${Object.keys(MODELS).join(", ")}`);
  o.res ??= m.defRes;
  if (!o.prompt?.trim()) throw new UsageError("--prompt is required: paste the image brief (ai-cinema.md section 4b)");
  if (!o.estimate && !o.out) throw new UsageError("--out <file.png> is required");
  if (!m.aspects.includes(o.aspect)) throw new UsageError(`--aspect for ${o.model}: ${m.aspects.join(", ")}`);
  if (!m.res.includes(o.res)) throw new UsageError(`--res for ${o.model}: ${m.res.join(", ")}`);
  if (!m.counts.includes(o.count)) throw new UsageError(`--count for ${o.model}: ${m.counts.join(" or ")}`);
  if (o.refs.length > m.maxRefs) throw new UsageError(m.maxRefs ? `${o.model} takes up to ${m.maxRefs} --ref images` : `${o.model} takes no reference images: use grok or qwen`);
  if (!["low", "medium"].includes(o.quality)) throw new UsageError("--quality is low or medium");
  if (!o.estimate && !(o.limit > 0)) throw new UsageError("--limit <usd> is required: the spend the user approved for this job (quality-budget.md). No approved limit, no generation");
  for (const f of o.refs) {
    if (!fs.existsSync(f)) throw new UsageError(`no such file: ${f}`);
    if (!TYPES[path.extname(f).toLowerCase()]) throw new UsageError(`${f}: use a .jpg, .png or .webp reference`);
  }
}

export function request(o, urls = []) {
  const m = MODELS[o.model];
  if (o.model === "soul") return { endpoint: m.endpoint, body: { prompt: o.prompt, aspect_ratio: o.aspect, resolution: o.res, batch_size: o.count, ...(o.seed ? { seed: Number(o.seed) } : {}) } };
  if (o.model === "grok") return { endpoint: m.endpoint, body: { prompt: o.prompt, aspect_ratio: o.aspect, resolution: o.res, quality: o.quality, ...(urls.length ? { image_urls: urls } : {}) } };
  return { endpoint: urls.length ? m.endpoint : m.t2i, body: { prompt: o.prompt, aspect_ratio: o.aspect, resolution: o.res, ...(urls.length ? { image_urls: urls } : {}), ...(o.seed ? { seed: Number(o.seed) } : {}), ...(o.negative ? { negative_prompt: o.negative } : {}) } };
}

export const outNames = (out, n) => (n === 1 ? [out] : Array.from({ length: n }, (_, i) => out.replace(/(\.[a-z0-9]+)?$/i, (ext) => `-${i + 1}${ext || ".png"}`)));

function placeholders(o) {
  const [w, h] = o.aspect.split(":").map(Number).every(Boolean) ? (([a, b]) => (a >= b ? [1024, Math.round((1024 * b) / a)] : [Math.round((1024 * a) / b), 1024]))(o.aspect.split(":").map(Number)) : [768, 1024];
  for (const f of outNames(o.out, o.count)) {
    fs.mkdirSync(path.dirname(path.resolve(f)), { recursive: true });
    const r = spawnSync(process.env.FFMPEG_PATH || "ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", `color=c=0x9a9690:s=${w}x${h}`, "-frames:v", "1", f], { encoding: "utf8" });
    if (r.status !== 0) throw new Error(`FFmpeg couldn't make the placeholder: ${(r.stderr || "").trim().slice(0, 200) || "is FFmpeg installed?"}`);
  }
}

export async function run(argv) {
  const o = parseArgs(argv);
  if (o.help) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("*/")[0].replace(/^#!.*\n\/\*\*\n?/, "").replace(/^ \* ?/gm, "")); return; }
  validate(o);
  const k = key();
  if (!k && !o.dryRun) throw new UsageError("no Higgsfield key: set HIGGSFIELD_KEY or put \"<key id>:<secret>\" in ~/.secrets/higgsfield.txt. Without one, hand the user a prompt pack (quality-budget.md)");
  const cap = Number(process.env.HIGGSFIELD_MONTHLY_CAP ?? 50);
  const jobLog = readJSON(o.spend, { entries: [] }), monthLog = readJSON(globalLog(), { entries: [] });

  let usd = null;
  if (k) {
    const est = request(o, o.refs.map(() => "https://example.com/ref.jpg"));
    try { usd = Number((await call(k, "POST", `estimate/${est.endpoint}`, est.body)).usd); }
    catch (e) {
      if (/: 401 /.test(e.message)) throw new UsageError("Higgsfield rejected the key (401). Check ~/.secrets/higgsfield.txt");
      if (!o.dryRun) throw new UsageError(`no price for ${o.model} (${e.message.slice(0, 160)}), so nothing is generated`);
    }
  }
  const price = Number.isFinite(usd) ? `~$${usd.toFixed(3)}` : "price unknown";
  const what = `${o.model} · ${o.count} image${o.count > 1 ? "s" : ""} · ${o.res} · ${o.aspect}${o.refs.length ? ` · ${o.refs.length} ref` : ""}`;
  if (o.estimate) { console.log(`ESTIMATE: ${price} for ${what}`); return; }
  if (Number.isFinite(usd)) { const over = budgetCheck(o, usd, jobLog, monthLog, cap); if (over) throw new UsageError(over); }
  console.log(`job so far $${spentIn(jobLog).toFixed(2)} of $${o.limit.toFixed(2)} approved; this ${what}: ${price}`);
  if (o.dryRun) { placeholders(o); console.log(`PASS (dry run): ${outNames(o.out, o.count).join(", ")}. Nothing was uploaded, generated or spent.`); return; }

  const urls = [];
  for (const f of o.refs) urls.push(await upload(k, f));
  const req = request(o, urls);
  const sub = await call(k, "POST", req.endpoint, req.body, { "idempotency-key": crypto.randomUUID() });
  let st = sub;
  for (const t0 = Date.now(); !["completed", "failed", "nsfw", "canceled", "cancelled"].includes(st.status); ) {
    if (Date.now() - t0 > 10 * 60e3) throw new Error(`still ${st.status} after 10 minutes: request ${sub.request_id}`);
    await new Promise((r) => setTimeout(r, 3000));
    st = await call(k, "GET", sub.status_url ?? `requests/${sub.request_id}/status`);
  }
  if (st.status !== "completed") throw new Error(`generation ${st.status} (not charged): request ${sub.request_id}`);
  const imgs = st.images ?? (st.image ? [st.image] : []);
  if (!imgs.length) throw new Error(`completed but no images in the response: request ${sub.request_id}`);
  const names = outNames(o.out, imgs.length);
  for (let i = 0; i < imgs.length; i++) {
    const r = await fetch(imgs[i].url);
    if (!r.ok) throw new Error(`download failed: ${r.status}`);
    fs.mkdirSync(path.dirname(path.resolve(names[i])), { recursive: true });
    fs.writeFileSync(names[i], Buffer.from(await r.arrayBuffer()));
  }
  const entry = { at: new Date().toISOString(), month: month(), usd: Number.isFinite(usd) ? usd : 0, model: req.endpoint, images: imgs.length, out: names, request: sub.request_id };
  fs.writeFileSync(o.spend, JSON.stringify({ ...jobLog, entries: [...(jobLog.entries ?? []), entry] }, null, 2));
  fs.mkdirSync(path.dirname(globalLog()), { recursive: true });
  fs.writeFileSync(globalLog(), JSON.stringify({ entries: [...(monthLog.entries ?? []), { ...entry, job: path.resolve(o.spend) }] }, null, 2));
  console.log(`PASS: ${names.join(", ")} (${price}; job now $${(spentIn(jobLog) + entry.usd).toFixed(2)} of $${o.limit.toFixed(2)})`);
}

const real = (f) => { try { return fs.realpathSync(f); } catch { return path.resolve(f); } };
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) run(process.argv.slice(2)).catch((e) => { console.error(e instanceof UsageError ? `[err] ${e.message}` : `[fail] ${e.message}`); process.exitCode = e instanceof UsageError ? 2 : 1; });
