#!/usr/bin/env node
/**
 * PERPLEX Render, prototype 1: our own film renderer, no Remotion.
 *
 * Three parts, nothing else:
 *   clock    every frame, the page is told the time: window.draw(t), then two animation frames so it is painted
 *   camera   headless Chrome (driven over the DevTools protocol with Node's built-in WebSocket) photographs the page
 *   encoder  frames + soundtrack -> MP4 (FFmpeg for now; WebCodecs in the browser is prototype 2)
 *
 * node engine/render.mjs --public remotion/public --page showcase/spokewell/set.html --frames 480 \
 *   --time "f" --audio showcase/spokewell/soundtrack.wav --out out/spokewell.mp4 [--size 1080x1920] [--fps 30]
 *   [--tabs 3] [--only 0,120,240] (stills: PNGs instead of a film)
 * --time is how the page's clock relates to the frame number f: "f" (frames), "f/30" (seconds), "f/30*0.5", ...
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? def : process.argv[i + 1];
};
const log = (...a) => process.env.DEBUG && console.log("[debug]", ...a);
const PUBLIC = path.resolve(arg("public", "remotion/public"));
const PAGE = arg("page");
const FRAMES = Number(arg("frames", 30));
const FPS = Number(arg("fps", 30));
const [W, H] = arg("size", "1080x1920").split("x").map(Number);
const TABS = Number(arg("tabs", 3));
const ONLY = arg("only")?.split(",").map(Number);
const OUT = path.resolve(arg("out", "out/render.mp4"));
const AUDIO = arg("audio");
const timeExpr = arg("time", "f/30");
if (!/^[f0-9+\-*/. ()]+$/.test(timeExpr)) throw new Error("--time may only use f, numbers and + - * / ( )");
const clock = new Function("f", `return ${timeExpr};`);
if (!PAGE) throw new Error("give --page <path inside --public>");

// ── a static server for the public folder
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".wav": "audio/wav", ".mp4": "video/mp4", ".glb": "model/gltf-binary", ".hdr": "application/octet-stream" };
const server = http.createServer((req, res) => {
  const p = path.join(PUBLIC, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!p.startsWith(PUBLIC) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(p)] ?? "application/octet-stream" });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

// ── the camera: headless Chrome over the DevTools protocol
function findChrome() {
  const local = path.resolve("remotion/node_modules/.remotion/chrome-headless-shell");
  if (fs.existsSync(local)) {
    const hit = fs.readdirSync(local, { recursive: true }).map(String).find((f) => /chrome-headless-shell(\.exe)?$/.test(f));
    if (hit) return path.join(local, hit);
  }
  for (const c of [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"]) if (c && fs.existsSync(c)) return c;
  throw new Error("no Chrome found; set CHROME_PATH");
}
/** One Chrome per worker: a background tab in a shared browser stops getting animation frames and stalls. */
async function launch() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-render-"));
  const proc = spawn(findChrome(), ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "--mute-audio", "--use-angle=default", "--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "about:blank"], { stdio: "ignore" });
  const portFile = path.join(profile, "DevToolsActivePort");
  for (let i = 0; !fs.existsSync(portFile) || !fs.readFileSync(portFile, "utf8").includes("\n"); i++) {
    if (i > 300) throw new Error("Chrome did not start");
    await new Promise((r) => setTimeout(r, 50));
  }
  return { proc, profile, port: fs.readFileSync(portFile, "utf8").split("\n")[0] };
}

class Tab {
  static async open() {
    const chrome = await launch();
    const port = chrome.port;
    log("chrome on", port);
    const t = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((x) => x.type === "page");
    const tab = new Tab();
    tab.chrome = chrome;
    tab.ws = new WebSocket(t.webSocketDebuggerUrl);
    tab.id = 0;
    tab.wait = new Map();
    tab.ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && tab.wait.has(d.id)) { const [ok, bad] = tab.wait.get(d.id); tab.wait.delete(d.id); d.error ? bad(new Error(d.error.message)) : ok(d.result); } };
    await new Promise((r) => (tab.ws.onopen = r));
    await tab.send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    return tab;
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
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
      if (i % 100 === 0) log("waiting for ready", await this.eval(`JSON.stringify({ready: document.body?.dataset.ready, draw: typeof window.draw, href: location.href})`).catch((e) => e.message));
      if (i > 3600) throw new Error(`page never set data-ready: ${url}`);
      await new Promise((r) => setTimeout(r, 50));
    }
  }
  /** the clock and the camera: draw the moment, let it paint, photograph it */
  async frame(f, format) {
    await this.eval(`(window.draw(${clock(f)}), new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))`);
    const shot = await this.send("Page.captureScreenshot", { format, quality: format === "jpeg" ? 95 : undefined, captureBeyondViewport: false });
    return Buffer.from(shot.data, "base64");
  }
}

// ── render: each tab takes every Nth frame, so heavy sets use all cores
const todo = ONLY ?? Array.from({ length: FRAMES }, (_, i) => i);
const dir = ONLY ? path.dirname(OUT) : fs.mkdtempSync(path.join(os.tmpdir(), "perplex-frames-"));
fs.mkdirSync(dir, { recursive: true });
const t0 = Date.now();
let done = 0;
const tabs = await Promise.all(Array.from({ length: Math.min(TABS, todo.length) }, () => Tab.open()));
await Promise.all(tabs.map((t) => t.load(`${base}/${PAGE}`)));
console.log(`ready in ${((Date.now() - t0) / 1000).toFixed(1)}s; ${todo.length} frames on ${tabs.length} tabs`);
await Promise.all(tabs.map(async (tab, k) => {
  for (let i = k; i < todo.length; i += tabs.length) {
    const f = todo[i];
    const buf = await tab.frame(f, ONLY ? "png" : "jpeg");
    fs.writeFileSync(ONLY ? path.join(dir, `${path.basename(OUT, path.extname(OUT))}-${f}.png`) : path.join(dir, `${String(f).padStart(6, "0")}.jpg`), buf);
    if (++done % 30 === 0) console.log(`  ${done}/${todo.length}`);
  }
}));
const secs = (Date.now() - t0) / 1000;
console.log(`captured ${todo.length} frames in ${secs.toFixed(1)}s (${(todo.length / secs).toFixed(2)} fps)`);
for (const t of tabs) { t.ws.close(); t.chrome.proc.kill(); }
server.close();

// ── the encoder (prototype 1: FFmpeg)
if (!ONLY) {
  const args = ["-v", "error", "-y", "-framerate", String(FPS), "-i", path.join(dir, "%06d.jpg")];
  if (AUDIO) args.push("-i", path.join(PUBLIC, AUDIO));
  args.push("-c:v", "libx264", "-crf", "17", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart");
  if (AUDIO) args.push("-c:a", "aac", "-b:a", "256k", "-shortest");
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  args.push(OUT);
  await new Promise((ok, bad) => spawn("ffmpeg", args, { stdio: "inherit" }).on("exit", (c) => (c ? bad(new Error(`ffmpeg ${c}`)) : ok())));
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`PASS: ${OUT}`);
}
setTimeout(() => { for (const t of tabs) fs.rmSync(t.chrome.profile, { recursive: true, force: true }); }, 800);
