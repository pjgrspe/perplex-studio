#!/usr/bin/env node
/**
 * PERPLEX Render parity check. Renders reference stills with the third-party renderer run as a black box
 * (installed only here: cd tools/parity && npm install), renders the same frames with PERPLEX Render, and
 * prints SSIM and PSNR per frame (FFmpeg's ssim and psnr filters).
 *
 *   node tools/parity/parity.mjs refs  <refDir> [Comp:f,f,f ...]     reference stills (r-<Comp>-<fff>.png)
 *   node tools/parity/parity.mjs check <refDir> [Comp:f,f,f ...] [--workers 3]
 *
 * Films import "@perplex/frames"; for the reference bundle that name is aliased back to "remotion" with a
 * webpack alias, so the same source renders in both. Default set: the 8 showcase films, 48 frames.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ENTRY = path.join(root, "remotion/src/showcase/index.ts");
const PUBLIC = path.join(root, "remotion/public");
export const DEFAULT_SET = [
  "SpokewellReel:0,75,165,300,400,470",
  "HaloReel:30,120,215,300,385,390",
  "VoltReel:20,130,260,380,500",
  "LindenReel:20,150,300,342,450,600",
  "SandlarkReel:15,120,250,380,500",
  "NinthRoomTeaser:10,100,160,165,250,295",
  "PerplexLaunch:100,200,270,330,500,600",
  "PerplexReel:40,93,196,287,576,900,1020,1100",
];
const [cmd, refDir, ...rest] = process.argv.slice(2);
const opt = (n, d) => {
  const i = rest.indexOf(`--${n}`);
  return i < 0 ? d : rest[i + 1];
};
const set = (rest.filter((a, i) => !a.startsWith("--") && !rest[i - 1]?.startsWith("--")).length ? rest.filter((a, i) => !a.startsWith("--") && !rest[i - 1]?.startsWith("--")) : DEFAULT_SET).map((s) => {
  const [comp, frames] = s.split(":");
  return { comp, frames: frames.split(",").map(Number) };
});
const ref = (comp, f) => path.join(refDir, `r-${comp}-${String(f).padStart(3, "0")}.png`);
if (!["refs", "check"].includes(cmd) || !refDir) {
  console.error("usage: parity.mjs refs|check <refDir> [Comp:f,f ...]");
  process.exit(2);
}
fs.mkdirSync(refDir, { recursive: true });

if (cmd === "refs") {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const base = fs.existsSync(path.join(here, "node_modules/@remotion/bundler")) ? here : path.join(root, "remotion");
  const rq = createRequire(path.join(base, "package.json"));
  const { bundle } = rq("@remotion/bundler");
  const { renderStill, selectComposition } = rq("@remotion/renderer");
  const serveUrl = await bundle({
    entryPoint: ENTRY,
    publicDir: PUBLIC,
    // by module name, not by folder: a folder alias can load a second copy of the package, whose hooks and
    // render holds the reference renderer would then not see
    webpackOverride: (c) => ({ ...c, resolve: { ...c.resolve, alias: { ...(c.resolve?.alias ?? {}), "@perplex/frames$": "remotion" } } }),
  });
  for (const { comp, frames } of set) {
    const composition = await selectComposition({ serveUrl, id: comp, inputProps: {} });
    for (const f of frames) {
      await renderStill({ composition, serveUrl, frame: f, output: ref(comp, f), inputProps: {}, chromiumOptions: { gl: "angle" } });
      console.log(`ref ${comp} ${f}`);
    }
  }
  process.exit(0);
}

const { Renderer } = await import(pathToFileURL(path.join(root, "engine/render.mjs")).href);
const r = new Renderer({ publicDir: PUBLIC });
const rows = [];
try {
  for (const { comp, frames } of set) {
    const { shots } = await r.stills({ entry: ENTRY, comp, frames, workers: Number(opt("workers", 3)) });
    for (const s of shots) {
      const ours = path.join(refDir, `o-${comp}-${s.frame}.png`);
      fs.writeFileSync(ours, s.buffer);
      const run = (filter) => spawnSync("ffmpeg", ["-hide_banner", "-i", ours, "-i", ref(comp, s.frame), "-lavfi", `[0]format=rgb24[a];[1]format=rgb24[b];[a][b]${filter}`, "-f", "null", "-"], { encoding: "utf8" }).stderr;
      const ssim = Number(/All:([0-9.]+)/.exec(run("ssim"))?.[1]);
      const psnr = /average:([0-9.inf]+)/.exec(run("psnr"))?.[1];
      rows.push({ comp, frame: s.frame, ssim, psnr });
      console.log(`${comp.padEnd(16)} ${String(s.frame).padStart(5)}  ssim ${ssim.toFixed(6)}  psnr ${psnr}`);
    }
  }
} finally {
  await r.close();
}
const min = Math.min(...rows.map((x) => x.ssim));
console.log(`${rows.length} frames, min SSIM ${min.toFixed(6)}, mean ${(rows.reduce((a, x) => a + x.ssim, 0) / rows.length).toFixed(6)}`);
process.exit(min >= 0.995 ? 0 : 1);
