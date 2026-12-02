#!/usr/bin/env node
/**
 * PERPLEX Studios — Code-First Carousel & Reel Renderer
 *
 * 1. Runs mechanical campaign validation (refuses to render invalid copy).
 * 2. Merges brand.tokens.json + 02_storyboard.json + 03_copy.json.
 * 3. Stages 04_assets/* into <remotionDir>/public/studio-assets/<campaignId>/ for staticFile().
 * 4. Renders:
 *    - 05_out/slides/slide-01.png .. slide-0N.png (1080x1350 static carousel stills)
 *    - 05_out/cards/slide-01.mp4  .. slide-0N.mp4 (1080x1350 30fps animated carousel cards)
 *    - 05_out/reel-9x16.mp4                       (1080x1920 30fps vertical reel)
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { validateCampaign } from "./validate-campaign.mjs";

const args = process.argv.slice(2);
const slidesOnly = args.includes("--slides-only");
const cardsOnly = args.includes("--cards-only");
const reelOnly = args.includes("--reel-only");
const strictAssets = args.includes("--strict-assets");
const slideFilterIdx = args.indexOf("--slide");
const singleSlideNum = slideFilterIdx !== -1 ? Number(args[slideFilterIdx + 1]) : null;
const positional = args.filter(
  (a, i) => !a.startsWith("--") && !(slideFilterIdx !== -1 && i === slideFilterIdx + 1)
);
const campaignArg = positional[0];

if (!campaignArg) {
  console.error(
    "Usage: node content-studio/scripts/render-campaign.mjs <campaign-dir> [--slides-only|--cards-only|--reel-only] [--slide N]"
  );
  process.exit(1);
}

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const studioRoot = path.resolve(scriptDir, "..");
const repoRoot = path.resolve(studioRoot, "..");

// Auto-detect standalone remotion/ directory first, then fallback to promo-video/
const candidateRemotionDirs = [
  path.join(repoRoot, "remotion"),
  path.join(studioRoot, "remotion"),
  path.join(repoRoot, "promo-video"),
];
const remotionDir =
  candidateRemotionDirs.find((dir) =>
    fs.existsSync(path.join(dir, "node_modules", "@remotion", "cli", "remotion-cli.js"))
  ) ?? candidateRemotionDirs.find((dir) => fs.existsSync(path.join(dir, "package.json")));

const campaignDir = path.resolve(process.cwd(), campaignArg);
const localBrandTokens = path.join(campaignDir, "brand.tokens.json");
const brandTokensPath = fs.existsSync(localBrandTokens)
  ? localBrandTokens
  : path.join(studioRoot, "brand", "brand.tokens.json");

// 1. Preflight validation gate
const check = validateCampaign({ campaignDir, brandTokensPath, strictAssets });
if (!check.ok) {
  console.error("Render aborted — campaign failed validation:");
  for (const err of check.errors) console.error(`  [err] ${err}`);
  process.exit(1);
}
console.log(`[ok] Campaign validated: ${path.basename(campaignDir)}`);

if (!remotionDir) {
  console.error("No Remotion directory found. Run: cd remotion && npm install");
  process.exit(1);
}

const remotionCliJs = path.join(remotionDir, "node_modules", "@remotion", "cli", "remotion-cli.js");
if (!fs.existsSync(remotionCliJs)) {
  console.error(`Remotion CLI not installed in ${remotionDir}. Run: cd "${remotionDir}" && npm install`);
  process.exit(1);
}

// 2. Load & merge campaign data
const brand = JSON.parse(fs.readFileSync(brandTokensPath, "utf8"));
const storyboard = JSON.parse(
  fs.readFileSync(path.join(campaignDir, "02_storyboard.json"), "utf8")
);
const copy = JSON.parse(fs.readFileSync(path.join(campaignDir, "03_copy.json"), "utf8"));

const campaignId = storyboard.campaignId || path.basename(campaignDir);

// 3. Stage 04_assets/* into <remotionDir>/public/studio-assets/<campaignId>/
const srcAssetsDir = path.join(campaignDir, "04_assets");
const stagedAssetsDir = path.join(remotionDir, "public", "studio-assets", campaignId);
fs.mkdirSync(stagedAssetsDir, { recursive: true });
if (fs.existsSync(srcAssetsDir)) {
  for (const file of fs.readdirSync(srcAssetsDir)) {
    const src = path.join(srcAssetsDir, file);
    if (fs.statSync(src).isFile()) {
      fs.copyFileSync(src, path.join(stagedAssetsDir, file));
    }
  }
}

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
fs.mkdirSync(slidesOutDir, { recursive: true });
fs.mkdirSync(cardsOutDir, { recursive: true });

const tempPropsDir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-props-"));

function runRemotion(cliArgs, label) {
  console.log(`\n--> ${label}`);
  const result = spawnSync(process.execPath, [remotionCliJs, ...cliArgs], {
    cwd: remotionDir,
    stdio: "inherit",
    shell: false,
  });
  if (result.status !== 0) {
    console.error(`Remotion failed during: ${label}`);
    process.exit(result.status ?? 1);
  }
}

const doSlides = !cardsOnly && !reelOnly;
const doCards = !slidesOnly && !reelOnly;
const doReel = !slidesOnly && !cardsOnly && singleSlideNum === null;

const targetSlides = singleSlideNum
  ? mergedSlides.filter((s) => s.index === singleSlideNum)
  : mergedSlides;

function commitRenderedFile(tempFile, finalPath) {
  fs.mkdirSync(path.dirname(finalPath), { recursive: true });
  fs.copyFileSync(tempFile, finalPath);
  fs.rmSync(tempFile, { force: true });
}

if (doSlides) {
  for (const slide of targetSlides) {
    const propsFile = path.join(tempPropsDir, `slide-${slide.index}.json`);
    fs.writeFileSync(
      propsFile,
      JSON.stringify({ brand, navTabs: storyboard.navTabs ?? [], slide })
    );
    const num = String(slide.index).padStart(2, "0");
    const tmpPng = path.join(tempPropsDir, `slide-${num}.png`);
    const outPng = path.join(slidesOutDir, `slide-${num}.png`);
    runRemotion(
      [
        "still",
        "src/index.ts",
        "PerplexSlideCard",
        tmpPng,
        "--frame=125",
        `--props=${propsFile}`,
        "--log=error",
      ],
      `PNG Slide ${num} (${slide.id})`
    );
    commitRenderedFile(tmpPng, outPng);
  }
}

if (doCards) {
  for (const slide of targetSlides) {
    const propsFile = path.join(tempPropsDir, `card-${slide.index}.json`);
    fs.writeFileSync(
      propsFile,
      JSON.stringify({ brand, navTabs: storyboard.navTabs ?? [], slide })
    );
    const num = String(slide.index).padStart(2, "0");
    const tmpMp4 = path.join(tempPropsDir, `slide-${num}.mp4`);
    const outMp4 = path.join(cardsOutDir, `slide-${num}.mp4`);
    runRemotion(
      [
        "render",
        "src/index.ts",
        "PerplexSlideCard",
        tmpMp4,
        `--props=${propsFile}`,
        "--log=error",
      ],
      `MP4 Animated Card ${num} (${slide.id})`
    );
    commitRenderedFile(tmpMp4, outMp4);
  }
}

if (doReel) {
  const reelPropsFile = path.join(tempPropsDir, "reel.json");
  fs.writeFileSync(
    reelPropsFile,
    JSON.stringify({
      brand,
      navTabs: storyboard.navTabs ?? [],
      slides: mergedSlides,
      framesPerSlide: storyboard.reelFramesPerSlide ?? 110,
    })
  );
  const tmpReel = path.join(tempPropsDir, "reel-9x16.mp4");
  const outReel = path.join(outRoot, "reel-9x16.mp4");
  runRemotion(
    [
      "render",
      "src/index.ts",
      "PerplexReel9x16",
      tmpReel,
      `--props=${reelPropsFile}`,
      "--log=error",
    ],
    "9:16 Vertical Reel"
  );
  commitRenderedFile(tmpReel, outReel);
}

fs.rmSync(tempPropsDir, { recursive: true, force: true });
console.log(`\n[done] Rendered PERPLEX Studios campaign -> ${outRoot}`);
