#!/usr/bin/env node
/**
 * PERPLEX Render: our own film renderer, no Remotion.
 *
 * Three parts, nothing else:
 *   clock    every frame, the page is told the time: window.draw(t) (awaited if it returns a promise),
 *            then two animation frames so it is painted
 *   camera   headless Chrome (driven over the DevTools protocol on a pipe) photographs the page
 *   encoder  frames + soundtrack -> MP4 (FFmpeg)
 *
 * Page mode (a plain page that defines window.draw, e.g. a three.js set):
 *   node engine/render.mjs --public remotion/public --page showcase/spokewell/set.html --frames 480 \
 *     --time "f" --audio showcase/spokewell/soundtrack.wav --out out/spokewell.mp4 [--size 1080x1920] [--fps 30]
 *     [--tabs 3] [--only 0,120,240] (stills: PNGs instead of a film)
 *   --time is how the page's clock relates to the frame number f: "f" (frames), "f/30" (seconds), "f/30*0.5", ...
 *
 * Entry mode (React films; engine/runtime stands in for the "remotion" module, see engine/bundle.mjs):
 *   node engine/render.mjs --entry remotion/src/showcase/index.ts --comp PerplexReel [--props '{"muted":true}'] \
 *     [--out out/reel.mp4] [--tabs 4] [--only 0,120] [--range 0-299] [--public remotion/public]
 *   node engine/render.mjs list --entry remotion/src/showcase/index.ts
 *   Size, fps and length come from the composition. Every <Audio> the film mounts is gathered from the
 *   workers and mixed here (offset by its start frame, trimmed to its Sequence, scaled by volume).
 *   <OffthreadVideo> frames are decoded by FFmpeg in this process and served to the page (engine/frames.mjs).
 *
 * Chrome: CHROME_PATH, else a Chrome for Testing headless shell under node_modules/.remotion, else system Chrome.
 * PERPLEX_GPU_FLAGS replaces the GPU flags; PERPLEX_CHROME_ARGS replaces every launch flag. DEBUG=1 logs timings.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { bundle } from "./bundle.mjs";
import { createFrameServer } from "./frames.mjs";
import { mixAudio } from "./mix.mjs";

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? def : process.argv[i + 1];
};
const log = (...a) => process.env.DEBUG && console.log("[debug]", ...a);
const LIST = process.argv.slice(2).some((a, i, all) => a === "list" && !all[i - 1]?.startsWith("--"));
const ENTRY = arg("entry");
const COMP = arg("comp");
const PUBLIC = path.resolve(arg("public", "remotion/public"));
const PAGE = arg("page");
const TABS = Number(arg("tabs", ENTRY ? Math.max(1, Math.min(6, Math.floor(os.cpus().length / 3))) : 3));
const ONLY = arg("only")?.split(",").map(Number);
const OUT = path.resolve(arg("out", ENTRY && COMP ? `out/${COMP}.mp4` : "out/render.mp4"));
const AUDIO = arg("audio");
let FRAMES = Number(arg("frames", 30));
let FPS = Number(arg("fps", 30));
let [W, H] = arg("size", "1080x1920").split("x").map(Number);
let clock = (f) => f;
if (!ENTRY) {
  const timeExpr = arg("time", "f/30");
  if (!/^[f0-9+\-*/. ()]+$/.test(timeExpr)) throw new Error("--time may only use f, numbers and + - * / ( )");
  clock = new Function("f", `return ${timeExpr};`);
  if (!PAGE) throw new Error("give --page <path inside --public>, or --entry <film entry> --comp <id>");
} else if (!LIST && !COMP) throw new Error("give --comp <id> (or run: node engine/render.mjs list --entry <file>)");

// ── a static server: the public folder at /, the bundled film at /__perplex/
let BUNDLE = null;
if (ENTRY) {
  const b = await bundle({ entry: ENTRY });
  BUNDLE = b.dir;
  console.log(`bundled ${ENTRY} in ${b.ms} ms`);
}
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".wav": "audio/wav", ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".webm": "video/webm", ".glb": "model/gltf-binary", ".hdr": "application/octet-stream" };
const frames = createFrameServer({ publicDir: PUBLIC });
const server = http.createServer((req, res) => {
  if (BUNDLE && frames.handle(req, res)) return;
  const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const [rootDir, rel] = BUNDLE && url.startsWith("/__perplex/") ? [BUNDLE, url.slice("/__perplex/".length)] : [PUBLIC, url];
  const p = path.join(rootDir, rel);
  if (!p.startsWith(rootDir) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404).end(); return; }
  const size = fs.statSync(p).size;
  const type = TYPES[path.extname(p).toLowerCase()] ?? "application/octet-stream";
  // byte ranges, so <video> can seek without downloading the whole file
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
  if (range) {
    const start = range[1] ? Number(range[1]) : size - Number(range[2]);
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    res.writeHead(206, { "Content-Type": type, "Content-Length": end - start + 1, "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes" });
    fs.createReadStream(p, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { "Content-Type": type, "Content-Length": size, "Accept-Ranges": "bytes" });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

// ── the camera: headless Chrome over the DevTools protocol
function findChrome() {
  // a Chrome for Testing headless shell renders large SVG filters that full Chrome's new headless mode stalls on
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  for (const dir of ["node_modules/.remotion/chrome-headless-shell", "remotion/node_modules/.remotion/chrome-headless-shell", ".perplex/chrome-headless-shell"]) {
    const local = path.resolve(dir);
    if (!fs.existsSync(local)) continue;
    const hit = fs.readdirSync(local, { recursive: true }).map(String).find((f) => /chrome-headless-shell(\.exe)?$/.test(f));
    if (hit) return path.join(local, hit);
  }
  for (const c of ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"]) if (fs.existsSync(c)) return c;
  throw new Error("no Chrome found; set CHROME_PATH");
}
/**
 * One Chrome per worker: a background tab in a shared browser stops getting animation frames and stalls.
 * The DevTools protocol runs over a pipe (fds 3 and 4, NUL-separated JSON), not a WebSocket: a
 * full-frame PNG of grainy footage is several MB, more than Node's WebSocket client accepts in one message.
 */
async function launch() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-render-"));
  const flags = process.env.PERPLEX_CHROME_ARGS?.split(" ").filter(Boolean) ?? [
    "--headless=new", "--no-first-run", "--hide-scrollbars", "--mute-audio", "--autoplay-policy=no-user-gesture-required",
    // colours in sRGB and unhinted glyph outlines, so frames match across machines
    "--force-color-profile=srgb", "--font-render-hinting=none",
    ...(process.env.PERPLEX_GPU_FLAGS ?? "--use-angle=default --ignore-gpu-blocklist --enable-gpu-rasterization").split(" ").filter(Boolean),
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--disable-background-media-suspend",
  ];
  const proc = spawn(findChrome(), ["--remote-debugging-pipe", `--user-data-dir=${profile}`, ...flags, "about:blank"], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  return { proc, profile, input: proc.stdio[3], output: proc.stdio[4] };
}

const NUL = String.fromCharCode(0);

class Tab {
  static async open(width, height) {
    const chrome = await launch();
    const tab = new Tab();
    tab.chrome = chrome;
    tab.id = 0;
    tab.wait = new Map();
    tab.session = undefined;
    let pending = [];
    chrome.output.on("data", (chunk) => {
      let at = 0;
      for (let i = chunk.indexOf(0); i >= 0; i = chunk.indexOf(0, at)) {
        pending.push(chunk.subarray(at, i));
        const d = JSON.parse(Buffer.concat(pending).toString("utf8"));
        pending = [];
        at = i + 1;
        if (d.id && tab.wait.has(d.id)) { const [ok, bad] = tab.wait.get(d.id); tab.wait.delete(d.id); d.error ? bad(new Error(d.error.message)) : ok(d.result); }
      }
      if (at < chunk.length) pending.push(chunk.subarray(at));
    });
    chrome.proc.on("exit", () => { for (const [, [, bad]] of tab.wait) bad(new Error("Chrome exited")); tab.wait.clear(); });
    // attach to the page Chrome opened, in flat session mode
    let page;
    for (let i = 0; !page; i++) {
      if (i > 200) throw new Error("Chrome did not start");
      page = (await tab.send("Target.getTargets")).targetInfos.find((x) => x.type === "page");
      if (!page) await new Promise((r) => setTimeout(r, 50));
    }
    tab.session = (await tab.send("Target.attachToTarget", { targetId: page.targetId, flatten: true })).sessionId;
    log("attached", page.targetId);
    await tab.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    return tab;
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.chrome.input.write(JSON.stringify({ id, method, params, ...(this.session ? { sessionId: this.session } : {}) }) + NUL);
    return new Promise((ok, bad) => this.wait.set(id, [ok, bad]));
  }
  async eval(expression) {
    const r = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  }
  async load(url) {
    log("navigate", url);
    await this.send("Page.navigate", { url });
    for (let i = 0; ; i++) {
      if (await this.eval(`document.body?.dataset.ready === "1" && typeof window.draw === "function"`).catch(() => false)) return;
      const err = await this.eval(`window.__renderError ?? null`).catch(() => null);
      if (err) throw new Error(`page failed: ${err}`);
      if (i % 100 === 0) log("waiting for ready", await this.eval(`JSON.stringify({ready: document.body?.dataset.ready, draw: typeof window.draw, href: location.href, pending: window.__pending?.()})`).catch((e) => e.message));
      if (i > 3600) throw new Error(`page never set data-ready: ${url}`);
      await new Promise((r) => setTimeout(r, 50));
    }
  }
  /** the clock and the camera: draw the moment, let it paint, photograph it */
  async frame(f, format) {
    const t0 = Date.now();
    const watch = process.env.DEBUG ? setInterval(async () => log(`frame ${f} still drawing after ${Date.now() - t0} ms`), 5000) : null;
    await this.eval(`Promise.resolve(window.draw(${clock(f)})).then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))`).finally(() => clearInterval(watch));
    log(`frame ${f} drawn in ${Date.now() - t0} ms`);
    const shot = await this.send("Page.captureScreenshot", { format, quality: format === "jpeg" ? 95 : undefined, captureBeyondViewport: false });
    return Buffer.from(shot.data, "base64");
  }
  close() {
    this.chrome.proc.kill();
  }
}

const cleanup = (tabs, bundleToo) => setTimeout(() => {
  for (const t of tabs) fs.rmSync(t.chrome.profile, { recursive: true, force: true });
  if (bundleToo && BUNDLE) fs.rmSync(BUNDLE, { recursive: true, force: true });
}, 800);

// ── entry mode: read the compositions
let pageUrl = `${base}/${PAGE}`;
if (ENTRY) {
  const probe = await Tab.open(1280, 720);
  await probe.load(`${base}/__perplex/index.html`);
  const comps = await probe.eval("window.__compositions");
  probe.close();
  if (LIST) {
    for (const c of comps) console.log(`${c.id.padEnd(24)} ${String(c.width).padStart(4)}x${String(c.height).padEnd(4)} ${c.fps}fps ${String(c.durationInFrames).padStart(5)} frames  ${(c.durationInFrames / c.fps).toFixed(2)}s`);
    server.close();
    frames.close();
    cleanup([probe], true);
    await new Promise((r) => setTimeout(r, 1000));
    process.exit(0);
  }
  const comp = comps.find((c) => c.id === COMP);
  if (!comp) throw new Error(`no composition "${COMP}"; run: node engine/render.mjs list --entry ${ENTRY}`);
  [W, H, FPS, FRAMES] = [comp.width, comp.height, comp.fps, comp.durationInFrames];
  const props = arg("props");
  if (props) JSON.parse(props); // fail early on bad JSON
  pageUrl = `${base}/__perplex/index.html?comp=${encodeURIComponent(COMP)}${props ? `&props=${encodeURIComponent(props)}` : ""}`;
  console.log(`${COMP}: ${W}x${H} ${FPS}fps ${FRAMES} frames (${(FRAMES / FPS).toFixed(2)}s)`);
  cleanup([probe]);
}

// ── render: each tab takes every Nth frame, so heavy sets use all cores
const range = arg("range")?.split("-").map(Number);
const todo = ONLY ?? (range ? Array.from({ length: range[1] - range[0] + 1 }, (_, i) => range[0] + i) : Array.from({ length: FRAMES }, (_, i) => i));
const dir = ONLY ? path.dirname(OUT) : fs.mkdtempSync(path.join(os.tmpdir(), "perplex-frames-"));
fs.mkdirSync(dir, { recursive: true });
const t0 = Date.now();
let done = 0;
const tabs = await Promise.all(Array.from({ length: Math.min(TABS, todo.length) }, () => Tab.open(W, H)));
await Promise.all(tabs.map((t) => t.load(pageUrl)));
console.log(`ready in ${((Date.now() - t0) / 1000).toFixed(1)}s; ${todo.length} frames on ${tabs.length} tabs`);
await Promise.all(tabs.map(async (tab, k) => {
  for (let i = k; i < todo.length; i += tabs.length) {
    const f = todo[i];
    const buf = await tab.frame(f, ONLY ? "png" : "jpeg").catch((e) => { throw new Error(`frame ${f}: ${e.message}`); });
    fs.writeFileSync(ONLY ? path.join(dir, `${path.basename(OUT, path.extname(OUT))}-${f}.png`) : path.join(dir, `${String(f - todo[0]).padStart(6, "0")}.jpg`), buf);
    if (++done % 30 === 0) console.log(`  ${done}/${todo.length}`);
  }
}));
const secs = (Date.now() - t0) / 1000;
console.log(`captured ${todo.length} frames in ${secs.toFixed(1)}s (${(todo.length / secs).toFixed(2)} fps)`);

// every worker saw some of the film; together they saw every <Audio> it mounts
let audioEntries = [];
if (ENTRY) {
  const seen = new Map();
  for (const t of tabs) for (const a of Object.values((await t.eval("window.__audio ?? {}")) ?? {})) seen.set(JSON.stringify(a), a);
  audioEntries = [...seen.values()];
}
for (const t of tabs) t.close();
server.close();
frames.close();

// ── the encoder (FFmpeg)
if (!ONLY) {
  const first = todo[0];
  const count = todo.length;
  let audioFile = AUDIO ? path.join(PUBLIC, AUDIO) : null;
  if (audioEntries.length) {
    audioFile = path.join(dir, "mix.wav");
    const r = mixAudio({ entries: audioEntries, publicDir: PUBLIC, fps: FPS, fromFrame: first, frames: count, out: audioFile });
    for (const line of r.report) console.log(`  audio ${line}`);
  }
  const args = ["-v", "error", "-y", "-framerate", String(FPS), "-i", path.join(dir, "%06d.jpg")];
  if (audioFile) args.push("-i", audioFile);
  args.push("-c:v", "libx264", "-crf", "17", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart");
  if (audioFile) args.push("-c:a", "aac", "-b:a", "256k", "-shortest");
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  args.push(OUT);
  await new Promise((ok, bad) => spawn("ffmpeg", args, { stdio: "inherit" }).on("exit", (c) => (c ? bad(new Error(`ffmpeg ${c}`)) : ok())));
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`PASS: ${OUT} (${((Date.now() - t0) / 1000).toFixed(1)}s total)`);
}
cleanup(tabs, true);
