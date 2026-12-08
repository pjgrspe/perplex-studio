#!/usr/bin/env node
/**
 * PERPLEX Studio — Code-First Post, Carousel, 9:16 Reel & 16:9 Video Renderer
 *
 * Works identically whether invoked from `.agents/skills/perplex-studio/scripts/`
 * (including `npx skills add` standalone installs) or `content-studio/scripts/`.
 *
 * Usage:
 *   node .agents/skills/perplex-studio/scripts/render-campaign.mjs <campaign-dir>
 *     [--slides-only|--cards-only|--reel-only|--video-16x9] [--slide N] [--strict-assets]
 *
 * Timing (02_storyboard.json): fps (30), cardDurationSec (5) or per-slide durationSec,
 * reelFramesPerSlide (110). Soundtrack: 04_assets/soundtrack.wav (or storyboard.soundtrack)
 * is mixed into the 9:16 reel. 16:9 scenes are also joined into launch-16x9.mp4 when FFmpeg exists.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readJsonFile, resolveBrandTokensPath, validateCampaign } from "./validate-campaign.mjs";
import { ffmpegPath, ffprobePath } from "./engine/ffmpeg.mjs";

export const DEFAULT_FPS = 30;
export const DEFAULT_CARD_SEC = 5;
export const DEFAULT_REEL_FRAMES = 110;
const CARD_STILL_FRAME = 125;
const WIDE_STILL_FRAME = 95;

export function findFilmDir(campaignDir, cwd = process.cwd()) {
  const candidates = [
    path.join(cwd, "film"),
    path.join(cwd, "film"),
    path.join(cwd, "remotion"),
    path.join(cwd, "content-studio", "film"),
    path.join(cwd, "content-studio", "remotion"),
    path.join(cwd, "promo-video"),
    path.resolve(campaignDir, "..", "..", "..", "film"),
    path.resolve(campaignDir, "..", "..", "..", "film"),
    path.resolve(campaignDir, "..", "..", "..", "remotion"),
    path.resolve(campaignDir, "..", "..", "..", "promo-video"),
  ];

  // PERPLEX Render bundles films with the project's own esbuild, react and react-dom
  const ready = (dir) => ["esbuild", "react", "react-dom"].every((m) => fs.existsSync(path.join(dir, "node_modules", m, "package.json")));
  const withCli = candidates.find((dir) => fs.existsSync(path.join(dir, "package.json")) && ready(dir));
  if (withCli) return { filmDir: withCli, installed: true };

  const withPkg = candidates.find((dir) => fs.existsSync(path.join(dir, "package.json")));
  if (withPkg) return { filmDir: withPkg, installed: false };

  return { filmDir: null, installed: false };
}

function commitRenderedFile(tempFile, finalPath) {
  fs.mkdirSync(path.dirname(finalPath), { recursive: true });
  fs.copyFileSync(tempFile, finalPath);
  fs.rmSync(tempFile, { force: true });
}

/** Parse `--slide N`. Returns { value: null } when absent, { error } when malformed. */
export function parseSlideArg(args) {
  const idx = args.indexOf("--slide");
  if (idx === -1) return { value: null, valueIndex: -1 };
  const raw = args[idx + 1];
  const n = Number(raw);
  if (raw === undefined || raw.startsWith("--") || !Number.isInteger(n) || n < 1) {
    return { error: `--slide needs a slide number (1, 2, ...), got "${raw ?? ""}"`, valueIndex: idx + 1 };
  }
  return { value: n, valueIndex: idx + 1 };
}

/** Per-slide card length in frames: slide.durationSec > storyboard.cardDurationSec > 5s. */
export function cardTiming(storyboard, slide) {
  const fps = Number(storyboard?.fps) > 0 ? Number(storyboard.fps) : DEFAULT_FPS;
  const sec =
    typeof slide?.durationSec === "number" && slide.durationSec > 0
      ? slide.durationSec
      : Number(storyboard?.cardDurationSec) > 0
        ? Number(storyboard.cardDurationSec)
        : DEFAULT_CARD_SEC;
  const durationInFrames = Math.max(1, Math.round(sec * fps));
  return { fps, durationInFrames };
}

/** A still must sample a settled frame that exists inside the composition. */
export function stillFrameFor(durationInFrames, preferred) {
  return Math.max(0, Math.min(preferred, durationInFrames - 1));
}

/**
 * Brand logos are written as repo-relative paths (absorb: "public/logo.svg") or paths next to
 * brand.tokens.json, but staticFile() only serves files inside <film>/public and
 * rejects a "public/" prefix. Copy each local logo into the staged campaign assets and rewrite the
 * token; drop (with a warning) any logo that cannot be found so the render falls back to the wordmark.
 */
export function stageBrandLogos({ brand, brandTokensPath, cwd, filmDir, stagedAssetsDir, campaignId }) {
  const warnings = [];
  const out = { ...brand };
  if (!brand?.logo || typeof brand.logo !== "object") return { brand: out, warnings };
  const logo = {};
  for (const [variant, rawPath] of Object.entries(brand.logo)) {
    if (typeof rawPath !== "string" || !rawPath.trim()) continue;
    const p = rawPath.trim();
    if (/^(https?:|data:)/i.test(p)) {
      logo[variant] = p;
      continue;
    }
    const withoutPublic = p.replace(/^\/+/, "").replace(/^public[\\/]/, "");
    const candidates = [
      path.isAbsolute(p) ? p : null,
      brandTokensPath ? path.resolve(path.dirname(brandTokensPath), p) : null,
      path.resolve(cwd, p),
      path.join(filmDir, "public", withoutPublic),
    ].filter(Boolean);
    const found = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
    if (!found) {
      warnings.push(`brand.logo.${variant} "${p}" not found (looked in: ${candidates.join(", ")}); using the wordmark instead`);
      continue;
    }
    const fileName = `${variant}-${path.basename(found)}`;
    const destDir = path.join(stagedAssetsDir, "brand");
    fs.mkdirSync(destDir, { recursive: true });
    fs.copyFileSync(found, path.join(destDir, fileName));
    logo[variant] = `studio-assets/${campaignId}/brand/${fileName}`;
  }
  if (Object.keys(logo).length) out.logo = logo;
  else delete out.logo;
  return { brand: out, warnings };
}

/** Reel soundtrack: storyboard.soundtrack (file in 04_assets) or 04_assets/soundtrack.wav. */
export function resolveSoundtrack(storyboard, stagedAssetsDir, campaignId) {
  const name = typeof storyboard?.soundtrack === "string" && storyboard.soundtrack.trim() ? storyboard.soundtrack.trim() : "soundtrack.wav";
  const base = path.basename(name);
  if (fs.existsSync(path.join(stagedAssetsDir, base))) return { audioSrc: `studio-assets/${campaignId}/${base}` };
  if (storyboard?.soundtrack) return { warning: `storyboard.soundtrack "${name}" not found in 04_assets/; reel will be silent` };
  return {};
}

/** Text for FFmpeg's concat demuxer (forward slashes, single quotes escaped). */
export function buildConcatList(files) {
  return files.map((f) => `file '${f.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`).join("\n") + "\n";
}

function hasFfmpeg() {
  const res = spawnSync(ffmpegPath(), ["-version"], { stdio: "ignore", windowsHide: true });
  return !res.error && res.status === 0;
}

export function runCli(args = process.argv.slice(2)) {
  const slidesOnly = args.includes("--slides-only");
  const cardsOnly = args.includes("--cards-only");
  const reelOnly = args.includes("--reel-only");
  const video16x9Only = args.includes("--video-16x9");
  const strictAssets = args.includes("--strict-assets");
  const slideArg = parseSlideArg(args);
  const positional = args.filter((a, i) => !a.startsWith("--") && i !== slideArg.valueIndex);
  const campaignArg = positional[0];

  if (!campaignArg) {
    console.error(
      "Usage: node render-campaign.mjs <campaign-dir> [--slides-only|--cards-only|--reel-only|--video-16x9] [--slide N] [--strict-assets]"
    );
    process.exit(2);
  }
  if (slideArg.error) {
    console.error(slideArg.error);
    process.exit(2);
  }
  const singleSlideNum = slideArg.value;

  const campaignDir = path.resolve(process.cwd(), campaignArg);
  const brandTokensPath = resolveBrandTokensPath(campaignDir, process.cwd());

  // 1. Preflight validation gate
  const check = validateCampaign({ campaignDir, brandTokensPath, strictAssets });
  if (!check.ok) {
    console.error("Render aborted — campaign failed validation:");
    for (const err of check.errors) console.error(`  [err] ${err}`);
    process.exit(1);
  }
  console.log(`[ok] Campaign validated: ${path.basename(campaignDir)}`);

  // 2. Load campaign data (before rendering anything, so argument errors surface immediately)
  const rawBrand = readJsonFile(brandTokensPath);
  const storyboard = readJsonFile(path.join(campaignDir, "02_storyboard.json"));
  const copy = readJsonFile(path.join(campaignDir, "03_copy.json"));
  const campaignId = storyboard.campaignId || path.basename(campaignDir);

  if (singleSlideNum !== null && !storyboard.slides.some((s) => s.index === singleSlideNum)) {
    const available = storyboard.slides.map((s) => s.index).join(", ");
    console.error(`--slide ${singleSlideNum} does not exist in this campaign (slides: ${available})`);
    process.exit(2);
  }

  // 3. Locate the film project (film/) with clear local setup instructions if missing
  const { filmDir, installed } = findFilmDir(campaignDir, process.cwd());
  if (!filmDir) {
    console.error("\nFilm project directory (film/) not found in this workspace.");
    console.error("Set it up first, then re-run render-campaign.mjs:");
    console.error("  node \"<skill>/scripts/studio-film.mjs\" start");
    process.exit(1);
  }
  if (!installed) {
    console.error(`\nThe film project's dependencies are not installed in: ${filmDir}`);
    console.error(`Run:  node "<skill>/scripts/studio-film.mjs" start   (or: cd "${filmDir}" && npm install)`);
    process.exit(1);
  }

  // PERPLEX Render, our own engine, ships next to this script
  const engineJs = path.join(path.dirname(fs.realpathSync(fileURLToPath(import.meta.url))), "engine", "render.mjs");

  // 4. Stage 04_assets/* into <filmDir>/public/studio-assets/<campaignId>/
  const srcAssetsDir = path.join(campaignDir, "04_assets");
  const stagedAssetsDir = path.join(filmDir, "public", "studio-assets", campaignId);
  fs.mkdirSync(stagedAssetsDir, { recursive: true });
  if (fs.existsSync(srcAssetsDir)) {
    for (const file of fs.readdirSync(srcAssetsDir)) {
      const src = path.join(srcAssetsDir, file);
      if (fs.statSync(src).isFile()) {
        fs.copyFileSync(src, path.join(stagedAssetsDir, file));
      }
    }
  }

  const staged = stageBrandLogos({ brand: rawBrand, brandTokensPath, cwd: process.cwd(), filmDir, stagedAssetsDir, campaignId });
  for (const w of staged.warnings) console.warn(`[warn] ${w}`);
  const brand = staged.brand;

  const copyById = new Map(copy.slides.map((s) => [s.id, s]));
  const totalSlides = storyboard.slides.length;
  const mergedSlides = storyboard.slides.map((sb) => {
    const cp = copyById.get(sb.id) ?? {};
    const assetUrl =
      sb.asset && fs.existsSync(path.join(stagedAssetsDir, sb.asset))
        ? `studio-assets/${campaignId}/${sb.asset}`
        : undefined;
    const secondaryAssetUrl =
      sb.secondaryAsset && fs.existsSync(path.join(stagedAssetsDir, sb.secondaryAsset))
        ? `studio-assets/${campaignId}/${sb.secondaryAsset}`
        : undefined;
    const avatarUrl =
      sb.avatar && fs.existsSync(path.join(stagedAssetsDir, sb.avatar))
        ? `studio-assets/${campaignId}/${sb.avatar}`
        : undefined;

    return {
      ...sb,
      ...cp,
      totalSlides,
      assetUrl,
      secondaryAssetUrl,
      avatarUrl,
    };
  });

  const outRoot = path.join(campaignDir, "05_out");
  const slidesOutDir = path.join(outRoot, "slides");
  const cardsOutDir = path.join(outRoot, "cards");
  const videoOutDir = path.join(outRoot, "video-16x9");

  const tempPropsDir = fs.mkdtempSync(path.join(os.tmpdir(), "studio-props-"));

  /** ["still"|"render", entry, compId, out, "--frame=N", "--props=file"] on PERPLEX Render. */
  function runRender(cliArgs, label) {
    console.log(`\n--> ${label}`);
    const [kind, entry, comp, out, ...flags] = cliArgs;
    const flag = (name) => flags.find((f) => f.startsWith(`--${name}=`))?.slice(name.length + 3);
    const args = [engineJs, "--entry", path.join(filmDir, entry), "--comp", comp, "--public", path.join(filmDir, "public"), "--out", out];
    if (flag("props")) args.push("--props-file", flag("props"));
    if (kind === "still") args.push("--only", flag("frame") ?? "0", "--workers", "1");
    const result = spawnSync(process.execPath, args, { cwd: filmDir, stdio: kind === "still" ? ["ignore", "ignore", "inherit"] : "inherit", shell: false });
    if (result.status !== 0) {
      console.error(`PERPLEX Render failed during: ${label}`);
      process.exit(result.status ?? 1);
    }
    if (kind === "still") {
      // the engine names stills <out>-<frame>.png
      fs.renameSync(path.join(path.dirname(out), `${path.basename(out, path.extname(out))}-${flag("frame") ?? "0"}.png`), out);
    }
  }

  function writeSlideProps(name, slide) {
    const { fps, durationInFrames } = cardTiming(storyboard, slide);
    const propsFile = path.join(tempPropsDir, name);
    fs.writeFileSync(propsFile, JSON.stringify({ brand, navTabs: storyboard.navTabs ?? [], slide, fps, durationInFrames }));
    return { propsFile, durationInFrames };
  }

  const isWidescreenCampaign =
    video16x9Only ||
    storyboard.aspectRatio === "16:9" ||
    mergedSlides.every((s) => s.template === "launch-video-16x9");

  const targetSlides = singleSlideNum !== null ? mergedSlides.filter((s) => s.index === singleSlideNum) : mergedSlides;

  // 5a. Widescreen 16:9 launch video / scenes
  if (isWidescreenCampaign) {
    fs.mkdirSync(videoOutDir, { recursive: true });
    const sceneFiles = [];
    for (const slide of targetSlides) {
      const { propsFile, durationInFrames } = writeSlideProps(`w16x9-${slide.index}.json`, slide);
      const num = String(slide.index).padStart(2, "0");
      if (!cardsOnly && !reelOnly) {
        const tmpPng = path.join(tempPropsDir, `scene-${num}.png`);
        runRender(
          ["still", "src/index.ts", "PerplexLaunch16x9", tmpPng, `--frame=${stillFrameFor(durationInFrames, WIDE_STILL_FRAME)}`, `--props=${propsFile}`, "--log=error"],
          `16:9 Still Scene ${num} (${slide.id})`
        );
        commitRenderedFile(tmpPng, path.join(videoOutDir, `scene-${num}.png`));
      }
      if (!slidesOnly) {
        const tmpMp4 = path.join(tempPropsDir, `scene-${num}.mp4`);
        runRender(["render", "src/index.ts", "PerplexLaunch16x9", tmpMp4, `--props=${propsFile}`, "--log=error"], `16:9 Video Scene ${num} (${slide.id})`);
        const finalMp4 = path.join(videoOutDir, `scene-${num}.mp4`);
        commitRenderedFile(tmpMp4, finalMp4);
        sceneFiles.push(finalMp4);
      }
    }

    // Join scenes into one launch film (scenes share codec settings, so stream copy is lossless).
    if (sceneFiles.length > 1 && singleSlideNum === null) {
      if (hasFfmpeg()) {
        const listFile = path.join(tempPropsDir, "concat.txt");
        fs.writeFileSync(listFile, buildConcatList(sceneFiles));
        const joined = path.join(videoOutDir, "launch-16x9.mp4");
        const res = spawnSync(ffmpegPath(), ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", listFile, "-c", "copy", "-movflags", "+faststart", joined], {
          encoding: "utf8",
          windowsHide: true,
        });
        if (res.status === 0) console.log(`[ok] Joined ${sceneFiles.length} scenes -> ${joined}`);
        else console.warn(`[warn] Could not join scenes into launch-16x9.mp4: ${res.stderr || res.error?.message}`);
      } else {
        console.warn("[warn] FFmpeg not found: rendered individual scenes only (install FFmpeg to also get launch-16x9.mp4).");
      }
    }
    fs.rmSync(tempPropsDir, { recursive: true, force: true });
    console.log(`\n[done] Rendered 16:9 campaign -> ${videoOutDir}`);
    return;
  }

  const doSlides = !cardsOnly && !reelOnly;
  const doCards = !slidesOnly && !reelOnly;
  const doReel = !slidesOnly && !cardsOnly && singleSlideNum === null;

  // 5b. Static 4:5 PNG slides
  if (doSlides) {
    for (const slide of targetSlides) {
      const compId = slide.template === "launch-video-16x9" ? "PerplexLaunch16x9" : "PerplexSlideCard";
      const { propsFile, durationInFrames } = writeSlideProps(`slide-${slide.index}.json`, slide);
      const num = String(slide.index).padStart(2, "0");
      const tmpPng = path.join(tempPropsDir, `slide-${num}.png`);
      runRender(
        ["still", "src/index.ts", compId, tmpPng, `--frame=${stillFrameFor(durationInFrames, CARD_STILL_FRAME)}`, `--props=${propsFile}`, "--log=error"],
        `PNG Slide ${num} (${slide.id})`
      );
      commitRenderedFile(tmpPng, path.join(slidesOutDir, `slide-${num}.png`));
    }
  }

  // 5c. Animated MP4 carousel cards (length from cardDurationSec / durationSec)
  if (doCards) {
    for (const slide of targetSlides) {
      const compId = slide.template === "launch-video-16x9" ? "PerplexLaunch16x9" : "PerplexSlideCard";
      const { propsFile } = writeSlideProps(`card-${slide.index}.json`, slide);
      const num = String(slide.index).padStart(2, "0");
      const tmpMp4 = path.join(tempPropsDir, `slide-${num}.mp4`);
      runRender(["render", "src/index.ts", compId, tmpMp4, `--props=${propsFile}`, "--log=error"], `MP4 Animated Card ${num} (${slide.id})`);
      commitRenderedFile(tmpMp4, path.join(cardsOutDir, `slide-${num}.mp4`));
    }
  }

  // 5d. Full 9:16 vertical Reel (with soundtrack when one exists)
  if (doReel) {
    const soundtrack = resolveSoundtrack(storyboard, stagedAssetsDir, campaignId);
    if (soundtrack.warning) console.warn(`[warn] ${soundtrack.warning}`);
    else if (!soundtrack.audioSrc) console.warn("[warn] No 04_assets/soundtrack.wav: the reel will be silent (generate one with studio-sfx.mjs).");
    const reelPropsFile = path.join(tempPropsDir, "reel.json");
    fs.writeFileSync(
      reelPropsFile,
      JSON.stringify({
        brand,
        navTabs: storyboard.navTabs ?? [],
        slides: mergedSlides,
        framesPerSlide: Number(storyboard.reelFramesPerSlide) > 0 ? Number(storyboard.reelFramesPerSlide) : DEFAULT_REEL_FRAMES,
        fps: Number(storyboard.fps) > 0 ? Number(storyboard.fps) : DEFAULT_FPS,
        ...(soundtrack.audioSrc ? { audioSrc: soundtrack.audioSrc } : {}),
      })
    );
    const tmpReel = path.join(tempPropsDir, "reel-9x16.mp4");
    runRender(["render", "src/index.ts", "PerplexReel9x16", tmpReel, `--props=${reelPropsFile}`, "--log=error"], "9:16 Vertical Reel");
    commitRenderedFile(tmpReel, path.join(outRoot, "reel-9x16.mp4"));
  }

  fs.rmSync(tempPropsDir, { recursive: true, force: true });
  console.log(`\n[done] Rendered campaign -> ${outRoot}`);
}

function resolveRealPath(filePath) {
  try {
    return fs.realpathSync(filePath);
  } catch {
    return path.resolve(filePath);
  }
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  resolveRealPath(process.argv[1]) === resolveRealPath(fileURLToPath(import.meta.url));

if (isDirectRun) {
  runCli();
}
