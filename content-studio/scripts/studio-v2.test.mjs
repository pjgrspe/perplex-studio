import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { detectEngines } from "./detect-engines.mjs";
import {
  buildDefaultCueSheet,
  decodePcm16WavBuffer,
  encodeStereoWav,
  mixExternalBgmWithFfmpeg,
  renderCueSheetToPcm,
} from "./studio-sfx.mjs";
import {
  auditCampaignVisuals,
  checkReadingTime,
  checkVerticalSafeZone,
  contrastRatio,
} from "./visual-critic.mjs";
import { checkTiming, duckGain, mix, prepareClip, resample, validateVoiceover } from "./studio-voice.mjs";
import { copyMissing, findFilmDir, pickFrames, staleScores } from "./studio-film.mjs";
import { kitStatus, lintArrangement, parseNote, readManifest, renderArrangement, SR } from "./studio-beat.mjs";
import { aiTells } from "./validate-campaign.mjs";
import { buildBrandArtifacts } from "./studio-picker.mjs";
import { analyzeRepoBrand, buildAbsorbedProposals, lockAbsorbedBrand } from "./absorb-brand.mjs";

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));

// FFmpeg is optional at runtime; tests that need it skip (not fail) on machines without it.
const HAS_FFMPEG = spawnSync("ffmpeg", ["-version"]).status === 0 && spawnSync("ffprobe", ["-version"]).status === 0;

test("detectEngines probes core capabilities without leaking secrets", () => {
  const report = detectEngines(process.cwd());
  assert.equal(report.core.node.available, true);
  assert.equal(report.core.proceduralAudio.available, true);
  assert.equal(report.core.threeJs3D.available, true);
  assert.equal(typeof report.optionalAdapters.geminiApi.configured, "boolean");
  assert.equal("apiKey" in report.optionalAdapters.geminiApi, false);
});

test("studio-sfx synthesizes valid RIFF/WAVE stereo PCM and normalized RMS frames", () => {
  const sheet = buildDefaultCueSheet({ energy: "hardware", durationSec: 4, bpm: 120, fps: 30 });
  const pcm = renderCueSheetToPcm(sheet);
  const wav = encodeStereoWav(pcm.left, pcm.right, pcm.sampleRate);

  assert.equal(wav.subarray(0, 4).toString("ascii"), "RIFF");
  assert.equal(wav.subarray(8, 12).toString("ascii"), "WAVE");
  assert.equal(pcm.energyData.totalFrames, 120);
  assert.equal(pcm.energyData.rms.length, 120);
  const maxRms = Math.max(...pcm.energyData.rms);
  const minRms = Math.min(...pcm.energyData.rms);
  assert.ok(maxRms > 0.9 && maxRms <= 1.0, `Expected normalized max RMS near 1, got ${maxRms}`);
  assert.ok(minRms >= 0, `Expected non-negative RMS, got ${minRms}`);
});

test("visual-critic contrast, reading-time, and 9:16 safe-zone rules enforce craft laws", () => {
  assert.equal(contrastRatio("#FFFFFF", "#000000"), 21);
  assert.ok(contrastRatio("#FFFFFF", "#0A0A0A") >= 19 && contrastRatio("#FFFFFF", "#0A0A0A") <= 21);
  assert.ok(contrastRatio("#EEEEEE", "#CCCCCC") < 4.5);

  const fastFail = checkReadingTime({ wordCount: 14, durationSec: 3.0 });
  assert.equal(fastFail.pass, false);

  const settledPass = checkReadingTime({ wordCount: 8, durationSec: 3.2 });
  assert.equal(settledPass.pass, true);

  const badTop = checkVerticalSafeZone({ yTop: 120, yBottom: 600, xRight: 800 });
  assert.equal(badTop.pass, false);

  const badRightRail = checkVerticalSafeZone({ yTop: 1100, yBottom: 1400, xRight: 1020 });
  assert.equal(badRightRail.pass, false);

  const safeBox = checkVerticalSafeZone({ yTop: 320, yBottom: 1450, xRight: 900 });
  assert.equal(safeBox.pass, true);
});

test("visual-critic auditCampaignVisuals catches low contrast and reading-time violations", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-critic-"));
  try {
    fs.writeFileSync(
      path.join(tmpDir, "brand.tokens.json"),
      JSON.stringify({
        brandName: "Low Contrast Test",
        energyDial: "hardware",
        palette: { paper: "#D0D0D0", ink: "#B8B8B8", accent: "#D9480F" },
      })
    );
    fs.writeFileSync(
      path.join(tmpDir, "02_storyboard.json"),
      JSON.stringify({ slides: [{ index: 1, durationSec: 2.0 }] })
    );
    fs.writeFileSync(
      path.join(tmpDir, "03_copy.json"),
      JSON.stringify({
        slides: [
          { index: 1, headline: "This headline has way too many words to read quickly", body: "And more words here." },
        ],
      })
    );

    const res = auditCampaignVisuals(tmpDir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes("WCAG contrast failure")));
    assert.ok(res.errors.some((e) => e.includes("reading-time violation")));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("studio-picker buildBrandArtifacts persists energyDial and motion defaults", () => {
  const { tokens, brandMarkdown } = buildBrandArtifacts({
    brandName: "Kinetic Labs",
    handle: "kineticlabs",
    energyDial: "hardware",
    palette: { paper: "#F3F2EE", ink: "#0C0D10", accent: "#D9480F" },
  });
  assert.equal(tokens.energyDial, "hardware");
  assert.equal(tokens.motion.bpm, 120);
  assert.equal(tokens.motion.minSecondsPerWord, 0.3);
  assert.ok(brandMarkdown.includes("`hardware`"));
});

test("studio-sfx mixes external BGM + SFX via FFmpeg and extracts real 48kHz RMS energy", { skip: !HAS_FFMPEG && "ffmpeg not installed" }, () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-bgm-"));
  try {
    // Generate small synthetic source BGM & SFX WAVs to test the real FFmpeg mixing pipeline cleanly offline
    const bgmPcm = renderCueSheetToPcm(buildDefaultCueSheet({ energy: "kinetic", durationSec: 3, bpm: 128, fps: 30 }));
    const sfxPcm = renderCueSheetToPcm(buildDefaultCueSheet({ energy: "hardware", durationSec: 1, bpm: 120, fps: 30 }));
    const bgmFile = path.join(tmpDir, "source-bgm.wav");
    const sfxFile = path.join(tmpDir, "hit-sfx.wav");
    const outWav = path.join(tmpDir, "mastered.wav");
    const outEnergy = path.join(tmpDir, "energy.json");

    fs.writeFileSync(bgmFile, encodeStereoWav(bgmPcm.left, bgmPcm.right, bgmPcm.sampleRate));
    fs.writeFileSync(sfxFile, encodeStereoWav(sfxPcm.left, sfxPcm.right, sfxPcm.sampleRate));

    const res = mixExternalBgmWithFfmpeg({
      bgmPath: bgmFile,
      startSec: 0.25,
      durationSec: 2,
      bgmDb: -2,
      fps: 30,
      bpm: 128,
      energy: "kinetic",
      sfxCues: [{ file: sfxFile, atSec: 0.5, db: -6 }],
      outPath: outWav,
      energyOutPath: outEnergy,
    });

    assert.equal(res.sampleRate, 48000);
    assert.equal(res.sfxCount, 1);
    assert.equal(res.energyData.totalFrames, 60);
    assert.equal(res.energyData.rms.length, 60);
    assert.ok(fs.existsSync(outWav));
    assert.ok(fs.existsSync(outEnergy));

    const decoded = decodePcm16WavBuffer(fs.readFileSync(outWav));
    assert.equal(decoded.sampleRate, 48000);
    assert.equal(decoded.numChannels, 2);
    assert.ok(decoded.left.length >= 48000 * 1.9);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("absorb-brand extracts existing light-mode repo palette, custom fonts, logos and passes visual-critic", () => {
  const repoDir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-absorb-light-"));
  try {
    fs.mkdirSync(path.join(repoDir, "styles"), { recursive: true });
    fs.mkdirSync(path.join(repoDir, "public"), { recursive: true });
    fs.writeFileSync(
      path.join(repoDir, "package.json"),
      JSON.stringify({
        name: "acme-cloud-web",
        description: "Developer edge deployment platform",
        dependencies: { "@fontsource/plus-jakarta-sans": "^5.0.0" },
      })
    );
    fs.writeFileSync(
      path.join(repoDir, "index.html"),
      `<!doctype html><html><head><title>Acme Cloud — Edge Platform</title><link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@600;700&family=JetBrains+Mono:wght@400&display=swap" rel="stylesheet"></head><body></body></html>`
    );
    fs.writeFileSync(
      path.join(repoDir, "styles", "globals.css"),
      `:root { --bg: #faf9f6; --ink: #111827; --accent: #2563eb; --surface: #ffffff; --muted: #6b7280; --border: #e5e7eb; }`
    );
    fs.writeFileSync(path.join(repoDir, "public", "logo.svg"), `<svg></svg>`);
    fs.writeFileSync(path.join(repoDir, "public", "logo-light.svg"), `<svg></svg>`);
    fs.writeFileSync(path.join(repoDir, "DESIGN.md"), `# Acme Cloud Design System\n`);

    const report = analyzeRepoBrand(repoDir);
    assert.equal(report.detected, true);
    assert.equal(report.confidence, "high");
    assert.equal(report.polarity, "light");
    assert.equal(report.brandName, "Acme Cloud");
    assert.equal(report.palette.paper, "#FAF9F6");
    assert.equal(report.palette.ink, "#111827");
    assert.equal(report.palette.accent, "#2563EB");
    assert.ok(report.typography.display.includes("Space Grotesk"));
    assert.ok(report.typography.sans.includes("Plus Jakarta Sans"));
    assert.ok(report.typography.mono.includes("JetBrains Mono"));
    assert.equal(report.logos.ink, "public/logo.svg");
    assert.equal(report.logos.light, "public/logo-light.svg");
    assert.ok(report.existingDocs.includes("DESIGN.md"));

    const proposals = buildAbsorbedProposals(report);
    assert.equal(proposals.directions[0].id, "keep-existing-brand");
    assert.equal(proposals.directions[0].recommended, true);
    assert.ok(proposals.directions[0].customTypography.display.includes("Space Grotesk"));

    const outBrandDir = path.join(repoDir, "content-studio", "brand");
    const locked = lockAbsorbedBrand(report, outBrandDir);
    assert.equal(locked.tokens.palette.accent, "#2563EB");
    assert.ok(locked.tokens.typography.display.includes("Space Grotesk"));
    assert.equal(locked.tokens.logo.ink, "public/logo.svg");

    const critic = auditCampaignVisuals(outBrandDir);
    assert.equal(critic.ok, true, `Expected visual-critic pass, got: ${critic.errors.join("; ")}`);
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
  }
});

test("absorb-brand handles dark-mode existing repos without contrast failures", () => {
  const repoDir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-absorb-dark-"));
  try {
    fs.writeFileSync(
      path.join(repoDir, "styles.css"),
      `:root { --bg: #09090b; --surface: #121216; --text: #f5f4f0; --accent: #c8102e; --accent-fg: #ffffff; --font-display: 'Inter Tight', sans-serif; }
[data-theme="alt1"] { --accent-fg: #ffffff; }
[data-theme="alt2"] { --accent-fg: #ffffff; }`
    );
    const report = analyzeRepoBrand(repoDir);
    assert.equal(report.polarity, "dark");
    assert.equal(report.palette.paper, "#09090B");
    assert.equal(report.palette.ink, "#F5F4F0");
    assert.equal(report.palette.surface, "#121216");
    assert.equal(report.palette.accent, "#C8102E");

    const outBrandDir = path.join(repoDir, "content-studio", "brand");
    lockAbsorbedBrand(report, outBrandDir);
    const critic = auditCampaignVisuals(outBrandDir);
    assert.equal(critic.ok, true, `Expected dark-mode visual-critic pass, got: ${critic.errors.join("; ")}`);
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
  }
});

test("CLI scripts execute cleanly when invoked through a symlinked skill directory", () => {
  const thisDir = path.dirname(fileURLToPath(import.meta.url));
  const repoRoot = path.resolve(thisDir, "..", "..");
  const realScriptsDir = path.join(repoRoot, ".agents", "skills", "perplex-studio", "scripts");
  const wrapperScriptsDir = path.join(repoRoot, "content-studio", "scripts");

  // 1. Mechanical constraint: every CLI script with an argv[1] entrypoint check must resolve symlinks via realpathSync
  const scriptFiles = [
    ...fs.readdirSync(realScriptsDir).filter((f) => f.endsWith(".mjs")).map((f) => path.join(realScriptsDir, f)),
    ...fs.readdirSync(wrapperScriptsDir).filter((f) => f.endsWith(".mjs") && !f.endsWith(".test.mjs")).map((f) => path.join(wrapperScriptsDir, f)),
  ];
  for (const file of scriptFiles) {
    const src = fs.readFileSync(file, "utf8");
    if (src.includes("process.argv[1]")) {
      assert.ok(
        src.includes("realpathSync"),
        `${path.relative(repoRoot, file)} compares process.argv[1] without fs.realpathSync (breaks when run via symlink)`
      );
    }
  }

  // 2. Runtime verification: invoke a canonical script through a real symlink/junction when filesystem allows it
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-symlink-"));
  const linkDir = path.join(tmpDir, "linked-scripts");
  try {
    let linked = false;
    try {
      fs.symlinkSync(realScriptsDir, linkDir, process.platform === "win32" ? "junction" : "dir");
      linked = true;
    } catch (err) {
      if (err?.code !== "EPERM" && err?.code !== "EACCES") throw err;
    }
    const targetScript = linked
      ? path.join(linkDir, "detect-engines.mjs")
      : path.join(realScriptsDir, "detect-engines.mjs");
    const res = spawnSync(process.execPath, [targetScript, "--json"], { encoding: "utf8" });
    assert.equal(res.status, 0, `Expected exit 0, got ${res.status}: ${res.stderr}`);
    assert.ok(
      res.stdout.trim().length > 0,
      "Script produced empty stdout when run directly (isDirectRun/isMain bug)"
    );
    const parsed = JSON.parse(res.stdout);
    assert.equal(parsed.core.node.available, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("skill package contains zero pipe-to-shell commands or raw.githubusercontent.com download URLs", () => {
  const thisDir = path.dirname(fileURLToPath(import.meta.url));
  const skillRoot = path.resolve(thisDir, "..", "..", ".agents", "skills", "perplex-studio");

  function walk(dir) {
    const out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(full));
      else if (entry.isFile()) out.push(full);
    }
    return out;
  }

  const forbidden = [
    /curl\s+[^|\n]*\|\s*(ba)?sh/i,
    /\birm\b[^|\n]*\|\s*iex\b/i,
    /raw\.githubusercontent\.com/i,
  ];

  for (const file of walk(skillRoot)) {
    const content = fs.readFileSync(file, "utf8");
    for (const re of forbidden) {
      assert.equal(
        re.test(content),
        false,
        `Forbidden remote pipe-to-shell or raw GitHub download URL found in ${path.relative(skillRoot, file)}`
      );
    }
  }
});

test("studio-voice installs nothing without consent and remembers a no", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "voice-"));
  const env = { ...process.env, PERPLEX_VOICE_HOME: path.join(dir, "home") };
  const run = (...args) => spawnSync(process.execPath, [path.join(scriptsDir, "studio-voice.mjs"), ...args, "--brand", path.join(dir, "brand")], { encoding: "utf8", env });
  assert.equal(run("setup", "qwen").status, 2);
  assert.equal(fs.existsSync(env.PERPLEX_VOICE_HOME), false);
  assert.equal(run("lock", "none").status, 0);
  assert.equal(JSON.parse(run("status", "--json").stdout).brand.engine, "none");
  assert.equal(run("lock", "qwen", "--voice", "nobody").status, 2);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("studio-voice places lines on beats, flags collisions and ducks music only around speech", () => {
  const lines = validateVoiceover({ bpm: 120, lines: [{ atBeat: 4, text: "one" }, { atSec: 3, text: "two" }] });
  assert.deepEqual(lines.map((l) => l.start), [2, 3]);
  assert.throws(() => validateVoiceover({ lines: [{ atBeat: 1, text: "no bpm" }] }), /bpm/);
  const clips = [{ id: "line 1", text: "a", start: 2, end: 3.2 }, { id: "line 2", text: "b", start: 3, end: 4 }];
  assert.match(checkTiming(clips)[0], /line 1 runs 0.20s into line 2/);
  assert.equal(duckGain(0.5, clips), 1);
  assert.ok(duckGain(2.5, clips) < 0.4);
  const tone = Float32Array.from({ length: 24000 }, (_, i) => (i > 6000 && i < 18000 ? 0.2 * Math.sin(i / 10) : 0));
  const wav = decodePcm16WavBuffer(encodeStereoWav(tone, tone, 24000));
  const clip = prepareClip(resample(wav.left, wav.sampleRate, 44100), 44100);
  assert.ok(Math.abs(clip.length / 44100 - 0.5) < 0.12, "silence is trimmed");
  const [l] = mix([new Float32Array(88200), new Float32Array(88200)], [{ start: 1, end: 1.5, audio: clip }]);
  assert.equal(l[44000], 0);
  assert.ok(Math.max(...l.slice(50000, 60000)) > 0.1);
});

test("the film kit in the skill matches film/ (run: node tools/sync-film-kit.mjs)", async () => {
  const { drift } = await import("../../tools/sync-film-kit.mjs");
  assert.deepEqual(drift(), []);
});

test("studio-film never overwrites user files, picks valid frames and finds scores to rebuild", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "film-"));
  const from = path.join(dir, "kit");
  const to = path.join(dir, "mine");
  fs.mkdirSync(path.join(from, "src"), { recursive: true });
  fs.mkdirSync(path.join(to, "src"), { recursive: true });
  fs.writeFileSync(path.join(from, "src/Root.tsx"), "kit");
  fs.writeFileSync(path.join(from, "src/new.tsx"), "kit");
  fs.writeFileSync(path.join(to, "src/Root.tsx"), "mine");
  assert.equal(copyMissing(from, to).length, 1);
  assert.equal(fs.readFileSync(path.join(to, "src/Root.tsx"), "utf8"), "mine");
  assert.deepEqual(pickFrames(10, { every: "4" }), [0, 4, 8]);
  assert.ok(pickFrames(928, {}).length <= 40);
  assert.throws(() => pickFrames(10, { frames: "3,10" }), /between 0 and 9/);
  fs.writeFileSync(path.join(to, "audio-cues.json"), "{}");
  assert.equal(staleScores(to).length, 1);
  fs.writeFileSync(path.join(to, "soundtrack.wav"), "");
  assert.equal(staleScores(to).length, 0);
  // a real-sample score beside the cue sheet wins, and a newer one makes the soundtrack stale
  fs.writeFileSync(path.join(to, "score.mjs"), "export {}");
  fs.utimesSync(path.join(to, "soundtrack.wav"), new Date(0), new Date(0));
  assert.deepEqual(staleScores(to).map((f) => path.basename(f)), ["score.mjs"]);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("aiTells flags copy that reads as machine-written and passes plain copy", () => {
  for (const t of ["It's not a template. It's a studio.", "Not just a tool, but a partner.", "Why does it work? Simple: the light.", "The best part: it is free.", "No fees, no setup, no stress.", "Agree? Let me know in the comments.", "One.\nTwo words.\nThree more words.\nAnd four here."]) {
    assert.ok(aiTells(t).length > 0, t);
  }
  assert.deepEqual(aiTells("Every world in this video was made by one studio. It is free, link in bio."), []);
});

test("studio-beat reads note names and knows every sample's credit and checksum", () => {
  assert.equal(parseNote("A4"), 69);
  assert.equal(parseNote("C#3"), 49);
  assert.equal(parseNote("Bb2"), 46);
  assert.throws(() => parseNote("H2"));
  const m = readManifest();
  assert.ok(Object.keys(m.samples).length >= 40);
  for (const [name, s] of Object.entries(m.samples)) {
    assert.match(s.sha256, /^[0-9a-f]{64}$/, name);
    assert.ok(s.credit?.source?.startsWith("https://freesound.org/"), name);
  }
});

test("studio-beat fails a section that starts mid-bar and a voice pushed into chipmunk range", () => {
  const base = { bpm: 150, durationSec: 10, tracks: { kick: { sample: "kick" }, laa: { sample: "laa" } } };
  const ok = lintArrangement({ ...base, sections: [{ at: 0, name: "intro" }, { at: 8, name: "drop" }], events: [{ beat: 8, track: "kick" }, { beat: 8.5, track: "laa", note: "E5" }] });
  assert.deepEqual(ok.errors, []);
  const offGrid = lintArrangement({ ...base, sections: [{ at: 6, name: "drop" }], events: [{ beat: 6, track: "kick" }] });
  assert.match(offGrid.errors.join(), /mid-bar/);
  const shrill = lintArrangement({ ...base, events: [{ beat: 0, track: "laa", note: "A5" }] });
  assert.match(shrill.errors.join(), /chipmunked/);
  const untuned = lintArrangement({ ...base, events: [{ beat: 0, track: "kick", note: "A4" }] });
  assert.match(untuned.errors.join(), /not a tuned sample/);
});

test("studio-beat plays a tuned note at the right speed and normalises to -1 dBFS", () => {
  // a fake 808 recorded at A1: one cycle of 55 Hz is 801.8 samples; asking for A2 must halve that
  const n = SR;
  const tone = Float32Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * 55 * i) / SR));
  const A = { bpm: 120, durationSec: 0.5, tracks: { b: { sample: "808long" } }, events: [{ beat: 0, track: "b", note: "A2" }], drive: 1.0001 };
  const { L } = renderArrangement(A, () => ({ L: tone, R: tone }));
  let crossings = 0;
  for (let i = 1; i < L.length; i++) if (L[i - 1] < 0 && L[i] >= 0) crossings++;
  assert.ok(Math.abs(crossings - 55) <= 2, `expected about 55 cycles in 0.5 s at A2, got ${crossings}`);
  const peak = L.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  assert.ok(Math.abs(peak - 0.89) < 0.01);
});

test("studio-beat downloads nothing without consent", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "kit-"));
  const env = { ...process.env, PERPLEX_KIT_HOME: home };
  const r = spawnSync(process.execPath, [path.join(scriptsDir, "studio-beat.mjs"), "kit"], { encoding: "utf8", env });
  assert.equal(r.status, 2);
  assert.equal(fs.existsSync(path.join(home, "v1")), false);
  const prev = process.env.PERPLEX_KIT_HOME;
  process.env.PERPLEX_KIT_HOME = home;
  assert.equal(kitStatus().installed, false);
  if (prev === undefined) delete process.env.PERPLEX_KIT_HOME; else process.env.PERPLEX_KIT_HOME = prev;
  fs.rmSync(home, { recursive: true, force: true });
});

test("studio-film finds the film project from the root, from inside it or from below it", () => {
  for (const name of ["film"]) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "filmdir-"));
    fs.mkdirSync(path.join(root, name, "src", "films"), { recursive: true });
    const want = path.join(root, name);
    assert.equal(findFilmDir(root), want);
    assert.equal(findFilmDir(want), want);
    assert.equal(findFilmDir(path.join(want, "src", "films")), want);
    // start reuses the existing project instead of making a second one
    assert.equal(findFilmDir(root, true), want);
    fs.rmSync(root, { recursive: true, force: true });
  }
  const fresh = fs.mkdtempSync(path.join(os.tmpdir(), "filmdir-"));
  assert.equal(findFilmDir(fresh, true), path.join(fresh, "film"));
  fs.rmSync(fresh, { recursive: true, force: true });
});

test("film-qa fails a black flash, a long end card and a length in the name that is wrong", { skip: !HAS_FFMPEG && "FFmpeg not installed" }, async () => {
  const { judge, measure } = await import("./film-qa.mjs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "filmqa-"));
  const film = path.join(dir, "reel-5s.mp4");
  // 4 s of moving test picture with a tone, 1 s of black and silence, then a still card for 9 s with the tone
  const r = spawnSync("ffmpeg", ["-v", "error", "-y",
    "-f", "lavfi", "-i", "testsrc2=size=180x320:rate=30:duration=4",
    "-f", "lavfi", "-i", "color=c=black:size=180x320:rate=30:duration=1",
    "-f", "lavfi", "-i", "color=c=0x3366cc:size=180x320:rate=30:duration=9",
    "-f", "lavfi", "-i", "sine=frequency=440:duration=4",
    "-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono:d=1",
    "-f", "lavfi", "-i", "sine=frequency=440:duration=9",
    "-filter_complex", "[0:v][1:v][2:v]concat=n=3:v=1:a=0,drawbox=x=60:y=140:w=60:h=40:color=white:t=fill:enable='gte(t,5)'[v];[3:a]aresample=44100[a0];[5:a]aresample=44100[a2];[a0][4:a][a2]concat=n=3:v=0:a=1[a]",
    "-map", "[v]", "-map", "[a]", "-pix_fmt", "yuv420p", film]);
  assert.equal(r.status, 0, String(r.stderr));
  const res = Object.fromEntries(judge(measure(film), film).map((x) => [x.name, x.status]));
  assert.equal(res.name, "FAIL"); // says 5s, runs 14 s
  assert.equal(res.blank, "FAIL"); // the black second
  assert.equal(res["end-card"], "FAIL"); // the card holds 9 s
  // an ending that cuts away before anyone can read it fails too
  const short = judge({ ...measure(film), endHold: { from: 12.8, length: 1.2 } }, film);
  assert.equal(short.find((x) => x.name === "end-card").status, "FAIL");
  assert.equal(res.opening, "PASS");
  assert.equal(res.length, "PASS");
  fs.rmSync(dir, { recursive: true, force: true });
});

test("studio-beat fit finds the tempo and starts the cut on a downbeat", { skip: !HAS_FFMPEG && "FFmpeg not installed" }, async () => {
  const { fitTrack, SR: rate } = await import("./studio-beat.mjs");
  const { encodeStereoWav } = await import("./studio-sfx.mjs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fit-"));
  // 30 s at 120 BPM: a click every beat from 0.3 s, a louder low thump on every bar's first beat
  const L = new Float32Array(rate * 30);
  for (let b = 0; 0.3 + b * 0.5 < 29.9; b++) {
    const at = Math.round((0.3 + b * 0.5) * rate);
    const down = b % 4 === 0;
    for (let i = 0; i < rate * 0.05; i++) L[at + i] += Math.exp(-i / (rate * 0.01)) * Math.sin((2 * Math.PI * (down ? 110 : 1800) * i) / rate) * (down ? 0.9 : 0.4);
  }
  const src = path.join(dir, "clicks.wav");
  fs.writeFileSync(src, encodeStereoWav(L, L, rate));
  const r = fitTrack(src, { length: 8 });
  assert.ok(Math.abs(r.bpm - 120) <= 1, `tempo ${r.bpm}`);
  const bars = (r.start - 0.3) / 2;
  assert.ok(Math.abs(bars - Math.round(bars)) < 0.03, `start ${r.start} is not on a bar line`);
  assert.equal(r.L.length, rate * 8);
  fs.rmSync(dir, { recursive: true, force: true });
});
