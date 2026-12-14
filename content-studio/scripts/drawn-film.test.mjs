import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseArgs, frameTimes, start } from "../../.agents/skills/perplex-studio/scripts/drawn-film.mjs";
import { findChrome } from "../../.agents/skills/perplex-studio/scripts/engine/chrome.mjs";
import { hasFfmpeg, ffmpegPath } from "../../.agents/skills/perplex-studio/scripts/engine/ffmpeg.mjs";

const CLI = fileURLToPath(new URL("../../.agents/skills/perplex-studio/scripts/drawn-film.mjs", import.meta.url));
const run = (...a) => spawnSync(process.execPath, [CLI, ...a], { encoding: "utf8" });
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "drawn-test-"));

test("frame times sit mid-frame and cover exactly the range", () => {
  const t = frameTimes(1, 2, 30);
  assert.equal(t.length, 30);
  assert.ok(t[0] > 1 && t[29] < 2);
});
test("a mistyped or empty option is an error, not a silent default", () => {
  assert.throws(() => parseArgs(["--ouput", "x"], ["out"]), /unknown option/);
  assert.throws(() => parseArgs(["--out"], ["out"]), /needs a value/);
});
test("start never overwrites the user's page", () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, "film.html"), "mine");
  start(d);
  assert.equal(fs.readFileSync(path.join(d, "film.html"), "utf8"), "mine");
  assert.ok(fs.existsSync(path.join(d, "drawn-kit.js")));
  fs.rmSync(d, { recursive: true });
});
test("help exits 0; bad calls exit 2", () => {
  assert.equal(run("--help").status, 0);
  assert.equal(run("render", "missing.html", "--out", "x.mp4").status, 2);
  assert.equal(run("dance").status, 2);
});
test("the starter page renders with sound; a page that throws fails with its reason", { skip: !findChrome() || !hasFfmpeg() }, () => {
  const d = tmp();
  start(d);
  const wav = path.join(d, "a.wav"), out = path.join(d, "o-draft.mp4");
  assert.equal(spawnSync(ffmpegPath(), ["-loglevel", "error", "-f", "lavfi", "-i", "sine=d=0.2", wav]).status, 0);
  const ok = run("render", path.join(d, "film.html"), "--out", out, "--from", "1", "--to", "1.5", "--audio", wav, "--draft", "test");
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /15 frames, 0\.500 s, with sound/);
  fs.writeFileSync(path.join(d, "bad.html"), '<body><svg></svg><script src="drawn-kit.js"></script><script>Kit.film({ length: 1, files: { a: "none.jpg" }, frame: () => "" })</script></body>');
  const bad = run("render", path.join(d, "bad.html"), "--out", out, "--draft", "test");
  assert.equal(run("render", path.join(d, "film.html"), "--out", path.join(d, "final.mp4")).status, 3); // no film path: refused
  assert.equal(run("render", path.join(d, "film.html"), "--out", path.join(d, "final.mp4"), "--draft", "x").status, 2); // a draft must be named one
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /none\.jpg: 404/);
  fs.rmSync(d, { recursive: true });
});

test("render gate: a page outside a film path is refused; a film path with unapproved steps is refused", async () => {
  const { renderGate } = await import("../../.agents/skills/perplex-studio/scripts/drawn-film.mjs");
  const fsm = await import("node:fs"), osm = await import("node:os"), pm = await import("node:path");
  const root = fsm.mkdtempSync(pm.join(osm.tmpdir(), "gate-"));
  const loose = pm.join(root, "loose"); fsm.mkdirSync(loose); fsm.writeFileSync(pm.join(loose, "film.html"), "");
  assert.equal(renderGate(pm.join(loose, "film.html")).ok, false);
  const film = pm.join(root, "content-studio", "films", "x"); fsm.mkdirSync(pm.join(film, "build"), { recursive: true });
  fsm.writeFileSync(pm.join(film, "state.json"), JSON.stringify({ approvals: {} })); fsm.writeFileSync(pm.join(film, "build", "film.html"), "");
  const g = renderGate(pm.join(film, "build", "film.html"));
  assert.equal(g.ok, false); assert.match(g.why, /not approved/);
});
