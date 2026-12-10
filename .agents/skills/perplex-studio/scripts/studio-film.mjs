#!/usr/bin/env node
/**
 * PERPLEX Studio: the film kit, rendered by PERPLEX Render (our own engine, in scripts/engine). Sets up a
 * film workspace with the motion tools and fonts, then previews, checks and
 * renders films in it.
 *
 *   studio-film.mjs start [--dir film] [--yes]          copy the kit into film/ and install it (never overwrites your files);
 *                                                       --yes also downloads a headless Chrome and FFmpeg if missing
 *   studio-film.mjs list                                every composition, yours first
 *   studio-film.mjs preview <Id> [--port 3210]          a scrubber page for one film; edits reload it
 *   studio-film.mjs check <Id> [--frames 0,40 | --every 12]   one numbered sheet of frames to review
 *   studio-film.mjs still <Id> [--frame 0] [--out file.png]
 *   studio-film.mjs render <Id> [--out film.mp4] [--voice] [--concurrency 2]    --voice also makes a narrated copy;
 *                                                       every render ends with the film checks (film-qa.mjs)
 *   studio-film.mjs qa <film.mp4> [--max-length 30] [--card-max 4] [--skip name]   the film checks on any video
 *   studio-film.mjs key <name>                          find the musical key least like your other films
 *
 * Scores: any public/**\/audio-cues.json (synth, studio-sfx) or score.mjs (real samples, studio-beat) is turned into
 * soundtrack.wav beside it when it changes. A score.mjs wins when a folder has both.
 * Needs: Node 20+, FFmpeg, and Chrome, Chromium or Edge (`start --yes` downloads whichever is missing).
 */
import { lintDir } from "./light-lint.mjs";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { renderCueSheetToPcm } from "./studio-sfx.mjs";
import { kitStatus } from "./studio-beat.mjs";
import { ffmpegPath } from "./engine/ffmpeg.mjs";
import { judge, LOOK, measure } from "./film-qa.mjs";

const here = path.dirname(fs.realpathSync(fileURLToPath(import.meta.url)));
const KIT = path.join(here, "../templates/film");
const STAGES = path.join(here, "../templates/threejs-studio");
const ENGINE = path.join(here, "engine");
const engine = (name) => import(pathToFileURL(path.join(ENGINE, name)).href);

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
    const synth = path.join(path.dirname(cues), "audio-cues.json");
    // a real-sample score needs the sample kit; without it, a film that also has a synth cue sheet uses that
    if (path.basename(cues) === "score.mjs" && !kitStatus().installed && fs.existsSync(synth)) {
      execFileSync(process.execPath, [path.join(here, "studio-sfx.mjs"), "--cue-sheet", synth, "--out", out], { stdio: ["ignore", "ignore", "inherit"] });
      console.log(`score  ${path.relative(dir, path.dirname(cues))} (synth: the sample kit is not installed; studio-beat.mjs kit --yes for the real-sample score)`);
      continue;
    }
    if (path.basename(cues) === "score.mjs") execFileSync(process.execPath, [path.join(here, "studio-beat.mjs"), "render", cues, "--out", out], { stdio: ["ignore", "ignore", "inherit"] });
    else {
      execFileSync(process.execPath, [path.join(here, "studio-sfx.mjs"), "--cue-sheet", cues, "--out", out], { stdio: ["ignore", "ignore", "inherit"] });
      // layer.mjs: real recorded parts (studio-beat) mixed under the film's own score, never instead of it
      const layer = path.join(path.dirname(cues), "layer.mjs");
      if (fs.existsSync(layer) && kitStatus().installed) {
        const synthWav = `${out}.synth.wav`;
        const partsWav = `${out}.layer.wav`;
        fs.renameSync(out, synthWav);
        execFileSync(process.execPath, [path.join(here, "studio-beat.mjs"), "render", layer, "--out", partsWav], { stdio: ["ignore", "ignore", "inherit"] });
        execFileSync(ffmpegPath(), ["-v", "error", "-y", "-i", synthWav, "-i", partsWav, "-filter_complex", "[1]volume=0.5[d];[0][d]amix=inputs=2:normalize=0,acompressor=threshold=0.25:ratio=2.5:attack=8:release=120:makeup=1.3,alimiter=limit=0.89", "-ar", "44100", "-c:a", "pcm_s16le", out]);
        fs.rmSync(synthWav);
        fs.rmSync(partsWav);
      }
    }
    console.log(`score  ${path.relative(dir, path.dirname(cues))}`);
  }
}

/** True when the film folder has what PERPLEX Render bundles with. */
export function kitInstalled(dir) {
  return ["esbuild", "react", "react-dom"].every((m) => fs.existsSync(path.join(dir, "node_modules", m, "package.json")));
}

/** What is still missing to render, as lines for the user; [] when ready. Downloads nothing. */
async function readiness() {
  const { findChrome, shellDownloadInfo } = await engine("chrome.mjs");
  const { hasFfmpeg, ffmpegHint } = await engine("ffmpeg.mjs");
  const missing = [];
  if (!findChrome()) {
    let size = "about 130 MB";
    try {
      const info = await shellDownloadInfo();
      if (info.bytes) size = `${Math.round(info.bytes / 1e6)} MB`;
    } catch {}
    missing.push(`no Chrome, Chromium or Edge on this machine. Ask the user, then: studio-film.mjs start --yes (downloads Google's Chrome for Testing headless shell, ${size}, into ~/.perplex-studio/chrome)`);
  }
  if (!hasFfmpeg()) missing.push(`FFmpeg is not installed; it encodes the films. Ask the user, then: studio-film.mjs start --yes (downloads a ready-made FFmpeg, about 50 to 120 MB, into ~/.perplex-studio/ffmpeg; on a Mac with Homebrew it runs brew install ffmpeg). Or: ${ffmpegHint()}`);
  return missing;
}

async function start(dir, yes) {
  const added = copyMissing(KIT, dir);
  for (const f of copyMissing(STAGES, path.join(dir, "public/3d"))) {
    // in the workspace the fonts sit next to the 3D pages
    if (f.endsWith(".html")) fs.writeFileSync(f, fs.readFileSync(f, "utf8").replaceAll("../film/public/fonts/", "../fonts/"));
  }
  // npm leaves .gitignore files out of packages, so it is written here
  const ignore = path.join(dir, ".gitignore");
  if (!fs.existsSync(ignore)) fs.writeFileSync(ignore, "node_modules/\nout/\npublic/**/soundtrack*.wav\n");
  console.log(`${added.length} files added to ${dir}`);
  if (!kitInstalled(dir)) {
    console.log("Installing React, esbuild and TypeScript (about 40 MB)...");
    const win = process.platform === "win32";
    const r = spawnSync(win ? "cmd.exe" : "npm", [...(win ? ["/d", "/c", "npm"] : []), "install", "--no-audit", "--no-fund"], { cwd: dir, stdio: "inherit" });
    if (r.status !== 0) throw new Error("npm install failed");
  }
  scores(dir);
  const { findChrome, downloadChrome } = await engine("chrome.mjs");
  const { hasFfmpeg, downloadFfmpeg } = await engine("ffmpeg.mjs");
  if (yes && !findChrome()) await downloadChrome();
  if (yes && !hasFfmpeg()) await downloadFfmpeg();
  const missing = await readiness();
  if (missing.length) throw new UsageError(`film kit copied, but it cannot render yet:\n  - ${missing.join("\n  - ")}`);
  console.log("PERPLEX Render is PERPLEX's own engine: no licence to buy. Fonts and samples keep their own licences.");
  console.log("PASS: film kit ready. Next: studio-film.mjs list");
}

/** The project's films. One renderer for the whole command. */
async function open(dir) {
  if (!kitInstalled(dir)) throw new UsageError(`no film kit in ${dir}. Run: studio-film.mjs start`);
  scores(dir);
  const { Renderer } = await engine("render.mjs");
  const r = new Renderer({ publicDir: path.join(dir, "public"), modules: path.join(dir, "node_modules") });
  const { requireChrome, NO_CHROME } = await engine("chrome.mjs");
  try {
    r.chrome = requireChrome();
  } catch {
    throw new UsageError(NO_CHROME);
  }
  const entries = ["src/index.ts"].filter((e) => fs.existsSync(path.join(dir, e)));
  const list = (entry) => r.list(path.join(dir, entry));
  const find = async (id) => {
    const seen = [];
    for (const e of entries) {
      const comps = await list(e);
      const composition = comps.find((c) => c.id === id);
      if (composition) return { composition, entry: path.join(dir, e) };
      seen.push(...comps.map((c) => c.id));
    }
    throw new UsageError(`no composition "${id}". Available: ${seen.join(", ")}`);
  };
  return { r, entries, list, find, close: () => r.close() };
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


function lightWarnings(dir) {
  const w = lintDir(path.join(dir, "src/films"));
  for (const l of w) console.log(`WARN light: ${l}`);
  if (w.length) console.log("WARN light: see film-kit.md \"Light\". Fix these, or tell the user why this film breaks the rule.");
}

async function check(s, dir, id, opts, out) {
  const { composition, entry } = await s.find(id);
  const frames = pickFrames(composition.durationInFrames, opts);
  const w = composition.width >= composition.height ? 380 : 220;
  const scale = w / composition.width;
  const { shots: raw } = await s.r.stills({ entry, comp: id, frames, scale: Math.max(scale, 0.1), format: "jpeg", quality: 82, workers: Math.min(4, frames.length) });
  const shots = raw.map((x) => ({ frame: x.frame, src: `data:image/jpeg;base64,${x.buffer.toString("base64")}` }));
  const h = Math.round(composition.height * scale);
  const cols = Math.min(shots.length, composition.width >= composition.height ? 5 : 8);
  const { shots: sheet } = await s.r.stills({ entry: path.join(dir, "src/studio/contact-sheet.tsx"), comp: "Sheet", frames: [0], props: { shots, cols, w, h }, workers: 1 });
  fs.writeFileSync(out, sheet[0].buffer);
  console.log(`PASS: ${shots.length} frames -> ${out}`);
  lightWarnings(dir);
}

/** The film checks on a rendered file. Prints every line; returns false when one failed. */
export function qa(file, opts = {}) {
  const res = judge(measure(file), file, opts);
  for (const r of res) console.log(`${r.status.padEnd(4)} ${r.name.padEnd(11)} ${r.detail}`);
  for (const l of LOOK) console.log(`LOOK ${l}`);
  const failed = res.filter((r) => r.status === "FAIL");
  const warned = res.filter((r) => r.status === "WARN");
  if (warned.length) console.log(`WARN: ${warned.map((r) => r.name).join(", ")}: change it, or tell the user why this film breaks the rule.`);
  if (failed.length) console.log(`FAIL: ${failed.map((r) => r.name).join(", ")} in ${path.basename(file)}. The film is written, but fix these and render again before showing anyone.`);
  return !failed.length;
}

async function render(s, dir, id, out, voice, concurrency, qaOpts = {}) {
  const { entry } = await s.find(id);
  const { defaultWorkers } = await engine("render.mjs");
  let shown = -1;
  await s.r.render({
    entry, comp: id, out, workers: concurrency || defaultWorkers(),
    onProgress: (done, total) => {
      const p = Math.floor((done / total) * 4) * 25;
      if (p !== shown) console.log(`render ${(shown = p)}%`);
    },
  });
  console.log(`PASS: ${out}`);
  if (!voice) {
    if (!qa(out, qaOpts)) process.exitCode = 1;
    return;
  }
  // the narrated mix replaces the sound; the picture is copied as is
  const script = fs.readdirSync(path.join(dir, "public"), { recursive: true }).map(String).filter((f) => path.basename(f) === "voiceover.json" && f.toLowerCase().split(/[\\/]/).some((p) => p.length > 2 && id.toLowerCase().startsWith(p)))[0];
  if (!script) throw new UsageError(`no voiceover.json in public/**/<name>/ where ${id} starts with <name>`);
  const folder = path.dirname(path.join(dir, "public", script));
  const mix = path.join(folder, "soundtrack-voice.wav");
  const brand = fs.existsSync(path.join(folder, "voice.json")) ? ["--brand", folder] : [];
  const v = spawnSync(process.execPath, [path.join(here, "studio-voice.mjs"), "make", path.join(folder, "voiceover.json"), "--music", path.join(folder, "soundtrack.wav"), "--out", mix, ...brand], { stdio: "inherit" });
  if (v.status !== 0) throw new Error("the voiceover did not pass its checks");
  const narrated = out.replace(/(\.\w+)$/, "-voice$1");
  const { requireFfmpeg } = await engine("ffmpeg.mjs");
  execFileSync(requireFfmpeg(), ["-v", "error", "-y", "-i", out, "-i", mix, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", narrated], { cwd: dir, stdio: "inherit" });
  console.log(`PASS: ${narrated}`);
  if (!qa(narrated, qaOpts)) process.exitCode = 1;
}

async function preview(s, dir, id, port) {
  const { entry } = await s.find(id);
  await s.close();
  const { startPreview } = await engine("preview.mjs");
  const p = await startPreview({ entry, comp: id, publicDir: path.join(dir, "public"), modules: path.join(dir, "node_modules"), port, watchDir: path.join(dir, "src") });
  console.log(`PASS: preview of ${id} at ${p.url}  (open it in a browser; edits reload it; Ctrl+C to stop)`);
  await new Promise(() => {}); // runs until stopped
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

/** Folder name of a film project. */
export const FILM_DIRS = ["film"];

/**
 * The film project folder. Works from the project root, from inside the folder or from any folder below it,
 * so running a command from the wrong folder never reads as "no composition". A new project gets film/.
 */
export function findFilmDir(cwd, starting = false) {
  for (let d = cwd; ; d = path.dirname(d)) {
    if (FILM_DIRS.includes(path.basename(d)) && fs.existsSync(path.join(d, "src"))) return d;
    const found = FILM_DIRS.find((n) => fs.existsSync(path.join(d, n, "src")));
    if (found) return path.join(d, found);
    if (starting || path.dirname(d) === d) return path.join(cwd, "film");
  }
}

export async function runCli(argv = process.argv.slice(2)) {
  if (argv.includes("--help") || argv.includes("-h")) {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("*/")[0].replace(/^#!.*\n\/\*\*\n?/, "").replace(/^ \* ?/gm, ""));
    return;
  }
  const opt = (name) => {
    const i = argv.indexOf(`--${name}`);
    if (i < 0) return undefined;
    const v = argv[i + 1];
    if (v == null || v.startsWith("--")) throw new UsageError(`--${name} needs a value`);
    return v;
  };
  let s;
  try {
    const dir = path.resolve(opt("dir") ?? findFilmDir(process.cwd(), argv[0] === "start"));
    const [cmd, id] = argv;
    if (cmd === "start") return await start(dir, argv.includes("--yes"));
    if (!["list", "preview", "check", "still", "render", "key", "qa"].includes(cmd)) throw new UsageError("commands: start, list, preview, check, still, render, qa, key");
    if (cmd !== "list" && (!id || id.startsWith("--"))) throw new UsageError(`${cmd} needs a ${cmd === "key" ? "film folder name" : cmd === "qa" ? "video file" : "composition id (see: list)"}`);
    if (cmd === "key") return key(dir, id);
    const textFile = opt("text") ?? opt("shots");
    const qaOpts = {
      maxLength: opt("max-length") ? Number(opt("max-length")) : undefined,
      cardMax: opt("card-max") ? Number(opt("card-max")) : 4,
      skip: (opt("skip") ?? "").split(",").filter(Boolean),
      text: textFile ? JSON.parse(fs.readFileSync(textFile, "utf8").replace(/^\uFEFF/, "")) : undefined,
    };
    if (cmd === "qa") {
      if (!fs.existsSync(id)) throw new UsageError(`no file ${id}`);
      if (!qa(id, qaOpts)) process.exitCode = 1;
      return;
    }
    s = await open(dir);
    const file = (name) => {
      const f = path.resolve(opt("out") ?? path.join(dir, "out", name));
      fs.mkdirSync(path.dirname(f), { recursive: true });
      return f;
    };
    if (cmd === "list") {
      for (const e of s.entries) {
        for (const c of await s.list(e)) console.log(`  ${c.id.padEnd(22)} ${c.width}x${c.height}  ${c.durationInFrames === 1 ? "still" : `${(c.durationInFrames / c.fps).toFixed(1)}s`}`);
      }
    } else if (cmd === "preview") await preview(s, dir, id, opt("port") ? Number(opt("port")) : 0);
    else if (cmd === "check") await check(s, dir, id, { frames: opt("frames"), every: opt("every") }, file(`${id}-check.png`));
    else if (cmd === "still") {
      const { composition, entry } = await s.find(id);
      const out = file(`${id}.png`);
      const { shots } = await s.r.stills({ entry, comp: id, frames: [pickFrames(composition.durationInFrames, { frames: opt("frame") ?? "0" })[0]], workers: 1 });
      fs.writeFileSync(out, shots[0].buffer);
      console.log(`PASS: ${out}`);
    } else await render(s, dir, id, file(`${id}.mp4`), argv.includes("--voice"), opt("concurrency") ? Number(opt("concurrency")) : null, qaOpts);
  } catch (e) {
    console.error(`FAIL: ${e.message}`);
    process.exitCode = e instanceof UsageError ? 2 : 1;
  } finally {
    await s?.close();
  }
}

const isMain = Boolean(process.argv[1]) && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
if (isMain) {
  await runCli();
  // Chrome pipes and timers can outlive the work by a moment; the exit code is already set
  setTimeout(() => process.exit(process.exitCode ?? 0), 100);
}
