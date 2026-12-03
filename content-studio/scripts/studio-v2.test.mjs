import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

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
import { buildBrandArtifacts } from "./studio-picker.mjs";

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

test("studio-sfx mixes external BGM + SFX via FFmpeg and extracts real 48kHz RMS energy", () => {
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
