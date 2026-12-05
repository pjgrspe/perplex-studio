#!/usr/bin/env node
/**
 * PERPLEX Studio: the film kit. Sets up a Remotion workspace with the motion tools, fonts and finished
 * example pieces, then checks and renders films in it.
 *
 *   studio-film.mjs start [--dir remotion]              copy the kit and install it (never overwrites your files)
 *   studio-film.mjs list                                every composition, yours first
 *   studio-film.mjs check <Id> [--frames 0,40 | --every 12]   one numbered sheet of frames to review
 *   studio-film.mjs still <Id> [--frame 0] [--out file.png]
 *   studio-film.mjs render <Id> [--out film.mp4] [--voice] [--concurrency 2]    --voice also makes a narrated copy
 *   studio-film.mjs key <name>                          find the musical key least like your other films
 *
 * Scores: any public/**\/audio-cues.json (synth, studio-sfx) or score.mjs (real samples, studio-beat) is turned into
 * soundtrack.wav beside it when it changes. A score.mjs wins when a folder has both.
 */
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderCueSheetToPcm } from "./studio-sfx.mjs";

const here = path.dirname(fs.realpathSync(fileURLToPath(import.meta.url)));
const KIT = path.join(here, "../templates/film");
const STAGES = path.join(here, "../templates/threejs-studio");

class UsageError extends Error {}

/** Copy a folder without touching files that already exist. Returns what was added. */
export function copyMissing(from, to, added = []) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name);
    const b = path.join(to, e.name);
    if (e.isDirectory()) copyMissing(a, b, added);
    else if (!fs.existsSync(b)) {
      fs.copyFileSync(a, b);
      added.push(b);
    }
  }
  return added;
}

/** Score files (score.mjs or audio-cues.json) whose soundtrack is missing or older than the score. score.mjs wins in a folder with both. */
export function staleScores(publicDir) {
  if (!fs.existsSync(publicDir)) return [];
  const all = fs
    .readdirSync(publicDir, { recursive: true })
    .map((f) => path.join(publicDir, String(f)))
    .filter((f) => ["audio-cues.json", "score.mjs"].includes(path.basename(f)));
  return all
    .filter((f) => path.basename(f) === "score.mjs" || !all.includes(path.join(path.dirname(f), "score.mjs")))
    .filter((f) => {
      const wav = path.join(path.dirname(f), "soundtrack.wav");
      return !fs.existsSync(wav) || fs.statSync(wav).mtimeMs < fs.statSync(f).mtimeMs;
    });
}

function scores(dir) {
  for (const cues of staleScores(path.join(dir, "public"))) {
    const out = path.join(path.dirname(cues), "soundtrack.wav");
    if (path.basename(cues) === "score.mjs") execFileSync(process.execPath, [path.join(here, "studio-beat.mjs"), "render", cues, "--out", out], { stdio: ["ignore", "ignore", "inherit"] });
    else execFileSync(process.execPath, [path.join(here, "studio-sfx.mjs"), "--cue-sheet", cues, "--out", out], { stdio: ["ignore", "ignore", "inherit"] });
    console.log(`score  ${path.relative(dir, path.dirname(cues))}`);
  }
}

function start(dir) {
  const added = copyMissing(KIT, dir);
  for (const f of copyMissing(STAGES, path.join(dir, "public/3d"))) {
    // in the workspace the fonts sit next to the 3D pages
    if (f.endsWith(".html")) fs.writeFileSync(f, fs.readFileSync(f, "utf8").replaceAll("../film/public/fonts/", "../fonts/"));
  }
  // npm leaves .gitignore files out of packages, so it is written here
  const ignore = path.join(dir, ".gitignore");
  if (!fs.existsSync(ignore)) fs.writeFileSync(ignore, "node_modules/\nout/\npublic/**/soundtrack*.wav\n");
  console.log(`${added.length} files added to ${dir}`);
  if (!fs.existsSync(path.join(dir, "node_modules/@remotion/cli"))) {
    console.log("Installing Remotion (a few hundred MB)...");
    const win = process.platform === "win32";
    const r = spawnSync(win ? "cmd.exe" : "npm", [...(win ? ["/d", "/c", "npm"] : []), "install", "--no-audit", "--no-fund"], { cwd: dir, stdio: "inherit" });
    if (r.status !== 0) throw new Error("npm install failed");
  }
  scores(dir);
  console.log("Remotion is free for individuals and companies of up to 3 people; larger companies need a license: https://remotion.dev/license");
  console.log("PASS: film kit ready. Next: studio-film.mjs list");
}

function tools(dir) {
  const require = createRequire(path.join(dir, "package.json"));
  try {
    return { ...require("@remotion/bundler"), ...require("@remotion/renderer") };
  } catch {
    throw new UsageError(`no film kit in ${dir}. Run: studio-film.mjs start`);
  }
}

/** Your own films first, then the bundled examples. */
async function open(dir) {
  const t = tools(dir);
  scores(dir);
  await t.ensureBrowser(); // downloads the renderer's own Chrome the first time
  const browser = await t.openBrowser("chrome", { chromiumOptions: { gl: "angle" } });
  const bundles = [];
  const load = async (entry) => {
    const serveUrl = await t.bundle({ entryPoint: path.join(dir, entry), publicDir: path.join(dir, "public") });
    const list = await t.getCompositions(serveUrl, { puppeteerInstance: browser, inputProps: {} });
    bundles.push({ entry, serveUrl, list });
    return bundles[bundles.length - 1];
  };
  const entries = ["src/index.ts", "src/showcase/examples.ts"].filter((e) => fs.existsSync(path.join(dir, e)));
  const find = async (id) => {
    for (const e of entries) {
      const b = await load(e);
      const composition = b.list.find((c) => c.id === id);
      if (composition) return { composition, serveUrl: b.serveUrl };
    }
    throw new UsageError(`no composition "${id}". Available: ${bundles.flatMap((b) => b.list.map((c) => c.id)).join(", ")}`);
  };
  return { t, browser, entries, load, find, close: () => browser.close({ silent: true }) };
}

export function pickFrames(total, { frames, every }) {
  if (frames) {
    const list = String(frames).split(",").map(Number);
    if (list.some((n) => !Number.isInteger(n) || n < 0 || n >= total)) throw new UsageError(`--frames must be between 0 and ${total - 1}`);
    return list;
  }
  const step = every ? Number(every) : Math.max(1, Math.ceil(total / 40));
  if (!(step >= 1)) throw new UsageError("--every must be a number of frames");
  return Array.from({ length: Math.ceil(total / step) }, (_, i) => Math.round(i * step));
}

async function check(s, id, opts, out) {
  const { composition, serveUrl } = await s.find(id);
  const frames = pickFrames(composition.durationInFrames, opts);
  const w = composition.width >= composition.height ? 380 : 220;
  const scale = w / composition.width;
  const shots = [];
  for (const frame of frames) {
    const { buffer } = await s.t.renderStill({ composition, serveUrl, frame, scale: Math.max(scale, 0.1), imageFormat: "jpeg", jpegQuality: 82, puppeteerInstance: s.browser, inputProps: {}, output: null });
    shots.push({ frame, src: `data:image/jpeg;base64,${buffer.toString("base64")}` });
  }
  const h = Math.round(composition.height * scale);
  const cols = Math.min(shots.length, composition.width >= composition.height ? 5 : 8);
  const b = await s.load("src/studio/contact-sheet.tsx");
  const inputProps = { shots, cols, w, h };
  const sheet = await s.t.selectComposition({ serveUrl: b.serveUrl, id: "Sheet", inputProps, puppeteerInstance: s.browser });
  await s.t.renderStill({ composition: sheet, serveUrl: b.serveUrl, output: out, inputProps, puppeteerInstance: s.browser });
  console.log(`PASS: ${shots.length} frames -> ${out}`);
}

async function render(s, dir, id, out, voice, concurrency) {
  const { composition, serveUrl } = await s.find(id);
  let shown = -1;
  await s.t.renderMedia({
    composition, serveUrl, codec: "h264", crf: 18, pixelFormat: "yuv420p", colorSpace: "bt709", concurrency, timeoutInMilliseconds: 180000, outputLocation: out, inputProps: {}, puppeteerInstance: s.browser,
    onProgress: ({ progress }) => {
      const p = Math.floor(progress * 4) * 25;
      if (p !== shown) console.log(`render ${(shown = p)}%`);
    },
  });
  console.log(`PASS: ${out}`);
  if (!voice) return;
  // the narrated mix replaces the sound; the picture is copied as is
  const script = fs.readdirSync(path.join(dir, "public"), { recursive: true }).map(String).filter((f) => path.basename(f) === "voiceover.json" && f.toLowerCase().split(/[\\/]/).some((p) => p.length > 2 && id.toLowerCase().startsWith(p)))[0];
  if (!script) throw new UsageError(`no voiceover.json in public/**/<name>/ where ${id} starts with <name>`);
  const folder = path.dirname(path.join(dir, "public", script));
  const mix = path.join(folder, "soundtrack-voice.wav");
  const brand = fs.existsSync(path.join(folder, "voice.json")) ? ["--brand", folder] : [];
  const v = spawnSync(process.execPath, [path.join(here, "studio-voice.mjs"), "make", path.join(folder, "voiceover.json"), "--music", path.join(folder, "soundtrack.wav"), "--out", mix, ...brand], { stdio: "inherit" });
  if (v.status !== 0) throw new Error("the voiceover did not pass its checks");
  const narrated = out.replace(/(\.\w+)$/, "-voice$1");
  execFileSync(process.execPath, [path.join(dir, "node_modules/@remotion/cli/remotion-cli.js"), "ffmpeg", "-v", "error", "-y", "-i", out, "-i", mix, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", narrated], { cwd: dir, stdio: "inherit" });
  console.log(`PASS: ${narrated}`);
}

/** How much of each of the 12 notes a score uses. */
function notes(spec) {
  const { left: full } = renderCueSheetToPcm(spec);
  const step = 4;
  const left = Float32Array.from({ length: Math.floor(full.length / step) }, (_, i) => (full[i * step] + full[i * step + 1] + full[i * step + 2] + full[i * step + 3]) / step);
  const N = 4096;
  const rate = 44100 / step;
  const c = new Float64Array(12);
  const bins = new Float64Array(12); // some notes cover more of the spectrum than others
  for (let at = 0; at + N < left.length; at += N * 2) {
    for (let k = 23; k < 370; k++) {
      let re = 0;
      let im = 0;
      for (let n = 0; n < N; n += 2) {
        const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / N);
        re += left[at + n] * w * Math.cos((2 * Math.PI * k * n) / N);
        im -= left[at + n] * w * Math.sin((2 * Math.PI * k * n) / N);
      }
      const note = ((Math.round(12 * Math.log2((k * rate) / N / 440)) % 12) + 12) % 12;
      c[note] += Math.hypot(re, im);
      bins[note]++;
    }
  }
  return c.map((v, i) => v / (bins[i] || 1));
}
export function likeness(a, b) {
  const ma = a.reduce((x, y) => x + y, 0) / 12;
  const mb = b.reduce((x, y) => x + y, 0) / 12;
  let ab = 0;
  let aa = 0;
  let bb = 0;
  a.forEach((v, i) => ((ab += (v - ma) * (b[i] - mb)), (aa += (v - ma) ** 2), (bb += (b[i] - mb) ** 2)));
  return ab / Math.sqrt(aa * bb || 1);
}

function key(dir, name) {
  const sheets = fs.readdirSync(path.join(dir, "public"), { recursive: true }).map((f) => path.join(dir, "public", String(f))).filter((f) => path.basename(f) === "audio-cues.json");
  const mine = sheets.find((f) => path.basename(path.dirname(f)) === name);
  if (!mine) throw new UsageError(`no public/**/${name}/audio-cues.json`);
  const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
  const others = sheets.filter((f) => f !== mine).map((f) => [path.basename(path.dirname(f)), notes(read(f))]);
  if (!others.length) return console.log("PASS: no other films to compare with");
  const spec = read(mine);
  const rows = [130.81, 138.59, 146.83, 155.56, 164.81, 174.61, 185, 196, 207.65, 220, 233.08, 246.94].map((rootHz) => {
    const n = notes({ ...spec, rootHz });
    const [like, film] = others.map(([f, o]) => [likeness(n, o), f]).sort((a, b) => b[0] - a[0])[0];
    return { rootHz, like, film };
  });
  for (const r of rows.sort((a, b) => a.like - b.like)) console.log(`  rootHz ${String(r.rootHz).padEnd(7)} closest film: ${r.film} ${r.like.toFixed(2)}`);
  console.log(`Use rootHz ${rows[0].rootHz}. Lower means more different: above about 0.6 the two will sound related. A different "energy" also helps.`);
}

/**
 * The film project folder. Works from the project root, from inside remotion/ or from any folder below it,
 * so running a command from the wrong folder never reads as "no composition".
 */
export function findFilmDir(cwd, starting = false) {
  if (starting) return path.join(cwd, "remotion");
  for (let d = cwd; ; d = path.dirname(d)) {
    if (path.basename(d) === "remotion" && fs.existsSync(path.join(d, "src"))) return d;
    if (fs.existsSync(path.join(d, "remotion", "src"))) return path.join(d, "remotion");
    if (path.dirname(d) === d) return path.join(cwd, "remotion");
  }
}

export async function runCli(argv = process.argv.slice(2)) {
  const opt = (name) => {
    const i = argv.indexOf(`--${name}`);
    return i < 0 ? undefined : argv[i + 1];
  };
  const dir = path.resolve(opt("dir") ?? findFilmDir(process.cwd(), argv[0] === "start"));
  const [cmd, id] = argv;
  let s;
  try {
    if (cmd === "start") return start(dir);
    if (!["list", "check", "still", "render", "key"].includes(cmd)) throw new UsageError("commands: start, list, check, still, render, key");
    if (cmd !== "list" && (!id || id.startsWith("--"))) throw new UsageError(`${cmd} needs a ${cmd === "key" ? "film folder name" : "composition id (see: list)"}`);
    if (cmd === "key") return key(dir, id);
    s = await open(dir);
    const file = (name) => {
      const f = path.resolve(opt("out") ?? path.join(dir, "out", name));
      fs.mkdirSync(path.dirname(f), { recursive: true });
      return f;
    };
    if (cmd === "list") {
      for (const e of s.entries) {
        console.log(e.includes("examples") ? "\nExamples (read the source in src/showcase):" : "Yours:");
        for (const c of (await s.load(e)).list) console.log(`  ${c.id.padEnd(22)} ${c.width}x${c.height}  ${c.durationInFrames === 1 ? "still" : `${(c.durationInFrames / c.fps).toFixed(1)}s`}`);
      }
    } else if (cmd === "check") await check(s, id, { frames: opt("frames"), every: opt("every") }, file(`${id}-check.png`));
    else if (cmd === "still") {
      const { composition, serveUrl } = await s.find(id);
      const out = file(`${id}.png`);
      await s.t.renderStill({ composition, serveUrl, frame: pickFrames(composition.durationInFrames, { frames: opt("frame") ?? "0" })[0], output: out, inputProps: {}, puppeteerInstance: s.browser });
      console.log(`PASS: ${out}`);
    } else await render(s, dir, id, file(`${id}.mp4`), argv.includes("--voice"), opt("concurrency") ? Number(opt("concurrency")) : null);
  } catch (e) {
    console.error(`FAIL: ${e.message}`);
    process.exitCode = e instanceof UsageError ? 2 : 1;
  } finally {
    await s?.close();
  }
}

const isMain = Boolean(process.argv[1]) && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
if (isMain) await runCli();
