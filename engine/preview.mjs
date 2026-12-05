#!/usr/bin/env node
/**
 * PERPLEX Render preview: serves a bundled film with a small scrubber page (frame slider, play/pause, frame
 * number, keyboard arrows) on 127.0.0.1. Edits under the film's src/ rebuild the bundle and the page reloads
 * at the same frame.
 *
 *   node engine/preview.mjs --entry remotion/src/index.ts --comp MyFilm [--public remotion/public] [--port 3210]
 *
 * Plays silently: sound is mixed at render time (studio-film.mjs render).
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { bundle } from "./bundle.mjs";
import { createFrameServer } from "./frames.mjs";
import { findPublic } from "./render.mjs";
import { startServer } from "./server.mjs";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The scrubber page. The film runs in a same-origin iframe; the page calls its window.draw(frame). */
export function previewPage({ title = "PERPLEX Render preview", comp = "" } = {}) {
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>${esc(title)}</title><link rel="icon" href="data:,">
<style>
  html, body { margin: 0; height: 100%; background: #111; color: #eee; font: 14px/1.4 system-ui, sans-serif; }
  body { display: grid; grid-template-rows: auto 1fr auto; grid-template-columns: minmax(0, 1fr); overflow: hidden; }
  header, footer { display: flex; gap: 12px; align-items: center; padding: 10px 14px; background: #1b1b1b; }
  header select { background: #222; color: #eee; border: 1px solid #333; padding: 4px 6px; }
  #stage { position: relative; overflow: hidden; }
  #frame { position: absolute; left: 50%; top: 50%; border: 0; transform-origin: 0 0; background: #000; }
  #slider { flex: 1; }
  button { background: #2a2a2a; color: #eee; border: 1px solid #3a3a3a; padding: 5px 14px; cursor: pointer; }
  #num { font-variant-numeric: tabular-nums; min-width: 160px; text-align: right; }
  #msg { color: #f88; }
</style></head>
<body>
<header><strong>PERPLEX Render</strong><select id="comp"></select><span id="info"></span><span id="msg"></span></header>
<div id="stage"><iframe id="frame"></iframe></div>
<footer><button id="play">Play</button><input id="slider" type="range" min="0" max="0" value="0"><span id="num">0</span></footer>
<script>
const q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const iframe = $("frame"), slider = $("slider"), num = $("num"), play = $("play"), pick = $("comp");
let meta = null, frame = Number(q.get("frame") || 0), playing = false, busy = false, want = null, version = null;
const film = () => iframe.contentWindow;
function fit() {
  if (!meta) return;
  const box = $("stage").getBoundingClientRect();
  const s = Math.min(box.width / meta.width, box.height / meta.height) * 0.96;
  iframe.style.width = meta.width + "px"; iframe.style.height = meta.height + "px";
  iframe.style.transform = "scale(" + s + ") translate(-50%, -50%)";
}
addEventListener("resize", fit);
async function show(f) {
  if (!meta) return;
  frame = Math.max(0, Math.min(meta.durationInFrames - 1, Math.round(f)));
  slider.value = frame;
  num.textContent = frame + " / " + (meta.durationInFrames - 1) + "  " + (frame / meta.fps).toFixed(2) + "s";
  if (busy) { want = frame; return; }
  busy = true;
  try { await film().draw(frame); $("msg").textContent = film().__renderError ? "error: see the console" : ""; }
  catch (e) { $("msg").textContent = String(e.message || e).split("\\n")[0]; }
  busy = false;
  if (want !== null) { const w = want; want = null; show(w); }
}
function load(id) {
  meta = null;
  iframe.src = "/__perplex/film/index.html?comp=" + encodeURIComponent(id) + "&frame=" + frame;
  history.replaceState(null, "", "?comp=" + encodeURIComponent(id) + "&frame=" + frame);
}
iframe.addEventListener("load", function wait() {
  const w = film();
  if (w.__renderError) { $("msg").textContent = String(w.__renderError).split("\\n")[0]; return; }
  if (!(w.document.body && w.document.body.dataset.ready === "1" && w.__selected)) { setTimeout(wait, 50); return; }
  if (!pick.options.length) for (const c of w.__compositions) pick.add(new Option(c.id, c.id, false, c.id === w.__selected.id));
  meta = w.__selected;
  slider.max = meta.durationInFrames - 1;
  $("info").textContent = meta.width + "x" + meta.height + "  " + meta.fps + " fps  " + (meta.durationInFrames / meta.fps).toFixed(1) + "s";
  fit();
  show(frame);
});
slider.addEventListener("input", () => show(Number(slider.value)));
pick.addEventListener("change", () => { frame = 0; load(pick.value); });
play.addEventListener("click", () => { playing = !playing; play.textContent = playing ? "Pause" : "Play"; if (playing) tick(); });
addEventListener("keydown", (e) => {
  if (e.key === " ") { e.preventDefault(); play.click(); }
  if (e.key === "ArrowRight") show(frame + (e.shiftKey ? 10 : 1));
  if (e.key === "ArrowLeft") show(frame - (e.shiftKey ? 10 : 1));
});
let last = 0;
function tick(now = performance.now()) {
  if (!playing || !meta) return;
  if (!last) last = now;
  const step = Math.floor((now - last) * meta.fps / 1000);
  if (step >= 1 && !busy) { last = now; show((frame + step) % meta.durationInFrames); }
  requestAnimationFrame(tick);
}
async function poll() {
  try {
    const v = await (await fetch("/__perplex/version")).text();
    if (version !== null && v !== version) load(meta ? meta.id : (q.get("comp") || ${JSON.stringify(comp)}));
    version = v;
  } catch {}
  setTimeout(poll, 1000);
}
load(q.get("comp") || ${JSON.stringify(comp)});
poll();
</script>
</body></html>
`;
}

/**
 * Start a preview. Returns { url, close }. The film is rebuilt when anything under watchDir changes.
 */
export async function startPreview({ entry, publicDir, comp, port = 0, modules, watchDir, log = console.log }) {
  const dir = (await bundle({ entry, modules })).dir;
  let version = String(Date.now());
  let error = null;
  const frames = createFrameServer({ publicDir });
  const page = previewPage({ comp });
  const srv = await startServer({
    publicDir,
    bundles: new Map([["film", dir]]),
    port,
    routes: [
      (req, res) => frames.handle(req, res),
      (req, res, url) => {
        if (url.pathname === "/" || url.pathname === "/index.html") {
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }).end(page);
          return true;
        }
        if (url.pathname === "/__perplex/version") {
          res.writeHead(200, { "Content-Type": "text/plain", "Cache-Control": "no-store" }).end(error ? `error ${version}` : version);
          return true;
        }
        return false;
      },
    ],
  });
  let watcher = null;
  if (watchDir && fs.existsSync(watchDir)) {
    let timer = null;
    const rebuild = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        try {
          await bundle({ entry, modules, outDir: dir });
          error = null;
          version = String(Date.now());
          log("rebuilt");
        } catch (e) {
          error = e.message;
          log(`build failed: ${e.message.split("\n")[0]}`);
        }
      }, 150);
    };
    try {
      watcher = fs.watch(watchDir, { recursive: true }, rebuild);
    } catch {
      watcher = fs.watch(watchDir, rebuild);
    }
  }
  const url = `${srv.base}/${comp ? `?comp=${encodeURIComponent(comp)}` : ""}`;
  return {
    url,
    base: srv.base,
    async close() {
      watcher?.close();
      frames.close();
      await srv.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const arg = (n, d) => {
    const i = process.argv.indexOf(`--${n}`);
    return i < 0 ? d : process.argv[i + 1];
  };
  const entry = arg("entry");
  if (!entry) throw new Error("usage: node engine/preview.mjs --entry <film entry> [--comp <id>] [--public <dir>] [--port 3210]");
  const p = await startPreview({ entry, comp: arg("comp", ""), publicDir: path.resolve(arg("public") ?? findPublic(entry)), port: Number(arg("port", 0)), watchDir: path.dirname(path.resolve(entry)) });
  console.log(`Preview: ${p.url}  (Ctrl+C to stop)`);
}
