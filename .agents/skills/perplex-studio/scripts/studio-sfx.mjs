#!/usr/bin/env node
/**
 * PERPLEX Studio v2 — Procedural Tactile SFX & Beat-Grid Synthesizer (Zero Dependencies)
 *
 * Generates key-coherent, beat-quantized 16-bit stereo WAV soundtracks plus
 * per-frame normalized RMS energy JSON (for subtle audio-reactive motion)
 * using pure Node.js — zero external audio libraries or paid APIs required.
 *
 * Usage:
 *   node .agents/skills/perplex-studio/scripts/studio-sfx.mjs \
 *     --cue-sheet <audio-cues.json> \
 *     --out <soundtrack.wav> \
 *     [--energy-out <audio-energy.json>]
 *
 *   Or quick preset mode:
 *   node .agents/skills/perplex-studio/scripts/studio-sfx.mjs \
 *     --energy hardware --duration 15 --bpm 120 --out soundtrack.wav --energy-out audio-energy.json
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SAMPLE_RATE = 44100;

export const ENERGY_AUDIO_DEFAULTS = {
  editorial: { bpm: 92, rootHz: 55.0, bedVolume: 0.09 },
  commercial: { bpm: 116, rootHz: 65.41, bedVolume: 0.11 },
  kinetic: { bpm: 128, rootHz: 73.42, bedVolume: 0.12 },
  tactile: { bpm: 102, rootHz: 61.74, bedVolume: 0.08 },
  hardware: { bpm: 120, rootHz: 55.0, bedVolume: 0.10 },
};

function createPrng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 0xffffffff) * 2 - 1;
  };
}

function softClip(x) {
  return Math.tanh(x * 1.15);
}

function addStereoSample(left, right, idx, valL, valR) {
  if (idx < 0 || idx >= left.length) return;
  left[idx] += valL;
  right[idx] += valR;
}

function synthAmbientBed(left, right, durationSec, rootHz, volume) {
  if (!volume || volume <= 0) return;
  const total = left.length;
  const fadeSamples = Math.min(Math.floor(SAMPLE_RATE * 0.6), Math.floor(total / 4));
  // Subtle fifth + octave pad in one key with slow stereo drift
  const freqs = [
    { hz: rootHz, amp: 0.55 },
    { hz: rootHz * 1.5, amp: 0.25 },
    { hz: rootHz * 2.0, amp: 0.14 },
    { hz: rootHz * 3.0, amp: 0.06 },
  ];
  for (let i = 0; i < total; i++) {
    const t = i / SAMPLE_RATE;
    let env = 1.0;
    if (i < fadeSamples) env = i / fadeSamples;
    else if (i > total - fadeSamples) env = (total - i) / fadeSamples;
    const breath = 0.85 + 0.15 * Math.sin(2 * Math.PI * 0.35 * t);
    let sL = 0;
    let sR = 0;
    for (let f = 0; f < freqs.length; f++) {
      const { hz, amp } = freqs[f];
      sL += amp * Math.sin(2 * Math.PI * hz * t);
      sR += amp * Math.sin(2 * Math.PI * (hz + 0.18 * (f + 1)) * t + 0.2 * f);
    }
    left[i] += sL * volume * env * breath;
    right[i] += sR * volume * env * breath;
  }
}

function synthSubImpact(left, right, startSample, rootHz, gain = 0.72) {
  const len = Math.floor(SAMPLE_RATE * 0.85);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const freq = rootHz * (1 + 2.4 * Math.exp(-t * 14));
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const env = Math.min(1, t / 0.006) * Math.exp(-t * 4.4);
    const body = Math.sin(phase) + 0.18 * Math.sin(phase * 2) * Math.exp(-t * 12);
    const val = body * env * gain;
    addStereoSample(left, right, startSample + i, val, val);
  }
}

function synthSoftThud(left, right, startSample, rootHz, gain = 0.52) {
  const len = Math.floor(SAMPLE_RATE * 0.28);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const freq = rootHz * 2.0 * (0.75 + 1.4 * Math.exp(-t * 32));
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const env = Math.min(1, t / 0.004) * Math.exp(-t * 16);
    const val = Math.sin(phase) * env * gain;
    addStereoSample(left, right, startSample + i, val, val);
  }
}

function synthMechClick(left, right, startSample, rootHz, gain = 0.42, rand) {
  const len = Math.floor(SAMPLE_RATE * 0.055);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 95);
    const noise = rand();
    lp = lp * 0.45 + noise * 0.55;
    const ping = Math.sin(2 * Math.PI * (rootHz * 24) * t) * Math.exp(-t * 140);
    const val = (lp * 0.55 + ping * 0.45) * env * gain;
    addStereoSample(left, right, startSample + i, val * 0.96, val * 1.04);
  }
}

function synthShutter(left, right, startSample, rootHz, gain = 0.48, rand) {
  // 35mm mirror slap + shutter curtain 28ms later
  synthMechClick(left, right, startSample, rootHz * 0.9, gain * 0.85, rand);
  synthMechClick(left, right, startSample + Math.floor(SAMPLE_RATE * 0.028), rootHz * 1.15, gain, rand);
}

function synthCardSlide(left, right, startSample, gain = 0.28, rand) {
  const len = Math.floor(SAMPLE_RATE * 0.24);
  let prev = 0;
  let hp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const p = i / len;
    const env = Math.sin(Math.PI * p) * Math.pow(1 - p, 0.4);
    const n = rand();
    // Band-limited paper friction
    prev = prev * 0.82 + n * 0.18;
    hp = prev - hp * 0.5;
    const pan = 0.35 + 0.3 * p;
    addStereoSample(left, right, startSample + i, hp * env * gain * (1 - pan), hp * env * gain * pan);
  }
}

function synthBellChime(left, right, startSample, rootHz, gain = 0.32, pitchMult = 1) {
  const len = Math.floor(SAMPLE_RATE * 1.5);
  const base = rootHz * 4 * pitchMult;
  const partials = [
    { mult: 1.0, amp: 0.6, decay: 2.2 },
    { mult: 1.5, amp: 0.28, decay: 3.1 },
    { mult: 2.0, amp: 0.18, decay: 4.5 },
    { mult: 3.0, amp: 0.08, decay: 6.2 },
  ];
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.008);
    let sL = 0;
    let sR = 0;
    for (const part of partials) {
      const env = attack * Math.exp(-t * part.decay);
      sL += part.amp * Math.sin(2 * Math.PI * base * part.mult * t) * env;
      sR += part.amp * Math.sin(2 * Math.PI * (base * part.mult + 0.6) * t) * env;
    }
    addStereoSample(left, right, startSample + i, sL * gain, sR * gain);
  }
}

function synthRiser(left, right, endSample, rootHz, duration = 0.75, gain = 0.28, rand) {
  const len = Math.floor(SAMPLE_RATE * duration);
  const startSample = Math.max(0, endSample - len);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const p = i / len;
    const alpha = 0.04 + 0.45 * p * p;
    lp = lp * (1 - alpha) + rand() * alpha;
    const tone = Math.sin(2 * Math.PI * (rootHz * (1 + 2 * p)) * (i / SAMPLE_RATE)) * 0.35;
    const env = Math.pow(p, 1.8) * (p > 0.96 ? (1 - p) / 0.04 : 1);
    const val = (lp * 0.7 + tone) * env * gain;
    addStereoSample(left, right, startSample + i, val, val);
  }
}

export function buildDefaultCueSheet({ energy = "commercial", durationSec = 15, bpm, fps = 30 }) {
  const preset = ENERGY_AUDIO_DEFAULTS[energy] || ENERGY_AUDIO_DEFAULTS.commercial;
  const resolvedBpm = bpm || preset.bpm;
  const beatSec = 60 / resolvedBpm;

  const cues = [
    { atSec: 0.02, type: "sub-impact", gain: 0.68 },
    { atSec: Number((beatSec * 4).toFixed(3)), type: "mech-click", gain: 0.42 },
    { atSec: Number((beatSec * 8).toFixed(3)), type: "soft-thud", gain: 0.56 },
    { atSec: Number((beatSec * 12).toFixed(3)), type: "mech-click", gain: 0.44 },
    { atSec: Number((beatSec * 16).toFixed(3)), type: "riser", gain: 0.26, duration: 0.65 },
    { atSec: Number((beatSec * 16).toFixed(3)), type: "sub-impact", gain: 0.72 },
    { atSec: Number((beatSec * 20).toFixed(3)), type: "card-slide", gain: 0.30 },
    { atSec: Math.max(1, durationSec - 2.6), type: "bell-chime", gain: 0.32, pitchMult: 1.5 },
  ].filter((c) => c.atSec < durationSec - 0.15);

  return {
    energy,
    bpm: resolvedBpm,
    fps,
    durationSec,
    rootHz: preset.rootHz,
    bedVolume: preset.bedVolume,
    cues,
  };
}

export function renderCueSheetToPcm(spec) {
  const energy = spec.energy in ENERGY_AUDIO_DEFAULTS ? spec.energy : "commercial";
  const defaults = ENERGY_AUDIO_DEFAULTS[energy];
  const durationSec = Math.max(1, Number(spec.durationSec || 15));
  const bpm = Number(spec.bpm || defaults.bpm);
  const fps = Math.max(1, Number(spec.fps || 30));
  const rootHz = Number(spec.rootHz || defaults.rootHz);
  const bedVolume = spec.bedVolume !== undefined ? Number(spec.bedVolume) : defaults.bedVolume;
  const totalSamples = Math.ceil(durationSec * SAMPLE_RATE);

  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);
  const rand = createPrng(20261203);

  synthAmbientBed(left, right, durationSec, rootHz, bedVolume);

  const beatSec = 60 / bpm;
  const cues = Array.isArray(spec.cues) ? spec.cues : [];

  for (const cue of cues) {
    const atSec = cue.atSec !== undefined ? Number(cue.atSec) : Number(cue.atBeat || 0) * beatSec;
    const startSample = Math.max(0, Math.floor(atSec * SAMPLE_RATE));
    const gain = cue.gain !== undefined ? Number(cue.gain) : undefined;
    switch (cue.type) {
      case "sub-impact":
        synthSubImpact(left, right, startSample, rootHz, gain);
        break;
      case "soft-thud":
        synthSoftThud(left, right, startSample, rootHz, gain);
        break;
      case "mech-click":
        synthMechClick(left, right, startSample, rootHz, gain, rand);
        break;
      case "shutter":
        synthShutter(left, right, startSample, rootHz, gain, rand);
        break;
      case "card-slide":
        synthCardSlide(left, right, startSample, gain, rand);
        break;
      case "bell-chime":
        synthBellChime(left, right, startSample, rootHz, gain, cue.pitchMult || 1);
        break;
      case "riser":
        synthRiser(left, right, startSample, rootHz, cue.duration || 0.7, gain, rand);
        break;
      default:
        break;
    }
  }

  // Soft-clip master bus + clean 40ms tail fade
  const tailFade = Math.min(Math.floor(SAMPLE_RATE * 0.04), totalSamples);
  for (let i = 0; i < totalSamples; i++) {
    let l = softClip(left[i]);
    let r = softClip(right[i]);
    if (i >= totalSamples - tailFade) {
      const f = (totalSamples - i) / tailFade;
      l *= f;
      r *= f;
    }
    left[i] = l;
    right[i] = r;
  }

  // Compute per-frame normalized RMS envelope for subtle audio-reactive visuals
  const totalFrames = Math.ceil(durationSec * fps);
  const samplesPerFrame = Math.floor(SAMPLE_RATE / fps);
  const rawRms = [];
  let maxRms = 1e-6;

  for (let frame = 0; frame < totalFrames; frame++) {
    const s0 = frame * samplesPerFrame;
    const s1 = Math.min(totalSamples, s0 + samplesPerFrame);
    let sumSq = 0;
    const count = Math.max(1, s1 - s0);
    for (let i = s0; i < s1; i++) {
      const mono = 0.5 * (left[i] + right[i]);
      sumSq += mono * mono;
    }
    const rms = Math.sqrt(sumSq / count);
    if (rms > maxRms) maxRms = rms;
    rawRms.push(rms);
  }

  const rmsNormalized = rawRms.map((v) => Number((v / maxRms).toFixed(4)));

  return {
    left,
    right,
    sampleRate: SAMPLE_RATE,
    durationSec,
    fps,
    bpm,
    energy,
    rootHz,
    energyData: {
      fps,
      bpm,
      energy,
      durationSec,
      totalFrames,
      rms: rmsNormalized,
    },
  };
}

export function encodeStereoWav(left, right, sampleRate = SAMPLE_RATE) {
  const numChannels = 2;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const numSamples = left.length;
  const dataSize = numSamples * numChannels * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16); // PCM fmt chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * bytesPerSample, 28);
  buffer.writeUInt16LE(numChannels * bytesPerSample, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const lInt = Math.max(-32768, Math.min(32767, Math.round(left[i] * 32767)));
    const rInt = Math.max(-32768, Math.min(32767, Math.round(right[i] * 32767)));
    buffer.writeInt16LE(lInt, offset);
    buffer.writeInt16LE(rInt, offset + 2);
    offset += 4;
  }
  return buffer;
}

function getArg(args, flag, fallback = null) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
}

export function runCli(argv = process.argv.slice(2)) {
  const args = argv;
  const cueSheetPath = getArg(args, "--cue-sheet");
  const outPath = getArg(args, "--out", "soundtrack.wav");
  const energyOutPath = getArg(args, "--energy-out");

  let spec;
  if (cueSheetPath) {
    spec = JSON.parse(fs.readFileSync(path.resolve(cueSheetPath), "utf8"));
  } else {
    spec = buildDefaultCueSheet({
      energy: getArg(args, "--energy", "commercial"),
      durationSec: Number(getArg(args, "--duration", "15")),
      bpm: getArg(args, "--bpm") ? Number(getArg(args, "--bpm")) : undefined,
      fps: Number(getArg(args, "--fps", "30")),
    });
  }

  const rendered = renderCueSheetToPcm(spec);
  const wav = encodeStereoWav(rendered.left, rendered.right, rendered.sampleRate);

  const absOut = path.resolve(outPath);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });
  fs.writeFileSync(absOut, wav);

  if (energyOutPath) {
    const absEnergy = path.resolve(energyOutPath);
    fs.mkdirSync(path.dirname(absEnergy), { recursive: true });
    fs.writeFileSync(absEnergy, JSON.stringify(rendered.energyData, null, 2) + "\n", "utf8");
  }

  console.log(
    `PASS: Synthesized ${rendered.durationSec}s ${rendered.energy} soundtrack (${rendered.bpm} BPM, ${(wav.length / 1024).toFixed(1)} KB) -> ${absOut}`
  );
  if (energyOutPath) {
    console.log(`PASS: Exported ${rendered.energyData.totalFrames} RMS energy frames -> ${path.resolve(energyOutPath)}`);
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli();
}
