#!/usr/bin/env node
/**
 * PERPLEX Studio v2 — Environment & Optional Engine Detector (Zero Dependencies)
 *
 * Probes built-in and optional creative engines (Node, FFmpeg/FFprobe, PERPLEX Render film kit,
 * Hyperframes, Blender CLI, Python, and boolean API availability without ever
 * reading or printing secret values).
 *
 * Usage:
 *   node .agents/skills/perplex-studio/scripts/detect-engines.mjs [--json]
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ffmpegPath, ffprobePath } from "./engine/ffmpeg.mjs";

/**
 * Run `<cmd> <args>` and report availability. A command only counts as available when it exits 0
 * (and, if given, its output matches `versionPattern`): the Windows Store `python` stub prints an
 * install hint and exits 9009, which used to be reported as an installed Python.
 *
 * `viaShell` (Windows only) runs through `cmd.exe /d /c` so npm `.cmd` shims such as `hyperframes`
 * resolve; spawnSync without a shell cannot execute them. Arguments are fixed constants, never user input.
 */
export function probeCommand(cmd, args = ["--version"], { versionPattern = null, viaShell = false, platform = process.platform, spawn = spawnSync } = {}) {
  try {
    const [file, fileArgs] = viaShell && platform === "win32" ? ["cmd.exe", ["/d", "/c", cmd, ...args]] : [cmd, args];
    const res = spawn(file, fileArgs, {
      encoding: "utf8",
      timeout: 4000,
      windowsHide: true,
    });
    if (res.error || res.status !== 0) return { available: false, version: null };
    const raw = `${res.stdout || ""}\n${res.stderr || ""}`.trim();
    const firstLine = raw.split(/\r?\n/).find((l) => l.trim().length > 0) || "";
    if (versionPattern && !versionPattern.test(raw)) return { available: false, version: null };
    return { available: true, version: firstLine.slice(0, 120) || null };
  } catch {
    return { available: false, version: null };
  }
}

const PYTHON_VERSION_RE = /^Python \d+\.\d+/m;

export function probePython(opts = {}) {
  for (const cmd of ["python3", "python", ...((opts.platform ?? process.platform) === "win32" ? ["py"] : [])]) {
    const res = probeCommand(cmd, ["--version"], { ...opts, versionPattern: PYTHON_VERSION_RE });
    if (res.available) return { ...res, command: cmd };
  }
  return { available: false, version: null };
}

function findLocalBinary(cwd, relPath) {
  const full = path.resolve(cwd, relPath);
  return fs.existsSync(full) ? full : null;
}

export function detectEngines(cwd = process.cwd()) {
  const nodeVersion = process.version;
  const ffmpeg = probeCommand(ffmpegPath(), ["-version"]);
  const ffprobe = probeCommand(ffprobePath(), ["-version"]);
  const blender = probeCommand("blender", ["--version"]);
  const hyperframesGlobal = probeCommand("hyperframes", ["--version"], { viaShell: true });
  const hyperframesLocal =
    findLocalBinary(cwd, "node_modules/.bin/hyperframes") ||
    findLocalBinary(cwd, "node_modules/.bin/hyperframes.cmd");
  const python = probePython();

  // the film kit lives in film/; PERPLEX Render needs esbuild + React there
  const filmDir = path.resolve(cwd, "film");
  const filmPkgPath = path.join(filmDir, "package.json");
  const filmInstalled = fs.existsSync(filmPkgPath) && ["esbuild", "react", "react-dom"].every((m) => fs.existsSync(path.join(filmDir, "node_modules", m, "package.json")));

  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
  const elevenLabsConfigured = Boolean(process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_API_KEY.trim().length > 0);
  // the Higgsfield key: set in the environment, or a non-empty ~/.secrets/higgsfield.txt (only its size is looked at)
  const hfFile = path.join(os.homedir(), ".secrets", "higgsfield.txt");
  const higgsfieldConfigured = Boolean(process.env.HIGGSFIELD_KEY?.trim()) || (fs.existsSync(hfFile) && fs.statSync(hfFile).size > 3);

  return {
    cwd,
    core: {
      node: { available: true, version: nodeVersion },
      proceduralAudio: { available: true, engine: "studio-sfx.mjs (pure Node WAV)" },
      threeJs3D: { available: true, engine: "templates/threejs-studio (WebGL PBR)" },
      visualCritic: { available: true, engine: "visual-critic.mjs" },
      filmKit: {
        engine: "PERPLEX Render (scripts/engine)",
        available: filmInstalled,
        projectPresent: fs.existsSync(filmPkgPath),
        path: fs.existsSync(filmPkgPath) ? filmDir : null,
      },
      ffmpeg,
      ffprobe,
    },
    optionalAdapters: {
      hyperframes: {
        available: hyperframesGlobal.available || Boolean(hyperframesLocal),
        version: hyperframesGlobal.version || (hyperframesLocal ? "local node_modules" : null),
      },
      blender,
      python,
      geminiApi: {
        configured: geminiConfigured,
        note: "Boolean check only; secret value is never read or printed.",
      },
      higgsfieldApi: {
        configured: higgsfieldConfigured,
        note: "Generate by API with gen-video.mjs (HappyWan), inside the approved limit. Boolean check only; the key is never read here.",
      },
      elevenLabsApi: {
        configured: elevenLabsConfigured,
        note: "Boolean check only; secret value is never read or printed.",
      },
    },
  };
}

export function runCli(argv = process.argv.slice(2)) {
  const args = argv;
  const asJson = args.includes("--json");
  const cwdFlagIdx = args.indexOf("--cwd");
  const targetCwd = cwdFlagIdx >= 0 && args[cwdFlagIdx + 1] ? path.resolve(args[cwdFlagIdx + 1]) : process.cwd();

  const report = detectEngines(targetCwd);

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log("PERPLEX Studio v2 — Engine Capability Matrix");
  console.log("--------------------------------------------");
  console.log("Built-In Core:");
  console.log(`  [OK] Node.js:           ${report.core.node.version}`);
  console.log(`  [OK] Procedural Audio:  ${report.core.proceduralAudio.engine}`);
  console.log(`  [OK] 3D WebGL Stage:    ${report.core.threeJs3D.engine}`);
  console.log(`  [OK] Visual Critic QA:  ${report.core.visualCritic.engine}`);
  console.log(`  [${report.core.filmKit.available ? "OK" : "--"}] Film kit:          ${report.core.filmKit.available ? "PERPLEX Render ready" : "Not installed (run studio-film.mjs start)"}`);
  console.log(`  [${report.core.ffmpeg.available ? "OK" : "--"}] FFmpeg:            ${report.core.ffmpeg.version || "Not found on PATH"}`);
  console.log(`  [${report.core.ffprobe.available ? "OK" : "--"}] FFprobe:           ${report.core.ffprobe.version || "Not found on PATH"}`);
  console.log("");
  console.log("Optional Pluggable Adapters:");
  console.log(`  [${report.optionalAdapters.hyperframes.available ? "OK" : "--"}] Hyperframes CLI:   ${report.optionalAdapters.hyperframes.version || "Not installed (uses PERPLEX Render fallback)"}`);
  console.log(`  [${report.optionalAdapters.blender.available ? "OK" : "--"}] Blender CLI:       ${report.optionalAdapters.blender.version || "Not installed (uses Three.js PBR fallback)"}`);
  console.log(`  [${report.optionalAdapters.geminiApi.configured ? "OK" : "--"}] Gemini API Key:    ${report.optionalAdapters.geminiApi.configured ? "Key found. Images and video need billing on its project (the free tier makes none); not checked here. No billing: hand the user a prompt pack (quality-budget.md)" : "Not set (uses PERPLEX Render/3D fallback, or a prompt pack the user runs in Gemini or Google Flow)"}`);
  console.log(`  [${report.optionalAdapters.higgsfieldApi.configured ? "OK" : "--"}] Higgsfield API:    ${report.optionalAdapters.higgsfieldApi.configured ? "Key found. Generate by API inside the approved limit: gen-image.mjs (stills) and gen-video.mjs (HappyWan video); --estimate prices for free" : "Not set (put <key id>:<secret> in ~/.secrets/higgsfield.txt, or use a prompt pack)"}`);
  console.log(`  [${report.optionalAdapters.elevenLabsApi.configured ? "OK" : "--"}] ElevenLabs Key:    ${report.optionalAdapters.elevenLabsApi.configured ? "Configured" : "Not set (optional voiceover)"}`);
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
