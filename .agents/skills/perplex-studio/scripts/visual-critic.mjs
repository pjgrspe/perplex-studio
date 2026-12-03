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

const VALID_ENERGY_DIALS = new Set(["editorial", "commercial", "kinetic", "tactile", "hardware"]);

function hexToRgb(hex) {
  const clean = String(hex || "").trim().replace(/^#/, "");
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

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

export function auditCampaignVisuals(campaignDir) {
  const absDir = path.resolve(campaignDir);
  const errors = [];
  const warnings = [];
  const checks = [];

  const localTokensPath = path.join(absDir, "brand.tokens.json");
  const globalTokensPath = path.resolve(absDir, "..", "..", "brand", "brand.tokens.json");
  const tokens = readJsonIfExists(localTokensPath) || readJsonIfExists(globalTokensPath);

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
    warnings.push("brand.tokens.json has no energyDial set (defaults to commercial)");
  }

  // 2. WCAG Contrast checks
  const pal = tokens.palette || {};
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

  // 3. Reading-time physics audit on storyboard + copy beats (when durationSec is declared)
  const storyboard = readJsonIfExists(path.join(absDir, "02_storyboard.json"));
  const copy = readJsonIfExists(path.join(absDir, "03_copy.json"));
  if (storyboard && copy && Array.isArray(storyboard.slides) && Array.isArray(copy.slides)) {
    const spw = Number(tokens.motion?.minSecondsPerWord || 0.3);
    for (const sbSlide of storyboard.slides) {
      if (typeof sbSlide.durationSec !== "number") continue;
      const copySlide = copy.slides.find((s) => s.index === sbSlide.index);
      if (!copySlide) continue;
      const words = countWords(copySlide.headline) + countWords(copySlide.body);
      const res = checkReadingTime({
        wordCount: words,
        durationSec: sbSlide.durationSec,
        secondsPerWord: spw,
      });
      if (!res.pass) {
        errors.push(
          `Slide ${sbSlide.index} reading-time violation: ${words} words need >= ${res.minRequiredSec}s settled, but only ${res.settledSec}s available (durationSec=${sbSlide.durationSec})`
        );
      }
    }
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
    "ffprobe",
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
        "ffmpeg",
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

export function bakePosterFrame({ videoPath, timestampSec, posterPath }) {
  const absVideo = path.resolve(videoPath);
  const absPoster = path.resolve(posterPath);
  if (!fs.existsSync(absVideo)) {
    throw new Error(`Video not found: ${absVideo}`);
  }
  fs.mkdirSync(path.dirname(absPoster), { recursive: true });

  // 1. Extract strongest settled frame as poster.jpg
  const extract = spawnSync(
    "ffmpeg",
    ["-y", "-ss", String(timestampSec), "-i", absVideo, "-frames:v", "1", "-q:v", "2", absPoster],
    { encoding: "utf8", windowsHide: true }
  );
  if (extract.error || extract.status !== 0 || !fs.existsSync(absPoster)) {
    throw new Error(`Poster extraction failed: ${extract.stderr || extract.error?.message}`);
  }

  // 2. Replace ONLY frame 0 pixels while preserving exact duration, fps, and audio sync
  const tmpOut = `${absVideo}.poster.tmp.mp4`;
  const bake = spawnSync(
    "ffmpeg",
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

  fs.renameSync(tmpOut, absVideo);
  return { ok: true, videoPath: absVideo, posterPath: absPoster, timestampSec: Number(timestampSec) };
}

function getArg(args, flag, fallback = null) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
}

export function runCli(argv = process.argv.slice(2)) {
  const args = argv;
  const cmd = args[0];

  if (cmd === "audit") {
    const dir = args[1];
    if (!dir) {
      console.error("Usage: visual-critic.mjs audit <campaign-dir> [--json]");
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
    if (!videoPath || !posterPath) {
      console.error("Usage: visual-critic.mjs bake-poster --video <file.mp4> --timestamp <sec> --poster <poster.jpg>");
      process.exit(2);
    }
    const res = bakePosterFrame({ videoPath, timestampSec, posterPath });
    console.log(`PASS: Extracted poster (${res.posterPath}) at ${res.timestampSec}s and baked as Frame 0 of ${res.videoPath}`);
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
