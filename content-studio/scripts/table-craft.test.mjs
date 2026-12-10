// Unit & regression tests for ink-press, table-compose, text-mask, fetch-foley,
// gen-video spend lock + chain mode, visual-critic safe bake-poster, and film-qa world-switch.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { appendSpend, loadChain, parseArgs as parseGenVideoArgs } from "../../.agents/skills/perplex-studio/scripts/gen-video.mjs";
import { bakePosterFrame } from "../../.agents/skills/perplex-studio/scripts/visual-critic.mjs";
import { detectWorldSwitches, judge, measure } from "../../.agents/skills/perplex-studio/scripts/film-qa.mjs";
import { parseArgs as parseTextMaskArgs } from "../../.agents/skills/perplex-studio/scripts/text-mask.mjs";
import {
  buildCueSheet,
  detectOnsetsPcm,
  parseFreesoundSearch,
  parseFreesoundSoundPage,
  parsePixabayTrackPage,
} from "../../.agents/skills/perplex-studio/scripts/fetch-foley.mjs";
import { encodeStereoWav } from "../../.agents/skills/perplex-studio/scripts/studio-sfx.mjs";
import { probePython } from "../../.agents/skills/perplex-studio/scripts/detect-engines.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const scriptsDir = path.join(repoRoot, ".agents", "skills", "perplex-studio", "scripts");

const HAS_FFMPEG = spawnSync("ffmpeg", ["-version"]).status === 0 && spawnSync("ffprobe", ["-version"]).status === 0;
const PY = probePython();
const HAS_PY_PIL =
  PY.available &&
  spawnSync(PY.command, ["-c", "import numpy, PIL"], { encoding: "utf8", windowsHide: true }).status === 0;

const runNode = (script, args, opts = {}) =>
  spawnSync(process.execPath, [path.join(scriptsDir, script), ...args], {
    encoding: "utf8",
    windowsHide: true,
    ...opts,
  });

const sha256 = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");

test("new and hardened scripts answer --help (exit 0) with no side effects", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-help-"));
  try {
    for (const s of ["text-mask.mjs", "fetch-foley.mjs", "gen-video.mjs", "visual-critic.mjs", "studio-film.mjs", "film-qa.mjs"]) {
      const r = runNode(s, ["--help"], { cwd: dir });
      assert.equal(r.status, 0, `${s} --help exited ${r.status}: ${r.stderr}`);
      assert.ok(r.stdout.trim().length > 20, `${s} --help output was empty`);
    }
    if (HAS_PY_PIL) {
      for (const s of ["ink-press.mjs", "table-compose.mjs"]) {
        const r = runNode(s, ["--help"], { cwd: dir });
        assert.equal(r.status, 0, `${s} --help exited ${r.status}: ${r.stderr}`);
      }
    }
    assert.deepEqual(fs.readdirSync(dir), [], "--help must not create files in cwd");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("text-mask parseArgs validates flags and rejects bad options", () => {
  assert.throws(() => parseTextMaskArgs([]), /--in/);
  assert.throws(() => parseTextMaskArgs(["--in", "a.html"]), /--out/);
  assert.throws(() => parseTextMaskArgs(["--in", "a.html", "--out", "a.png", "--width", "-5"]), /positive/);
  assert.throws(() => parseTextMaskArgs(["--unknown"]), /unknown option/);
  const ok = parseTextMaskArgs(["--manifest", "masks.json", "--out-dir", "out", "--scale", "2"]);
  assert.equal(ok.manifest, "masks.json");
  assert.equal(ok.scale, 2);
});

test("ink-press presses a PNG mask into a plate region without touching far pixels", { skip: !HAS_PY_PIL && "Python + numpy + Pillow not installed" }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-ink-"));
  try {
    const plate = path.join(dir, "plate.png");
    const mask = path.join(dir, "mask.png");
    const out = path.join(dir, "out.png");
    const prep = spawnSync(PY.command, ["-B", "-c", `
import numpy as np
from PIL import Image, ImageDraw
rng = np.random.default_rng(1)
bg = np.clip(np.ones((240, 240, 3), np.float32) * np.array([196, 168, 128]) + rng.normal(0, 6, (240, 240, 3)), 0, 255).astype(np.uint8)
Image.fromarray(bg).save(r"${plate}")
m = Image.new("L", (100, 60), 255)
ImageDraw.Draw(m).rectangle([15, 15, 85, 45], fill=0)
m.save(r"${mask}")
`], { encoding: "utf8", windowsHide: true });
    assert.equal(prep.status, 0, prep.stderr);

    const r = runNode("ink-press.mjs", ["--in", plate, "--mask", mask, "--cx", "120", "--cy", "120", "--height", "60", "--color", "#221913", "--seed", "7", "--out", out]);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(fs.existsSync(out));

    const check = spawnSync(PY.command, ["-B", "-c", `
import numpy as np
from PIL import Image
a = np.asarray(Image.open(r"${plate}"), np.float32)
b = np.asarray(Image.open(r"${out}"), np.float32)
assert a.shape == b.shape
assert np.abs(a[105:135, 95:145] - b[105:135, 95:145]).mean() > 20
assert np.abs(a[0:30, 0:30] - b[0:30, 0:30]).mean() == 0
`], { encoding: "utf8", windowsHide: true });
    assert.equal(check.status, 0, check.stderr);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("table-compose builds final-frame-first end frames and composition grid preview", { skip: !HAS_PY_PIL && "Python + numpy + Pillow not installed" }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-table-"));
  try {
    const prep = spawnSync(PY.command, ["-B", "-c", `
import numpy as np
from PIL import Image, ImageDraw
rng = np.random.default_rng(2)
bg = np.clip(np.ones((400, 300, 3), np.float32) * np.array([185, 160, 125]) + rng.normal(0, 5, (400, 300, 3)), 0, 255).astype(np.uint8)
Image.fromarray(bg).save(r"${path.join(dir, "base.png")}")
ph = np.clip(np.ones((120, 120, 3), np.float32) * np.array([90, 110, 80]) + rng.normal(0, 8, (120, 120, 3)), 0, 255).astype(np.uint8)
Image.fromarray(ph).save(r"${path.join(dir, "photo.jpg")}")
m = Image.new("L", (100, 40), 255)
ImageDraw.Draw(m).rectangle([10, 10, 90, 30], fill=0)
m.save(r"${path.join(dir, "mask.png")}")
`], { encoding: "utf8", windowsHide: true });
    assert.equal(prep.status, 0, prep.stderr);

    const layout = path.join(dir, "layout.json");
    fs.writeFileSync(layout, JSON.stringify({
      base: "base.png",
      outDir: "out",
      light: { from: "top-left" },
      objects: [
        { id: "mark", type: "ink", mask: "mask.png", cx: 150, cy: 90, width: 90, color: "#221913" },
        { id: "print", type: "photo-print", photo: "photo.jpg", width: 110, height: 110, border: 8, bottom: 24, cx: 150, cy: 200, rotation: -3 },
        { id: "tag", type: "card", width: 120, height: 48, cropBox: [20, 20, 140, 80], cx: 150, cy: 310, rotation: 2, inks: [{ mask: "mask.png", width: 90, x: 15, y: 6, color: "#963422" }] },
      ],
      frames: [
        { name: "final", out: "end-2.png", remove: [] },
        { name: "earlier", out: "end-1.png", remove: ["tag"] },
      ],
    }));

    const grid = path.join(dir, "out", "grid.png");
    const r = runNode("table-compose.mjs", [layout, "--grid-preview", grid]);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(fs.existsSync(grid));
    assert.ok(fs.existsSync(path.join(dir, "out", "end-2.png")));
    assert.ok(fs.existsSync(path.join(dir, "out", "end-1.png")));
    assert.notEqual(sha256(path.join(dir, "out", "end-2.png")), sha256(path.join(dir, "out", "end-1.png")));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("gen-video appendSpend lock preserves all parallel writes and loadChain links first=prev last", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-lock-"));
  try {
    const spend = path.join(dir, "spend.json");
    const modUrl = "file:///" + path.join(scriptsDir, "gen-video.mjs").replace(/\\/g, "/");
    await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        new Promise((resolve, reject) => {
          const code = `import { appendSpend } from ${JSON.stringify(modUrl)}; await appendSpend(${JSON.stringify(spend)}, { id: ${i + 1}, usd: 0.25 });`;
          const c = spawn(process.execPath, ["--input-type=module", "-e", code], { stdio: "pipe", windowsHide: true });
          let err = "";
          c.stderr.on("data", (d) => (err += d));
          c.on("close", (st) => (st === 0 ? resolve() : reject(new Error(err))));
        })
      )
    );
    const data = JSON.parse(fs.readFileSync(spend, "utf8"));
    assert.equal(data.entries.length, 6);
    assert.equal(fs.existsSync(`${spend}.lock`), false);

    // Chain linking check
    const chain = path.join(dir, "chain.json");
    fs.writeFileSync(chain, JSON.stringify({
      frames: ["f0.png", "f1.png", "f2.png"],
      outDir: "takes",
      prefix: "s",
      limit: 5,
      shots: [{ prompt: "a" }, { prompt: "b" }],
    }));
    const shots = loadChain(parseGenVideoArgs(["--chain", chain]));
    assert.equal(shots.length, 2);
    assert.equal(shots[0].last, shots[1].first);
    assert.equal(path.basename(shots[0].out), "s1.mp4");
    assert.equal(path.basename(shots[1].out), "s2.mp4");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("visual-critic bake-poster defaults to separate file and guards non-blank frame 0", { skip: !HAS_FFMPEG && "FFmpeg not installed" }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-poster-"));
  try {
    const hookVid = path.join(dir, "hook.mp4");
    const gen = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc2=size=160x160:duration=2:rate=15", "-pix_fmt", "yuv420p", hookVid], { encoding: "utf8", windowsHide: true });
    assert.equal(gen.status, 0, gen.stderr);
    const hashBefore = sha256(hookVid);

    const p1 = path.join(dir, "poster.jpg");
    const res = bakePosterFrame({ videoPath: hookVid, timestampSec: 1.0, posterPath: p1 });
    assert.equal(res.overwroteFrame0, false);
    assert.ok(fs.existsSync(p1));
    assert.equal(sha256(hookVid), hashBefore, "default bake-poster must not overwrite video");

    assert.throws(
      () => bakePosterFrame({ videoPath: hookVid, timestampSec: 1.0, posterPath: path.join(dir, "p2.jpg"), overwriteFrame0: true }),
      /Refusing to overwrite frame 0/
    );
    assert.equal(sha256(hookVid), hashBefore);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("film-qa warns on photographic-to-flat-graphic world switches and outputs clean JSON", { skip: !HAS_FFMPEG && "FFmpeg not installed" }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-ws-"));
  try {
    // 2s textured photographic-like noise -> 2s flat solid graphic card
    const switchVid = path.join(dir, "switch.mp4");
    const g1 = spawnSync("ffmpeg", [
      "-y", "-loglevel", "error",
      "-f", "lavfi", "-i", "testsrc2=size=160x240:duration=2:rate=15,noise=alls=28:allf=t+u",
      "-f", "lavfi", "-i", "color=c=0xebd8c0:s=160x240:d=2:r=15",
      "-filter_complex", "[0:v][1:v]concat=n=2:v=1:a=0[v]",
      "-map", "[v]", "-pix_fmt", "yuv420p", switchVid,
    ], { encoding: "utf8", windowsHide: true });
    assert.equal(g1.status, 0, g1.stderr);

    const m = measure(switchVid);
    assert.ok(detectWorldSwitches(m.tex).length >= 1, "expected world-switch detection");
    const judged = judge(m, switchVid);
    assert.equal(judged.find((c) => c.name === "world-switch")?.status, "WARN");

    const cli = runNode("film-qa.mjs", [switchVid, "--json"]);
    assert.doesNotThrow(() => JSON.parse(cli.stdout), "film-qa --json must emit valid JSON only");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("fetch-foley verifies CC0, skips Pixabay Content ID, detects onsets, aligns cues, and enforces --yes", async () => {
  // 1. Freesound search & page parsing
  const sHtml = `<a href="/people/I.fekry/sounds/470710/">traditional stamp.wav</a>`;
  assert.equal(parseFreesoundSearch(sHtml)[0].id, "470710");

  const cc0Page = `<meta property="og:title" content="Stamp by I.fekry"><meta property="og:audio" content="https://cdn.freesound.org/previews/470/470710_99-hq.mp3"><a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>`;
  assert.equal(parseFreesoundSoundPage(cc0Page, "https://freesound.org/s/470710/").isCc0, true);

  const ccByPage = `<meta property="og:audio" content="https://cdn.freesound.org/previews/1/1_2-hq.mp3"><a href="https://creativecommons.org/licenses/by/4.0/">CC BY</a>`;
  assert.equal(parseFreesoundSoundPage(ccByPage).isCc0, false);

  // 2. Pixabay ld+json + Content ID filtering
  const pbClean = `<script type="application/ld+json">{"@type":"MusicRecording","name":"Warm Coffee","byArtist":{"name":"Artist"},"contentUrl":"https://cdn.pixabay.com/a.mp3"}</script>No Content ID`;
  const cleanInfo = parsePixabayTrackPage(pbClean);
  assert.equal(cleanInfo.contentIdRegistered, false);
  assert.equal(cleanInfo.contentUrl, "https://cdn.pixabay.com/a.mp3");

  const pbCid = `<script type="application/ld+json">{"@type":"MusicRecording","name":"Claimed","contentUrl":"https://cdn.pixabay.com/b.mp3"}</script><span>Content ID Registered</span>`;
  assert.equal(parsePixabayTrackPage(pbCid).contentIdRegistered, true);

  // 3. Onset detection + cue sheet alignment
  const rate = 44100;
  const pcm = new Float32Array(rate); // 1 second, sharp hit at 0.25 s
  for (let i = Math.round(0.25 * rate); i < Math.round(0.28 * rate); i++) {
    pcm[i] = Math.sin(i * 0.2) * 0.9;
  }
  const on = detectOnsetsPcm(pcm, rate, { fps: 30 });
  assert.ok(Math.abs(on.primarySec - 0.25) <= 0.03, `expected onset ~0.25s, got ${on.primarySec}s`);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-foley-"));
  let server;
  try {
    const wavPath = path.join(dir, "hit.wav");
    fs.writeFileSync(wavPath, encodeStereoWav(pcm, pcm, rate));
    if (HAS_FFMPEG) {
      const sheet = buildCueSheet({ fps: 30, durationSec: 5, hits: [{ frame: 30, file: "hit.wav", label: "stamp", volume: 0.8 }] }, dir);
      assert.equal(sheet.cues[0].targetSec, 1);
      assert.ok(sheet.cues[0].startSec < 0.82 && sheet.cues[0].startSec > 0.70, `expected startSec ~0.75, got ${sheet.cues[0].startSec}`);
    }

    // 4. --yes confirmation gate against local HTTP server
    server = http.createServer((req, res) => {
      const b = `http://127.0.0.1:${server.address().port}`;
      res.writeHead(200, { "content-type": "text/html" });
      res.end(`<script type="application/ld+json">{"@type":"MusicRecording","name":"Clean Track","contentUrl":"${b}/t.mp3"}</script>`);
    });
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const dlDir = path.join(dir, "dl");
    const noYes = await new Promise((resolve) => {
      const c = spawn(process.execPath, [path.join(scriptsDir, "fetch-foley.mjs"), "music", `http://127.0.0.1:${server.address().port}/page`, "--out-dir", dlDir], { windowsHide: true });
      let out = "";
      c.stdout.on("data", (d) => (out += d));
      c.on("close", (status) => resolve({ status, out }));
    });
    assert.equal(noYes.status, 2);
    assert.match(noYes.out, /Clean Track/);
    assert.equal(fs.existsSync(dlDir), false, "must not download without --yes");
  } finally {
    server?.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
