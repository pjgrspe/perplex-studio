#!/usr/bin/env node
// The website and its heavy media live on the `site` branch, so installing the skill stays small.
// The files sit in their usual places in your working copy; git ignores them on main.
//
//   node tools/site.mjs pull       get the media (after a fresh clone)
//   node tools/site.mjs publish    put the current website online (Cloudflare Pages serves `site` /docs at perplex-studio.pages.dev)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const git = (args, env = {}) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "inherit"], env: { ...process.env, ...env } }).trim();

/** Kept off main. Must match the "site media" block in .gitignore. */
const HEAVY = [
  "remotion/public/showcase/earth/earth-day.webp",
  "remotion/public/showcase/earth/earth-data.webp",
  "docs/earth-day.webp",
  "docs/earth-data.webp",
  "remotion/public/showcase/circle",
  "remotion/public/showcase/perplex-reel/media",
  "remotion/public/showcase/ph-hero/media",
  "remotion/public/showcase/ph-hero/voice",
  "docs/kit",
  "docs/preview",
  "docs/gallery/media",
  "docs/gallery/orrolo/plates",
  "remotion/public/showcase/linden/day.mp4",
  "remotion/public/showcase/linden/cover.jpg",
  "remotion/public/showcase/linden/plan.jpg",
  "remotion/public/showcase/halden/end.jpg",
  "remotion/public/showcase/halden/macro.jpg",
  "remotion/public/showcase/halden/play.mp4",
  "remotion/public/showcase/halden/poster-dark.jpg",
  "remotion/public/showcase/halden/poster-light.jpg",
  "remotion/public/showcase/halden/specs.mp4",
  "remotion/public/showcase/halden/top.jpg",
  "remotion/public/showcase/halden/turntable.mp4",
  "remotion/public/showcase/pelloway/voice",
  "remotion/public/showcase/sandlark/voice",
  "remotion/public/showcase/sandlark/voice-wren.wav",
];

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
