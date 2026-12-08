#!/usr/bin/env node
/**
 * PERPLEX Studio: renders a campaign's own compositions into 05_out/.
 *
 * There are no preset layouts. The agent builds the campaign's film module with the film kit
 * (references/film-kit.md), registers its compositions in film/src/Root.tsx, and lists them in
 * 02_storyboard.json `film`:
 *   { "posts": ["TahiPost1", ...], "cards": ["TahiCard1", ...], "reel": "TahiReel", "video": "TahiLaunch",
 *     "stillFrame": 89 | [89, 60, ...], "entry": "src/index.ts" }
 * posts and cards hold one id per slide, in slide order. All keys are optional; name at least one format.
 *
 * Outputs: 05_out/slides/slide-NN.png, 05_out/cards/card-NN.mp4, 05_out/reel-9x16.mp4, 05_out/launch-16x9.mp4
 *
 * Usage:
 *   node <skill>/scripts/render-campaign.mjs <campaign-dir>
 *     [--slides-only|--cards-only|--reel-only|--video-16x9] [--slide N] [--strict-assets]
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readJsonFile, resolveBrandTokensPath, validateCampaign } from "./validate-campaign.mjs";

export const NO_FILM_MESSAGE = [
  "02_storyboard.json has no `film` list, so there is nothing to render.",
  "There are no preset layouts: build this campaign's own compositions with the film kit",
  "(references/film-kit.md) in film/src/films/<slug>/, register them in film/src/Root.tsx,",
  'then list them in 02_storyboard.json, for example:',
  '  "film": { "posts": ["MyPost1", "MyPost2"], "reel": "MyReel", "video": "MyLaunch" }',
].join("\n");

export function findFilmDir(campaignDir, cwd = process.cwd()) {
  const candidates = [
    path.join(cwd, "film"),
    path.join(cwd, "content-studio", "film"),
    path.join(cwd, "promo-video"),
    path.resolve(campaignDir, "..", "..", "..", "film"),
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

/** A still must sample a frame that exists inside the composition. */
export function stillFrameFor(durationInFrames, preferred) {
  return Math.max(0, Math.min(preferred, durationInFrames - 1));
}

/**
 * What to render, in order. Each job: { kind: "still"|"render", comp, out (relative to 05_out), label, slide? }.
 * Returns { jobs } or { error } when a flag asks for a format the campaign does not list.
 */
export function planRenders(film, { slidesOnly = false, cardsOnly = false, reelOnly = false, videoOnly = false, slide = null } = {}) {
  const only = slidesOnly || cardsOnly || reelOnly || videoOnly;
  const want = {
    posts: slidesOnly || (!only),
    cards: cardsOnly || (!only),
    reel: reelOnly || (!only && slide === null),
    video: videoOnly || (!only && slide === null),
  };
  const asked = [["posts", slidesOnly, "--slides-only"], ["cards", cardsOnly, "--cards-only"], ["reel", reelOnly, "--reel-only"], ["video", videoOnly, "--video-16x9"]];
  for (const [key, flag, name] of asked) {
    if (flag && !film?.[key]) return { error: `${name} asks for film.${key}, but 02_storyboard.json film has no ${key}` };
  }
  if (slide !== null && !film?.posts && !film?.cards) return { error: "--slide renders one post or card, but film lists neither posts nor cards" };

  const jobs = [];
  const pick = (list) => list.map((comp, i) => ({ comp, slide: i + 1 })).filter((x) => slide === null || x.slide === slide);
  const num = (n) => String(n).padStart(2, "0");
  if (want.posts && Array.isArray(film.posts)) {
    for (const { comp, slide: n } of pick(film.posts)) jobs.push({ kind: "still", comp, slide: n, out: `slides/slide-${num(n)}.png`, label: `Post ${num(n)} (${comp})` });
  }
  if (want.cards && Array.isArray(film.cards)) {
    for (const { comp, slide: n } of pick(film.cards)) jobs.push({ kind: "render", comp, slide: n, out: `cards/card-${num(n)}.mp4`, label: `Card ${num(n)} (${comp})` });
  }
  if (want.reel && film.reel) jobs.push({ kind: "render", comp: film.reel, out: "reel-9x16.mp4", label: `9:16 Reel (${film.reel})` });
  if (want.video && film.video) jobs.push({ kind: "render", comp: film.video, out: "launch-16x9.mp4", label: `16:9 Film (${film.video})` });
  return { jobs };
}

/** The still frame for post N: film.stillFrame (number or list) or the last frame, where a post should settle. */
export function postStillFrame(film, slide, durationInFrames) {
  const sf = Array.isArray(film?.stillFrame) ? film.stillFrame[slide - 1] : film?.stillFrame;
  return stillFrameFor(durationInFrames, Number.isInteger(sf) ? sf : durationInFrames - 1);
}

/** Parse `render.mjs list` output into { id: { width, height, fps, durationInFrames } }. */
export function parseCompositionList(text) {
  const comps = {};
  for (const line of String(text).split(/\r?\n/)) {
    const m = line.match(/^(\S+)\s+(\d+)x(\d+)\s+([\d.]+)fps\s+(\d+) frames/);
    if (m) comps[m[1]] = { width: Number(m[2]), height: Number(m[3]), fps: Number(m[4]), durationInFrames: Number(m[5]) };
  }
  return comps;
}

/**
 * Brand logos are written as repo-relative paths (absorb: "public/logo.svg") or paths next to
 * brand.tokens.json, but staticFile() only serves files inside <film>/public. Copy each local logo
 * into studio-assets/<campaign>/brand/ so the campaign's compositions can load it.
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
      warnings.push(`brand.logo.${variant} "${p}" not found (looked in: ${candidates.join(", ")})`);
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

/** Soundtrack: storyboard.soundtrack (file in 04_assets) or 04_assets/soundtrack.wav. */
export function resolveSoundtrack(storyboard, stagedAssetsDir, campaignId) {
  const name = typeof storyboard?.soundtrack === "string" && storyboard.soundtrack.trim() ? storyboard.soundtrack.trim() : "soundtrack.wav";
  const base = path.basename(name);
  if (fs.existsSync(path.join(stagedAssetsDir, base))) return { audioSrc: `studio-assets/${campaignId}/${base}` };
  if (storyboard?.soundtrack) return { warning: `storyboard.soundtrack "${name}" not found in 04_assets/` };
  return {};
}

export function runCli(args = process.argv.slice(2)) {
  const flags = {
    slidesOnly: args.includes("--slides-only"),
    cardsOnly: args.includes("--cards-only"),
    reelOnly: args.includes("--reel-only"),
    videoOnly: args.includes("--video-16x9"),
  };
  const strictAssets = args.includes("--strict-assets");
  const slideArg = parseSlideArg(args);
  const positional = args.filter((a, i) => !a.startsWith("--") && i !== slideArg.valueIndex);
  const campaignArg = positional[0];

  if (!campaignArg) {
    console.error("Usage: node render-campaign.mjs <campaign-dir> [--slides-only|--cards-only|--reel-only|--video-16x9] [--slide N] [--strict-assets]");
    process.exit(2);
  }
  if (slideArg.error) {
    console.error(slideArg.error);
    process.exit(2);
  }

  const campaignDir = path.resolve(process.cwd(), campaignArg);
  const brandTokensPath = resolveBrandTokensPath(campaignDir, process.cwd());

  // 1. Preflight validation gate
  const check = validateCampaign({ campaignDir, brandTokensPath, strictAssets });
  if (!check.ok) {
    console.error("Render aborted: campaign failed validation:");
    for (const err of check.errors) console.error(`  [err] ${err}`);
    process.exit(1);
  }
  console.log(`[ok] Campaign validated: ${path.basename(campaignDir)}`);

  // 2. The campaign's own compositions
  const storyboard = readJsonFile(path.join(campaignDir, "02_storyboard.json"));
  const film = storyboard.film;
  if (film === undefined) {
    console.error(NO_FILM_MESSAGE);
    process.exit(1);
  }
  if (slideArg.value !== null && slideArg.value > storyboard.slides.length) {
    console.error(`--slide ${slideArg.value} does not exist in this campaign (slides 1 to ${storyboard.slides.length})`);
    process.exit(2);
  }
  const plan = planRenders(film, { ...flags, slide: slideArg.value });
  if (plan.error) {
    console.error(plan.error);
    process.exit(2);
  }
  const campaignId = storyboard.campaignId || path.basename(campaignDir);

  // 3. Locate the film project (film/)
  const { filmDir, installed } = findFilmDir(campaignDir, process.cwd());
  if (!filmDir) {
    console.error("\nFilm project directory (film/) not found in this workspace.");
    console.error("Set it up first, then re-run render-campaign.mjs:");
    console.error('  node "<skill>/scripts/studio-film.mjs" start');
    process.exit(1);
  }
  if (!installed) {
    console.error(`\nThe film project's dependencies are not installed in: ${filmDir}`);
    console.error(`Run:  node "<skill>/scripts/studio-film.mjs" start   (or: cd "${filmDir}" && npm install)`);
    process.exit(1);
  }

  // PERPLEX Render, our own engine, ships next to this script
  const engineJs = path.join(path.dirname(fs.realpathSync(fileURLToPath(import.meta.url))), "engine", "render.mjs");
  const entry = path.join(filmDir, film.entry || "src/index.ts");
  const publicDir = path.join(filmDir, "public");

  // 4. Stage 04_assets/* into <filmDir>/public/studio-assets/<campaignId>/ for staticFile()
  const srcAssetsDir = path.join(campaignDir, "04_assets");
  const stagedAssetsDir = path.join(publicDir, "studio-assets", campaignId);
  fs.mkdirSync(stagedAssetsDir, { recursive: true });
  if (fs.existsSync(srcAssetsDir)) {
    for (const file of fs.readdirSync(srcAssetsDir)) {
      const src = path.join(srcAssetsDir, file);
      if (fs.statSync(src).isFile()) fs.copyFileSync(src, path.join(stagedAssetsDir, file));
    }
  }
  if (fs.existsSync(brandTokensPath)) {
    const staged = stageBrandLogos({ brand: readJsonFile(brandTokensPath), brandTokensPath, cwd: process.cwd(), filmDir, stagedAssetsDir, campaignId });
    for (const w of staged.warnings) console.warn(`[warn] ${w}`);
  }
  console.log(`[ok] Assets staged for staticFile("studio-assets/${campaignId}/...")`);

  // 5. Every listed composition must exist in the film project
  const listed = spawnSync(process.execPath, [engineJs, "list", "--entry", entry, "--public", publicDir], { cwd: filmDir, encoding: "utf8", shell: false });
  if (listed.status !== 0) {
    console.error(`Could not read the compositions in ${entry}:\n${listed.stderr || listed.stdout}`);
    process.exit(listed.status ?? 1);
  }
  const comps = parseCompositionList(listed.stdout);
  const missing = [...new Set(plan.jobs.map((j) => j.comp))].filter((id) => !comps[id]);
  if (missing.length) {
    console.error(`Not registered in ${path.relative(process.cwd(), entry) || entry}: ${missing.join(", ")}`);
    console.error("Build them with the film kit (references/film-kit.md) and add a <Composition> for each in film/src/Root.tsx.");
    process.exit(1);
  }

  const soundtrack = resolveSoundtrack(storyboard, stagedAssetsDir, campaignId);
  if (soundtrack.warning) console.warn(`[warn] ${soundtrack.warning}`);
  else if (soundtrack.audioSrc && plan.jobs.some((j) => j.kind === "render")) {
    console.log(`[note] Soundtrack staged. Play it inside the reel or film: <Audio src={staticFile("${soundtrack.audioSrc}")} />`);
  }

  // 6. Render into a temp dir, then copy into 05_out (cloud-sync folders lock files mid-write)
  const outRoot = path.join(campaignDir, "05_out");
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "studio-render-"));
  for (const job of plan.jobs) {
    console.log(`\n--> ${job.label}`);
    const tmpOut = path.join(tempDir, path.basename(job.out));
    const cli = [engineJs, "--entry", entry, "--comp", job.comp, "--public", publicDir, "--out", tmpOut];
    let frame = 0;
    if (job.kind === "still") {
      frame = postStillFrame(film, job.slide, comps[job.comp].durationInFrames);
      cli.push("--only", String(frame), "--workers", "1");
    }
    const result = spawnSync(process.execPath, cli, { cwd: filmDir, stdio: job.kind === "still" ? ["ignore", "ignore", "inherit"] : "inherit", shell: false });
    if (result.status !== 0) {
      console.error(`PERPLEX Render failed during: ${job.label}`);
      fs.rmSync(tempDir, { recursive: true, force: true });
      process.exit(result.status ?? 1);
    }
    // the engine names stills <out>-<frame>.png
    if (job.kind === "still") fs.renameSync(path.join(tempDir, `${path.basename(tmpOut, ".png")}-${frame}.png`), tmpOut);
    commitRenderedFile(tmpOut, path.join(outRoot, job.out));
  }

  fs.rmSync(tempDir, { recursive: true, force: true });
  console.log(`\n[done] Rendered ${plan.jobs.length} file(s) -> ${outRoot}`);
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
