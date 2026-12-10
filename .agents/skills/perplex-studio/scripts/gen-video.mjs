#!/usr/bin/env node
/**
 * gen-video.mjs: one generated video shot through the Higgsfield API, inside a budget the user approved.
 *
 *   node gen-video.mjs --first start.png [--last real-photo.jpg] --prompt "…" --out shots/s1-take1.mp4 \
 *        --limit 20 [--seconds 5] [--res 720p] [--aspect 9:16] [--audio] \
 *        [--model alibaba/happy-wan/image-to-video] [--spend spend.json] [--dry-run] [--estimate]
 *
 *   --limit <usd>   the spend the user approved for this job (qualityBudget.limit). Required: no limit, no generation.
 *   --spend <file>  the job's spend log (default ./spend.json). Every paid generation is added to it.
 *   --estimate      ask Higgsfield for the price only; nothing is uploaded or generated
 *   --last          the closing frame: give the client's real photo here and the product lands exactly as it is
 *   --dry-run       everything but the paid steps: checks the budget and the files, then writes a placeholder clip
 *                   (a still of the first frame, made with FFmpeg) to --out, so the rest of the pipeline can be tested for free
 *
 * The key: HIGGSFIELD_KEY="<key id>:<secret>", or the file ~/.secrets/higgsfield.txt holding that one line.
 * The key is never printed. A monthly cap (HIGGSFIELD_MONTHLY_CAP, default 50 USD) is checked across all jobs in
 * ~/.perplex-studio/higgsfield-spend.json, on top of the job's own limit.
 * Outputs on Higgsfield are deleted after 7 days: this script downloads the video straight away.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const API = "https://api.higgsfield.ai";
export const DEFAULT_MODEL = "alibaba/happy-wan/image-to-video";
// HappyWan bills per output second by resolution (Higgsfield, Dec 2026); used only when the estimate call fails
export const RATE = { "alibaba/happy-wan/image-to-video": { "480p": 0.05, "720p": 0.1, "1080p": 0.2 } };
export const TYPES = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
export class UsageError extends Error {}

export function parseArgs(argv) {
  const o = { seconds: 5, res: "720p", aspect: "9:16", audio: false, model: DEFAULT_MODEL, spend: "spend.json" };
  const val = (i) => { if (argv[i + 1] == null || argv[i + 1].startsWith("--")) throw new UsageError(`${argv[i]} needs a value`); return argv[i + 1]; };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--audio") o.audio = true;
    else if (a === "--dry-run") o.dryRun = true;
    else if (a === "--estimate") o.estimate = true;
    else if (a === "--help" || a === "-h") o.help = true;
    else if (["--first", "--last", "--prompt", "--out", "--limit", "--seconds", "--res", "--aspect", "--model", "--spend"].includes(a)) { o[a.slice(2)] = val(i); i++; }
    else throw new UsageError(`unknown option ${a}`);
  }
  o.seconds = Number(o.seconds);
  if (o.limit != null) o.limit = Number(o.limit);
  return o;
}

export function validate(o) {
  if (!o.first) throw new UsageError("--first <image> is required (the opening frame)");
  if (!o.prompt?.trim()) throw new UsageError("--prompt is required");
  if (!o.estimate && !o.out) throw new UsageError("--out <file.mp4> is required");
  if (!(Number.isInteger(o.seconds) && o.seconds >= 2 && o.seconds <= 45)) throw new UsageError("--seconds must be a whole number from 2 to 45");
  if (!["480p", "720p", "1080p"].includes(o.res)) throw new UsageError("--res must be 480p, 720p or 1080p");
  if (!["auto", "21:9", "16:9", "4:3", "1:1", "3:4", "9:16"].includes(o.aspect)) throw new UsageError("--aspect must be auto, 21:9, 16:9, 4:3, 1:1, 3:4 or 9:16");
  if (!o.estimate && !(o.limit > 0)) throw new UsageError("--limit <usd> is required: the spend the user approved for this job (quality-budget.md). No approved limit, no generation");
  for (const f of [o.first, o.last].filter(Boolean)) {
    if (!fs.existsSync(f)) throw new UsageError(`no such file: ${f}`);
    if (!TYPES[path.extname(f).toLowerCase()]) throw new UsageError(`${f}: use a .jpg, .png or .webp frame`);
  }
}

export const body = (o, urls) => ({
  prompt: o.prompt, image_url: urls.first, ...(urls.last ? { end_image_url: urls.last } : {}),
  duration: o.seconds, resolution: o.res, aspect_ratio: o.aspect, generate_audio: o.audio,
});

export const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
export const month = () => new Date().toISOString().slice(0, 7);
export const globalLog = () => path.join(os.homedir(), ".perplex-studio", "higgsfield-spend.json");
export const spentIn = (log) => (log.entries ?? []).reduce((s, e) => s + (Number(e.usd) || 0), 0);

// both caps at once: the job's approved limit and the monthly cap across every job
export function budgetCheck(o, usd, jobLog, monthLog, cap) {
  const job = spentIn(jobLog), mon = spentIn({ entries: (monthLog.entries ?? []).filter((e) => e.month === month()) });
  if (job + usd > o.limit + 1e-9) return `this shot (~$${usd.toFixed(2)}) would take the job to $${(job + usd).toFixed(2)}, over its approved $${o.limit.toFixed(2)}. Ask the user before raising the limit.`;
  if (mon + usd > cap + 1e-9) return `this shot (~$${usd.toFixed(2)}) would take this month to $${(mon + usd).toFixed(2)}, over the monthly cap of $${cap.toFixed(2)} (HIGGSFIELD_MONTHLY_CAP).`;
  return null;
}

export function key() {
  const k = (process.env.HIGGSFIELD_KEY || (() => { try { return fs.readFileSync(path.join(os.homedir(), ".secrets", "higgsfield.txt"), "utf8"); } catch { return ""; } })()).trim();
  if (!/^[^:\s]+:[^:\s]+$/.test(k)) return null;
  return k;
}

export async function call(k, method, url, json, extra = {}) {
  const r = await fetch(url.startsWith("http") ? url : `${API}/${url}`, { method, headers: { authorization: `Key ${k}`, ...(json ? { "content-type": "application/json" } : {}), ...extra }, body: json ? JSON.stringify(json) : undefined });
  const t = await r.text();
  let d; try { d = JSON.parse(t); } catch { d = { raw: t.slice(0, 300) }; }
  if (!r.ok) throw new Error(`${method} ${url.replace(API, "")}: ${r.status} ${JSON.stringify(d.detail ?? d).slice(0, 300)}`);
  return d;
}

export async function upload(k, file) {
  const type = TYPES[path.extname(file).toLowerCase()];
  const u = await call(k, "POST", "files/generate-upload-url", { content_type: type });
  const r = await fetch(u.upload_url, { method: "PUT", headers: u.upload_headers ?? { "content-type": type }, body: fs.readFileSync(file) }); // never send our key to the presigned URL
  if (!r.ok) throw new Error(`upload of ${path.basename(file)} failed: ${r.status}`);
  return u.public_url;
}

function placeholder(o) {
  const [w, h] = { "9:16": [720, 1280], "16:9": [1280, 720], "1:1": [960, 960], "4:3": [960, 720], "3:4": [720, 960], "21:9": [1260, 540], auto: [720, 1280] }[o.aspect];
  fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true });
  const r = spawnSync(process.env.FFMPEG_PATH || "ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-i", o.first, "-t", String(o.seconds), "-r", "30",
    "-vf", `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},drawtext=text='DRY RUN':fontcolor=white:fontsize=${Math.round(h / 14)}:x=(w-tw)/2:y=h*0.08:box=1:boxcolor=black@0.5:boxborderw=12`,
    "-c:v", "libx264", "-pix_fmt", "yuv420p", o.out], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`FFmpeg couldn't make the placeholder: ${(r.stderr || "").trim().slice(0, 300) || "is FFmpeg installed?"}`);
}

export async function run(argv) {
  const o = parseArgs(argv);
  if (o.help) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("*/")[0].replace(/^#!.*\n\/\*\*\n?/, "").replace(/^ \* ?/gm, "")); return; }
  validate(o);
  const k = key();
  const cap = Number(process.env.HIGGSFIELD_MONTHLY_CAP ?? 50);
  const jobLog = readJSON(o.spend, { entries: [] }), monthLog = readJSON(globalLog(), { entries: [] });

  // the price first: Higgsfield's own estimate, with placeholder frame URLs (nothing is uploaded for it)
  let usd = null;
  if (!k && !o.dryRun) throw new UsageError("no Higgsfield key: set HIGGSFIELD_KEY or put \"<key id>:<secret>\" in ~/.secrets/higgsfield.txt. Without one, hand the user a prompt pack (quality-budget.md)");
  if (k) {
    try { usd = Number((await call(k, "POST", `estimate/${o.model}`, body(o, { first: "https://example.com/first.jpg", last: o.last ? "https://example.com/last.jpg" : null }))).usd); }
    catch (e) {
      if (/: 401 /.test(e.message)) throw new UsageError("Higgsfield rejected the key (401). Check ~/.secrets/higgsfield.txt holds \"<key id>:<secret>\" from console.higgsfield.ai");
      console.log(`WARN: Higgsfield's estimate failed (${e.message.slice(0, 160)}); using the listed rate`);
    }
  }
  if (usd == null || !Number.isFinite(usd)) { usd = null; const r = RATE[o.model]?.[o.res]; usd = r ? r * o.seconds : null; }
  if (usd == null && !o.dryRun) throw new UsageError(`no price for ${o.model}: the estimate failed and the rate isn't listed here, so nothing is generated`);
  const price = usd != null && Number.isFinite(usd) ? `~$${usd.toFixed(2)}` : "price unknown";
  const what = `${o.model} · ${o.seconds} s · ${o.res} · ${o.aspect}${o.last ? " · first + last frame" : ""}${o.audio ? " · sound" : ""}`;
  if (o.estimate) { console.log(`ESTIMATE: ${price} for ${what}`); return; }

  if (usd != null) { const over = budgetCheck(o, usd, jobLog, monthLog, cap); if (over) throw new UsageError(over); }
  console.log(`job so far $${spentIn(jobLog).toFixed(2)} of $${o.limit.toFixed(2)} approved; this shot ${price}`);

  if (o.dryRun) { placeholder(o); console.log(`PASS (dry run): placeholder written to ${o.out}. Nothing was uploaded, generated or spent.`); return; }

  const urls = { first: await upload(k, o.first), last: o.last ? await upload(k, o.last) : null };
  const sub = await call(k, "POST", o.model, body(o, urls), { "idempotency-key": crypto.randomUUID() });
  console.log(`queued: ${sub.request_id}`);
  let st = sub;
  for (const t0 = Date.now(); !["completed", "failed", "nsfw", "canceled", "cancelled"].includes(st.status); ) {
    if (Date.now() - t0 > 20 * 60e3) throw new Error(`still ${st.status} after 20 minutes: request ${sub.request_id}; check it in the Higgsfield console`);
    await new Promise((r) => setTimeout(r, 5000));
    st = await call(k, "GET", sub.status_url ?? `requests/${sub.request_id}/status`);
  }
  if (st.status !== "completed") throw new Error(`generation ${st.status} (not charged): request ${sub.request_id}`);
  const v = await fetch(st.video?.url);
  if (!v.ok) throw new Error(`download failed: ${v.status}`);
  fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true });
  fs.writeFileSync(o.out, Buffer.from(await v.arrayBuffer()));
  const entry = { at: new Date().toISOString(), month: month(), usd: usd ?? 0, model: o.model, seconds: o.seconds, res: o.res, out: o.out, request: sub.request_id };
  fs.writeFileSync(o.spend, JSON.stringify({ ...jobLog, entries: [...(jobLog.entries ?? []), entry] }, null, 2));
  fs.mkdirSync(path.dirname(globalLog()), { recursive: true });
  fs.writeFileSync(globalLog(), JSON.stringify({ entries: [...(monthLog.entries ?? []), { ...entry, job: path.resolve(o.spend) }] }, null, 2));
  console.log(`PASS: ${o.out} (${price}; job now $${(spentIn(jobLog) + (usd ?? 0)).toFixed(2)} of $${o.limit.toFixed(2)})`);
}

const real = (f) => { try { return fs.realpathSync(f); } catch { return path.resolve(f); } };
const self = process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url)); // also when run through a linked skill folder
if (self) run(process.argv.slice(2)).catch((e) => { console.error(e instanceof UsageError ? `[err] ${e.message}` : `[fail] ${e.message}`); process.exitCode = e instanceof UsageError ? 2 : 1; });
