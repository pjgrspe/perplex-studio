#!/usr/bin/env node
/**
 * PERPLEX Studio: measures a rendered film and fails on the faults a contact sheet hides.
 *
 *   film-qa.mjs <film.mp4> [--max-length 30] [--card-min 3] [--card-max 7] [--text cues.json] [--skip quiet-start,length] [--json]
 *
 * Checks (each prints PASS, WARN or FAIL with the time to look at):
 *   length       (warn) a 9:16 film runs 30 s at most (16:9: 90 s); --max-length to change it
 *   name         a length in the file name ("15s") matches the film
 *   opening      (warn) the picture moves within the first second
 *   blank        no empty dark frames in the middle of the film
 *   blur         no smeared, out-of-focus stretches (a blurry transition)
 *   hold         nothing stays frozen for more than 3 s before the end card
 *   end-card     the last shot stays up long enough to read: 3 s at least (--card-min), 7 s at most (--card-max);
 *                films under 8 s are skipped
 *   world-switch (warn) frames drop sharply from photographic texture into flat graphic cards
 *   quiet-start  (warn) the first second is audible
 *   dropout      the sound never drops out in the middle
 *   loud-end     the ending is not the loudest moment
 *   read-time    with --text (or --shots / <film>.cues.json / <film>.shots.json): every text shot is settled for at
 *                least 0.3 s per word + 1 s. Accepts { text, settled, out } or { words, settledSec } entries.
 * --skip names checks the brief rules out (a teaser that starts in silence: --skip quiet-start); they print as SKIP.
 * Exit 0 when nothing failed (or --help), 1 when something did, 2 for bad arguments.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ffmpegPath } from "./engine/ffmpeg.mjs";

const FPS = 10; // samples per second: enough to see a 0.2 s fault, cheap on a 60 s film
const W = 144; // analysis width; height follows the film's shape
const RATE = 8000;

const ffmpeg = (args, maxBuffer = 1 << 29) => spawnSync(ffmpegPath(), ["-v", "error", ...args], { maxBuffer, windowsHide: true });

/** Duration, size and whether there is sound, read from FFmpeg's own description of the file. */
export function probe(file) {
  const r = spawnSync(ffmpegPath(), ["-hide_banner", "-i", file], { encoding: "utf8", windowsHide: true });
  const text = r.stderr || "";
  const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(text);
  const v = /Video:.*?(\d{2,5})x(\d{2,5})/.exec(text);
  if (!d || !v) throw new Error(`cannot read ${file} as a video`);
  return { duration: +d[1] * 3600 + +d[2] * 60 + +d[3], width: +v[1], height: +v[2], audio: /Audio:/.test(text) };
}

/** Grey frames at FPS, as Uint8Arrays of w*h. */
function frames(file, w, h) {
  const r = ffmpeg(["-i", file, "-vf", `fps=${FPS},scale=${w}:${h},format=gray`, "-f", "rawvideo", "-"]);
  if (r.status !== 0) throw new Error(`could not decode the picture: ${String(r.stderr).trim()}`);
  const size = w * h;
  return Array.from({ length: Math.floor(r.stdout.length / size) }, (_, i) => r.stdout.subarray(i * size, (i + 1) * size));
}

/** Share of pixels that changed by more than 12 levels. */
const changed = (a, b) => {
  let c = 0;
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 12) c++;
  return c / a.length;
};

const meanDiff = (a, b) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return s / a.length;
};

/** Spread of brightness (0 for a flat frame), edge strength, flat-pixel share, and median 4x4 block texture. */
function texture(f, w, h) {
  let sum = 0;
  let sq = 0;
  let flat = 0;
  let pairs = 0;
  const hist = new Uint32Array(512);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = f[y * w + x];
      sum += p;
      sq += p * p;
      if (x + 1 < w) {
        if (Math.abs(p - f[y * w + x + 1]) <= 1) flat++;
        pairs++;
      }
      if (x + 1 < w && y + 1 < h) hist[Math.abs(p - f[y * w + x + 1]) + Math.abs(p - f[(y + 1) * w + x])]++;
    }
  const n = w * h;
  const mean = sum / n;
  const blockStds = [];
  for (let by = 0; by + 4 <= h; by += 4) {
    for (let bx = 0; bx + 4 <= w; bx += 4) {
      let bs = 0;
      let bsq = 0;
      for (let dy = 0; dy < 4; dy++) {
        const row = (by + dy) * w + bx;
        for (let dx = 0; dx < 4; dx++) {
          const p = f[row + dx];
          bs += p;
          bsq += p * p;
        }
      }
      const bm = bs / 16;
      blockStds.push(Math.sqrt(Math.max(0, bsq / 16 - bm * bm)));
    }
  }
  blockStds.sort((a, b) => a - b);
  const blockStd = blockStds.length ? blockStds[Math.floor(blockStds.length / 2)] : 0;
  // the strongest edges in the frame: flat artwork keeps a few hard ones, a smeared frame has none
  const top = (share) => {
    let k = 511;
    for (let seen = 0; k > 0 && seen < n * share; k--) seen += hist[k];
    return k;
  };
  // edge: the strongest edges of the picture; mark: is there anything drawn at all (a thin ring, an icon)
  return {
    mean,
    std: Math.sqrt(Math.max(0, sq / n - mean * mean)),
    edge: top(0.005),
    mark: top(0.001),
    flat: pairs ? flat / pairs : 0,
    blockStd,
  };
}

/** Loudness in dB of each 1 s window, stepping 0.25 s. */
function loudness(file) {
  const r = ffmpeg(["-i", file, "-vn", "-ac", "1", "-ar", String(RATE), "-f", "s16le", "-"]);
  if (r.status !== 0 || !r.stdout.length) return null;
  const s = new Int16Array(r.stdout.buffer, r.stdout.byteOffset, Math.floor(r.stdout.length / 2));
  const win = RATE;
  const hop = RATE / 4;
  const out = [];
  for (let at = 0; at + win <= s.length; at += hop) {
    let e = 0;
    for (let i = at; i < at + win; i++) e += (s[i] / 32768) ** 2;
    out.push({ t: at / RATE, db: 10 * Math.log10(e / win + 1e-12) });
  }
  return out;
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};
const fmt = (t) => `${t.toFixed(1)} s`;

/** Runs of true in a boolean list, as [startIndex, length]. */
function runs(list) {
  const out = [];
  let start = -1;
  list.forEach((on, i) => {
    if (on && start < 0) start = i;
    if (!on && start >= 0) out.push([start, i - start]), (start = -1);
  });
  if (start >= 0) out.push([start, list.length - start]);
  return out;
}

export function measure(file) {
  const info = probe(file);
  const h = Math.max(2, Math.round((W * info.height) / info.width / 2) * 2);
  const fr = frames(file, W, h);
  const tex = fr.map((f) => texture(f, W, h));
  const diff = fr.map((f, i) => (i ? meanDiff(f, fr[i - 1]) : 0));
  // how long each frame's picture stays put: frames until it differs from it by more than HOLD
  const HOLD = 2.5;
  const endHold = (() => {
    const last = fr[fr.length - 1];
    let i = fr.length - 1;
    while (i > 0 && meanDiff(fr[i - 1], last) < HOLD) i--;
    return { from: i / FPS, length: (fr.length - i) / FPS };
  })();
  const holds = [];
  for (let i = 0; i < fr.length; ) {
    let j = i + 1;
    while (j < fr.length && meanDiff(fr[j], fr[i]) < HOLD) j++;
    holds.push({ from: i / FPS, length: (j - i) / FPS });
    i = j;
  }
  return { info, tex, diff, endHold, holds, opening: fr.length > FPS ? Math.max(changed(fr[0], fr[FPS / 2]), changed(fr[0], fr[FPS])) : 0, sound: info.audio ? loudness(file) : null };
}

/** Read time: each text shot must stay settled for 0.3 s per word + 1 s. Returns the shots that are too short. */
export function readTime(cues, fps = 30) {
  const list = Array.isArray(cues) ? cues : Array.isArray(cues?.shots) ? cues.shots : [];
  const rate = Number(cues?.fps) > 0 ? Number(cues.fps) : fps;
  return list.map((c, i) => {
    const words = Number.isFinite(Number(c.words))
      ? Number(c.words)
      : String(c.text ?? "").trim().split(/\s+/).filter(Boolean).length;
    if (words <= 0) return { ok: true };
    const need = Math.round((words * 0.3 + 1) * 100) / 100;
    const settledVal = c.settledSec != null
      ? Number(c.settledSec)
      : c.settledFrames != null
        ? Number(c.settledFrames) / rate
        : c.out != null && c.settled != null
          ? Number(c.out) - Number(c.settled)
          : c.endSec != null && c.startSec != null
            ? Number(c.endSec) - Number(c.startSec) - Number(c.settleSec ?? 0)
            : NaN;
    const have = Math.round(settledVal * 100) / 100;
    const at = Number(c.settled ?? c.startSec ?? 0);
    return { text: String(c.text ?? c.id ?? `shot ${i + 1}`), words, need, have, at, ok: Number.isFinite(have) && have + 0.01 >= need };
  }).filter((r) => !r.ok);
}

/** Detect transitions from photographic texture into flat graphic cards (sharp rise in flat share + drop in block texture). */
export function detectWorldSwitches(tex) {
  const isBlank = (t) => t.std < 6 && t.mean < 40 && t.mark < 15;
  const isPhoto = (t) => !isBlank(t) && t.flat < 0.42 && t.blockStd >= 4.2;
  const isGraphic = (t) => !isBlank(t) && t.flat >= 0.52 && t.blockStd <= 3.8;
  const photoRuns = runs(tex.map(isPhoto)).filter(([, len]) => len >= 5);
  const graphicRuns = runs(tex.map(isGraphic)).filter(([, len]) => len >= 5);
  if (!photoRuns.length || !graphicRuns.length) return [];

  const switches = [];
  for (const [gStart, gLen] of graphicRuns) {
    const prev = photoRuns.filter(([pStart, pLen]) => pStart + pLen <= gStart + 2 && gStart - (pStart + pLen) <= FPS * 1.2).pop();
    if (!prev) continue;
    const [pStart, pLen] = prev;
    const pSlice = tex.slice(pStart, pStart + pLen);
    const gSlice = tex.slice(gStart, gStart + gLen);
    const pFlat = median(pSlice.map((t) => t.flat));
    const gFlat = median(gSlice.map((t) => t.flat));
    const pTex = median(pSlice.map((t) => t.blockStd));
    const gTex = median(gSlice.map((t) => t.blockStd));
    if (gFlat - pFlat >= 0.18 && gTex <= pTex * 0.65) {
      switches.push({ at: gStart / FPS, len: gLen / FPS, pFlat, gFlat, pTex, gTex });
    }
  }
  return switches;
}

export function judge(m, file, { maxLength, cardMin = 3, cardMax = 7, skip = [], text } = {}) {
  const { info, tex, endHold, holds, sound } = m;
  const res = [];
  // WARN checks are taste calls a brief can overrule (a teaser that opens in silence); FAIL checks are faults
  const SOFT = ["length", "opening", "quiet-start", "world-switch"];
  const add = (name, ok, detail) => res.push({ name, status: skip.includes(name) ? "SKIP" : ok ? "PASS" : SOFT.includes(name) ? "WARN" : "FAIL", detail });
  const dur = info.duration;
  const n = tex.length;

  const limit = maxLength ?? (info.height > info.width ? 30 : 90);
  add("length", dur <= limit + 0.25, `${fmt(dur)} (limit ${limit} s${info.height > info.width ? " for a 9:16 film" : ""})`);

  const named = /(?:^|[^\d])(\d{1,3})s(?:[^a-z]|$)/i.exec(path.basename(file));
  add("name", !named || Math.abs(+named[1] - dur) <= 1.5, named ? `the name says ${named[1]}s, the film is ${fmt(dur)}` : "no length in the name");

  const moved = Math.round(m.opening * 100);
  const still = holds[0]?.length > 1 ? ` (the first ${fmt(holds[0].length)} hold still)` : "";
  add("opening", m.opening >= 0.02, m.opening >= 0.02 ? `${moved}% of the picture changes in the first second` : `${moved}% of the picture changes in the first second${still}: people decide to stay in that second, so open on movement`);

  // blank: an empty dark frame in the middle of the film (a colour wipe or a lone icon on a flat ground is design, not blank)
  const inner = (i) => i / FPS > 0.15 && i / FPS < dur - 0.5;
  const blank = runs(tex.map((t, i) => inner(i) && t.std < 6 && t.mean < 40 && t.mark < 15)).filter(([, len]) => len >= 2);
  add("blank", !blank.length, blank.length ? `empty dark frames at ${blank.map(([s, l]) => `${fmt(s / FPS)} (${fmt(l / FPS)})`).join(", ")}: it reads as the video freezing` : "none");

  // blur: the strongest edges far softer than the film's own, for 0.5 s or more (a quick blur wipe is fine)
  const norm = median(tex.map((t) => t.edge));
  const soft = runs(tex.map((t, i) => inner(i) && t.std >= 15 && t.edge < norm * 0.3)).filter(([, len]) => len >= 5);
  add("blur", !soft.length, soft.length ? `smeared frames at ${soft.map(([s, l]) => `${fmt(s / FPS)} (${fmt(l / FPS)})`).join(", ")}: cut cleanly or move a sharp picture` : "none");

  // a hold from the very first frame is the opening's business (warned above), not a mid-film freeze
  const frozen = holds.filter((x) => x.length > 3 && x.from > 0.15 && x.from + x.length < endHold.from + 0.05);
  add("hold", !frozen.length, frozen.length ? `frozen ${frozen.map((x) => `${fmt(x.length)} from ${fmt(x.from)}`).join(", ")}` : "nothing frozen over 3 s");

  // a clip under 8 s is often one shot; there is no separate end card to time
  add("end-card", dur < 8 || (endHold.length >= cardMin - 0.1 && endHold.length <= cardMax + 0.25), `the last shot holds ${fmt(endHold.length)} from ${fmt(endHold.from)} (${cardMin} to ${cardMax} s, so people can read it)`);

  // world-switch: warn when frames drop sharply from photographic texture into flat graphic cards
  const switches = detectWorldSwitches(tex);
  add(
    "world-switch",
    switches.length === 0,
    switches.length
      ? `photographic to flat graphic at ${switches.map((s) => `${fmt(s.at)} (flat ${Math.round(s.pFlat * 100)}%->${Math.round(s.gFlat * 100)}%, texture ${s.pTex.toFixed(1)}->${s.gTex.toFixed(1)})`).join(", ")}: stay in one visual world`
      : "consistent visual world"
  );

  if (!sound || !sound.length) {
    for (const name of ["quiet-start", "dropout", "loud-end"]) add(name, true, "no sound track");
  } else {
    const loudest = Math.max(...sound.map((s) => s.db));
    const mid = median(sound.map((s) => s.db));
    const first = sound[0].db;
    add("quiet-start", first >= loudest - 15, `first second ${first.toFixed(1)} dB, loudest ${loudest.toFixed(1)} dB`);
    const dips = sound.filter((s) => s.t >= 2 && s.t + 1 <= dur - 2 && s.db < mid - 15);
    add("dropout", !dips.length, dips.length ? `the sound drops to ${Math.min(...dips.map((d) => d.db)).toFixed(1)} dB at ${fmt(dips[0].t)} (the film sits at ${mid.toFixed(1)} dB)` : "steady");
    const two = (t0) => {
      const w = sound.filter((s) => s.t >= t0 && s.t + 1 <= t0 + 2);
      return w.length ? Math.max(...w.map((s) => s.db)) : -Infinity;
    };
    const end = two(Math.max(0, dur - 2));
    const before = Math.max(...sound.filter((s) => s.t + 1 <= dur - 2).map((s) => s.db), -Infinity);
    add("loud-end", !(end > before + 1), `last 2 s ${end.toFixed(1)} dB, loudest before ${before.toFixed(1)} dB`);
  }
  if (!text) res.push({ name: "read-time", status: "SKIP", detail: "no --text cues: any film with words on screen needs them (0.3 s per word + 1 s settled)" });
  else {
    const short = readTime(text);
    const count = Array.isArray(text) ? text.length : (text?.shots?.length ?? 0);
    add("read-time", !short.length, short.length ? short.map((s) => `"${s.text.slice(0, 40)}${s.text.length > 40 ? "…" : ""}" at ${fmt(s.at)}: ${s.words} words need ${s.need} s settled, has ${s.have} s`).join("; ") + ": cut words or hold longer (make the film longer, never the holds shorter)" : `${count} text shot${count === 1 ? "" : "s"} readable`);
  }
  return res;
}

/** Things no measurement can see; printed every time so they get looked at. */
export const LOOK = [
  "watermarks or another company's logo in any footage (crop it or drop the clip)",
  "every line of text readable on a phone: subtitles over a busy picture need a dark band; small print 30 px or more at 1080 wide",
  "could one frame from each scene belong to any other brand's AI-made Reel? Then change its material or source",
  "do neighbouring scenes share the same framing and ground with only the picture swapped? Then change shot size, angle or subject",
  "is any photo shown bigger than its source pixels (soft, blotchy or banded at full size)? Use a larger original or show it smaller",
  "does the film stay in one world? A cut from live action or a photo to code-drawn cards fails (words-in-world.md)",
  "across the generated shots: the same hand, wrist, sleeve, objects and light? A watch in one shot and none in the next reads as a cheap edit",
  "name the cheapest-looking frame and say why it is still worth full price (ideation-craft.md §7); if you can't, fix it",
];

export function runCli(argv = process.argv.slice(2)) {
  if (argv.includes("--help") || argv.includes("-h")) {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("*/")[0].replace(/^#!.*\n\/\*\*\n?/, "").replace(/^ \* ?/gm, ""));
    return (process.exitCode = 0);
  }
  const opt = (name) => {
    const i = argv.indexOf(`--${name}`);
    return i < 0 ? undefined : argv[i + 1];
  };
  const file = argv.find((a, i) => !a.startsWith("--") && !(i > 0 && argv[i - 1].startsWith("--") && argv[i - 1] !== "--json"));
  if (!file || !fs.existsSync(file)) {
    console.error("usage: film-qa.mjs <film.mp4> [--max-length 30] [--card-max 4] [--text cues.json] [--skip name,name] [--json]");
    return (process.exitCode = 2);
  }
  try {
    const sidecarPath = opt("text") ?? opt("shots") ?? [file.replace(/\.[^.]+$/, ".cues.json"), file.replace(/\.[^.]+$/, ".shots.json")].find((p) => fs.existsSync(p));
    const text = sidecarPath ? JSON.parse(fs.readFileSync(sidecarPath, "utf8").replace(/^\uFEFF/, "")) : undefined;
    const res = judge(measure(file), file, {
      maxLength: opt("max-length") ? Number(opt("max-length")) : undefined,
      cardMin: opt("card-min") ? Number(opt("card-min")) : 3,
      cardMax: opt("card-max") ? Number(opt("card-max")) : 7,
      skip: (opt("skip") ?? "").split(",").filter(Boolean),
      text,
    });
    const failed = res.filter((r) => r.status === "FAIL");
    const warned = res.filter((r) => r.status === "WARN");
    if (argv.includes("--json")) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      for (const r of res) console.log(`${r.status.padEnd(4)} ${r.name.padEnd(11)} ${r.detail}`);
      for (const l of LOOK) console.log(`LOOK ${l}`);
      if (warned.length) console.log(`WARN: ${warned.map((r) => r.name).join(", ")}: change it, or say in your reply why this film should break the rule.`);
      if (failed.length) console.log(`FAIL: ${failed.length} check${failed.length > 1 ? "s" : ""} failed in ${path.basename(file)}. Fix the film and render again.`);
      else console.log(`PASS: ${path.basename(file)}`);
    }
    return (process.exitCode = failed.length ? 1 : 0);
  } catch (e) {
    console.error(`FAIL: ${e.message}`);
    return (process.exitCode = 1);
  }
}

const isMain = Boolean(process.argv[1]) && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
if (isMain) runCli();
