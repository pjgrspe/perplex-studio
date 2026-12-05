// PERPLEX Render: tests for the Chrome finder (no downloads), the unzipper, the "@perplex/frames" alias and
// the static server's path safety (render and preview share it).
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { aliases, bundle, FRAMES_SPECIFIER } from "./bundle.mjs";
import { cacheDir, cachedShell, cftPlatform, findChrome, installedCandidates, unzip } from "./chrome.mjs";
import { previewPage, startPreview } from "./preview.mjs";
import { safeJoin, startServer } from "./server.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));

test("findChrome: CHROME_PATH wins, then an installed browser, then the cached headless shell, else null", () => {
  const home = tmp("perplex-home-");
  const env = { PERPLEX_HOME: home, PATH: "" };
  const none = () => false;
  assert.equal(findChrome({ env, platform: "linux", exists: none }), null);
  assert.throws(() => findChrome({ env: { ...env, CHROME_PATH: "/nope/chrome" }, platform: "linux", exists: none }), /CHROME_PATH/);
  assert.deepEqual(findChrome({ env: { ...env, CHROME_PATH: "/x/chrome" }, platform: "linux", exists: (p) => p === "/x/chrome" }), { path: "/x/chrome", source: "env" });
  const edge = installedCandidates("win32", {}).find((p) => p.endsWith("msedge.exe"));
  assert.deepEqual(findChrome({ env, platform: "win32", exists: (p) => p === edge }), { path: edge, source: "installed" });
  const chrome = installedCandidates("win32", {})[0];
  assert.equal(findChrome({ env, platform: "win32", exists: (p) => p === chrome || p === edge }).path, chrome, "Chrome is preferred over Edge");
  assert.ok(installedCandidates("darwin", { HOME: "/Users/a" }).some((p) => p.includes("Google Chrome.app")));
  // a cached shell is found only when nothing is installed
  const bin = path.join(cacheDir(env), "158.0.1.2", "chrome-headless-shell-linux64", "chrome-headless-shell");
  fs.mkdirSync(path.dirname(bin), { recursive: true });
  fs.writeFileSync(bin, "");
  assert.equal(cachedShell(cacheDir(env)), bin);
  assert.deepEqual(findChrome({ env, platform: "linux", exists: (p) => fs.existsSync(p) && p.startsWith(home) }), { path: bin, source: "cached" });
  assert.equal(findChrome({ env, platform: "linux", exists: (p) => p === installedCandidates("linux", env)[0] || (fs.existsSync(p) && p.startsWith(home)) }).source, "installed");
  fs.rmSync(home, { recursive: true, force: true });
});

test("cftPlatform names Google's Chrome for Testing builds", () => {
  assert.equal(cftPlatform("win32", "x64"), "win64");
  assert.equal(cftPlatform("darwin", "arm64"), "mac-arm64");
  assert.equal(cftPlatform("darwin", "x64"), "mac-x64");
  assert.equal(cftPlatform("linux", "x64"), "linux64");
  assert.equal(cftPlatform("linux", "arm64"), null);
});

/** A minimal zip: entries [{ name, data, deflate }]. */
function makeZip(entries) {
  const locals = [];
  const central = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name);
    const data = Buffer.from(e.data ?? "");
    const body = e.deflate ? zlib.deflateRawSync(data) : data;
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(e.deflate ? 8 : 0, 8);
    lh.writeUInt32LE(body.length, 18);
    lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(name.length, 26);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(e.deflate ? 8 : 0, 10);
    ch.writeUInt32LE(body.length, 20);
    ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(name.length, 28);
    ch.writeUInt32LE((0o100755 << 16) >>> 0, 38);
    ch.writeUInt32LE(offset, 42);
    locals.push(lh, name, body);
    central.push(ch, name);
    offset += 30 + name.length + body.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

test("unzip extracts stored and deflated entries and refuses entries that leave the folder", () => {
  const dir = tmp("perplex-unzip-");
  unzip(makeZip([{ name: "shell/" }, { name: "shell/a.txt", data: "stored" }, { name: "shell/b.txt", data: "deflated ".repeat(50), deflate: true }]), dir);
  assert.equal(fs.readFileSync(path.join(dir, "shell/a.txt"), "utf8"), "stored");
  assert.equal(fs.readFileSync(path.join(dir, "shell/b.txt"), "utf8"), "deflated ".repeat(50));
  assert.throws(() => unzip(makeZip([{ name: "../evil.txt", data: "x" }]), dir), /leaves the folder/);
  assert.equal(fs.existsSync(path.join(path.dirname(dir), "evil.txt")), false);
  assert.throws(() => unzip(Buffer.from("not a zip"), dir), /not a zip/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("bundle aliases @perplex/frames (and the legacy name) to our runtime and one React", () => {
  const a = aliases("/nm");
  assert.equal(FRAMES_SPECIFIER, "@perplex/frames");
  assert.equal(a["@perplex/frames"], path.join(HERE, "runtime", "index.tsx"));
  assert.equal(a.remotion, a["@perplex/frames"]);
  assert.equal(a.react, path.join("/nm", "react"));
  assert.equal(a["react-dom"], path.join("/nm", "react-dom"));
});

const MODULES = path.join(HERE, "..", "remotion", "node_modules");
const HAVE_MODULES = ["esbuild", "react", "react-dom"].every((m) => fs.existsSync(path.join(MODULES, m)));

test("a film importing @perplex/frames or the legacy name compiles against our runtime", { skip: !HAVE_MODULES && "no esbuild/react in remotion/node_modules" }, async () => {
  const dir = tmp("perplex-alias-");
  for (const spec of ["@perplex/frames", "remotion"]) {
    const entry = path.join(dir, `${spec.replace(/\W/g, "")}.tsx`);
    fs.writeFileSync(entry, `import { Composition, registerRoot, useCurrentFrame } from "${spec}";\nconst F = () => <div>{useCurrentFrame()}</div>;\nregisterRoot(() => <Composition id="T" component={F} width={10} height={10} fps={30} durationInFrames={2} />);\n`);
    const out = path.join(dir, `out-${spec.replace(/\W/g, "")}`);
    await bundle({ entry, outDir: out, modules: MODULES, minify: false });
    const js = fs.readFileSync(path.join(out, "bundle.js"), "utf8");
    assert.match(js, /PERPLEX|__compositions/, "our runtime host is in the bundle");
    assert.ok(fs.existsSync(path.join(out, "index.html")));
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

test("safeJoin keeps every request inside its folder", () => {
  const root = path.resolve(os.tmpdir(), "perplex-root");
  assert.equal(safeJoin(root, "/a/b.png"), path.join(root, "a", "b.png"));
  assert.equal(safeJoin(root, "/fonts/My%20Font.woff2"), path.join(root, "fonts", "My Font.woff2"));
  for (const bad of ["/../secret.txt", "/a/../../secret", "/%2e%2e/secret", "/%2E%2E%2Fsecret", "/..%5csecret", "/a/%00b", "/C:/Windows/win.ini", "/%E0%A4%A"]) {
    assert.equal(safeJoin(root, bad), null, bad);
  }
});

/** A raw GET with the path exactly as given (fetch would normalise ../ away). */
function rawGet(base, p) {
  const { port } = new URL(base);
  return new Promise((ok, bad) => {
    http.get({ host: "127.0.0.1", port, path: p }, (res) => {
      let body = "";
      res.on("data", (c) => (body += c));
      res.on("end", () => ok({ status: res.statusCode, body }));
    }).on("error", bad);
  });
}

test("the render and preview servers serve the public folder and nothing outside it", async () => {
  const dir = tmp("perplex-serve-");
  const pub = path.join(dir, "public");
  const film = path.join(dir, "film");
  fs.mkdirSync(pub);
  fs.mkdirSync(film);
  fs.writeFileSync(path.join(dir, "secret.txt"), "SECRET");
  fs.writeFileSync(path.join(pub, "ok.txt"), "public file");
  fs.writeFileSync(path.join(film, "index.html"), "<p>film</p>");
  const s = await startServer({ publicDir: pub, bundles: new Map([["b0", film]]) });
  try {
    assert.equal((await rawGet(s.base, "/ok.txt")).body, "public file");
    assert.equal((await rawGet(s.base, "/__perplex/b0/")).body, "<p>film</p>");
    for (const p of ["/../secret.txt", "/%2e%2e/secret.txt", "/..%2fsecret.txt", "/..%5csecret.txt", "/__perplex/b0/../../secret.txt", "/__perplex/b0/%2e%2e/%2e%2e/secret.txt", "/__perplex/nope/x"]) {
      const r = await rawGet(s.base, p);
      assert.notEqual(r.status, 200, p);
      assert.ok(!r.body.includes("SECRET"), p);
    }
    const post = await fetch(`${s.base}/ok.txt`, { method: "POST", body: "x" });
    assert.equal(post.status, 405);
  } finally {
    await s.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("the preview page escapes its title and the preview server refuses traversal", { skip: !HAVE_MODULES && "no esbuild/react in remotion/node_modules" }, async () => {
  assert.ok(!previewPage({ title: "<script>x</script>" }).includes("<script>x</script>"));
  const dir = tmp("perplex-preview-");
  const pub = path.join(dir, "public");
  fs.mkdirSync(pub);
  fs.writeFileSync(path.join(dir, "secret.txt"), "SECRET");
  const entry = path.join(dir, "film.tsx");
  fs.writeFileSync(entry, `import { Composition, registerRoot } from "@perplex/frames";\nregisterRoot(() => <Composition id="T" component={() => null} width={10} height={10} fps={30} durationInFrames={2} />);\n`);
  const p = await startPreview({ entry, comp: "T", publicDir: pub, modules: MODULES, log: () => {} });
  try {
    const home = await rawGet(p.base, "/");
    assert.equal(home.status, 200);
    assert.match(home.body, /PERPLEX Render/);
    assert.equal((await rawGet(p.base, "/__perplex/film/index.html")).status, 200);
    for (const q of ["/../secret.txt", "/%2e%2e/secret.txt", "/__perplex/film/..%2f..%2fsecret.txt", "/__perplex/frame?src=/../secret.txt&t=0"]) {
      const r = await rawGet(p.base, q);
      assert.notEqual(r.status, 200, q);
      assert.ok(!r.body.includes("SECRET"), q);
    }
  } finally {
    await p.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("ffmpeg: a downloaded copy is found in the PERPLEX cache, and the hint offers to download it", async () => {
  const { cachedFfmpeg, ffmpegHint } = await import("./ffmpeg.mjs");
  const fsm = await import("node:fs");
  const pathm = await import("node:path");
  const osm = await import("node:os");
  const dir = fsm.mkdtempSync(pathm.join(osm.tmpdir(), "ff-cache-"));
  assert.equal(cachedFfmpeg(dir), null);
  const exe = process.platform === "win32" ? ".exe" : "";
  fsm.mkdirSync(pathm.join(dir, "ffmpeg-9.1-essentials_build", "bin"), { recursive: true });
  fsm.writeFileSync(pathm.join(dir, "ffmpeg-9.1-essentials_build", "bin", `ffmpeg${exe}`), "");
  fsm.writeFileSync(pathm.join(dir, "ffmpeg-9.1-essentials_build", "bin", `ffprobe${exe}`), "");
  const hit = cachedFfmpeg(dir);
  assert.ok(hit.ffmpeg.endsWith(`ffmpeg${exe}`) && hit.ffprobe.endsWith(`ffprobe${exe}`));
  for (const p of ["win32", "darwin", "linux"]) assert.match(ffmpegHint(p), /start --yes downloads it/);
  fsm.rmSync(dir, { recursive: true, force: true });
});
