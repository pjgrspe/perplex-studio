#!/usr/bin/env node
/**
 * PERPLEX Studios — Code-First Post, Carousel, 9:16 Reel & 16:9 Video Renderer
 *
 * Works identically whether invoked from `.agents/skills/perplex-studio/scripts/`
 * (including `npx skills add` standalone installs) or `content-studio/scripts/`.
 *
 * Usage:
 *   node .agents/skills/perplex-studio/scripts/render-campaign.mjs <campaign-dir>
 *     [--slides-only|--cards-only|--reel-only|--video-16x9] [--slide N] [--strict-assets]
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolveBrandTokensPath, validateCampaign } from "./validate-campaign.mjs";

export function findRemotionDir(campaignDir, cwd = process.cwd()) {
  const candidates = [
    path.join(cwd, "remotion"),
    path.join(cwd, "content-studio", "remotion"),
    path.join(cwd, "promo-video"),
    path.resolve(campaignDir, "..", "..", "..", "remotion"),
    path.resolve(campaignDir, "..", "..", "..", "promo-video"),
  ];

  const withCli = candidates.find((dir) =>
    fs.existsSync(path.join(dir, "node_modules", "@remotion", "cli", "remotion-cli.js"))
  );
  if (withCli) return { remotionDir: withCli, installed: true };

  const withPkg = candidates.find((dir) => fs.existsSync(path.join(dir, "package.json")));
  if (withPkg) return { remotionDir: withPkg, installed: false };

  return { remotionDir: null, installed: false };
}

function commitRenderedFile(tempFile, finalPath) {
  fs.mkdirSync(path.dirname(finalPath), { recursive: true });
  fs.copyFileSync(tempFile, finalPath);
  fs.rmSync(tempFile, { force: true });
}

export function runCli(args = process.argv.slice(2)) {
  const slidesOnly = args.includes("--slides-only");
  const cardsOnly = args.includes("--cards-only");
  const reelOnly = args.includes("--reel-only");
  const video16x9Only = args.includes("--video-16x9");
  const strictAssets = args.includes("--strict-assets");
  const slideFilterIdx = args.indexOf("--slide");
  const singleSlideNum = slideFilterIdx !== -1 ? Number(args[slideFilterIdx + 1]) : null;
  const positional = args.filter(
    (a, i) => !a.startsWith("--") && !(slideFilterIdx !== -1 && i === slideFilterIdx + 1)
  );
  const campaignArg = positional[0];

  if (!campaignArg) {
    console.error(
      "Usage: node render-campaign.mjs <campaign-dir> [--slides-only|--cards-only|--reel-only|--video-16x9] [--slide N] [--strict-assets]"
    );
    process.exit(1);
  }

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

  // 2. Locate Remotion project with friendly first-run onboarding if missing
  const { remotionDir, installed } = findRemotionDir(campaignDir, process.cwd());
  if (!remotionDir) {
    console.error("\nRemotion starter templates are not installed in this workspace yet.");
    console.error("Install them in 1 command:");
    console.error(
      '  macOS / Linux:  curl -fsSL https://raw.githubusercontent.com/pjgrspe/perplex-studio/main/install.sh | bash -s -- --with-remotion && (cd remotion && npm install)'
    );
    console.error(
      '  Windows (PS):   $env:PERPLEX_WITH_REMOTION="1"; irm https://raw.githubusercontent.com/pjgrspe/perplex-studio/main/install.ps1 | iex; cd remotion; npm install'
    );
    process.exit(1);
  }
  if (!installed) {
    console.error(`\nRemotion dependencies are not installed in: ${remotionDir}`);
    console.error(`Run:  cd "${remotionDir}" && npm install`);
    process.exit(1);
  }

  const remotionCliJs = path.join(remotionDir, "node_modules", "@remotion", "cli", "remotion-cli.js");

  // 3. Load & merge campaign data
  const brand = JSON.parse(fs.readFileSync(brandTokensPath, "utf8"));
  const storyboard = JSON.parse(
    fs.readFileSync(path.join(campaignDir, "02_storyboard.json"), "utf8")
  );
  const copy = JSON.parse(fs.readFileSync(path.join(campaignDir, "03_copy.json"), "utf8"));
  const campaignId = storyboard.campaignId || path.basename(campaignDir);

  // 4. Stage 04_assets/* into <remotionDir>/public/studio-assets/<campaignId>/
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
  const videoOutDir = path.join(outRoot, "video-16x9");
  fs.mkdirSync(slidesOutDir, { recursive: true });
  fs.mkdirSync(cardsOutDir, { recursive: true });

  const tempPropsDir = fs.mkdtempSync(path.join(os.tmpdir(), "studio-props-"));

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

  const isWidescreenCampaign =
    video16x9Only ||
    storyboard.aspectRatio === "16:9" ||
    mergedSlides.every((s) => s.template === "launch-video-16x9");

  const targetSlides = singleSlideNum
    ? mergedSlides.filter((s) => s.index === singleSlideNum)
    : mergedSlides;

  // 5a. Widescreen 16:9 launch video / scenes
  if (isWidescreenCampaign) {
    fs.mkdirSync(videoOutDir, { recursive: true });
    for (const slide of targetSlides) {
      const propsFile = path.join(tempPropsDir, `w16x9-${slide.index}.json`);
      fs.writeFileSync(
        propsFile,
        JSON.stringify({ brand, navTabs: storyboard.navTabs ?? [], slide })
      );
      const num = String(slide.index).padStart(2, "0");
      if (!cardsOnly && !reelOnly) {
        const tmpPng = path.join(tempPropsDir, `scene-${num}.png`);
        runRemotion(
          [
            "still",
            "src/index.ts",
            "PerplexLaunch16x9",
            tmpPng,
            "--frame=95",
            `--props=${propsFile}`,
            "--log=error",
          ],
          `16:9 Still Scene ${num} (${slide.id})`
        );
        commitRenderedFile(tmpPng, path.join(videoOutDir, `scene-${num}.png`));
      }
      if (!slidesOnly) {
        const tmpMp4 = path.join(tempPropsDir, `scene-${num}.mp4`);
        runRemotion(
          [
            "render",
            "src/index.ts",
            "PerplexLaunch16x9",
            tmpMp4,
            `--props=${propsFile}`,
            "--log=error",
          ],
          `16:9 Video Scene ${num} (${slide.id})`
        );
        commitRenderedFile(tmpMp4, path.join(videoOutDir, `scene-${num}.mp4`));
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
      const propsFile = path.join(tempPropsDir, `slide-${slide.index}.json`);
      fs.writeFileSync(
        propsFile,
        JSON.stringify({ brand, navTabs: storyboard.navTabs ?? [], slide })
      );
      const num = String(slide.index).padStart(2, "0");
      const tmpPng = path.join(tempPropsDir, `slide-${num}.png`);
      runRemotion(
        [
          "still",
          "src/index.ts",
          compId,
          tmpPng,
          "--frame=125",
          `--props=${propsFile}`,
          "--log=error",
        ],
        `PNG Slide ${num} (${slide.id})`
      );
      commitRenderedFile(tmpPng, path.join(slidesOutDir, `slide-${num}.png`));
    }
  }

  // 5c. Animated 30fps MP4 carousel cards
  if (doCards) {
    for (const slide of targetSlides) {
      const compId = slide.template === "launch-video-16x9" ? "PerplexLaunch16x9" : "PerplexSlideCard";
      const propsFile = path.join(tempPropsDir, `card-${slide.index}.json`);
      fs.writeFileSync(
        propsFile,
        JSON.stringify({ brand, navTabs: storyboard.navTabs ?? [], slide })
      );
      const num = String(slide.index).padStart(2, "0");
      const tmpMp4 = path.join(tempPropsDir, `slide-${num}.mp4`);
      runRemotion(
        [
          "render",
          "src/index.ts",
          compId,
          tmpMp4,
          `--props=${propsFile}`,
          "--log=error",
        ],
        `MP4 Animated Card ${num} (${slide.id})`
      );
      commitRenderedFile(tmpMp4, path.join(cardsOutDir, `slide-${num}.mp4`));
    }
  }

  // 5d. Full 9:16 vertical Reel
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
