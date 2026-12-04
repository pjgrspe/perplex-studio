import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const skillRoot = path.join(repoRoot, ".agents", "skills", "perplex-studio");

function listFiles(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full, base));
    else if (entry.isFile()) out.push(path.relative(base, full).replace(/\\/g, "/"));
  }
  return out;
}

/** Locate a real POSIX bash. On Windows, `bash` on PATH may be the WSL launcher, so prefer Git Bash. */
function findBash() {
  if (process.platform !== "win32") {
    return spawnSync("bash", ["--version"]).status === 0 ? "bash" : null;
  }
  const execPath = spawnSync("git", ["--exec-path"], { encoding: "utf8" });
  if (execPath.status !== 0) return null;
  // <git>/mingw64/libexec/git-core -> <git>/bin/bash.exe
  const candidate = path.resolve(execPath.stdout.trim(), "..", "..", "..", "bin", "bash.exe");
  return fs.existsSync(candidate) ? candidate : null;
}

function findPowerShell() {
  // install.ps1 is the Windows installer (install.sh covers macOS/Linux); pwsh on Unix is opt-in.
  if (process.platform !== "win32" && process.env.STUDIO_TEST_PS_E2E !== "1") return null;
  for (const exe of process.platform === "win32" ? ["powershell.exe", "pwsh.exe"] : ["pwsh"]) {
    if (spawnSync(exe, ["-NoProfile", "-Command", "$PSVersionTable.PSVersion.Major"]).status === 0) return exe;
  }
  return null;
}

const posix = (p) => p.replace(/\\/g, "/");
const BASH = findBash();
const PWSH = findPowerShell();
// Git Bash on Windows spawns processes very slowly (minutes for a full install), so the end-to-end
// install.sh run is opt-in there. CI runs it on Linux/macOS. The syntax check always runs.
const RUN_SH_E2E = Boolean(BASH) && (process.platform !== "win32" || process.env.STUDIO_TEST_SH_E2E === "1");

/** Copy the installable parts of the repo to a temp "clone" so installers never touch this checkout. */
function makeTempClone(root) {
  const clone = path.join(root, "clone");
  for (const rel of [".agents", ".claude", "content-studio/scripts", "remotion", "install.sh", "install.ps1"]) {
    fs.cpSync(path.join(repoRoot, rel), path.join(clone, rel), {
      recursive: true,
      filter: (src) => !src.split(path.sep).includes("node_modules"),
    });
  }
  return clone;
}

function assertCleanProjectInstall(target) {
  for (const rel of listFiles(skillRoot)) {
    assert.ok(fs.existsSync(path.join(target, ".agents/skills/perplex-studio", rel)), `missing installed skill file ${rel}`);
    assert.ok(fs.existsSync(path.join(target, ".claude/skills/perplex-studio", rel)), `missing installed claude skill file ${rel}`);
  }
  assert.ok(fs.existsSync(path.join(target, ".claude/commands/studio.md")));
  const brandDir = path.join(target, "content-studio", "brand");
  assert.ok(fs.existsSync(brandDir), "content-studio/brand/ must exist");
  assert.deepEqual(fs.readdirSync(brandDir), [], "content-studio/brand/ must stay empty (white-label install)");
}

test("installers list every skill file and every content-studio wrapper (no manifest drift)", () => {
  const wrappers = fs
    .readdirSync(path.join(repoRoot, "content-studio", "scripts"))
    .filter((f) => f.endsWith(".mjs") && !f.endsWith(".test.mjs"));
  for (const installer of ["install.sh", "install.ps1"]) {
    const src = fs.readFileSync(path.join(repoRoot, installer), "utf8");
    for (const rel of listFiles(skillRoot)) {
      assert.ok(src.includes(`"${rel}"`), `${installer} does not install skill file ${rel}`);
    }
    for (const f of fs.readdirSync(path.join(repoRoot, "remotion", "src", "studio"))) {
      assert.ok(src.includes(`"remotion/src/studio/${f}"`), `${installer} does not install remotion/src/studio/${f}`);
    }
    for (const w of wrappers) {
      assert.ok(src.includes(`content-studio/scripts/${w}`), `${installer} does not install wrapper ${w}`);
    }
  }
});

test("install.sh parses (bash -n)", { skip: !BASH && "bash not available" }, () => {
  const res = spawnSync(BASH, ["-n", posix(path.join(repoRoot, "install.sh"))], { encoding: "utf8" });
  assert.equal(res.status, 0, `install.sh has a syntax error: ${res.stderr}`);
});

test("install.sh project + global installs work into paths with spaces", { skip: !RUN_SH_E2E && "bash e2e disabled (set STUDIO_TEST_SH_E2E=1 on Windows)", timeout: 900000 }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "perplex install sh "));
  try {
    const clone = makeTempClone(root);
    const target = path.join(root, "my project");
    fs.mkdirSync(target);
    const res = spawnSync(BASH, [posix(path.join(clone, "install.sh")), "--target", posix(target)], { encoding: "utf8" });
    assert.equal(res.status, 0, `install.sh failed: ${res.stderr}${res.stdout}`);
    assertCleanProjectInstall(target);

    const fakeHome = path.join(root, "home dir");
    fs.mkdirSync(fakeHome);
    const glob = spawnSync(BASH, [posix(path.join(clone, "install.sh")), "--global"], {
      encoding: "utf8",
      env: { ...process.env, HOME: posix(fakeHome) },
    });
    assert.equal(glob.status, 0, `install.sh --global failed: ${glob.stderr}${glob.stdout}`);
    assert.ok(fs.existsSync(path.join(fakeHome, ".claude/skills/perplex-studio/SKILL.md")));
    assert.ok(fs.existsSync(path.join(fakeHome, ".codex/skills/perplex-studio/scripts/studio-picker.mjs")));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("install.ps1 project install works into a path with spaces", { skip: !PWSH && "PowerShell not available", timeout: 240000 }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "perplex install ps "));
  try {
    const clone = makeTempClone(root);
    const target = path.join(root, "my project");
    fs.mkdirSync(target);
    const res = spawnSync(
      PWSH,
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(clone, "install.ps1"), "-Scope", "Project", "-TargetDir", target],
      { encoding: "utf8" }
    );
    assert.equal(res.status, 0, `install.ps1 failed: ${res.stderr}${res.stdout}`);
    assertCleanProjectInstall(target);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

function assertRemotionPreservation(runInstall, target) {
  const tpl = path.join(target, "remotion", "src", "studio", "SlideRenderer.tsx");
  let res = runInstall(["remotion"]);
  assert.equal(res.status, 0, `install --with-remotion failed: ${res.stderr}${res.stdout}`);
  fs.appendFileSync(tpl, "\n// MY BESPOKE TEMPLATE\n");
  res = runInstall(["remotion"]);
  assert.equal(res.status, 0, `re-install failed: ${res.stderr}${res.stdout}`);
  assert.ok(fs.readFileSync(tpl, "utf8").includes("MY BESPOKE TEMPLATE"), "re-install overwrote customized remotion/ files");
  res = runInstall(["force"]);
  assert.equal(res.status, 0, `forced re-install failed: ${res.stderr}${res.stdout}`);
  assert.ok(!fs.readFileSync(tpl, "utf8").includes("MY BESPOKE TEMPLATE"), "--force-remotion should refresh remotion/ files");
}

test("install.ps1 re-install preserves customized remotion/ files unless -ForceRemotion", { skip: !PWSH && "PowerShell not available", timeout: 240000 }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "perplex install ps remotion "));
  try {
    const clone = makeTempClone(root);
    const target = path.join(root, "proj");
    fs.mkdirSync(target);
    assertRemotionPreservation(
      ([mode]) =>
        spawnSync(
          PWSH,
          ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(clone, "install.ps1"), "-TargetDir", target, mode === "force" ? "-ForceRemotion" : "-WithRemotion"],
          { encoding: "utf8" }
        ),
      target
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("install.sh re-install preserves customized remotion/ files unless --force-remotion", { skip: !RUN_SH_E2E && "bash e2e disabled (set STUDIO_TEST_SH_E2E=1 on Windows)", timeout: 900000 }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "perplex install sh remotion "));
  try {
    const clone = makeTempClone(root);
    const target = path.join(root, "proj");
    fs.mkdirSync(target);
    assertRemotionPreservation(
      ([mode]) =>
        spawnSync(BASH, [posix(path.join(clone, "install.sh")), "--target", posix(target), mode === "force" ? "--force-remotion" : "--with-remotion"], {
          encoding: "utf8",
        }),
      target
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("install.ps1 handles [bracketed] paths and installing into the clone itself", { skip: !PWSH && "PowerShell not available", timeout: 240000 }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "perplex install ps lit "));
  try {
    const clone = makeTempClone(root);
    const target = path.join(root, "client [v2] site");
    fs.mkdirSync(target);
    const ps = (dir) =>
      spawnSync(PWSH, ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(clone, "install.ps1"), "-TargetDir", dir], { encoding: "utf8" });
    let res = ps(target);
    assert.equal(res.status, 0, `bracketed target failed: ${res.stderr}${res.stdout}`);
    assertCleanProjectInstall(target);

    const skillMd = path.join(clone, ".agents/skills/perplex-studio/SKILL.md");
    const before = fs.readFileSync(skillMd, "utf8");
    res = ps(clone);
    assert.equal(res.status, 0, `self-install failed: ${res.stderr}${res.stdout}`);
    assert.match(res.stdout, /\[same\]/);
    assert.equal(fs.readFileSync(skillMd, "utf8"), before, "self-install must not corrupt its own sources");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("install.sh can be run from inside the clone (source == destination)", { skip: !RUN_SH_E2E && "bash e2e disabled (set STUDIO_TEST_SH_E2E=1 on Windows)", timeout: 900000 }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "perplex install sh self "));
  try {
    const clone = makeTempClone(root);
    const res = spawnSync(BASH, [posix(path.join(clone, "install.sh")), "--target", posix(clone)], { encoding: "utf8" });
    assert.equal(res.status, 0, `self-install failed: ${res.stderr}${res.stdout}`);
    assert.match(res.stdout, /\[same\]/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("install.sh skips copying a file onto itself (static check, runs everywhere)", () => {
  const src = fs.readFileSync(path.join(repoRoot, "install.sh"), "utf8");
  assert.match(src, /-ef "\$dest"/);
  const ps = fs.readFileSync(path.join(repoRoot, "install.ps1"), "utf8");
  assert.ok(!/Test-Path \$|Copy-Item -Force -Path|Resolve-Path \$/.test(ps), "install.ps1 must use -LiteralPath");
});
