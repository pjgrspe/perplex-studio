/**
 * PERPLEX Render: finding (and, only when asked, fetching) the Chrome that photographs the films.
 *
 * Order: CHROME_PATH, then a Chrome, Chromium or Edge installed on this machine, then a Chrome for Testing
 * headless shell cached under ~/.perplex-studio/chrome. When there is none, downloadChrome() fetches
 * Google's chrome-headless-shell for this platform from the official Chrome for Testing endpoint, checks it
 * against the MD5 the storage server publishes, and unzips it with Node's own zlib.
 *
 *   node engine/chrome.mjs            which Chrome would be used
 *   node engine/chrome.mjs --yes      download the headless shell if no Chrome is found
 */
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import nodePath from "node:path";
import zlib from "node:zlib";
import { pathToFileURL } from "node:url";

export const CFT_JSON = "https://googlechromelabs.github.io/chrome-for-testing/last-known-good-versions-with-downloads.json";

/** ~/.perplex-studio/chrome, or PERPLEX_HOME/chrome. */
export function cacheDir(env = process.env, home = os.homedir()) {
  return path.join(env.PERPLEX_HOME || path.join(home, ".perplex-studio"), "chrome");
}

/** The Chrome for Testing platform name for this machine, or null when Google publishes none. */
export function cftPlatform(platform = process.platform, arch = process.arch) {
  if (platform === "win32") return arch === "ia32" ? "win32" : "win64";
  if (platform === "darwin") return arch === "arm64" ? "mac-arm64" : "mac-x64";
  if (platform === "linux") return arch === "x64" ? "linux64" : null;
  return null;
}

/** Where browsers are usually installed, most preferred first. */
export function installedCandidates(platform = process.platform, env = process.env) {
  const path = platform === "win32" ? nodePath.win32 : nodePath.posix;
  if (platform === "win32") {
    const roots = [env.PROGRAMFILES || "C:/Program Files", env["PROGRAMFILES(X86)"] || "C:/Program Files (x86)", env.LOCALAPPDATA].filter(Boolean);
    return [
      ...roots.map((r) => path.join(r, "Google/Chrome/Application/chrome.exe")),
      ...roots.map((r) => path.join(r, "Chromium/Application/chrome.exe")),
      ...roots.map((r) => path.join(r, "Microsoft/Edge/Application/msedge.exe")),
    ];
  }
  if (platform === "darwin") {
    const apps = ["/Applications", path.join(env.HOME || os.homedir(), "Applications")];
    return [
      ...apps.map((a) => path.join(a, "Google Chrome.app/Contents/MacOS/Google Chrome")),
      ...apps.map((a) => path.join(a, "Chromium.app/Contents/MacOS/Chromium")),
      ...apps.map((a) => path.join(a, "Microsoft Edge.app/Contents/MacOS/Microsoft Edge")),
    ];
  }
  const bins = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "microsoft-edge-stable"];
  const dirs = (env.PATH || "/usr/bin:/usr/local/bin").split(":").filter(Boolean);
  for (const d of ["/usr/bin", "/usr/local/bin", "/snap/bin", "/opt/google/chrome"]) if (!dirs.includes(d)) dirs.push(d);
  return [...bins.flatMap((b) => dirs.map((d) => path.join(d, b))), "/opt/google/chrome/chrome"];
}

/** A chrome-headless-shell binary somewhere under dir, or null. */
export function cachedShell(dir, exists = fs.existsSync) {
  if (!exists(dir)) return null;
  let names;
  try {
    names = fs.readdirSync(dir, { recursive: true }).map(String);
  } catch {
    return null;
  }
  const hit = names.filter((f) => /(^|[\\/])chrome-headless-shell(\.exe)?$/.test(f)).sort().pop();
  return hit ? path.join(dir, hit) : null;
}

/**
 * The browser to use: { path, source } with source "env", "installed" or "cached", or null.
 * Pure apart from the file checks, so tests can pass their own `exists`.
 */
export function findChrome({ env = process.env, platform = process.platform, home = os.homedir(), exists = fs.existsSync } = {}) {
  if (env.CHROME_PATH) {
    if (exists(env.CHROME_PATH)) return { path: env.CHROME_PATH, source: "env" };
    throw new Error(`CHROME_PATH points at a missing file: ${env.CHROME_PATH}`);
  }
  for (const c of installedCandidates(platform, env)) if (exists(c)) return { path: c, source: "installed" };
  const shell = cachedShell(cacheDir(env, home), exists);
  if (shell) return { path: shell, source: "cached" };
  return null;
}

export const NO_CHROME = "no Chrome, Chromium or Edge found. Install one, set CHROME_PATH, or run: studio-film.mjs start --yes (downloads Google's Chrome for Testing headless shell, about 130 MB)";

/** findChrome() or a clear error. */
export function requireChrome(opts) {
  const c = findChrome(opts);
  if (!c) throw new Error(NO_CHROME);
  return c.path;
}

async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`GET ${url}: ${r.status}`);
  return r.json();
}

/** What downloadChrome() would fetch: { version, url, bytes, md5 } (md5 base64, from the storage server). */
export async function shellDownloadInfo(platform = cftPlatform()) {
  if (!platform) throw new Error(`Google publishes no Chrome for Testing build for ${process.platform}/${process.arch}; install Chromium and set CHROME_PATH`);
  const j = await getJson(CFT_JSON);
  const stable = j.channels?.Stable;
  const hit = stable?.downloads?.["chrome-headless-shell"]?.find((d) => d.platform === platform);
  if (!hit) throw new Error(`no chrome-headless-shell for ${platform} in ${CFT_JSON}`);
  const url = new URL(hit.url);
  if (url.protocol !== "https:" || url.hostname !== "storage.googleapis.com") throw new Error(`unexpected download host: ${url.hostname}`);
  const head = await fetch(hit.url, { method: "HEAD" });
  if (!head.ok) throw new Error(`HEAD ${hit.url}: ${head.status}`);
  const md5 = /md5=([A-Za-z0-9+/=]+)/.exec(head.headers.get("x-goog-hash") ?? "")?.[1] ?? null;
  return { version: stable.version, url: hit.url, bytes: Number(head.headers.get("content-length")) || null, md5 };
}

/** Unzip a buffer into dir with zlib (stored and deflated entries; refuses paths that leave dir). */
export function unzip(buf, dir) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("not a zip file");
  const count = buf.readUInt16LE(eocd + 10);
  let at = buf.readUInt32LE(eocd + 16);
  const root = path.resolve(dir);
  const files = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(at) !== 0x02014b50) throw new Error("bad zip central directory");
    const method = buf.readUInt16LE(at + 10);
    const csize = buf.readUInt32LE(at + 20);
    const nameLen = buf.readUInt16LE(at + 28);
    const extraLen = buf.readUInt16LE(at + 30);
    const commentLen = buf.readUInt16LE(at + 32);
    const mode = buf.readUInt32LE(at + 38) >>> 16;
    const local = buf.readUInt32LE(at + 42);
    const name = buf.toString("utf8", at + 46, at + 46 + nameLen);
    at += 46 + nameLen + extraLen + commentLen;
    const out = path.resolve(root, name);
    if (out !== root && !out.startsWith(root + path.sep)) throw new Error(`zip entry leaves the folder: ${name}`);
    if (name.endsWith("/")) {
      fs.mkdirSync(out, { recursive: true });
      continue;
    }
    if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error("bad zip entry");
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + csize);
    const data = method === 0 ? raw : method === 8 ? zlib.inflateRawSync(raw) : null;
    if (!data) throw new Error(`unsupported zip method ${method} for ${name}`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, data);
    if (process.platform !== "win32" && mode & 0o111) fs.chmodSync(out, mode & 0o777);
    files.push(out);
  }
  return files;
}

/**
 * Download chrome-headless-shell into ~/.perplex-studio/chrome/<version>. Returns the binary's path.
 * Call it only after the user said yes: it is about 130 MB.
 */
export async function downloadChrome({ log = console.log, env = process.env } = {}) {
  const info = await shellDownloadInfo();
  const dir = path.join(cacheDir(env), info.version);
  const have = cachedShell(dir);
  if (have) return have;
  log(`Downloading Chrome for Testing headless shell ${info.version} (${info.bytes ? Math.round(info.bytes / 1e6) + " MB" : "size unknown"})...`);
  const r = await fetch(info.url);
  if (!r.ok || !r.body) throw new Error(`GET ${info.url}: ${r.status}`);
  const chunks = [];
  let got = 0;
  let shown = 0;
  for await (const c of r.body) {
    chunks.push(c);
    got += c.length;
    if (info.bytes && got / info.bytes >= shown + 0.25) log(`  ${Math.round((shown += 0.25) * 100)}%`);
  }
  const buf = Buffer.concat(chunks.map((c) => Buffer.from(c)));
  if (info.bytes && buf.length !== info.bytes) throw new Error(`download incomplete: ${buf.length} of ${info.bytes} bytes`);
  if (info.md5 && crypto.createHash("md5").update(buf).digest("base64") !== info.md5) throw new Error("download does not match the MD5 published by the server; nothing was installed");
  const tmp = `${dir}.part`;
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  try {
    unzip(buf, tmp);
  } catch (e) {
    // the OS's own tools as a fallback (tar on Windows 10+ and macOS reads zips; unzip on Linux)
    const zip = path.join(tmp, "shell.zip");
    fs.writeFileSync(zip, buf);
    const ok = spawnSync("tar", ["-xf", zip, "-C", tmp]).status === 0 || spawnSync("unzip", ["-q", "-o", zip, "-d", tmp]).status === 0;
    fs.rmSync(zip, { force: true });
    if (!ok) throw new Error(`could not unzip the download: ${e.message}`);
  }
  fs.rmSync(dir, { recursive: true, force: true });
  fs.renameSync(tmp, dir);
  const bin = cachedShell(dir);
  if (!bin) throw new Error("the download did not contain chrome-headless-shell");
  const v = spawnSync(bin, ["--version"], { encoding: "utf8", timeout: 30000 });
  if (process.platform !== "win32" && v.status !== 0) throw new Error(`the downloaded browser does not run: ${v.stderr || v.error?.message}`);
  log(`Chrome ready: ${bin}`);
  return bin;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const found = findChrome();
  if (found) console.log(`${found.source}: ${found.path}`);
  else if (process.argv.includes("--yes")) console.log(await downloadChrome());
  else {
    console.log(NO_CHROME);
    process.exitCode = 1;
  }
}
