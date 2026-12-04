#!/usr/bin/env node
// Captures deterministic frames from the skill's Three.js studio template for the Halden pieces.
// The template freezes time with ?t=, so frame i of a turntable is just a URL.
//
//   npm i -g playwright-core      (or any project-local install)
//   CHROME_PATH="/path/to/chrome" node docs/gallery/capture-3d.mjs
//
// Writes remotion/public/showcase/halden/{play.mp4, specs.mp4, top.jpg, end.jpg, poster-dark.jpg, poster-light.jpg,
// turntable.mp4, macro.jpg}. Framing uses the template's zoom / px / py (camera, never a slid image);
// play=1 presses the pads on the film's 120 BPM grid, hi= lights the part each spec names.
// Needs FFmpeg on PATH and network access the first time (the template imports three@0.170 from esm.sh).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fs.realpathSync(fileURLToPath(import.meta.url)));
const root = path.resolve(here, "../..");
const template = path.join(root, ".agents/skills/perplex-studio/templates/threejs-studio/index.html");
const out = path.join(root, "remotion/public/showcase/halden");
const require = createRequire(import.meta.url);

let chromium;
try {
  ({ chromium } = require("playwright-core"));
} catch {
  console.error("playwright-core is not installed (npm i -g playwright-core, or install it next to this script).");
  process.exit(2);
}

const DARK = "accent=%23F2A93B&bg=%23101214&hud=0&bob=0";
const LIGHT = "accent=%23FF4F1A&bg=%23E7E3DA&hud=0&bob=0";
const HERO = `${DARK}&cam=hero&px=-1.35&zoom=0.85&spin=0.12&rot=-0.5`;
const FULL_TURN = (2 * Math.PI) / 0.35; // the raw turntable piece: 0.35 rad per unit of t

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "studio-3d-"));
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--ignore-gpu-blocklist", "--enable-gpu", "--allow-file-access-from-files"],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

async function shot(query, t, file) {
  await page.goto(`${pathToFileURL(template).href}?${query}&t=${t.toFixed(4)}`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60000 });
  await page.waitForTimeout(60);
  await page.screenshot({ path: file });
}
const ff = (args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: "inherit" });

/** Film time t (seconds) maps 1:1 to template time, so presses and spin stay on the score's grid. */
async function sequence(name, segments) {
  const dir = path.join(tmp, name);
  fs.mkdirSync(dir);
  let n = 0;
  for (const { query, t0, frames } of segments) {
    for (let i = 0; i < frames; i++) await shot(query, t0 + i / 30, path.join(dir, `f${String(n++).padStart(4, "0")}.png`));
  }
  ff(["-framerate", "30", "-i", path.join(dir, "f%04d.png"), "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", path.join(out, `${name}.mp4`)]);
  console.log(`sequence ${name}.mp4 (${n} frames)`);
}
async function still(name, query, t, size = [1920, 1080]) {
  await page.setViewportSize({ width: size[0], height: size[1] });
  const png = path.join(tmp, `${name}.png`);
  await shot(query, t, png);
  ff(["-i", png, "-q:v", "2", path.join(out, `${name}.jpg`)]);
  console.log(`still ${name}.jpg`);
  await page.setViewportSize({ width: 1920, height: 1080 });
}

// Film: frames 0-90 macro playing; 90-240 turntable, one highlighted part per spec beat.
await sequence("play", [{ query: `${DARK}&cam=macro&play=1&px=-1.6&zoom=1.2&spin=0.05&rot=-0.3`, t0: 0, frames: 90 }]);
await sequence("specs", [
  { query: HERO, t0: 3, frames: 15 },
  { query: `${HERO}&hi=pads`, t0: 3.5, frames: 34 },
  { query: `${HERO}&hi=knobs`, t0: 3.5 + 34 / 30, frames: 34 },
  { query: `${HERO}&hi=screen`, t0: 3.5 + 68 / 30, frames: 33 },
  { query: HERO, t0: 3.5 + 101 / 30, frames: 34 },
]);
await still("top", `${LIGHT}&cam=top&spin=0&rot=0&zoom=1.5&px=0.95`, 0);
await still("end", `${LIGHT}&cam=hero&px=-1.2&zoom=0.9&spin=0&rot=-0.35`, 0);
await still("poster-dark", `${DARK}&cam=hero&zoom=1.45&py=0.16&spin=0&rot=-0.3`, 0, [1080, 1350]);
await still("poster-light", `${LIGHT}&cam=top&spin=0&rot=0&zoom=2.1&py=0.5`, 0, [1080, 1350]);

// The raw turntable gallery piece (one full turn) and its poster frame.
const TT = path.join(tmp, "tt");
fs.mkdirSync(TT);
for (let i = 0; i < 150; i++) await shot(`${DARK}&cam=hero`, (FULL_TURN * i) / 150, path.join(TT, `f${String(i).padStart(4, "0")}.png`));
ff(["-framerate", "30", "-i", path.join(TT, "f%04d.png"), "-c:v", "libx264", "-crf", "22", "-preset", "slow", "-pix_fmt", "yuv420p", path.join(out, "turntable.mp4")]);
await still("macro", `${DARK}&cam=macro`, 0.5);

await browser.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`3D plates written to ${path.relative(root, out)}`);
