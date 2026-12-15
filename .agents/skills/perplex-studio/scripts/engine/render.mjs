#!/usr/bin/env node
/**
 * PERPLEX Render: our own film renderer.
 *
 * Three parts, nothing else:
 *   clock    every frame, the page is told the time: window.draw(t) (awaited if it returns a promise),
 *            then it is let paint
 *   camera   headless Chrome (one per worker, DevTools protocol on a pipe, engine/browser.mjs) photographs it
 *   encoder  the photographs stream straight into one FFmpeg as JPEGs, in frame order, while the workers keep
 *            drawing; the soundtrack every <Audio> asked for is mixed afterwards and muxed in without re-encoding
 *
 * Entry mode (React films importing "@perplex/frames"; see engine/bundle.mjs):
 *   node engine/render.mjs list --entry film/src/showcase/index.ts
 *   node engine/render.mjs --entry film/src/showcase/index.ts --comp PerplexReel [--props '{"muted":true}' | --props-file p.json]
 *     [--out out/reel.mp4] [--workers 6] [--only 0,120] [--range 0-299] [--public film/public] [--scale 0.5]
 *   Size, fps and length come from the composition (after its calculateMetadata, if any).
 *   --only writes PNG stills (<out>-<frame>.png) instead of a film.
 *
 * Page mode (a plain page that defines window.draw, e.g. a three.js set):
 *   node engine/render.mjs --public film/public --page showcase/spokewell/set.html --frames 480 \
 *     --time "f/30" --audio showcase/spokewell/soundtrack.wav --out out/spokewell.mp4 [--size 1080x1920] [--fps 30]
 *   --time is how the page's clock relates to the frame number f: "f" (frames), "f/30" (seconds), "f/30*0.5", ...
 *
 * As a library: new Renderer({ publicDir }) with list(), select(), stills(), render(), close().
 * DEBUG=1 logs; PERPLEX_PROFILE=1 prints where each frame's time went.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Tab } from "./browser.mjs";
import { bundle } from "./bundle.mjs";
import { requireChrome } from "./chrome.mjs";
import { requireFfmpeg } from "./ffmpeg.mjs";
import { createFrameServer } from "./frames.mjs";
import { mixAudio } from "./mix.mjs";
import { startServer } from "./server.mjs";

const log = (...a) => process.env.DEBUG && console.log("[debug]", ...a);

/** A sensible worker count for this machine: a third of the cores, 1 to 6. */
export function defaultWorkers() {
  return Math.max(1, Math.min(6, Math.floor(os.cpus().length / 3)));
}

/** The public folder for a film entry: the nearest folder above it that has one (film/src/x.ts -> film/public). */
export function findPublic(entry) {
  for (let d = path.dirname(path.resolve(entry)); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, "public")) && fs.statSync(path.join(d, "public")).isDirectory()) return path.join(d, "public");
    if (path.dirname(d) === d) return path.resolve("public");
  }
}

/** Run FFmpeg, resolve on exit 0. */
function ffmpeg(args, input) {
  return new Promise((ok, bad) => {
    const p = spawn(requireFfmpeg(), args, { stdio: [input ? "pipe" : "ignore", "ignore", "pipe"], windowsHide: true });
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    p.on("error", bad);
    p.on("exit", (c) => (c ? bad(new Error(`ffmpeg exited ${c}: ${err.trim().split("\n").slice(-3).join(" ")}`)) : ok()));
    if (input) input(p);
  });
}

/**
 * The encoder: JPEG frames in, H.264 out. write(i, buf) takes frames in any order and feeds FFmpeg in
 * order; ready(i) resolves when frame i may be drawn (so a slow worker cannot make the queue grow forever).
 */
function encoder({ fps, width, height, out, count, crf = 18, preset = process.env.PERPLEX_X264_PRESET || "medium", window: win = 48 }) {
  const held = new Map();
  let next = 0;
  let gate = [];
  let stdin;
  let failed = null;
  const vf = [width % 2 || height % 2 ? "pad=ceil(iw/2)*2:ceil(ih/2)*2" : null, "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int+full_chroma_inp", "format=yuv420p", "setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv"].filter(Boolean).join(",");
  const done = ffmpeg(
    ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-",
      "-vf", vf, "-c:v", "libx264", "-crf", String(crf), "-preset", preset,
      "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-movflags", "+faststart", out],
    (p) => {
      stdin = p.stdin;
      stdin.on("error", (e) => (failed = e));
    },
  ).catch((e) => {
    failed = e;
    for (const g of gate) g.bad(e);
    gate = [];
    throw e;
  });
  let flushing = Promise.resolve();
  const flush = () => {
    flushing = flushing.then(async () => {
      while (held.has(next)) {
        const buf = held.get(next);
        held.delete(next);
        next++;
        if (!stdin.write(buf)) await new Promise((r) => stdin.once("drain", r));
        const open = gate.filter((g) => g.i < next + win);
        gate = gate.filter((g) => g.i >= next + win);
        for (const g of open) g.ok();
      }
    });
    return flushing;
  };
  return {
    ready(i) {
      if (failed) return Promise.reject(failed);
      if (i < next + win) return Promise.resolve();
      return new Promise((ok, bad) => gate.push({ i, ok, bad }));
    },
    write(i, buf) {
      if (failed) throw failed;
      held.set(i, buf);
      return flush();
    },
    async end() {
      await flushing;
      if (next !== count) throw new Error(`encoder got ${next} of ${count} frames`);
      stdin.end();
      await done;
    },
    abort() {
      try {
        stdin?.destroy();
      } catch {}
    },
  };
}

export class Renderer {
  /**
   * publicDir: the film's public folder (served at /). chrome: a browser path (default: engine/chrome.mjs).
   * modules: a node_modules with esbuild + react + react-dom (default: next to the entry).
   */
  constructor({ publicDir, chrome, modules } = {}) {
    this.publicDir = path.resolve(publicDir ?? "public");
    this.chrome = chrome ?? null;
    this.modules = modules;
    this.films = new Map(); // entry -> { id, dir, comps }
    this.bundles = new Map(); // id -> dir
    this.frames = createFrameServer({ publicDir: this.publicDir });
    this.server = null;
    this.probe = null;
  }

  async base() {
    if (!this.server) this.server = await startServer({ publicDir: this.publicDir, bundles: this.bundles, routes: [(req, res) => this.frames.handle(req, res)] });
    return this.server.base;
  }

  async tab(width, height) {
    this.chrome ??= requireChrome();
    return Tab.open(width, height, { chrome: this.chrome });
  }

  /** Bundle an entry once and read its compositions: { id, url, comps }. */
  async film(entry) {
    const key = path.resolve(entry);
    if (this.films.has(key)) return this.films.get(key);
    const id = `b${this.films.size}`;
    const b = await bundle({ entry: key, modules: this.modules });
    log(`bundled ${entry} in ${b.ms} ms`);
    this.bundles.set(id, b.dir);
    const url = `${await this.base()}/__perplex/${id}/index.html`;
    this.probe ??= await this.tab(1280, 720);
    await this.probe.inject("");
    await this.probe.load(url);
    const comps = await this.probe.eval("window.__compositions");
    const film = { id, entry: key, dir: b.dir, url, comps };
    this.films.set(key, film);
    return film;
  }

  /** The compositions of an entry, as [{ id, width, height, fps, durationInFrames }]. */
  async list(entry) {
    return (await this.film(entry)).comps;
  }

  /** The page URL, final metadata and props script for one composition. */
  async select(entry, comp, props = {}) {
    const film = await this.film(entry);
    if (!film.comps.some((c) => c.id === comp)) throw Object.assign(new Error(`no composition "${comp}" in ${path.basename(entry)}`), { code: "NO_COMP" });
    const url = `${film.url}?comp=${encodeURIComponent(comp)}`;
    const script = `window.__perplexProps = ${JSON.stringify(props ?? {})};`;
    await this.probe.inject(script);
    await this.probe.load(url);
    const meta = await this.probe.eval("(({ id, width, height, fps, durationInFrames }) => ({ id, width, height, fps, durationInFrames }))(window.__selected)");
    return { url, script, meta };
  }

  /**
   * Draw `frames` on `workers` Chromes and hand each photograph to onFrame(index, buffer). Frames are taken
   * from one queue, so a slow frame never holds up the others. Returns the <Audio> entries the film mounted.
   */
  async capture({ url, script = "", width, height, frames, workers, clock = (f) => f, shot, onFrame, before }) {
    const tabs = await Promise.all(Array.from({ length: Math.max(1, Math.min(workers, frames.length)) }, () => this.tab(width, height)));
    const prof = { draw: 0, shoot: 0, wait: 0, n: 0 };
    try {
      await Promise.all(tabs.map(async (t) => {
        await t.inject(script);
        await t.load(url);
      }));
      let at = 0;
      await Promise.all(tabs.map(async (tab) => {
        for (let i = at++; i < frames.length; i = at++) {
          const f = frames[i];
          const t0 = performance.now();
          if (before) await before(i);
          const t1 = performance.now();
          await tab.draw(clock(f)).catch((e) => { throw new Error(`frame ${f}: ${e.message}`); });
          const t2 = performance.now();
          const buf = await tab.shoot(shot);
          const t3 = performance.now();
          Object.assign(prof, { wait: prof.wait + t1 - t0, draw: prof.draw + t2 - t1, shoot: prof.shoot + t3 - t2, n: prof.n + 1 });
          if (process.env.PERPLEX_PROFILE_FILE) fs.appendFileSync(process.env.PERPLEX_PROFILE_FILE, `${f}	${(t2 - t1).toFixed(0)}	${(t3 - t2).toFixed(0)}
`);
          await onFrame(i, buf, f);
        }
      }));
      if (process.env.PERPLEX_PROFILE) console.log(`profile: per frame draw ${(prof.draw / prof.n).toFixed(0)} ms, shoot ${(prof.shoot / prof.n).toFixed(0)} ms, encoder wait ${(prof.wait / prof.n).toFixed(0)} ms (${tabs.length} workers); video frames ${JSON.stringify(this.frames.stats())}`);
      const seen = new Map();
      for (const t of tabs) for (const a of Object.values((await t.eval("window.__audio ?? {}")) ?? {})) seen.set(JSON.stringify(a), a);
      return [...seen.values()];
    } finally {
      await Promise.all(tabs.map((t) => t.close()));
    }
  }

  /** Full-size or scaled stills: [{ frame, buffer }]. format "png" (default) or "jpeg". */
  async stills({ entry, comp, frames, props, scale = 1, format = "png", quality = 90, workers = 3 }) {
    const { url, script, meta } = await this.select(entry, comp, props);
    for (const f of frames) if (!(Number.isInteger(f) && f >= 0 && f < meta.durationInFrames)) throw new Error(`frame ${f} is outside 0-${meta.durationInFrames - 1}`);
    const out = [];
    await this.capture({ url, script, width: meta.width, height: meta.height, frames, workers, shot: { format, quality, scale }, onFrame: (i, buffer, frame) => (out[i] = { frame, buffer }) });
    return { meta, shots: out };
  }

  /**
   * Render a composition to an MP4 with its soundtrack. Returns { out, meta, seconds, audio }.
   * range: [first, last] frames (inclusive). onProgress(done, total).
   */
  async render({ entry, comp, props, out, workers = defaultWorkers(), range, onProgress, crf, mixOut }) {
    requireFfmpeg();
    const { url, script, meta } = await this.select(entry, comp, props);
    const [a, b] = range ?? [0, meta.durationInFrames - 1];
    if (!(a >= 0 && b < meta.durationInFrames && a <= b)) throw new Error(`--range must be inside 0-${meta.durationInFrames - 1}`);
    const frames = Array.from({ length: b - a + 1 }, (_, i) => a + i);
    return this.encode({ url, script, meta, frames, out, workers, onProgress, crf, mixOut });
  }

  /** Capture `frames` of a ready page into `out` (MP4), then mix and mux the audio. */
  async encode({ url, script, meta, frames, out, workers, onProgress, crf, clock, audioFile, mixOut }) {
    const t0 = Date.now();
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-film-"));
    const video = path.join(tmp, "video.mp4");
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    const enc = encoder({ fps: meta.fps, width: meta.width, height: meta.height, out: video, count: frames.length, crf, window: Math.max(24, workers * 8) });
    let done = 0;
    try {
      const entries = await this.capture({
        url, script, width: meta.width, height: meta.height, frames, workers, clock,
        shot: { format: "jpeg", quality: Number(process.env.PERPLEX_JPEG_QUALITY) || 100, fast: true },
        before: (i) => enc.ready(i),
        onFrame: (i, buf) => {
          onProgress?.(++done, frames.length);
          return enc.write(i, buf);
        },
      });
      await enc.end();
      const captured = (Date.now() - t0) / 1000;
      let wav = audioFile ?? null;
      const report = [];
      if (entries.length) {
        wav = path.join(tmp, "mix.wav");
        report.push(...mixAudio({ entries, publicDir: this.publicDir, fps: meta.fps, fromFrame: frames[0], frames: frames.length, out: wav }).report);
      }
      if (wav && mixOut) fs.copyFileSync(wav, mixOut); // the uncompressed mix, for a later re-encode that shouldn't stack AAC delays
      if (wav) await ffmpeg(["-v", "error", "-y", "-i", video, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", path.resolve(out)]);
      else fs.copyFileSync(video, path.resolve(out));
      return { out: path.resolve(out), meta, frames: frames.length, captureSeconds: captured, seconds: (Date.now() - t0) / 1000, audio: report };
    } catch (e) {
      enc.abort();
      throw e;
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }

  async close() {
    await this.probe?.close();
    this.probe = null;
    this.frames.close();
    await this.server?.close();
    this.server = null;
    for (const dir of this.bundles.values()) fs.rmSync(dir, { recursive: true, force: true });
    this.bundles.clear();
    this.films.clear();
  }
}

// ── the command line
async function main(argv) {
  const arg = (name, def) => {
    const i = argv.indexOf(`--${name}`);
    return i < 0 ? def : argv[i + 1];
  };
  const LIST = argv.some((a, i, all) => a === "list" && !all[i - 1]?.startsWith("--"));
  const ENTRY = arg("entry");
  const COMP = arg("comp");
  const PAGE = arg("page");
  const workers = Number(arg("workers", arg("tabs", defaultWorkers())));
  const r = new Renderer({ publicDir: arg("public") ?? (ENTRY ? findPublic(ENTRY) : "film/public"), modules: arg("modules") });
  try {
    if (ENTRY) {
      if (LIST) {
        for (const c of await r.list(ENTRY)) console.log(`${c.id.padEnd(24)} ${String(c.width).padStart(4)}x${String(c.height).padEnd(4)} ${c.fps}fps ${String(c.durationInFrames).padStart(5)} frames  ${(c.durationInFrames / c.fps).toFixed(2)}s`);
        return;
      }
      if (!COMP) throw new Error("give --comp <id> (or run: node engine/render.mjs list --entry <file>)");
      const props = arg("props-file") ? JSON.parse(fs.readFileSync(arg("props-file"), "utf8")) : arg("props") ? JSON.parse(arg("props")) : {};
      const out = path.resolve(arg("out", `out/${COMP}.mp4`));
      const only = arg("only")?.split(",").map(Number);
      if (only) {
        const { shots } = await r.stills({ entry: ENTRY, comp: COMP, frames: only, props, workers, scale: Number(arg("scale", 1)) });
        fs.mkdirSync(path.dirname(out), { recursive: true });
        for (const s of shots) fs.writeFileSync(path.join(path.dirname(out), `${path.basename(out, path.extname(out))}-${s.frame}.png`), s.buffer);
        console.log(`PASS: ${shots.length} stills next to ${out}`);
        return;
      }
      const range = arg("range")?.split("-").map(Number);
      let shown = 0;
      const res = await r.render({
        entry: ENTRY, comp: COMP, props, out, workers, range,
        onProgress: (d, n) => {
          if (d === 1) console.log(`${COMP}: rendering ${n} frames on ${Math.min(workers, n)} workers`);
          if (d - shown >= 120 || d === n) console.log(`  ${(shown = d)}/${n}`);
        },
      });
      for (const line of res.audio) console.log(`  audio ${line}`);
      console.log(`captured and encoded ${res.frames} frames in ${res.captureSeconds.toFixed(1)}s (${(res.frames / res.captureSeconds).toFixed(2)} fps)`);
      console.log(`PASS: ${res.out} (${res.seconds.toFixed(1)}s total)`);
      return;
    }
    if (!PAGE) throw new Error("give --page <path inside --public>, or --entry <film entry> --comp <id>");
    const timeExpr = arg("time", "f/30");
    if (!/^[f0-9+\-*/. ()]+$/.test(timeExpr)) throw new Error("--time may only use f, numbers and + - * / ( )");
    const clock = new Function("f", `return ${timeExpr};`);
    const [width, height] = arg("size", "1080x1920").split("x").map(Number);
    const meta = { width, height, fps: Number(arg("fps", 30)), durationInFrames: Number(arg("frames", 30)) };
    const url = `${await r.base()}/${PAGE}`;
    const out = path.resolve(arg("out", "out/render.mp4"));
    const only = arg("only")?.split(",").map(Number);
    if (only) {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      await r.capture({ url, width, height, frames: only, workers, clock, shot: { format: "png" }, onFrame: (i, buf, f) => fs.writeFileSync(path.join(path.dirname(out), `${path.basename(out, path.extname(out))}-${f}.png`), buf) });
      console.log(`PASS: ${only.length} stills next to ${out}`);
      return;
    }
    const frames = Array.from({ length: meta.durationInFrames }, (_, i) => i);
    const audioFile = arg("audio") ? path.join(r.publicDir, arg("audio")) : null;
    const res = await r.encode({ url, meta, frames, out, workers, clock, audioFile });
    console.log(`PASS: ${res.out} (${res.seconds.toFixed(1)}s total)`);
  } finally {
    await r.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv.slice(2)).then(
    () => setTimeout(() => process.exit(process.exitCode ?? 0), 50),
    (e) => {
      console.error(`FAIL: ${e.message}`);
      setTimeout(() => process.exit(1), 50);
    },
  );
}
