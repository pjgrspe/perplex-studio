#!/usr/bin/env node
// The website and its heavy media live on the `site` branch, so installing the skill stays small.
// The files sit in their usual places in your working copy; git ignores them on main.
//
//   node tools/site.mjs pull       get the media (after a fresh clone)
//   node tools/site.mjs publish    put the current website online (Cloudflare Pages serves `site` /docs at perplex-studio.pages.dev)
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const git = (args, env = {}) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "inherit"], env: { ...process.env, ...env } }).trim();

/** Kept off main. Must match the "site media" block in .gitignore. */
const HEAVY = [
  "film/public/showcase/earth/earth-day.webp",
  "film/public/showcase/earth/earth-data.webp",
  "film/public/showcase/circle",
  "film/public/showcase/perplex-reel/media",
  "film/public/showcase/ph-hero/media",
  "film/public/showcase/ph-hero/voice",
  "docs/kit",
  "docs/preview",
  "docs/gallery/media",
  "docs/gallery/orrolo/plates",
  "film/public/showcase/linden/day.mp4",
  "film/public/showcase/linden/cover.jpg",
  "film/public/showcase/linden/plan.jpg",
  "film/public/showcase/halden/end.jpg",
  "film/public/showcase/halden/macro.jpg",
  "film/public/showcase/halden/play.mp4",
  "film/public/showcase/halden/poster-dark.jpg",
  "film/public/showcase/halden/poster-light.jpg",
  "film/public/showcase/halden/specs.mp4",
  "film/public/showcase/halden/top.jpg",
  "film/public/showcase/halden/turntable.mp4",
  "film/public/showcase/pelloway/voice",
  "film/public/showcase/sandlark/voice",
  "film/public/showcase/sandlark/voice-wren.wav",
];

// Cloudflare tells browsers to keep scripts and styles for hours, so a visitor from before a publish would run
// the old code. Every page links its own .js and .css with a fingerprint of the file (order.js?v=3f9a01c2):
// a changed file gets a new link and is fetched at once; an unchanged one stays cached.
function stampAssets() {
  const docs = path.join(root, "docs");
  const skip = new Set(HEAVY.filter((p) => p.startsWith("docs/")).map((p) => path.join(root, p)));
  const hashes = new Map();
  const hashOf = (file) => {
    if (!hashes.has(file)) hashes.set(file, fs.existsSync(file) ? createHash("sha1").update(fs.readFileSync(file)).digest("hex").slice(0, 8) : null);
    return hashes.get(file);
  };
  let changed = 0;
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (skip.has(p)) continue;
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".html")) {
        const html = fs.readFileSync(p, "utf8");
        const out = html.replace(/(\b(?:src|href)=")([^"?#:]+\.(?:js|css))(?:\?v=[\w]+)?(")/g, (m, a, ref, z) => {
          const file = ref.startsWith("/") ? path.join(docs, ref) : path.resolve(path.dirname(p), ref);
          const h = hashOf(file);
          return h ? `${a}${ref}?v=${h}${z}` : m;
        });
        if (out !== html) { fs.writeFileSync(p, out); changed++; }
      }
    }
  };
  walk(docs);
  console.log(`assets: fingerprints updated in ${changed} page${changed === 1 ? "" : "s"}`);
}

const cmd = process.argv[2];
if (cmd === "pull") {
  git(["fetch", "--depth", "1", "origin", "site"]);
  const have = HEAVY.filter((p) => git(["ls-tree", "FETCH_HEAD", "--", p]));
  git(["restore", "--source", "FETCH_HEAD", "--worktree", "--", ...have]);
  console.log(`PASS: media restored (${have.length} folders)`);
} else if (cmd === "publish") {
  const missing = HEAVY.filter((p) => !fs.existsSync(path.join(root, p)));
  if (missing.length) {
    console.error(`FAIL: run "node tools/site.mjs pull" first; missing ${missing.join(", ")}`);
    process.exit(1);
  }
  stampAssets();
  // A separate index: your own staged changes are left alone. One commit, replaced every time, so old media does not pile up.
  const index = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "site-")), "index");
  const env = { GIT_INDEX_FILE: index };
  git(["read-tree", "--empty"], env);
  git(["-c", "core.safecrlf=false", "add", "-f", "--", "docs", "functions", ...HEAVY.filter((p) => !p.startsWith("docs/")), ":(exclude)*/soundtrack*.wav"], env);
  const commit = git(["commit-tree", git(["write-tree"], env), "-m", `site: ${git(["rev-parse", "--short", "HEAD"])}`]);
  fs.rmSync(path.dirname(index), { recursive: true, force: true });
  git(["push", "--force", "origin", `${commit}:refs/heads/site`]);
  console.log(`PASS: published ${commit.slice(0, 7)}`);
} else {
  console.error("usage: node tools/site.mjs pull | publish");
  process.exit(2);
}
