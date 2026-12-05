#!/usr/bin/env node
// Renders the 8 Linden Row film and carousel plates from docs/gallery/scenes/linden.html.
//   CHROME_PATH="/path/to/chrome" node docs/gallery/capture-linden.mjs        (film and plates)
//   node docs/gallery/capture-linden.mjs frames 0,90,200 <outDir>             (test frames)
//   node docs/gallery/capture-linden.mjs views all <outDir>                   (test plates)
// Needs playwright-core (PLAYWRIGHT_CORE may point at it), FFmpeg, a GPU, and network for three@0.170.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "../../remotion/public/showcase/linden");
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || "playwright-core");
const FRAMES = 34 * 18;
const VIEWS = {
  "cover.jpg": { name: "dusk", hour: 20.4, lid: 0, lamps: 1, target: [-0.6, 1.7, 0.4], width: 22.5 },
  "plan.jpg": { hour: 12.6, lid: 1, target: [-0.6, 0, -0.5], az: 0, el: 89.9, width: 20.5 },
};

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--allow-file-access-from-files"],
});
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on("pageerror", (e) => console.error("pageerror:", e.message));
page.on("console", (m) => m.type() === "error" && console.error("console:", m.text().slice(0, 400)));
await page.goto(pathToFileURL(path.join(here, "scenes/linden.html")).href);
await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60000 });
const jpg = (url) => Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
const frame = (f) => page.evaluate((n) => ({ url: window.renderFrame(n), h: window.hourAt(n) }), f);
const view = async (k) => jpg(await page.evaluate((v) => window.renderView(v), VIEWS[k]));

const [mode, list, dir] = process.argv.slice(2);
if (mode) {
  fs.mkdirSync(dir, { recursive: true });
  for (const k of mode === "frames" ? list.split(",").map(Number) : Object.keys(VIEWS)) {
    const t = Date.now();
    fs.writeFileSync(path.join(dir, mode === "frames" ? `f${String(k).padStart(3, "0")}.jpg` : k), mode === "frames" ? jpg((await frame(k)).url) : await view(k));
    console.log(k, `${Date.now() - t}ms`);
  }
} else {
  fs.mkdirSync(out, { recursive: true });
  const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", "30", "-c:v", "mjpeg", "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-c:v", "libx264", "-crf", "19", "-preset", "slow", "-g", "15", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", path.join(out, "day.mp4")], { stdio: ["pipe", "inherit", "inherit"] });
  const hours = [];
  for (let f = 0; f < FRAMES; f++) {
    const r = await frame(f);
    hours.push(Number(r.h.toFixed(3)));
    if (!ff.stdin.write(jpg(r.url))) await new Promise((ok) => ff.stdin.once("drain", ok));
    if (f % 60 === 0) console.log(`frame ${f}/${FRAMES}`);
  }
  ff.stdin.end();
  await new Promise((ok) => ff.on("close", ok));
  // The on-screen clock reads the same sun the render used.
  fs.writeFileSync(path.join(here, "../../remotion/src/showcase/linden-hours.json"), `${JSON.stringify(hours)}\n`);
  for (const k of Object.keys(VIEWS)) fs.writeFileSync(path.join(out, k), await view(k));
  console.log("done");
}
await browser.close();
