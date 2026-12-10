#!/usr/bin/env node
/**
 * PERPLEX Studio: render HTML (with web/local fonts) or SVG to a black-on-white mask PNG.
 *
 * Uses the skill's own Chrome finder (engine/chrome.mjs) and DevTools pipe (engine/browser.mjs)
 * so headless Chrome never hangs on Windows.
 *
 * Usage:
 *   node text-mask.mjs --in m2-ink.html --out m2-ink.png [--width 600] [--height 250] [--scale 1] [--timeout 15000]
 *   node text-mask.mjs --in mark.svg --out mark.png [--width 400] [--height 400] [--scale 2]
 *   node text-mask.mjs --manifest masks.json [--out-dir masks/] [--scale 1]
 *
 * Manifest format: { "m2-ink": [600, 250], "m3-red": [720, 250] }
 * Looks for <name>.html (or <name>.svg) next to the manifest and writes <out-dir>/<name>.png.
 *
 * Exit codes: 0 success / --help, 2 bad arguments or missing Chrome/files, 1 runtime error.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { NO_CHROME, requireChrome } from "./engine/chrome.mjs";
import { Tab } from "./engine/browser.mjs";

export class UsageError extends Error {}

export function parseArgs(argv) {
  const o = { scale: 1, timeout: 15000 };
  const val = (i) => {
    if (argv[i + 1] == null || argv[i + 1].startsWith("--")) throw new UsageError(`${argv[i]} needs a value`);
    return argv[i + 1];
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--in" || a === "-i") { o.in = val(i); i++; }
    else if (a === "--out" || a === "-o") { o.out = val(i); i++; }
    else if (a === "--manifest") { o.manifest = val(i); i++; }
    else if (a === "--out-dir") { o.outDir = val(i); i++; }
    else if (a === "--width") { o.width = Number(val(i)); i++; }
    else if (a === "--height") { o.height = Number(val(i)); i++; }
    else if (a === "--scale") { o.scale = Number(val(i)); i++; }
    else if (a === "--timeout") { o.timeout = Number(val(i)); i++; }
    else throw new UsageError(`unknown option ${a}`);
  }
  if (!o.help) {
    if (!o.manifest && !o.in) throw new UsageError("pass --in <file.html|svg> --out <mask.png> or --manifest <masks.json>");
    if (o.in && !o.out) throw new UsageError("--out <mask.png> is required with --in");
    if (o.width != null && !(o.width > 0 && Number.isFinite(o.width))) throw new UsageError("--width must be a positive number");
    if (o.height != null && !(o.height > 0 && Number.isFinite(o.height))) throw new UsageError("--height must be a positive number");
    if (!(o.scale > 0 && Number.isFinite(o.scale))) throw new UsageError("--scale must be a positive number");
    if (!(o.timeout >= 1000 && Number.isFinite(o.timeout))) throw new UsageError("--timeout must be >= 1000 ms");
  }
  return o;
}

function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms (${label})`)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

/** Read explicit width/height from an SVG's viewBox or width/height attributes, or fallback. */
function svgDimensions(svgText, width, height) {
  const vb = /viewBox\s*=\s*["']\s*([\d.+-]+)[,\s]+([\d.+-]+)[,\s]+([\d.+-]+)[,\s]+([\d.+-]+)\s*["']/i.exec(svgText);
  const wAttr = /\bwidth\s*=\s*["']\s*([\d.]+)/i.exec(svgText);
  const hAttr = /\bheight\s*=\s*["']\s*([\d.]+)/i.exec(svgText);
  const nw = vb ? Number(vb[3]) : wAttr ? Number(wAttr[1]) : 512;
  const nh = vb ? Number(vb[4]) : hAttr ? Number(hAttr[1]) : 512;
  const aspect = nw > 0 && nh > 0 ? nw / nh : 1;
  if (width && height) return { w: Math.round(width), h: Math.round(height) };
  if (height) return { w: Math.max(1, Math.round(height * aspect)), h: Math.round(height) };
  if (width) return { w: Math.round(width), h: Math.max(1, Math.round(width / aspect)) };
  return { w: Math.max(1, Math.round(nw)), h: Math.max(1, Math.round(nh)) };
}

/** Wrap an SVG file into a black-on-white HTML page so any coloured logo becomes a crisp ink mask. */
function makeSvgWrapper(absSvg, w, h) {
  const raw = fs.readFileSync(absSvg, "utf8");
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-mask-"));
  const htmlPath = path.join(tmpDir, "mask.html");
  // Convert any painted SVG shapes to pure black on pure white using brightness(0)
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;width:${w}px;height:${h}px;background:#fff;overflow:hidden;display:flex;align-items:center;justify-content:center}
svg{width:100%;height:100%;display:block;filter:brightness(0)}
</style></head><body>${raw}</body></html>`;
  fs.writeFileSync(htmlPath, html, "utf8");
  return { htmlPath, cleanup: () => fs.rmSync(tmpDir, { recursive: true, force: true }) };
}

async function renderOne(tab, { inputPath, outPath, width, height, scale = 1, timeout = 15000 }) {
  const absIn = path.resolve(inputPath);
  if (!fs.existsSync(absIn)) throw new UsageError(`input file not found: ${inputPath}`);

  let targetHtml = absIn;
  let cleanup = null;
  let w = width ? Math.round(width) : null;
  let h = height ? Math.round(height) : null;

  if (absIn.toLowerCase().endsWith(".svg")) {
    const dims = svgDimensions(fs.readFileSync(absIn, "utf8"), w, h);
    w = dims.w;
    h = dims.h;
    const wrapped = makeSvgWrapper(absIn, w, h);
    targetHtml = wrapped.htmlPath;
    cleanup = wrapped.cleanup;
  }

  try {
    const initW = w ?? 800;
    const initH = h ?? 400;
    await tab.send("Emulation.setDeviceMetricsOverride", {
      width: initW,
      height: initH,
      deviceScaleFactor: scale,
      mobile: false,
    });
    await tab.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 255, g: 255, b: 255, a: 1 } });
    await withTimeout(tab.send("Page.navigate", { url: pathToFileURL(targetHtml).href }), timeout, "navigate");

    // Wait for DOM load + web/local fonts + two paint frames
    await withTimeout(
      tab.eval(`(async () => {
        if (document.readyState !== "complete") {
          await new Promise((r) => window.addEventListener("load", r, { once: true }));
        }
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const b = document.body;
        const rect = b ? b.getBoundingClientRect() : { width: 800, height: 400 };
        return { w: Math.ceil(rect.width), h: Math.ceil(rect.height) };
      })()`),
      timeout,
      `fonts/paint ${path.basename(absIn)}`
    ).then(async (measured) => {
      if (!w || !h) {
        const finalW = w ?? Math.max(1, measured?.w || 800);
        const finalH = h ?? Math.max(1, measured?.h || 400);
        if (finalW !== initW || finalH !== initH) {
          await tab.send("Emulation.setDeviceMetricsOverride", {
            width: finalW,
            height: finalH,
            deviceScaleFactor: scale,
            mobile: false,
          });
          await tab.eval(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
        }
        w = finalW;
        h = finalH;
      }
    });

    const shot = await withTimeout(
      tab.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }),
      timeout,
      `screenshot ${path.basename(absIn)}`
    );
    const absOut = path.resolve(outPath);
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    fs.writeFileSync(absOut, Buffer.from(shot.data, "base64"));
    return { outPath: absOut, width: Math.round(w * scale), height: Math.round(h * scale) };
  } finally {
    if (cleanup) cleanup();
  }
}

export async function renderMasks(jobs, { scale = 1, timeout = 15000, chrome } = {}) {
  let exe;
  try {
    exe = chrome ?? requireChrome();
  } catch {
    throw new UsageError(NO_CHROME);
  }
  const tab = await withTimeout(Tab.open(800, 400, { chrome: exe }), timeout, "open Chrome");
  const results = [];
  try {
    for (const j of jobs) {
      results.push(await renderOne(tab, { ...j, scale, timeout }));
    }
  } finally {
    await tab.close();
  }
  return results;
}

export async function runCli(argv = process.argv.slice(2)) {
  try {
    const o = parseArgs(argv);
    if (o.help) {
      console.log(
        fs.readFileSync(fileURLToPath(import.meta.url), "utf8")
          .split("*/")[0]
          .replace(/^#!.*\n\/\*\*\n?/, "")
          .replace(/^ \* ?/gm, "")
      );
      return 0;
    }

    const jobs = [];
    if (o.manifest) {
      const mAbs = path.resolve(o.manifest);
      if (!fs.existsSync(mAbs)) throw new UsageError(`manifest not found: ${o.manifest}`);
      const mDir = path.dirname(mAbs);
      const outDir = o.outDir ? path.resolve(o.outDir) : mDir;
      const spec = JSON.parse(fs.readFileSync(mAbs, "utf8").replace(/^\uFEFF/, ""));
      for (const [name, dims] of Object.entries(spec)) {
        const html = path.join(mDir, `${name}.html`);
        const svg = path.join(mDir, `${name}.svg`);
        const inputPath = fs.existsSync(html) ? html : fs.existsSync(svg) ? svg : null;
        if (!inputPath) throw new UsageError(`manifest entry "${name}": neither ${name}.html nor ${name}.svg found in ${mDir}`);
        const [width, height] = Array.isArray(dims) ? dims : [dims?.width, dims?.height];
        jobs.push({ inputPath, outPath: path.join(outDir, `${name}.png`), width, height });
      }
      if (!jobs.length) throw new UsageError(`manifest has no entries: ${o.manifest}`);
    } else {
      jobs.push({ inputPath: o.in, outPath: o.out, width: o.width, height: o.height });
    }

    const results = await renderMasks(jobs, { scale: o.scale, timeout: o.timeout });
    for (const r of results) {
      console.log(`PASS: ${r.outPath} (${r.width}x${r.height})`);
    }
    return 0;
  } catch (e) {
    console.error(e instanceof UsageError ? `[err] ${e.message}` : `[fail] ${e.message}`);
    process.exitCode = e instanceof UsageError ? 2 : 1;
    return process.exitCode;
  }
}

const real = (f) => { try { return fs.realpathSync(f); } catch { return path.resolve(f); } };
const isMain = Boolean(process.argv[1]) && real(process.argv[1]) === real(fileURLToPath(import.meta.url));
if (isMain) {
  await runCli();
  // Chrome pipes can briefly outlive exit on Windows; exit code is already set
  setTimeout(() => process.exit(process.exitCode ?? 0), 100);
}
