#!/usr/bin/env node
/**
 * Drawn films: an HTML page whose picture is one function of time (window.draw(seconds)), photographed frame by frame
 * with PERPLEX Render's own browser and encoded with correct colours. See references/drawn-film.md.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Tab } from "./engine/browser.mjs";
import { startServer } from "./engine/server.mjs";
import { ffmpegPath, requireFfmpeg } from "./engine/ffmpeg.mjs";
import { gate, loadNames, nameErrors, openRejections, premiseDue } from "./film-path.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HELP = `PERPLEX Studio: drawn films (a film that is one function of time)

  drawn-film.mjs start <folder>                       copy the kit and a starter page (never overwrites)
  drawn-film.mjs sheet <page.html> --at 1,2.5,4 [--out sheet.jpg] [--cols 4] [--size 1920x1080]
                                                      photograph those seconds onto one contact sheet
  drawn-film.mjs render <page.html> --out film.mp4 [--audio mix.wav] [--fps 30] [--from 0] [--to <length>] [--workers 4] [--size 1920x1080]
                                                      render the film (H.264, bt709); --audio is measured to -14 LUFS
                                                      only when the film's plan is approved: the page sits in a film-path folder
                                                      (film-path.mjs new) whose brief, story, board, sound and assets the client approved
  drawn-film.mjs render <page.html> --out x-draft.mp4 --draft "<what it is for>"
                                                      a test or animatic render before approval; the file name must say "draft"

The page loads drawn-kit.js and calls Kit.film({ length, fonts, files, setup, frame }).
For tall versions pass --size 1080x1350 or 1080x1920; the page reads innerWidth and innerHeight and lays itself out.
Open page.html?play in a browser (through any local server) to watch it, or ?t=12.5 for one moment.
Exit codes: 0 ok · 1 the page or the encode failed · 2 bad arguments or missing files · 3 the plan is not approved yet.`;

/** Flags and positionals. Unknown flags are an error, so a typo never renders the wrong thing. */
export function parseArgs(argv, known) {
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { pos.push(a); continue; }
    const k = a.slice(2);
    if (!known.includes(k)) throw new Error(`unknown option ${a}`);
    if (argv[i + 1] === undefined || argv[i + 1].startsWith("--")) throw new Error(`${a} needs a value`);
    opt[k] = argv[++i];
  }
  return { pos, opt };
}
/** Words in the page that write the brand's name wrongly (see names.json). Comments and scripts' own paths are not words. */
export function pageNames(page) {
  let dir = path.dirname(path.resolve(page));
  for (let i = 0; i < 8 && !fs.existsSync(path.join(dir, "content-studio", "brand", "names.json")); i++) dir = path.dirname(dir);
  const src = fs.readFileSync(page, "utf8").replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|(^|[\s;{}])\/\/[^\n]*/g, "$1");
  const said = [...src.matchAll(/"([^"\n]*)"|'([^'\n]*)'|>([^<>{}\n]+)</g)].map((m) => m[1] ?? m[2] ?? m[3]);
  return nameErrors(said.join(" "), loadNames(dir)); // joined, because one sentence is often split across strings
}
const filmRoot = (page) => { let d = path.dirname(path.resolve(page)); for (let i = 0; i < 4; i++, d = path.dirname(d)) if (fs.existsSync(path.join(d, "state.json"))) return d; return null; };
/** May this page be rendered as a finished film? Only inside a film-path folder whose plan the client approved. */
export function renderGate(page) {
  let dir = path.dirname(path.resolve(page));
  for (let i = 0; i < 4 && !fs.existsSync(path.join(dir, "state.json")); i++) dir = path.dirname(dir);
  if (!fs.existsSync(path.join(dir, "state.json")))
    return { ok: false, why: "this page is not part of a film path. Start one first (film-path.mjs new <slug>): brief, story, board, sound and assets, each critiqued by the studio team and approved by the client, then render. For a test or an animatic, add --draft \"<what it is for>\" and put \"draft\" in the file name." };
  const g = gate(dir, "edit");
  if (!g.open) return { ok: false, why: `the plan for ${path.basename(dir)} is not approved yet: ${g.blocked.map((b) => `${b.step} is ${b.state}`).join(", ")}. Run film-path.mjs status ${path.basename(dir)}, finish and approve those steps, then render. For a test or an animatic, use --draft.` };
  return { ok: true, dir };
}
const num = (v, name) => { const n = Number(v); if (!Number.isFinite(n) || n < 0) throw new Error(`--${name} must be a number, got "${v}"`); return n; };

/** "1080x1350" -> [1080, 1350]. Even numbers only: H.264 needs them. */
export function parseSize(v = "1920x1080") {
  const m = /^(\d{2,4})x(\d{2,4})$/.exec(v);
  if (!m || m[1] % 2 || m[2] % 2) throw new Error(`--size must look like 1080x1350 (even numbers), got "${v}"`);
  return [Number(m[1]), Number(m[2])];
}

/** Middle of each frame, so a cut placed on a frame edge never shows the shot before it. */
export function frameTimes(from, to, fps) {
  const a = Math.round(from * fps), b = Math.round(to * fps), T = [];
  for (let i = a; i < b; i++) T.push((i + 0.5) / fps);
  return T;
}

export function start(dir) {
  const src = path.join(HERE, "..", "templates", "drawn");
  fs.mkdirSync(dir, { recursive: true });
  return fs.readdirSync(src).map((f) => {
    const to = path.join(dir, f);
    if (fs.existsSync(to)) return `kept    ${to}`;
    fs.copyFileSync(path.join(src, f), to);
    return `wrote   ${to}`;
  });
}

async function shootAll(page, pick, workers, outDir, [W, H]) {
  const root = path.dirname(page);
  const server = await startServer({ publicDir: root });
  const url = `${server.base}/${encodeURIComponent(path.basename(page))}`;
  const tabs = [];
  try {
    const first = await Tab.open(W, H);
    tabs.push(first);
    await first.load(url);
    const times = pick(await first.eval("window.LENGTH"));
    const n = Math.min(workers, Math.max(1, Math.ceil(times.length / 30)));
    const rest = await Promise.all(Array.from({ length: n - 1 }, () => Tab.open(W, H)));
    tabs.push(...rest);
    await Promise.all(rest.map((t) => t.load(url)));
    let next = 0, done = 0;
    await Promise.all(tabs.map(async (tab) => {
      while (next < times.length) {
        const i = next++;
        await tab.draw(times[i]);
        fs.writeFileSync(path.join(outDir, `f${String(i).padStart(5, "0")}.jpg`), await tab.shoot({ format: "jpeg", quality: 96 }));
        if (++done % 150 === 0) console.log(`  ${done}/${times.length} frames`);
      }
    }));
    return times;
  } finally {
    await Promise.all(tabs.map((t) => t.close()));
    await server.close();
  }
}
function ffmpeg(args) {
  const r = spawnSync(ffmpegPath(), ["-hide_banner", "-loglevel", "error", "-y", ...args], { encoding: "utf8", windowsHide: true });
  if (r.status !== 0) throw new Error(`ffmpeg: ${(r.stderr || r.error?.message || "failed").trim().slice(0, 800)}`);
}
// screenshots are full-range bt601 JPEGs; video players expect tv-range bt709. Skipping this turns brand colours harsh.
const colour = ([W, H]) => `scale=${W}:${H}:in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv,setsar=1`; // tag every frame bt709, or players guess and the black turns faintly green

async function main(argv) {
  const [cmd, ...rest] = argv;
  if (!cmd || cmd === "--help" || cmd === "-h" || rest.includes("--help")) { console.log(HELP); return 0; }
  let o, size;
  try {
    if (cmd === "start") { o = parseArgs(rest, []); if (!o.pos[0]) throw new Error("start needs a folder"); start(path.resolve(o.pos[0])).forEach((l) => console.log(l)); return 0; }
    if (cmd === "sheet") o = parseArgs(rest, ["at", "out", "cols", "size"]);
    else if (cmd === "render") o = parseArgs(rest, ["out", "audio", "fps", "from", "to", "workers", "size", "draft"]);
    else throw new Error(`unknown command "${cmd}"`);
    if (!o.pos[0] || !fs.existsSync(o.pos[0])) throw new Error(`page not found: ${o.pos[0] ?? "(none given)"}`);
    if (cmd === "sheet" && !o.opt.at) throw new Error("sheet needs --at 1,2.5,4");
    if (cmd === "render" && !o.opt.out) throw new Error("render needs --out film.mp4");
    if (cmd === "render" && o.opt.draft !== undefined && !/draft/i.test(path.basename(o.opt.out))) throw new Error(`a --draft render must say "draft" in its file name, got ${path.basename(o.opt.out)}`);
    if (o.opt.audio && !fs.existsSync(o.opt.audio)) throw new Error(`audio not found: ${o.opt.audio}`);
    for (const k of ["fps", "from", "to", "workers", "cols"]) if (o.opt[k] !== undefined) o.opt[k] = num(o.opt[k], k);
    size = parseSize(o.opt.size);
    if (o.opt.at) o.opt.at = o.opt.at.split(",").map((x) => num(x.trim() || NaN, "at"));
  } catch (e) { console.error(e.message); return 2; }
  if (cmd === "render") {
    const film = filmRoot(o.pos[0]);
    if (film && premiseDue(film)) { console.error(`not rendered: ${openRejections(film).length} versions were turned down in a row (${openRejections(film).map((r) => `"${r.quote}"`).join(", ")}). Write down what they all assumed and test it first: film-path.mjs premise ${path.basename(film)}`); return 3; }
    const bad = pageNames(o.pos[0]);
    if (bad.length) { console.error(`not rendered: the brand's name is written wrongly:\n${bad.map((e) => `  "${e.near}": write ${e.write}`).join("\n")}`); return 1; }
    if (o.opt.draft !== undefined) console.log(`DRAFT render, not for posting: ${o.opt.draft}`);
    else { const g = renderGate(o.pos[0]); if (!g.ok) { console.error(`not rendered: ${g.why}`); return 3; } }
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-drawn-"));
  try {
    requireFfmpeg();
    const page = path.resolve(o.pos[0]), frames = path.join(tmp, "f%05d.jpg");
    if (cmd === "sheet") {
      const at = o.opt.at, cols = o.opt.cols ?? Math.min(4, at.length), out = path.resolve(o.opt.out ?? path.join(path.dirname(page), "sheet.jpg"));
      await shootAll(page, () => at, 1, tmp, size);
      ffmpeg(["-framerate", "1", "-i", frames, "-vf", `scale=${size[0] > size[1] ? 560 : 320}:-2,tile=${cols}x${Math.ceil(at.length / cols)}`, "-frames:v", "1", "-q:v", "3", out]);
      console.log(`wrote ${out}`);
      return 0;
    }
    const fps = o.opt.fps ?? 30, out = path.resolve(o.opt.out);
    const times = await shootAll(page, (len) => frameTimes(o.opt.from ?? 0, o.opt.to ?? len, fps), o.opt.workers ?? Math.max(1, Math.min(4, Math.floor(os.cpus().length / 4))), tmp, size);
    if (!times.length) throw new Error("no frames to render: check --from and --to");
    const secs = (times.length / fps).toFixed(3);
    ffmpeg(["-framerate", String(fps), "-i", frames, ...(o.opt.audio ? ["-i", path.resolve(o.opt.audio)] : []), "-filter_complex",
      `[0]${colour(size)}[v]` + (o.opt.audio ? `;[1]aresample=48000,loudnorm=I=-14:TP=-1.2:LRA=11,aresample=48000,apad,atrim=0:${secs}[a]` : ""), "-map", "[v]", ...(o.opt.audio ? ["-map", "[a]", "-c:a", "aac", "-b:a", "256k"] : []),
      "-c:v", "libx264", "-crf", "16", "-g", String(Math.round(fps / 2)), "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-movflags", "+faststart", out]);
    console.log(`wrote ${out} (${times.length} frames, ${secs} s${o.opt.audio ? ", with sound" : ", silent"})`);
    return 0;
  } catch (e) { console.error(e.message); return 1; } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) process.exitCode = await main(process.argv.slice(2));
