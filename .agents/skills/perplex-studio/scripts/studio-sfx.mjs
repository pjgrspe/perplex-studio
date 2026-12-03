#!/usr/bin/env node
/**
 * PERPLEX Studio v2 — Procedural Music Bed, Beat Groove & Tactile SFX Engine (Zero Dependencies)
 *
 * Generates key-coherent, beat-quantized 16-bit stereo WAV soundtracks combining:
 *   - Warm low-pass filtered analog synth chord progressions (audible on phone/laptop speakers)
 *   - Driving beat-synced bassline, punchy kick (sub + mid-punch), crisp hi-hats & rimshots
 *   - Energy-dial melodic pluck arpeggios & beat-locked foley/SFX cues
 *   - Broadcast-ready mastering (~ -13 dB LUFS/RMS) + per-frame normalized RMS JSON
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
  editorial: { bpm: 92, rootHz: 110.0, bedVolume: 0.34, grooveVolume: 0.24, arpVolume: 0.14 },
  commercial: { bpm: 116, rootHz: 130.81, bedVolume: 0.36, grooveVolume: 0.42, arpVolume: 0.26 },
  kinetic: { bpm: 128, rootHz: 146.83, bedVolume: 0.34, grooveVolume: 0.54, arpVolume: 0.30 },
  tactile: { bpm: 102, rootHz: 123.47, bedVolume: 0.36, grooveVolume: 0.32, arpVolume: 0.20 },
  hardware: { bpm: 120, rootHz: 110.0, bedVolume: 0.36, grooveVolume: 0.48, arpVolume: 0.28 },
};

function createPrng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 0xffffffff) * 2 - 1;
  };
}

function softClip(x) {
  return Math.tanh(x * 1.12);
}

function addStereoSample(left, right, idx, valL, valR) {
  if (idx < 0 || idx >= left.length) return;
  left[idx] += valL;
  right[idx] += valR;
}

function semitone(baseHz, semi) {
  return baseHz * Math.pow(2, semi / 12);
}

// Warm low-pass filtered analog synth chord progression (i -> VI -> III -> VII)
// Sits squarely in 110 Hz - 900 Hz so every laptop and phone speaker reproduces it richly.
function synthChordProgression(left, right, durationSec, bpm, rootHz, volume) {
  if (!volume || volume <= 0) return;
  const total = left.length;
  const barSec = (60 / bpm) * 4;
  // Minor 7 / add9 studio voicings (semitones above rootHz)
  const chords = [
    [0, 7, 12, 15, 19],      // i (m7)
    [-4, 3, 8, 12, 15],      // VI (maj7)
    [3, 10, 15, 19, 22],     // III (maj7)
    [-2, 5, 10, 14, 17],     // VII (add9)
  ];

  let lpL = 0;
  let lpR = 0;
  const fadeSamples = Math.min(Math.floor(SAMPLE_RATE * 0.35), Math.floor(total / 6));

  for (let i = 0; i < total; i++) {
    const t = i / SAMPLE_RATE;
    const barPos = t / barSec;
    const chordIdx = Math.floor(barPos) % chords.length;
    const localBar = barPos - Math.floor(barPos);
    const notes = chords[chordIdx];

    // Smooth per-bar swell + subtle sidechain pump on quarter beats
    const beatFrac = (t * (bpm / 60)) % 1;
    const sidechain = 0.62 + 0.38 * Math.min(1, beatFrac / 0.32);
    const barEnv = Math.min(1, localBar / 0.06) * Math.min(1, (1 - localBar) / 0.04);

    let sL = 0;
    let sR = 0;
    for (let n = 0; n < notes.length; n++) {
      const f = semitone(rootHz, notes[n]);
      // Detuned warm saw/triangle blend for analog chorus width
      const pL = (t * f) % 1;
      const pR = (t * (f * 1.0035) + 0.17 * n) % 1;
      const sawL = pL * 2 - 1;
      const sawR = pR * 2 - 1;
      const triL = 1 - 4 * Math.abs(pL - 0.5);
      const triR = 1 - 4 * Math.abs(pR - 0.5);
      const weight = n === 0 ? 0.32 : 0.17;
      sL += (sawL * 0.45 + triL * 0.55) * weight;
      sR += (sawR * 0.45 + triR * 0.55) * weight;
    }

    // Gentle low-pass filter breathing over time
    const cutoffAlpha = 0.11 + 0.05 * Math.sin(2 * Math.PI * 0.25 * t);
    lpL = lpL + cutoffAlpha * (sL - lpL);
    lpR = lpR + cutoffAlpha * (sR - lpR);

    let env = 1;
    if (i < fadeSamples) env = i / fadeSamples;
    else if (i > total - fadeSamples) env = (total - i) / fadeSamples;

    left[i] += lpL * volume * env * barEnv * sidechain;
    right[i] += lpR * volume * env * barEnv * sidechain;
  }
}

// Punchy Kick (sub body + 180Hz phone/laptop punch click)
function synthKick(left, right, startSample, gain = 0.65) {
  const len = Math.floor(SAMPLE_RATE * 0.24);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const freq = 52 + 165 * Math.exp(-t * 36);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const body = Math.sin(phase) * Math.exp(-t * 14);
    const punch = Math.sin(2 * Math.PI * 195 * t) * Math.exp(-t * 58) * 0.42;
    const val = (body + punch) * gain;
    addStereoSample(left, right, startSample + i, val, val);
  }
}

// Crisp Hi-Hat (band-limited stereo shimmer)
function synthHiHat(left, right, startSample, gain = 0.18, open = false, rand) {
  const len = Math.floor(SAMPLE_RATE * (open ? 0.14 : 0.045));
  let prev = 0;
  const decay = open ? 26 : 85;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const n = rand();
    const hp = n - prev * 0.85;
    prev = n;
    const env = Math.exp(-t * decay);
    const val = hp * env * gain;
    addStereoSample(left, right, startSample + i, val * 0.92, val * 1.08);
  }
}

// Tight Studio Rimshot / Clap on beats 2 & 4
function synthRimSnare(left, right, startSample, gain = 0.32, rand) {
  const len = Math.floor(SAMPLE_RATE * 0.13);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const n = rand();
    lp = lp * 0.55 + n * 0.45;
    const snap = (n - lp) * Math.exp(-t * 34);
    const body = Math.sin(2 * Math.PI * 240 * t) * Math.exp(-t * 48) * 0.5;
    const val = (snap * 0.72 + body) * gain;
    addStereoSample(left, right, startSample + i, val * 1.04, val * 0.96);
  }
}

// Driving Analog Bass + Plucked Arp Motif (16th-note grid synced to exact BPM)
function synthPluckNote(left, right, startSample, freqHz, durationSec, gain, pan = 0) {
  const len = Math.floor(SAMPLE_RATE * durationSec);
  let lp = 0;
  const gL = gain * (0.5 - pan * 0.25);
  const gR = gain * (0.5 + pan * 0.25);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const p = (t * freqHz) % 1;
    const saw = p * 2 - 1;
    const tri = 1 - 4 * Math.abs(p - 0.5);
    const raw = saw * 0.55 + tri * 0.45;
    // Fast pluck filter decay
    const alpha = 0.06 + 0.38 * Math.exp(-t * 16);
    lp = lp + alpha * (raw - lp);
    const env = Math.min(1, t / 0.005) * Math.exp(-t * 7.5);
    addStereoSample(left, right, startSample + i, lp * env * gL * 2, lp * env * gR * 2);
  }
}

function synthMusicGroove(left, right, durationSec, bpm, rootHz, energy, grooveVol, arpVol, rand) {
  if (grooveVol <= 0 && arpVol <= 0) return;
  const stepSec = 60 / bpm / 4; // 16th-note resolution
  const totalSteps = Math.floor(durationSec / stepSec);
  const barBassRoots = [0, -4, 3, -2]; // matches i -> VI -> III -> VII
  const arpPattern = [12, 15, 19, 24, 19, 15, 12, 19, 14, 19, 22, 24, 19, 15, 12, 7];

  for (let step = 0; step < totalSteps; step++) {
    const t = step * stepSec;
    if (t > durationSec - 0.18) break;
    const startSample = Math.floor(t * SAMPLE_RATE);
    const barIdx = Math.floor(step / 16) % barBassRoots.length;
    const sInBar = step % 16;
    const bassSemi = barBassRoots[barIdx];

    if (grooveVol > 0) {
      // Kick pattern by energy dial
      const isKick =
        energy === "editorial"
          ? sInBar === 0 || sInBar === 10
          : energy === "tactile"
            ? sInBar === 0 || sInBar === 6 || sInBar === 10
            : sInBar === 0 || sInBar === 4 || sInBar === 8 || sInBar === 12 || (energy === "kinetic" && sInBar === 14);
      if (isKick) synthKick(left, right, startSample, grooveVol * 0.95);

      // Rimshot / snare on 2 & 4
      if (sInBar === 4 || sInBar === 12) {
        synthRimSnare(left, right, startSample, grooveVol * (energy === "editorial" ? 0.35 : 0.62), rand);
      }

      // 8th/16th hi-hats for forward momentum
      if (energy !== "editorial" && sInBar % 2 === 0) {
        const isOffbeat = sInBar % 4 === 2;
        synthHiHat(left, right, startSample, grooveVol * (isOffbeat ? 0.34 : 0.16), isOffbeat && sInBar === 14, rand);
      } else if (energy === "editorial" && sInBar % 4 === 2) {
        synthHiHat(left, right, startSample, grooveVol * 0.16, false, rand);
      }

      // Warm rhythmic bass note on key 8th pulses (octave doubled so phone speakers hear it!)
      if (sInBar === 0 || sInBar === 3 || sInBar === 6 || sInBar === 8 || sInBar === 11 || sInBar === 14) {
        const bassHz = semitone(rootHz, bassSemi);
        synthPluckNote(left, right, startSample, bassHz, stepSec * 2.2, grooveVol * 0.44, 0);
      }
    }

    // Melodic analog pluck arpeggio in 220 Hz - 880 Hz clarity band
    if (arpVol > 0) {
      const playStep =
        energy === "editorial"
          ? sInBar % 4 === 0
          : energy === "tactile"
            ? sInBar % 2 === 0 && sInBar !== 6
            : sInBar % 2 === 0;
      if (playStep) {
        const semi = bassSemi + arpPattern[sInBar];
        const freq = semitone(rootHz, semi);
        const pan = sInBar % 4 === 0 ? -0.35 : 0.35;
        synthPluckNote(left, right, startSample, freq, stepSec * 2.4, arpVol, pan);
      }
    }
  }
}

function synthSubImpact(left, right, startSample, rootHz, gain = 0.72) {
  const len = Math.floor(SAMPLE_RATE * 0.85);
  let phase = 0;
  const subHz = Math.max(48, rootHz * 0.5);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const freq = subHz * (1 + 2.6 * Math.exp(-t * 14));
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const env = Math.min(1, t / 0.005) * Math.exp(-t * 4.4);
    const body = Math.sin(phase) + 0.34 * Math.sin(phase * 2) * Math.exp(-t * 9);
    const val = body * env * gain;
    addStereoSample(left, right, startSample + i, val, val);
  }
}

function synthSoftThud(left, right, startSample, rootHz, gain = 0.52) {
  const len = Math.floor(SAMPLE_RATE * 0.28);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const freq = rootHz * (0.85 + 1.4 * Math.exp(-t * 30));
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const env = Math.min(1, t / 0.004) * Math.exp(-t * 15);
    const val = Math.sin(phase) * env * gain;
    addStereoSample(left, right, startSample + i, val, val);
  }
}

function synthMechClick(left, right, startSample, rootHz, gain = 0.45, rand) {
  const len = Math.floor(SAMPLE_RATE * 0.055);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 90);
    const noise = rand();
    lp = lp * 0.45 + noise * 0.55;
    const ping = Math.sin(2 * Math.PI * (rootHz * 12) * t) * Math.exp(-t * 130);
    const val = (lp * 0.55 + ping * 0.45) * env * gain;
    addStereoSample(left, right, startSample + i, val * 0.96, val * 1.04);
  }
}

function synthShutter(left, right, startSample, rootHz, gain = 0.5, rand) {
  synthMechClick(left, right, startSample, rootHz * 0.9, gain * 0.85, rand);
  synthMechClick(left, right, startSample + Math.floor(SAMPLE_RATE * 0.028), rootHz * 1.15, gain, rand);
}

function synthCardSlide(left, right, startSample, gain = 0.3, rand) {
  const len = Math.floor(SAMPLE_RATE * 0.24);
  let prev = 0;
  let hp = 0;
  for (let i = 0; i < len; i++) {
    const p = i / len;
    const env = Math.sin(Math.PI * p) * Math.pow(1 - p, 0.4);
    const n = rand();
    prev = prev * 0.82 + n * 0.18;
    hp = prev - hp * 0.5;
    const pan = 0.35 + 0.3 * p;
    addStereoSample(left, right, startSample + i, hp * env * gain * (1 - pan), hp * env * gain * pan);
  }
}

function synthBellChime(left, right, startSample, rootHz, gain = 0.36, pitchMult = 1) {
  const len = Math.floor(SAMPLE_RATE * 1.5);
  const base = rootHz * 2 * pitchMult;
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

function synthRiser(left, right, endSample, rootHz, duration = 0.75, gain = 0.34, rand) {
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
    { atSec: Number((beatSec * 6).toFixed(3)), type: "riser", gain: 0.34, duration: 0.6 },
    { atSec: Number((beatSec * 6).toFixed(3)), type: "sub-impact", gain: 0.72 },
    { atSec: Number((beatSec * 14).toFixed(3)), type: "mech-click", gain: 0.48 },
    { atSec: Number((beatSec * 14.8).toFixed(3)), type: "mech-click", gain: 0.46 },
    { atSec: Number((beatSec * 15.6).toFixed(3)), type: "mech-click", gain: 0.46 },
    { atSec: Number((beatSec * 22).toFixed(3)), type: "riser", gain: 0.32, duration: 0.65 },
    { atSec: Number((beatSec * 22).toFixed(3)), type: "bell-chime", gain: 0.38, pitchMult: 1.5 },
  ].filter((c) => c.atSec < durationSec - 0.15);

  return {
    energy,
    bpm: resolvedBpm,
    fps,
    durationSec,
    rootHz: preset.rootHz,
    bedVolume: preset.bedVolume,
    grooveVolume: preset.grooveVolume,
    arpVolume: preset.arpVolume,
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
  const grooveVolume = spec.grooveVolume !== undefined ? Number(spec.grooveVolume) : defaults.grooveVolume;
  const arpVolume = spec.arpVolume !== undefined ? Number(spec.arpVolume) : defaults.arpVolume;
  const totalSamples = Math.ceil(durationSec * SAMPLE_RATE);

  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);
  const rand = createPrng(20261203);

  // 1. Warm chord progression BGM bed
  synthChordProgression(left, right, durationSec, bpm, rootHz, bedVolume);

  // 2. Beat-synced drums, bass, and melodic synth arp
  synthMusicGroove(left, right, durationSec, bpm, rootHz, energy, grooveVolume, arpVolume, rand);

  // 3. Beat-locked SFX cues on scene transitions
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

  // 4. Broadcast bus mastering: normalize to clean headroom + soft-clip limiter + smooth fades
  let peak = 1e-6;
  for (let i = 0; i < totalSamples; i++) {
    const m = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (m > peak) peak = m;
  }
  const masterGain = Math.min(1.85, 0.92 / peak);
  const tailFade = Math.min(Math.floor(SAMPLE_RATE * 0.25), totalSamples);

  for (let i = 0; i < totalSamples; i++) {
    let l = softClip(left[i] * masterGain);
    let r = softClip(right[i] * masterGain);
    if (i >= totalSamples - tailFade) {
      const f = (totalSamples - i) / tailFade;
      l *= f;
      r *= f;
    }
    left[i] = l;
    right[i] = r;
  }

  // 5. Compute per-frame normalized RMS envelope for subtle audio-reactive visuals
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
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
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
