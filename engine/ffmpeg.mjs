/**
 * PERPLEX Render: where FFmpeg is. FFMPEG_PATH (and FFPROBE_PATH) win; then the ffmpeg on PATH; then the copy
 * `studio-film.mjs start --yes` downloads into ~/.perplex-studio/ffmpeg (no package manager or admin rights needed).
 * FFmpeg decodes <OffthreadVideo> frames and encodes the film. It runs as its own program; PERPLEX does not ship it.
 */
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { unzip } from "./chrome.mjs";

const EXE = process.platform === "win32" ? ".exe" : "";
const runs = (bin) => spawnSync(bin, ["-version"], { stdio: "ignore", windowsHide: true }).status === 0;

/** ~/.perplex-studio/ffmpeg, or PERPLEX_FFMPEG_HOME. */
export function ffmpegCache(env = process.env, home = os.homedir()) {
  return env.PERPLEX_FFMPEG_HOME || path.join(home, ".perplex-studio", "ffmpeg");
}

/** The downloaded ffmpeg, if there is one: { ffmpeg, ffprobe } or null. */
export function cachedFfmpeg(dir = ffmpegCache(), exists = fs.existsSync) {
  if (!exists(dir)) return null;
  const hit = fs.readdirSync(dir, { recursive: true }).map(String).find((f) => path.basename(f) === `ffmpeg${EXE}`);
  if (!hit) return null;
  const ffmpeg = path.join(dir, hit);
  const probe = path.join(path.dirname(ffmpeg), `ffprobe${EXE}`);
  return { ffmpeg, ffprobe: exists(probe) ? probe : null };
}

let resolved = null;
export function ffmpegPath(env = process.env) {
  if (env.FFMPEG_PATH) return env.FFMPEG_PATH;
  if (resolved) return resolved;
  const cached = cachedFfmpeg(ffmpegCache(env));
  resolved = runs("ffmpeg") ? "ffmpeg" : cached ? cached.ffmpeg : "ffmpeg";
  return resolved;
}

export function ffprobePath(env = process.env) {
  if (env.FFPROBE_PATH) return env.FFPROBE_PATH;
  const ff = ffmpegPath(env);
  if (ff !== "ffmpeg") {
    const sibling = path.join(path.dirname(ff), `ffprobe${EXE}`);
    if (fs.existsSync(sibling)) return sibling;
  }
  return "ffprobe";
}

let known = null;
/** True when ffmpeg runs. */
export function hasFfmpeg() {
  if (known === null) known = runs(ffmpegPath());
  return known;
}

/** How to install FFmpeg on this OS, in one line. */
export function ffmpegHint(platform = process.platform) {
  const own = "studio-film.mjs start --yes downloads it for you";
  if (platform === "win32") return `${own} (or: winget install Gyan.FFmpeg, or set FFMPEG_PATH)`;
  if (platform === "darwin") return `${own} (or: brew install ffmpeg, or set FFMPEG_PATH)`;
  return `${own} (or your distribution's ffmpeg package, or set FFMPEG_PATH)`;
}

const fetchOk = async (url) => {
  const r = await fetch(url, { headers: { "User-Agent": "perplex-studio" } });
  if (!r.ok) throw new Error(`GET ${url}: ${r.status}`);
  return r;
};

/** Where this OS's ready-made FFmpeg comes from: { url, bytes?, sha256?, kind, label }. */
export async function ffmpegDownloadInfo(platform = process.platform, arch = process.arch) {
  if (platform === "win32") {
    const url = "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip";
    const sha256 = (await (await fetchOk(`${url}.sha256`)).text()).trim().split(/\s+/)[0];
    const head = await fetch(url, { method: "HEAD" });
    return { url, sha256, bytes: Number(head.headers.get("content-length")) || undefined, kind: "zip", label: "FFmpeg essentials build (gyan.dev)" };
  }
  if (platform === "linux") {
    const plat = arch === "arm64" ? "linuxarm64" : "linux64";
    const base = "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/";
    const sums = (await (await fetchOk(`${base}checksums.sha256`)).text()).split("\n").map((l) => l.trim().split(/\s+/));
    const re = new RegExp(`^ffmpeg-n(\\d+)\\.(\\d+)-latest-${plat}-gpl-[\\d.]+\\.tar\\.xz$`);
    const best = sums.filter(([, n]) => re.test(n ?? "")).sort((a, b) => { const [, x1, y1] = a[1].match(re); const [, x2, y2] = b[1].match(re); return x2 - x1 || y2 - y1; })[0];
    if (!best) throw new Error("no stable FFmpeg build listed for this machine");
    return { url: base + best[1], sha256: best[0], kind: "tar.xz", label: `FFmpeg static build (${best[1]})` };
  }
  if (platform === "darwin") {
    const files = [];
    for (const name of ["ffmpeg", "ffprobe"]) {
      const info = await (await fetchOk(`https://evermeet.cx/ffmpeg/info/${name}/release`)).json();
      files.push({ url: info.download.zip.url, bytes: info.download.zip.size });
    }
    return { url: files[0].url, files, bytes: files.reduce((t, f) => t + f.bytes, 0), kind: "zips", label: "FFmpeg build (evermeet.cx)" };
  }
  throw new Error(`no ready-made FFmpeg for ${platform}; install it with your package manager`);
}

async function download(url, bytes, log) {
  const r = await fetchOk(url);
  const chunks = [];
  let got = 0;
  let shown = 0;
  for await (const c of r.body) {
    chunks.push(Buffer.from(c));
    got += c.length;
    if (bytes && got / bytes >= shown + 0.25) log(`  ${Math.round((shown += 0.25) * 100)}%`);
  }
  const buf = Buffer.concat(chunks);
  if (bytes && buf.length !== bytes) throw new Error(`download incomplete: ${buf.length} of ${bytes} bytes`);
  return buf;
}

/**
 * Download a ready-made FFmpeg into ~/.perplex-studio/ffmpeg and return its path. On a Mac with Homebrew it
 * uses `brew install ffmpeg` instead. Call only after the user said yes.
 */
export async function downloadFfmpeg({ log = console.log, env = process.env } = {}) {
  const dir = ffmpegCache(env);
  const have = cachedFfmpeg(dir);
  if (have && runs(have.ffmpeg)) return have.ffmpeg;
  if (process.platform === "darwin" && spawnSync("brew", ["--version"], { stdio: "ignore" }).status === 0) {
    log("Installing FFmpeg with Homebrew...");
    if (spawnSync("brew", ["install", "ffmpeg"], { stdio: "inherit" }).status === 0 && runs("ffmpeg")) return (resolved = "ffmpeg");
    log("Homebrew could not install it; downloading a ready-made build instead.");
  }
  const info = await ffmpegDownloadInfo();
  log(`Downloading ${info.label}${info.bytes ? ` (${Math.round(info.bytes / 1e6)} MB)` : ""}...`);
  const tmp = `${dir}.part`;
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  const unpackZip = (buf) => {
    try {
      unzip(buf, tmp);
    } catch {
      const zip = path.join(tmp, "dl.zip");
      fs.writeFileSync(zip, buf);
      const ok = spawnSync("tar", ["-xf", zip, "-C", tmp]).status === 0 || spawnSync("unzip", ["-q", "-o", zip, "-d", tmp]).status === 0;
      fs.rmSync(zip, { force: true });
      if (!ok) throw new Error("could not unzip the FFmpeg download");
    }
  };
  if (info.kind === "zips") {
    for (const f of info.files) unpackZip(await download(f.url, f.bytes, log));
  } else {
    const buf = await download(info.url, info.bytes, log);
    if (info.sha256 && crypto.createHash("sha256").update(buf).digest("hex") !== info.sha256.toLowerCase()) throw new Error("the FFmpeg download does not match its published SHA-256; nothing was installed");
    if (info.kind === "zip") unpackZip(buf);
    else {
      const file = path.join(tmp, "dl.tar.xz");
      fs.writeFileSync(file, buf);
      if (spawnSync("tar", ["-xJf", file, "-C", tmp]).status !== 0) throw new Error("could not unpack the FFmpeg download (needs tar with xz)");
      fs.rmSync(file, { force: true });
    }
  }
  for (const f of fs.readdirSync(tmp, { recursive: true }).map(String)) if (/^ff(mpeg|probe)$/.test(path.basename(f))) fs.chmodSync(path.join(tmp, f), 0o755);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.renameSync(tmp, dir);
  const got = cachedFfmpeg(dir);
  if (!got || !runs(got.ffmpeg)) throw new Error("the downloaded FFmpeg does not run");
  resolved = got.ffmpeg;
  known = true;
  log(`FFmpeg ready: ${got.ffmpeg}`);
  return got.ffmpeg;
}

export function requireFfmpeg() {
  if (!hasFfmpeg()) throw new Error(`FFmpeg is needed to make the film. Install it: ${ffmpegHint()}`);
  return ffmpegPath();
}
