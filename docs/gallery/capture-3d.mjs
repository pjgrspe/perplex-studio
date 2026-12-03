#!/usr/bin/env node
// Captures deterministic frames from the skill's Three.js studio template for the Halden pieces.
// The template freezes time with ?t=, so frame i of a turntable is just a URL.
//
//   npm i -g playwright-core      (or any project-local install)
//   CHROME_PATH="/path/to/chrome" node docs/gallery/capture-3d.mjs
//
// Writes remotion/public/showcase/halden/{turntable.mp4, hero-dark.jpg, hero-light.jpg, top-light.jpg, macro.jpg, macro-light.jpg}.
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

const DARK = "accent=%23F2A93B&bg=%23101214&hud=0";
const LIGHT = "accent=%23FF4F1A&bg=%23E7E3DA&hud=0";
const FULL_TURN = (2 * Math.PI) / 0.35; // template rotates the product 0.35 rad per unit of t

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "studio-3d-"));
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--ignore-gpu-blocklist", "--enable-gpu"],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

async function shot(query, t, file) {
  await page.goto(`${pathToFileURL(template).href}?${query}&t=${t.toFixed(4)}`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => document.querySelector("canvas")?.width > 0);
  await page.waitForTimeout(120);
  await page.screenshot({ path: file });
}

const ff = (args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: "inherit" });

const FRAMES = 150;
for (let i = 0; i < FRAMES; i++) {
  await shot(`${DARK}&cam=hero`, (FULL_TURN * i) / FRAMES, path.join(tmp, `f${String(i).padStart(4, "0")}.png`));
  if (i % 30 === 0) console.log(`turntable ${i}/${FRAMES}`);
}
ff(["-framerate", "30", "-i", path.join(tmp, "f%04d.png"), "-c:v", "libx264", "-crf", "22", "-preset", "slow", "-pix_fmt", "yuv420p", path.join(out, "turntable.mp4")]);
ff(["-i", path.join(tmp, "f0000.png"), "-q:v", "3", path.join(out, "hero-dark.jpg")]);

for (const [name, query, t] of [
  ["macro", `${DARK}&cam=macro`, 0.5],
  ["top-light", `${LIGHT}&cam=top`, 0.9],
  ["hero-light", `${LIGHT}&cam=hero`, 1.4],
  ["macro-light", `${LIGHT}&cam=macro`, 0.2],
]) {
  const png = path.join(tmp, `${name}.png`);
  await shot(query, t, png);
  ff(["-i", png, "-q:v", "3", path.join(out, `${name}.jpg`)]);
  console.log(`still ${name}.jpg`);
}

await browser.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`3D plates written to ${path.relative(root, out)}`);
