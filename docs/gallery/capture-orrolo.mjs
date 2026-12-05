#!/usr/bin/env node
// Renders the Orrolo lamp plates for docs/gallery/orrolo from docs/gallery/scenes/orrolo.html.
//   CHROME_PATH="/path/to/chrome" node docs/gallery/capture-orrolo.mjs [filter]
// Needs playwright-core (PLAYWRIGHT_CORE may point at it) and a GPU. About 2 to 4 seconds a plate.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "orrolo/plates");
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || "playwright-core");

export const FRAMES = 32;
const COLORS = { persimmon: [0.95, 0.2, 0.03], bottle: [0.03, 0.2, 0.135], chalk: [1, 0.92, 0.76] };
const ROOM = { eye: [0, 1.35, 5.4], target: [0, 1.06, 0], exposure: 1.15, spp: 1100, type: "image/webp", q: 0.82 };
const VIEWS = {
  wide: { w: 1760, h: 990, shift: [-0.36, 0.02], fov: 0.56 },
  tall: { w: 820, h: 1640, shift: [0, 0.075], fov: 1.12 },
};
const jobs = [];
for (const color of Object.keys(COLORS)) {
  for (const view of Object.keys(VIEWS)) for (let i = 0; i < FRAMES; i++) jobs.push({ name: `${color}-${view}-${String(i).padStart(2, "0")}`, ...ROOM, ...VIEWS[view], lift: i / (FRAMES - 1), enamel: COLORS[color] });
}
// details: the glow at rest, the rim from above, and the lamp at reading height
for (const [k, v] of Object.entries({
  "detail-rest": { lift: 0, eye: [0.5, 1.5, 3.1], target: [0.02, 0.78, 0], fov: 0.62 },
  "detail-half": { lift: 0.46, eye: [0.5, 1.5, 3.1], target: [0.02, 0.78, 0], fov: 0.62 },
  "detail-full": { lift: 1, eye: [0.5, 1.5, 3.1], target: [0.02, 0.98, 0], fov: 0.72 },
})) jobs.push({ name: k, ...ROOM, w: 900, h: 1125, enamel: COLORS.persimmon, ...v });

const filter = process.argv[2] ?? "";
const media = path.join(here, "media");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
page.on("pageerror", (e) => console.error("pageerror:", e.message));
await page.goto(pathToFileURL(path.join(here, "scenes/orrolo.html")).href);
await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60000 });
fs.mkdirSync(out, { recursive: true });
let bytes = 0;
for (const { name, ...o } of jobs.filter((j) => j.name.includes(filter))) {
  const url = await page.evaluate((v) => window.renderPlate(v), o);
  const buf = Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
  fs.writeFileSync(path.join(out, `${name}.webp`), buf);
  bytes += buf.length;
}
console.log(`${(bytes / 1e6).toFixed(1)} MB in ${out}`);

// The page in use, for the gallery: a hand lifts the globe, then picks the other colours.
if (!filter || filter === "page") {
  const shop = pathToFileURL(path.join(here, "orrolo/index.html")).href;
  const open = async (opts, q) => {
    const p = await (await browser.newContext(opts)).newPage();
    await p.goto(shop + q);
    await p.waitForTimeout(2500);
    return p;
  };
  const still = async (p, name) => {
    const png = path.join(media, `${name}.png`);
    await p.screenshot({ path: png });
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-c:v", "libwebp", "-quality", "86", path.join(media, `${name}.webp`)]);
    fs.rmSync(png);
  };
  await still(await open({ viewport: { width: 1440, height: 900 } }, `?lift=${28 / 31}`), "orrolo-desktop");
  await still(await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, `?lift=${25 / 31}`), "orrolo-mobile");
  const p = await open({ viewport: { width: 1440, height: 900 } }, "?lift=0");
  for (const c of ["bottle", "chalk"]) await p.evaluate((k) => load(k, "wide"), c);
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", '<svg id="cur" width="34" height="42" viewBox="0 0 17 21" style="position:fixed;z-index:9;left:0;top:0"><path d="M1 1v15l4-4 3 7 3-1.200-3-7h6z" fill="#fff" stroke="#1c1512" stroke-width="1.200" stroke-linejoin="round"/></svg>');
    document.documentElement.style.scrollBehavior = "auto";
  });
  const ease = (x) => { const v = Math.min(1, Math.max(0, x)); return v * v * v * (v * (6 * v - 15) + 10); };
  const seg = (t, a, b) => ease((t - a) / (b - a));
  const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", "30", "-c:v", "mjpeg", "-i", "-", "-vf", "scale=1440:900:in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "22", "-color_range", "tv", "-colorspace", "bt709", "-movflags", "+faststart", path.join(media, "orrolo-shop.mp4")], { stdio: ["pipe", "inherit", "inherit"] });
  for (let f = 0; f < 330; f++) {
    const t = f / 30;
    const shot = await p.evaluate(({ up, pick, colourNow, go }) => {
      lift = goal = up; colour = colourNow; last = "";
      document.querySelector(`[value=${colourNow}]`).checked = true;
      draw();
      const g = globe.getBoundingClientRect(), grip = [g.left + g.width * 0.56, g.top + g.height * 0.16];
      const at = (v) => { const r = document.querySelector(`[value=${v}]`).closest("label").getBoundingClientRect(); return [r.left + r.width * 0.6, r.top + r.height * 0.55]; };
      const rest = [1250, 640], mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      const pos = mix(mix(mix(rest, grip, go), at("bottle"), pick[0]), at("chalk"), pick[1]);
      document.getElementById("cur").style.transform = `translate(${pos[0]}px, ${pos[1]}px)`;
      hero.classList.toggle("used", go > 0.5);
    }, { go: seg(t, 0.5, 1.4), up: (28 * seg(t, 1.7, 4) - 17 * seg(t, 4.4, 5.6) + 17 * seg(t, 5.7, 6.7)) / 31, pick: [seg(t, 7, 7.9), seg(t, 8.7, 9.2)], colourNow: t < 8 ? "persimmon" : t < 9.3 ? "bottle" : "chalk" }).then(() => p.screenshot({ type: "jpeg", quality: 94 }));
    if (!ff.stdin.write(shot)) await new Promise((ok) => ff.stdin.once("drain", ok));
  }
  ff.stdin.end();
  await new Promise((ok) => ff.on("close", ok));
  console.log("page stills and clip written to media");
}
await browser.close();
