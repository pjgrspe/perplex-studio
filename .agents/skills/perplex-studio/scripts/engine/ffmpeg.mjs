/**
 * PERPLEX Render: where FFmpeg is. FFMPEG_PATH (and FFPROBE_PATH) win; otherwise the ffmpeg and ffprobe
 * on PATH. FFmpeg decodes <OffthreadVideo> frames and encodes the film.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export function ffmpegPath(env = process.env) {
  return env.FFMPEG_PATH || "ffmpeg";
}

export function ffprobePath(env = process.env) {
  if (env.FFPROBE_PATH) return env.FFPROBE_PATH;
  if (env.FFMPEG_PATH) {
    const sibling = path.join(path.dirname(env.FFMPEG_PATH), process.platform === "win32" ? "ffprobe.exe" : "ffprobe");
    if (fs.existsSync(sibling)) return sibling;
  }
  return "ffprobe";
}

let known = null;
/** True when ffmpeg runs. */
export function hasFfmpeg() {
  if (known === null) known = spawnSync(ffmpegPath(), ["-version"], { stdio: "ignore", windowsHide: true }).status === 0;
  return known;
}

/** How to install FFmpeg on this OS, in one line. */
export function ffmpegHint(platform = process.platform) {
  if (platform === "win32") return "winget install Gyan.FFmpeg (or set FFMPEG_PATH)";
  if (platform === "darwin") return "brew install ffmpeg (or set FFMPEG_PATH)";
  return "sudo apt install ffmpeg, or your distribution's package (or set FFMPEG_PATH)";
}

export function requireFfmpeg() {
  if (!hasFfmpeg()) throw new Error(`FFmpeg is needed to make the film. Install it: ${ffmpegHint()}`);
  return ffmpegPath();
}
