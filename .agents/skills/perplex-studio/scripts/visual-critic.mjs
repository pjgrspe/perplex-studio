#!/usr/bin/env node
/**
 * PERPLEX Studio v2 — Automated Visual Critic, Contrast/Pacing Gate & Frame-0 Poster Baker
 *
 * Mechanically enforces craft laws before and after rendering:
 *   1. `audit <campaign-dir>`:
 *      - WCAG AA contrast audit on brand.tokens.json palette
 *      - Reading-time physics audit (>= 0.30s/word settled window per beat)
 *      - 9:16 safe-zone & Energy Dial checks
 *      - Rendered PNG header & non-empty integrity verification
 *   2. `inspect-video --video <file.mp4> [--mid-transitions 2.9,5.9] [--out-dir <dir>]`:
 *      - Runs ffprobe to verify dimensions, fps, frame count, yuv420p, and audio track
 *      - Extracts mid-transition stills for visual double-exposure auditing
 *   3. `bake-poster --video <file.mp4> --timestamp <sec> --poster <poster.jpg>`:
 *      - Extracts strongest settled hero frame to poster.jpg
 *      - Replaces ONLY frame 0 pixels via FFmpeg so every social player shows poster.jpg
 *        as its idle thumbnail while preserving exact duration & audio sync
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ffmpegPath, ffprobePath } from "./engine/ffmpeg.mjs";

const VALID_ENERGY_DIALS = new Set(["editorial", "commercial", "kinetic", "tactile", "hardware"]);

function hexToRgb(hex) {
  let clean = String(hex || "").trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(clean)) clean = clean.replace(/./g, "$&$&");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  if (l1 === null || l2 === null) return null;
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2));
}

export function countWords(text) {
  if (!text || typeof text !== "string") return 0;
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function checkReadingTime({ wordCount, durationSec, transitionOverheadSec = 0.5, secondsPerWord = 0.3 }) {
  const settledSec = Math.max(0, Number(durationSec) - Number(transitionOverheadSec));
  const minRequiredSec = Math.max(1.2, Number((wordCount * secondsPerWord).toFixed(2)));
  return {
    pass: settledSec >= minRequiredSec,
    settledSec: Number(settledSec.toFixed(2)),
    minRequiredSec,
  };
}

export function checkVerticalSafeZone({ yTop, yBottom, xRight, width = 1080, height = 1920 }) {
  const minSafeY = Math.round(height * 0.13);
  const maxSafeY = Math.round(height * 0.80);
  const maxLowerRightX = width - 140;
  const issues = [];
  if (yTop < minSafeY) issues.push(`Top y=${yTop}px intrudes above 9:16 top safe zone (${minSafeY}px)`);
  if (yBottom > maxSafeY) issues.push(`Bottom y=${yBottom}px intrudes below 9:16 bottom safe zone (${maxSafeY}px)`);
  if (yBottom > height * 0.5 && xRight > maxLowerRightX) {
    issues.push(`Right edge x=${xRight}px overlaps lower-right engagement rail (> ${maxLowerRightX}px)`);
  }
  return { pass: issues.length === 0, minSafeY, maxSafeY, maxLowerRightX, issues };
}

export function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 24) return null;
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!buf.subarray(0, 8).equals(sig)) return null;
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bytes: buf.length,
  };
}

/** BOM-tolerant JSON read; returns null when the file is absent, throws a path-qualified error when malformed. */
function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, "utf8");
  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(`Invalid JSON in ${filePath}: ${err.message}`);
  }
}

const DEFAULT_CARD_SEC = 5;
const DEFAULT_REEL_FRAMES = 110; // reading window per slide in a reel when the storyboard gives none
const REQUIRED_PALETTE_KEYS = ["paper", "ink", "accent"];
const OPTIONAL_PALETTE_KEYS = ["surface", "darkSurface", "muted", "line"];

/** Words a viewer must read on a slide: the running text (eyebrows/labels are glanceable and excluded). */
export function slideWordCount(copySlide) {
  if (!copySlide) return 0;
  return ["headline", "subline", "body"].reduce((n, key) => n + countWords(copySlide[key]), 0);
}

/** Storyboard slide -> copy slide. Copy files key slides by `id`; older ones use `index`. */
function findCopySlide(copySlides, sbSlide) {
  return (
    (sbSlide.id != null && copySlides.find((s) => s.id === sbSlide.id)) ||
    (sbSlide.index != null && copySlides.find((s) => s.index === sbSlide.index)) ||
    null
  );
}

export function auditCampaignVisuals(campaignDir) {
  const absDir = path.resolve(campaignDir);
  const errors = [];
  const warnings = [];
  const checks = [];

  if (!fs.existsSync(absDir) || !fs.statSync(absDir).isDirectory()) {
    errors.push(`Campaign directory not found: ${absDir}`);
    return { ok: false, errors, warnings, checks };
  }

  let tokens;
  let storyboard;
  let copy;
  try {
    const localTokensPath = path.join(absDir, "brand.tokens.json");
    const globalTokensPath = path.resolve(absDir, "..", "..", "brand", "brand.tokens.json");
    tokens = readJsonIfExists(localTokensPath) || readJsonIfExists(globalTokensPath);
    storyboard = readJsonIfExists(path.join(absDir, "02_storyboard.json"));
    copy = readJsonIfExists(path.join(absDir, "03_copy.json"));
  } catch (err) {
    errors.push(err.message);
    return { ok: false, errors, warnings, checks };
  }

  if (!tokens) {
    errors.push("Missing brand.tokens.json (checked campaign folder and content-studio/brand/)");
    return { ok: false, errors, warnings, checks };
  }

  // 1. Energy Dial check
  if (tokens.energyDial) {
    if (!VALID_ENERGY_DIALS.has(tokens.energyDial)) {
      errors.push(`Invalid energyDial "${tokens.energyDial}" (expected editorial|commercial|kinetic|tactile|hardware)`);
    } else {
      checks.push(`energyDial=${tokens.energyDial}`);
    }
  } else {
    warnings.push("brand.tokens.json has no energyDial set; pacing comes from motion.bpm and the storyboard");
  }

  // 2. WCAG Contrast checks. An unparseable color used to make contrastRatio() return null, which
  //    silently skipped the check; now every palette color must parse.
  const pal = tokens.palette || {};
  for (const key of REQUIRED_PALETTE_KEYS) {
    if (!pal[key]) errors.push(`brand.tokens.json palette.${key} is missing`);
    else if (!hexToRgb(pal[key])) errors.push(`brand.tokens.json palette.${key} "${pal[key]}" is not a #RRGGBB hex color`);
  }
  for (const key of OPTIONAL_PALETTE_KEYS) {
    if (pal[key] && !hexToRgb(pal[key])) errors.push(`brand.tokens.json palette.${key} "${pal[key]}" is not a #RRGGBB hex color`);
  }
  if (pal.paper && pal.ink) {
    const ratio = contrastRatio(pal.paper, pal.ink);
    checks.push(`contrast(paper,ink)=${ratio}:1`);
    if (ratio !== null && ratio < 4.5) {
      errors.push(`WCAG contrast failure: paper (${pal.paper}) vs ink (${pal.ink}) is ${ratio}:1 (minimum 4.5:1)`);
    }
  }
  if (pal.surface && pal.ink) {
    const ratio = contrastRatio(pal.surface, pal.ink);
    checks.push(`contrast(surface,ink)=${ratio}:1`);
    if (ratio !== null && ratio < 4.5) {
      errors.push(`WCAG contrast failure: surface (${pal.surface}) vs ink (${pal.ink}) is ${ratio}:1 (minimum 4.5:1)`);
    }
  }
  if (pal.darkSurface && pal.paper) {
    const ratio = contrastRatio(pal.darkSurface, pal.paper);
    checks.push(`contrast(darkSurface,paper)=${ratio}:1`);
    if (ratio !== null && ratio < 4.5) {
      errors.push(`WCAG contrast failure: darkSurface (${pal.darkSurface}) vs paper (${pal.paper}) is ${ratio}:1 (minimum 4.5:1)`);
    }
  }
  if (pal.accent) {
    const onWhite = contrastRatio(pal.accent, "#FFFFFF");
    const onInk = pal.ink ? contrastRatio(pal.accent, pal.ink) : 0;
    const bestAccent = Math.max(onWhite || 0, onInk || 0);
    checks.push(`accentBestContrast=${bestAccent}:1`);
    if (bestAccent < 3.0) {
      warnings.push(`Accent color (${pal.accent}) has low contrast against both #FFFFFF (${onWhite}:1) and ink (${onInk}:1)`);
    }
  }

  // 3. Reading-time physics audit. Every slide is shown in two windows: as an animated card
  //    (durationSec / cardDurationSec, default 5s) and as a reel beat (reelFramesPerSlide / fps).
  //    Both render the full slide copy, so both must clear the reading floor.
  if (storyboard && copy && Array.isArray(storyboard.slides) && Array.isArray(copy.slides)) {
    const spw = Number(tokens.motion?.minSecondsPerWord || 0.3);
    const fps = Number(storyboard.fps) > 0 ? Number(storyboard.fps) : 30;
    const cardDefault = Number(storyboard.cardDurationSec) > 0 ? Number(storyboard.cardDurationSec) : DEFAULT_CARD_SEC;
    const reelFrames = Number(storyboard.reelFramesPerSlide) > 0 ? Number(storyboard.reelFramesPerSlide) : DEFAULT_REEL_FRAMES;
    const reelSec = reelFrames / fps;
    let checked = 0;
    for (const sbSlide of storyboard.slides) {
      const label = `Slide ${sbSlide.index ?? "?"}${sbSlide.id ? ` (${sbSlide.id})` : ""}`;
      const copySlide = findCopySlide(copy.slides, sbSlide);
      if (!copySlide) {
        warnings.push(`${label}: no matching 03_copy.json slide (by id or index); reading time not checked`);
        continue;
      }
      checked++;
      const words = slideWordCount(copySlide);
      const cardSec = typeof sbSlide.durationSec === "number" ? sbSlide.durationSec : cardDefault;
      const windows = [
        ["card", cardSec, `durationSec=${cardSec}`],
        ["reel", reelSec, `reelFramesPerSlide=${reelFrames} @ ${fps}fps`],
      ];
      for (const [kind, sec, how] of windows) {
        const res = checkReadingTime({ wordCount: words, durationSec: sec, secondsPerWord: spw });
        if (!res.pass) {
          const needFrames = Math.ceil((res.minRequiredSec + 0.5) * fps);
          const fix = kind === "reel" ? `raise reelFramesPerSlide to >= ${needFrames}` : `raise durationSec to >= ${(res.minRequiredSec + 0.5).toFixed(1)}`;
          errors.push(
            `${label} ${kind} reading-time violation: ${words} words need >= ${res.minRequiredSec}s settled, only ${res.settledSec}s available (${how}); cut copy or ${fix}`
          );
        }
      }

      // Optional 9:16 text-box safe-zone check: reelTextBox: { yTop, yBottom, xRight } in 1080x1920 px.
      const box = sbSlide.reelTextBox;
      if (box && [box.yTop, box.yBottom, box.xRight].every((v) => Number.isFinite(Number(v)))) {
        const zone = checkVerticalSafeZone({ yTop: Number(box.yTop), yBottom: Number(box.yBottom), xRight: Number(box.xRight) });
        for (const issue of zone.issues) errors.push(`${label} 9:16 safe zone: ${issue}`);
      }
    }
    checks.push(`readingTime=${checked}/${storyboard.slides.length} slides (card ${cardDefault}s, reel ${reelSec.toFixed(2)}s)`);
  }

  // 4. Rendered PNG still integrity audit (if 05_out/slides exists)
  const slidesOutDir = path.join(absDir, "05_out", "slides");
  if (fs.existsSync(slidesOutDir)) {
    const pngs = fs.readdirSync(slidesOutDir).filter((f) => f.endsWith(".png")).sort();
    for (const file of pngs) {
      const full = path.join(slidesOutDir, file);
      const dims = readPngDimensions(full);
      if (!dims) {
        errors.push(`Corrupt or invalid PNG header: ${file}`);
      } else {
        if (dims.bytes < 8000) {
          warnings.push(`Suspiciously small PNG (${dims.bytes} bytes — possible blank/flat frame): ${file}`);
        }
        checks.push(`${file}=${dims.width}x${dims.height}`);
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings, checks };
}

export function inspectVideo({ videoPath, midTransitions = [], outDir }) {
  const absVideo = path.resolve(videoPath);
  if (!fs.existsSync(absVideo)) {
    throw new Error(`Video not found: ${absVideo}`);
  }
  const probe = spawnSync(
    ffprobePath(),
    ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", absVideo],
    { encoding: "utf8", windowsHide: true }
  );
  if (probe.error || probe.status !== 0) {
    throw new Error(`ffprobe failed: ${probe.stderr || probe.error?.message}`);
  }
  const meta = JSON.parse(probe.stdout);
  const vStream = (meta.streams || []).find((s) => s.codec_type === "video");
  const aStream = (meta.streams || []).find((s) => s.codec_type === "audio");
  if (!vStream) throw new Error("No video stream detected");

  const [fpsNum, fpsDen] = String(vStream.r_frame_rate || "30/1").split("/").map(Number);
  const fps = fpsDen ? Number((fpsNum / fpsDen).toFixed(2)) : 30;
  const durationSec = Number(Number(meta.format?.duration || vStream.duration || 0).toFixed(2));
  const nbFrames = Number(vStream.nb_frames || 0);
  const expectedFrames = Math.round(durationSec * fps);

  const issues = [];
  if (vStream.pix_fmt !== "yuv420p") {
    issues.push(`Pixel format is "${vStream.pix_fmt}" (expected "yuv420p" for universal social playback)`);
  }
  if (nbFrames > 0 && Math.abs(nbFrames - expectedFrames) > Math.max(3, Math.round(fps * 0.25))) {
    issues.push(`Frame count mismatch: nb_frames=${nbFrames} vs expected ~${expectedFrames} (${durationSec}s * ${fps}fps)`);
  }

  const extracted = [];
  if (midTransitions.length > 0) {
    const targetDir = path.resolve(outDir || path.join(path.dirname(absVideo), "qa_frames"));
    fs.mkdirSync(targetDir, { recursive: true });
    for (const ts of midTransitions) {
      const frameFile = path.join(targetDir, `mid-${String(ts).replace(/\./g, "_")}.png`);
      const ex = spawnSync(
        ffmpegPath(),
        ["-y", "-ss", String(ts), "-i", absVideo, "-frames:v", "1", frameFile],
        { encoding: "utf8", windowsHide: true }
      );
      if (ex.status === 0 && fs.existsSync(frameFile)) {
        extracted.push(frameFile);
      } else {
        issues.push(`Failed to extract mid-transition frame at ${ts}s`);
      }
    }
  }

  return {
    ok: issues.length === 0,
    videoPath: absVideo,
    width: vStream.width,
    height: vStream.height,
    fps,
    durationSec,
    nbFrames,
    pixFmt: vStream.pix_fmt,
    hasAudio: Boolean(aStream),
    extractedFrames: extracted,
    issues,
  };
}

/** Measure frame 0 luminance mean & std to detect whether frame 0 already carries visual hook content. */
function inspectFrame0(absVideo) {
  const w = 96, h = 96;
  const r = spawnSync(
    ffmpegPath(),
    ["-v", "error", "-i", absVideo, "-frames:v", "1", "-vf", `scale=${w}:${h},format=gray`, "-f", "rawvideo", "-"],
    { windowsHide: true, maxBuffer: 1 << 22 }
  );
  if (r.error || r.status !== 0 || !r.stdout || r.stdout.length < w * h) {
    return { carriesHook: true, mean: 128, std: 50 };
  }
  const buf = r.stdout;
  const n = w * h;
  let sum = 0, sq = 0;
  for (let i = 0; i < n; i++) {
    sum += buf[i];
    sq += buf[i] * buf[i];
  }
  const mean = sum / n;
  const std = Math.sqrt(Math.max(0, sq / n - mean * mean));
  // Blank/black fade-in frame has very low brightness AND very low contrast; anything richer carries the hook.
  return { carriesHook: !(mean < 35 && std < 12), mean, std };
}

export function bakePosterFrame({ videoPath, timestampSec, posterPath, overwriteFrame0 = false, force = false }) {
  const absVideo = path.resolve(videoPath);
  const absPoster = path.resolve(posterPath);
  if (!fs.existsSync(absVideo)) {
    throw new Error(`Video not found: ${absVideo}`);
  }
  const ts = Number(timestampSec);
  if (!Number.isFinite(ts) || ts < 0) {
    throw new Error(`--timestamp must be a non-negative number of seconds (got "${timestampSec}")`);
  }
  // A timestamp past the end makes ffmpeg exit 0 with no frame, which used to surface as a cryptic failure.
  const probe = spawnSync(
    ffprobePath(),
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", absVideo],
    { encoding: "utf8", windowsHide: true }
  );
  if (probe.error) {
    throw new Error(`ffprobe not available (${probe.error.message}); install FFmpeg to bake posters`);
  }
  const durationSec = Number(String(probe.stdout || "").trim());
  if (Number.isFinite(durationSec) && durationSec > 0 && ts >= durationSec) {
    throw new Error(`--timestamp ${ts}s is past the end of the video (${durationSec.toFixed(2)}s long)`);
  }
  fs.mkdirSync(path.dirname(absPoster), { recursive: true });

  // 1. Extract strongest settled frame as poster.jpg
  const extract = spawnSync(
    ffmpegPath(),
    ["-y", "-ss", String(timestampSec), "-i", absVideo, "-frames:v", "1", "-q:v", "2", absPoster],
    { encoding: "utf8", windowsHide: true }
  );
  if (extract.error || extract.status !== 0 || !fs.existsSync(absPoster)) {
    throw new Error(`Poster extraction failed: ${extract.stderr || extract.error?.message}`);
  }

  // 2. Default: write the poster as a separate file only (never overwrite frame 0 unless opted in AND frame 0 is blank).
  if (!overwriteFrame0) {
    return { ok: true, videoPath: absVideo, posterPath: absPoster, timestampSec: ts, overwroteFrame0: false };
  }
  const f0 = inspectFrame0(absVideo);
  if (f0.carriesHook && !force) {
    throw new Error(
      `Refusing to overwrite frame 0 of ${path.basename(absVideo)}: frame 0 carries the opening hook ` +
      `(mean=${f0.mean.toFixed(1)}, std=${f0.std.toFixed(1)}). Keep the poster as a separate file (${absPoster}), ` +
      `or pass --force if you really want to replace a non-blank frame 0.`
    );
  }

  // 3. Opt-in frame-0 replace (only for blank fade-in openings or explicit --force)
  const tmpOut = `${absVideo}.poster.tmp.mp4`;
  const bake = spawnSync(
    ffmpegPath(),
    [
      "-y",
      "-i",
      absVideo,
      "-i",
      absPoster,
      "-filter_complex",
      "[0:v][1:v]overlay=0:0:enable='eq(n,0)',format=yuv420p[v]",
      "-map",
      "[v]",
      "-map",
      "0:a?",
      "-c:v",
      "libx264",
      "-crf",
      "18",
      "-preset",
      "medium",
      "-pix_fmt",
      "yuv420p",
      "-color_range",
      "tv",
      "-c:a",
      "copy",
      "-movflags",
      "+faststart",
      tmpOut,
    ],
    { encoding: "utf8", windowsHide: true }
  );
  if (bake.error || bake.status !== 0 || !fs.existsSync(tmpOut)) {
    if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
    throw new Error(`Frame-0 poster bake failed: ${bake.stderr || bake.error?.message}`);
  }

  // Windows refuses a rename over a file another program has open; copy instead, and never leave the temp file behind
  try {
    fs.renameSync(tmpOut, absVideo);
  } catch {
    try {
      fs.copyFileSync(tmpOut, absVideo);
    } finally {
      fs.rmSync(tmpOut, { force: true });
    }
  }
  return { ok: true, videoPath: absVideo, posterPath: absPoster, timestampSec: ts, overwroteFrame0: true };
}

function getArg(args, flag, fallback = null) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
}

export function runCli(argv = process.argv.slice(2)) {
  try {
    return runCliInner(argv);
  } catch (err) {
    console.error(`FAIL: ${err.message}`);
    process.exit(1);
  }
}

function runCliInner(argv) {
  const args = argv;
  if (!args.length || args.includes("--help") || args.includes("-h")) {
    console.log([
      "Usage: node visual-critic.mjs <command> [options]",
      "  audit <campaign-dir> [--json]",
      "  inspect-video --video <file.mp4> [--mid-transitions 2.9,5.9] [--out-dir <dir>]",
      "  bake-poster --video <file.mp4> --poster <poster.jpg> [--timestamp 2.0] [--overwrite-frame-0 [--force]]",
      "    Default writes the poster image as a separate file and leaves frame 0 untouched.",
      "    --overwrite-frame-0 refuses if frame 0 already carries the opening hook (unless --force).",
      "Exit codes: 0 pass / --help, 1 check failed or runtime error, 2 bad arguments.",
    ].join("\n"));
    process.exit(args.includes("--help") || args.includes("-h") ? 0 : 2);
  }
  const cmd = args[0];

  if (cmd === "audit") {
    const dir = args[1];
    if (!dir) {
      console.error("Usage: visual-critic.mjs audit <campaign-dir> [--json]");
      process.exit(2);
    }
    if (!fs.existsSync(path.resolve(dir))) {
      console.error(`FAIL: Campaign directory not found: ${path.resolve(dir)}`);
      process.exit(2);
    }
    const result = auditCampaignVisuals(dir);
    if (args.includes("--json")) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(`Visual Critic Audit: ${path.resolve(dir)}`);
      if (result.checks.length) console.log(`  Checks: ${result.checks.join(" | ")}`);
      for (const w of result.warnings) console.log(`  WARN: ${w}`);
      for (const e of result.errors) console.error(`  FAIL: ${e}`);
      console.log(result.ok ? "PASS: Visual Critic checks passed." : "FAIL: Visual Critic found blocking issues.");
    }
    process.exit(result.ok ? 0 : 1);
  }

  if (cmd === "inspect-video") {
    const videoPath = getArg(args, "--video");
    const midRaw = getArg(args, "--mid-transitions", "");
    const outDir = getArg(args, "--out-dir");
    if (!videoPath) {
      console.error("Usage: visual-critic.mjs inspect-video --video <file.mp4> [--mid-transitions 2.9,5.9] [--out-dir <dir>]");
      process.exit(2);
    }
    const midTransitions = midRaw
      ? midRaw.split(",").map((s) => Number(s.trim())).filter((n) => !Number.isNaN(n) && n >= 0)
      : [];
    const res = inspectVideo({ videoPath, midTransitions, outDir });
    console.log(JSON.stringify(res, null, 2));
    process.exit(res.ok ? 0 : 1);
  }

  if (cmd === "bake-poster") {
    const videoPath = getArg(args, "--video");
    const timestampSec = getArg(args, "--timestamp", "2.0");
    const posterPath = getArg(args, "--poster");
    const overwriteFrame0 = args.includes("--overwrite-frame-0");
    const force = args.includes("--force");
    if (!videoPath || !posterPath) {
      console.error("Usage: visual-critic.mjs bake-poster --video <file.mp4> --timestamp <sec> --poster <poster.jpg> [--overwrite-frame-0 [--force]]");
      process.exit(2);
    }
    const res = bakePosterFrame({ videoPath, timestampSec, posterPath, overwriteFrame0, force });
    if (res.overwroteFrame0) {
      console.log(`PASS: Extracted poster (${res.posterPath}) at ${res.timestampSec}s and baked as Frame 0 of ${res.videoPath}`);
    } else {
      console.log(`PASS: Extracted poster (${res.posterPath}) at ${res.timestampSec}s (separate file only; frame 0 of ${path.basename(res.videoPath)} preserved)`);
    }
    return;
  }

  console.error("Usage: visual-critic.mjs <audit|inspect-video|bake-poster> ...");
  process.exit(2);
}

function resolveRealPath(filePath) {
  try {
    return fs.realpathSync(filePath);
  } catch {
    return path.resolve(filePath);
  }
}

const isMain =
  Boolean(process.argv[1]) &&
  resolveRealPath(process.argv[1]) === resolveRealPath(fileURLToPath(import.meta.url));
if (isMain) {
  runCli();
}
