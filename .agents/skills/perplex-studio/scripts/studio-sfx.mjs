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
 *   Or real studio track + CC0 SFX mastering mode (requires FFmpeg):
 *   node .agents/skills/perplex-studio/scripts/studio-sfx.mjs \
 *     --bgm beats/dark-trap.mp3 --start-sec 42.65 --duration 18 \
 *     [--sfx-manifest sfx-cues.json] --out soundtrack.wav --energy-out audio-energy.json
 */

import { spawnSync } from "node:child_process";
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

// ============================================================================
// DARK STREETWEAR HIP-HOP / HALF-TIME TRAP ENGINE (style: "hiphop")
// Half-time bounce (e.g. 128 BPM = 64 BPM head-nod pocket):
//   - Saturated Spinz-style 808 bass with harmonic warmth (audible on laptops) + pitch glides
//   - Layered 3-tap studio hip-hop clap/snare on beat 3 (step 8 of 16)
//   - Crisp trap hi-hats with 32nd-note triplet rolls & stereo swing
//   - Dark moody FM Rhodes electric piano minor-9th chords + dusty vinyl texture
// ============================================================================

function synthVinylDust(left, right, volume, rand) {
  let lpL = 0;
  let lpR = 0;
  for (let i = 0; i < left.length; i++) {
    const nL = rand();
    const nR = rand();
    lpL = lpL * 0.92 + nL * 0.08;
    lpR = lpR * 0.92 + nR * 0.08;
    // Occasional tiny warm vinyl crackle pops
    const pop = Math.abs(rand()) > 0.9994 ? rand() * 0.45 : 0;
    left[i] += (lpL * 0.35 + pop) * volume;
    right[i] += (lpR * 0.35 + pop * 0.85) * volume;
  }
}

function synth808Note(left, right, startSample, freqHz, nextFreqHz, durationSec, gain = 0.72, slide = false) {
  const len = Math.floor(SAMPLE_RATE * durationSec);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const p = i / len;
    // Initial 808 knock transient (160Hz -> target in 18ms)
    const knock = 115 * Math.exp(-t * 95);
    const baseF = slide && p > 0.55
      ? freqHz + (nextFreqHz - freqHz) * ((p - 0.55) / 0.45)
      : freqHz;
    const f = baseF + knock;
    phase += (2 * Math.PI * f) / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.004);
    const release = p > 0.88 ? (1 - p) / 0.12 : 1;
    const env = attack * Math.exp(-t * 1.45) * release;
    // Warm harmonic drive so 2nd/3rd harmonics knock cleanly on laptop & phone speakers
    const raw = Math.sin(phase) * 1.65 + Math.sin(phase * 2) * 0.42 + Math.sin(phase * 3) * 0.18;
    const sat = Math.tanh(raw * 1.25) * 0.78;
    addStereoSample(left, right, startSample + i, sat * env * gain, sat * env * gain);
  }
}

function synthTrapClap(left, right, startSample, gain = 0.58, rand) {
  // 3 staggered micro-bursts (0ms, 10ms, 21ms) + crisp snare snap + dark room tail
  const offsets = [0, Math.floor(SAMPLE_RATE * 0.01), Math.floor(SAMPLE_RATE * 0.021)];
  for (const off of offsets) {
    const bLen = Math.floor(SAMPLE_RATE * 0.024);
    let lp = 0;
    let hp = 0;
    for (let i = 0; i < bLen; i++) {
      const t = i / SAMPLE_RATE;
      const n = rand();
      lp = lp * 0.55 + n * 0.45;
      hp = lp - hp * 0.45;
      const env = Math.exp(-t * 150);
      addStereoSample(left, right, startSample + off + i, hp * env * gain * 0.9, hp * env * gain * 1.1);
    }
  }
  const tailLen = Math.floor(SAMPLE_RATE * 0.17);
  let lp2 = 0;
  let hp2 = 0;
  for (let i = 0; i < tailLen; i++) {
    const t = i / SAMPLE_RATE;
    const n = rand();
    lp2 = lp2 * 0.62 + n * 0.38;
    hp2 = lp2 - hp2 * 0.38;
    const body = Math.sin(2 * Math.PI * 215 * t) * Math.exp(-t * 42) * 0.48;
    const tail = hp2 * Math.exp(-t * 24) * 0.82;
    addStereoSample(left, right, startSample + offsets[2] + i, (tail + body) * gain, (tail * 0.94 + body) * gain);
  }
}

function synthTrapHat(left, right, startSample, gain = 0.24, open = false, pan = 0, rand) {
  const len = Math.floor(SAMPLE_RATE * (open ? 0.16 : 0.036));
  let prev1 = 0;
  let prev2 = 0;
  const decay = open ? 22 : 115;
  const gL = gain * (0.52 - pan * 0.32);
  const gR = gain * (0.52 + pan * 0.32);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const n = rand();
    // Crisp high-passed metallic sheen
    const hp1 = n - prev1 * 0.88;
    const hp2 = hp1 - prev2 * 0.72;
    prev1 = n;
    prev2 = hp1;
    const env = Math.exp(-t * decay);
    addStereoSample(left, right, startSample + i, hp2 * env * gL * 2, hp2 * env * gR * 2);
  }
}

// Dark Moody FM Rhodes Electric Piano Chord (warm, lo-fi luxury streetwear feel — zero Euro-synth!)
function synthRhodesChord(left, right, startSample, rootHz, semis, durationSec, gain = 0.28) {
  const len = Math.floor(SAMPLE_RATE * durationSec);
  let lpL = 0;
  let lpR = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const p = i / len;
    const attack = Math.min(1, t / 0.012);
    const decay = Math.exp(-t * 1.15);
    const rel = p > 0.85 ? (1 - p) / 0.15 : 1;
    const env = attack * decay * rel;
    // Subtle analog tape wobble
    const wobble = 1 + 0.0014 * Math.sin(2 * Math.PI * 1.8 * t);

    let sL = 0;
    let sR = 0;
    for (let n = 0; n < semis.length; n++) {
      const f = semitone(rootHz, semis[n]) * wobble;
      // Classic 2-operator FM Rhodes tine + warm sine fundamental
      const tineIdx = 1.65 * Math.exp(-t * 9.5);
      const mod = Math.sin(2 * Math.PI * f * 2 * t) * tineIdx;
      const vL = Math.sin(2 * Math.PI * f * t + mod);
      const vR = Math.sin(2 * Math.PI * (f * 1.0022) * t + mod + 0.25 * n);
      const w = 1 / semis.length;
      sL += vL * w;
      sR += vR * w;
    }

    // Warm dark tape low-pass (~1.5kHz feel)
    lpL = lpL + 0.16 * (sL - lpL);
    lpR = lpR + 0.16 * (sR - lpR);
    addStereoSample(left, right, startSample + i, lpL * env * gain, lpR * env * gain);
  }
}

function synthHipHopBeat(left, right, durationSec, bpm, rootHz, grooveVol, bedVol, rand) {
  const stepSec = 60 / bpm / 4; // 16th note at ~128 BPM (half-time = 64 BPM head-nod pocket)
  const barSec = stepSec * 16;
  const totalSteps = Math.floor(durationSec / stepSec);

  // Subtle dusty vinyl room floor
  synthVinylDust(left, right, 0.032, rand);

  // Dark minor-9th hip-hop chord loop (Dmin9 -> Bbmaj7 -> Gmin9 -> A7alt feel)
  const chordProg = [
    { bass: 0, notes: [12, 15, 19, 22, 26] },   // i9
    { bass: -4, notes: [8, 12, 15, 19, 22] },   // VImaj7
    { bass: -7, notes: [10, 14, 17, 20, 24] },  // iv9
    { bass: -5, notes: [7, 11, 14, 17, 22] },   // V7
  ];

  // Moody FM Rhodes chords hitting on bar 1 + subtle syncopated echo stab on beat 4
  const totalBars = Math.ceil(durationSec / barSec);
  const rhodesRoot = rootHz; // ~146.8 Hz (D3) -> notes land right in 290-650 Hz warm mid sweet spot!
  for (let bar = 0; bar < totalBars; bar++) {
    const ch = chordProg[bar % chordProg.length];
    const barStart = Math.floor(bar * barSec * SAMPLE_RATE);
    const barDur = Math.min(barSec * 0.96, Math.max(0.2, durationSec - bar * barSec));
    if (barDur > 0.2) {
      synthRhodesChord(left, right, barStart, rhodesRoot, ch.notes, barDur, bedVol * 1.05);
    }
    // Syncopated subtle Rhodes chord ghost-echo on step 12 of odd bars
    if (bar % 2 === 1) {
      const stabT = bar * barSec + stepSec * 12;
      if (stabT < durationSec - 0.35) {
        synthRhodesChord(left, right, Math.floor(stabT * SAMPLE_RATE), rhodesRoot, ch.notes.slice(1), stepSec * 4.5, bedVol * 0.58);
      }
    }
  }

  // Deep 808 Root = 1 octave below rootHz (~73.4 Hz -> down to 49 Hz, saturated so laptops bump it!)
  const bassRootHz = rootHz * 0.5;
  for (let step = 0; step < totalSteps; step++) {
    const t = step * stepSec;
    if (t > durationSec - 0.12) break;
    const startSample = Math.floor(t * SAMPLE_RATE);
    const barIdx = Math.floor(step / 16);
    const s = step % 16;
    const ch = chordProg[barIdx % chordProg.length];
    const nextCh = chordProg[(barIdx + 1) % chordProg.length];

    // Hard Half-Time Trap Kick + 808 Pocket (1, 1.75, 2.5, 4.25)
    const isKick = s === 0 || s === 6 || s === 10 || (barIdx % 2 === 1 && s === 14);
    if (isKick) {
      synthKick(left, right, startSample, grooveVol * 0.92);
    }

    // Knocking Saturated 808 Bass Hits (with slick slide into next bar on step 14!)
    if (s === 0) {
      synth808Note(left, right, startSample, semitone(bassRootHz, ch.bass), semitone(bassRootHz, ch.bass), stepSec * 5.6, grooveVol * 0.95, false);
    } else if (s === 6) {
      synth808Note(left, right, startSample, semitone(bassRootHz, ch.bass), semitone(bassRootHz, ch.bass), stepSec * 3.6, grooveVol * 0.84, false);
    } else if (s === 10) {
      const slideNote = barIdx % 2 === 1 ? semitone(bassRootHz, ch.bass + 7) : semitone(bassRootHz, nextCh.bass);
      synth808Note(left, right, startSample, semitone(bassRootHz, ch.bass), slideNote, stepSec * 4.2, grooveVol * 0.90, true);
    }

    // Heavy Layered Trap Clap + Snare on Beat 3 (half-time step 8!)
    if (s === 8) {
      synthTrapClap(left, right, startSample, grooveVol * 0.96, rand);
    }

    // Crisp Trap Hi-Hat Groove + Signature 32nd-Note Triplet Rolls!
    if (s % 2 === 0) {
      const openHat = s === 6 || s === 14;
      const pan = s % 4 === 0 ? -0.28 : 0.28;
      synthTrapHat(left, right, startSample, grooveVol * (openHat ? 0.34 : 0.24), openHat, pan, rand);
    }
    // Signature trap 32nd-note hi-hat rolls on steps 5, 11, and 15!
    if (s === 5 || s === 11 || (barIdx % 2 === 1 && s === 15)) {
      const subStep = Math.floor((stepSec / 3) * SAMPLE_RATE);
      for (let r = 0; r < 3; r++) {
        synthTrapHat(left, right, startSample + r * subStep, grooveVol * (0.14 + r * 0.05), false, -0.35 + r * 0.35, rand);
      }
    }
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

export function buildDefaultCueSheet({ energy = "commercial", style = "electronic", durationSec = 15, bpm, fps = 30 }) {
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
    style,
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

/** Every cue type documented in references/motion-choreography.md. Unknown types used to be silently skipped. */
export const CUE_TYPES = ["ambient-bed", "sub-impact", "soft-thud", "mech-click", "shutter", "card-slide", "bell-chime", "riser"];

/**
 * Soft harmonic drone (root + fifth + octave) with slow attack/release and gentle stereo drift,
 * tuned to the cue sheet's root so every other SFX sits in the same key.
 */
function synthAmbientBed(left, right, startSample, rootHz, durationSec = 4, gain = 0.22) {
  const len = Math.max(1, Math.floor(SAMPLE_RATE * durationSec));
  const attack = Math.min(len / 3, SAMPLE_RATE * 0.8);
  const release = Math.min(len / 3, SAMPLE_RATE * 1.2);
  // Keep the drone in the C2-A2 register regardless of the groove's root octave.
  let base = rootHz;
  while (base > 110.01) base /= 2;
  while (base < 65.4) base *= 2;
  const partials = [
    [1, 1.0],
    [1.5, 0.45],
    [2, 0.3],
    [3, 0.12],
  ];
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, i / attack) * Math.min(1, (len - i) / release);
    const drift = 1 + 0.003 * Math.sin(2 * Math.PI * 0.11 * t);
    let l = 0;
    let r = 0;
    for (const [mult, amp] of partials) {
      const f = base * mult;
      l += Math.sin(2 * Math.PI * f * drift * t) * amp;
      r += Math.sin(2 * Math.PI * f * (2 - drift) * t + 0.4) * amp;
    }
    const swell = 0.85 + 0.15 * Math.sin(2 * Math.PI * 0.07 * t);
    addStereoSample(left, right, startSample + i, (l / 1.87) * env * swell * gain, (r / 1.87) * env * swell * gain);
  }
}

const isPositiveNumber = (v) => typeof v === "number" ? Number.isFinite(v) && v > 0 : v !== undefined && v !== null && v !== "" && Number.isFinite(Number(v)) && Number(v) > 0;

/** Returns human-readable problems with a cue sheet (empty array = valid). */
export function validateCueSheet(spec) {
  const problems = [];
  if (!spec || typeof spec !== "object") return ["cue sheet must be a JSON object"];
  for (const key of ["durationSec", "bpm", "fps", "rootHz"]) {
    if (spec[key] !== undefined && !isPositiveNumber(spec[key])) problems.push(`${key} must be a positive number (got ${JSON.stringify(spec[key])})`);
  }
  if (spec.energy !== undefined && !(spec.energy in ENERGY_AUDIO_DEFAULTS)) {
    problems.push(`energy must be one of ${Object.keys(ENERGY_AUDIO_DEFAULTS).join("|")} (got ${JSON.stringify(spec.energy)})`);
  }
  if (spec.cues !== undefined && !Array.isArray(spec.cues)) problems.push("cues must be an array");
  (Array.isArray(spec.cues) ? spec.cues : []).forEach((cue, i) => {
    if (!CUE_TYPES.includes(cue?.type)) problems.push(`cues[${i}].type ${JSON.stringify(cue?.type)} is not one of ${CUE_TYPES.join("|")}`);
    const at = cue?.atSec !== undefined ? cue.atSec : cue?.atBeat;
    if (at !== undefined && !(Number.isFinite(Number(at)) && Number(at) >= 0)) problems.push(`cues[${i}] atSec/atBeat must be a non-negative number`);
    if (cue?.gain !== undefined && !Number.isFinite(Number(cue.gain))) problems.push(`cues[${i}].gain must be a number`);
    if (cue?.duration !== undefined && !isPositiveNumber(cue.duration)) problems.push(`cues[${i}].duration must be a positive number`);
  });
  return problems;
}

export function renderCueSheetToPcm(spec) {
  const problems = validateCueSheet(spec);
  if (problems.length) throw new Error(`Invalid cue sheet:\n  - ${problems.join("\n  - ")}`);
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

  const style = String(spec.style || "electronic").toLowerCase();

  if (style === "hiphop" || style === "trap" || style === "boom-bap") {
    // Dark streetwear half-time hip-hop beat (FM Rhodes + 808 glides + trap claps & hat rolls)
    synthHipHopBeat(left, right, durationSec, bpm, rootHz, grooveVolume, bedVolume, rand);
  } else {
    // 1. Warm chord progression BGM bed
    synthChordProgression(left, right, durationSec, bpm, rootHz, bedVolume);

    // 2. Beat-synced drums, bass, and melodic synth arp
    synthMusicGroove(left, right, durationSec, bpm, rootHz, energy, grooveVolume, arpVolume, rand);
  }

  // 3. Beat-locked SFX cues on scene transitions
  const beatSec = 60 / bpm;
  const cues = Array.isArray(spec.cues) ? spec.cues : [];
  for (const cue of cues) {
    const atSec = cue.atSec !== undefined ? Number(cue.atSec) : Number(cue.atBeat || 0) * beatSec;
    const startSample = Math.max(0, Math.floor(atSec * SAMPLE_RATE));
    const gain = cue.gain !== undefined ? Number(cue.gain) : undefined;
    switch (cue.type) {
      case "ambient-bed":
        synthAmbientBed(left, right, startSample, rootHz, cue.duration !== undefined ? Number(cue.duration) : durationSec - atSec, gain);
        break;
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
  const energyData = computeRmsEnergyFromStereo(left, right, SAMPLE_RATE, durationSec, fps, {
    bpm,
    energy,
  });

  return {
    left,
    right,
    sampleRate: SAMPLE_RATE,
    durationSec,
    fps,
    bpm,
    energy,
    rootHz,
    energyData,
  };
}

export function computeRmsEnergyFromStereo(left, right, sampleRate, durationSec, fps = 30, meta = {}) {
  const totalSamples = Math.min(left.length, right.length);
  const totalFrames = Math.ceil(durationSec * fps);
  const samplesPerFrame = Math.max(1, Math.floor(sampleRate / fps));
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
    fps,
    bpm: meta.bpm || 120,
    energy: meta.energy || "commercial",
    durationSec,
    totalFrames,
    rms: rmsNormalized,
  };
}

export function decodePcm16WavBuffer(wavBuffer) {
  if (wavBuffer.length < 44 || wavBuffer.subarray(0, 4).toString("ascii") !== "RIFF" || wavBuffer.subarray(8, 12).toString("ascii") !== "WAVE") {
    throw new Error("Invalid RIFF/WAVE header");
  }
  let offset = 12;
  let sampleRate = 48000;
  let numChannels = 2;
  let dataStart = -1;
  let dataSize = 0;

  while (offset + 8 <= wavBuffer.length) {
    const chunkId = wavBuffer.subarray(offset, offset + 4).toString("ascii");
    const chunkSize = wavBuffer.readUInt32LE(offset + 4);
    const bodyStart = offset + 8;
    if (chunkId === "fmt " && bodyStart + 16 <= wavBuffer.length) {
      numChannels = wavBuffer.readUInt16LE(bodyStart + 2);
      sampleRate = wavBuffer.readUInt32LE(bodyStart + 4);
    } else if (chunkId === "data") {
      dataStart = bodyStart;
      dataSize = Math.min(chunkSize, wavBuffer.length - bodyStart);
      break;
    }
    offset = bodyStart + chunkSize + (chunkSize % 2);
  }

  if (dataStart < 0 || dataSize <= 0) {
    throw new Error("WAV buffer missing PCM data chunk");
  }

  const bytesPerFrame = numChannels * 2;
  const numFrames = Math.floor(dataSize / bytesPerFrame);
  const left = new Float32Array(numFrames);
  const right = new Float32Array(numFrames);

  for (let i = 0; i < numFrames; i++) {
    const pos = dataStart + i * bytesPerFrame;
    const l = wavBuffer.readInt16LE(pos) / 32768;
    const r = numChannels > 1 ? wavBuffer.readInt16LE(pos + 2) / 32768 : l;
    left[i] = l;
    right[i] = r;
  }
  return { left, right, sampleRate, numChannels };
}

export function mixExternalBgmWithFfmpeg({
  bgmPath,
  startSec = 0,
  durationSec = 15,
  bgmDb = -1.5,
  fadeInSec = 0.015,
  fadeOutSec = 0.6,
  targetLufs = -13.5,
  fps = 30,
  bpm = 128,
  energy = "kinetic",
  sfxCues = [],
  outPath,
  energyOutPath,
}) {
  const absBgm = path.resolve(bgmPath);
  if (!fs.existsSync(absBgm)) {
    throw new Error(`BGM file not found: ${absBgm}`);
  }
  for (const [name, value] of Object.entries({ startSec, durationSec, bgmDb, fadeInSec, fadeOutSec, targetLufs, fps, bpm })) {
    if (!Number.isFinite(Number(value))) throw new Error(`${name} must be a number (got ${JSON.stringify(value)})`);
  }
  if (Number(startSec) < 0) throw new Error(`startSec must be >= 0 (got ${startSec})`);
  if (!(Number(durationSec) > 0)) throw new Error(`durationSec must be > 0 (got ${durationSec})`);

  // FFmpeg silently produces a short (or empty) file when the BGM runs out; fail with the real numbers instead.
  const probe = spawnSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", absBgm],
    { encoding: "utf8", windowsHide: true }
  );
  if (probe.error) throw new Error(`ffprobe not available (${probe.error.message}); install FFmpeg to mix external BGM`);
  const bgmLength = Number(String(probe.stdout || "").trim());
  if (Number.isFinite(bgmLength) && bgmLength > 0) {
    if (Number(startSec) >= bgmLength) {
      throw new Error(`--start-sec ${startSec}s is past the end of the BGM (${bgmLength.toFixed(2)}s long)`);
    }
    const available = bgmLength - Number(startSec);
    if (available + 0.05 < Number(durationSec)) {
      throw new Error(
        `BGM only has ${available.toFixed(2)}s after --start-sec ${startSec}, but --duration ${durationSec}s was requested; ` +
          `use an earlier --start-sec or a shorter --duration`
      );
    }
  }

  const absOut = path.resolve(outPath);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });

  const resolvedDuration = Math.max(1, Number(durationSec));
  const resolvedFadeOut = Math.min(Number(fadeOutSec || 0), resolvedDuration * 0.3);
  const fadeOutStart = Math.max(0, resolvedDuration - resolvedFadeOut);

  const ffArgs = ["-y", "-v", "error", "-ss", String(Math.max(0, Number(startSec || 0))), "-t", String(resolvedDuration), "-i", absBgm];

  const validCues = (Array.isArray(sfxCues) ? sfxCues : []).map((cue) => {
    const absSfx = path.resolve(cue.file);
    if (!fs.existsSync(absSfx)) {
      throw new Error(`SFX file not found: ${absSfx}`);
    }
    ffArgs.push("-i", absSfx);
    return {
      file: absSfx,
      atSec: Math.max(0, Number(cue.atSec || 0)),
      db: cue.db !== undefined ? Number(cue.db) : -6,
    };
  });

  const filters = [];
  const bgmChain = [
    "aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo",
    `volume=${Number(bgmDb)}dB`,
    fadeInSec > 0 ? `afade=t=in:st=0:d=${Number(fadeInSec)}` : null,
    resolvedFadeOut > 0 ? `afade=t=out:st=${fadeOutStart.toFixed(3)}:d=${resolvedFadeOut.toFixed(3)}:curve=qsin` : null,
  ]
    .filter(Boolean)
    .join(",");
  filters.push(`[0:a]${bgmChain}[bgm]`);

  const mixInputs = ["[bgm]"];
  validCues.forEach((cue, i) => {
    const delayMs = Math.round(cue.atSec * 1000);
    const label = `[sfx${i}]`;
    filters.push(
      `[${i + 1}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=${cue.db}dB,adelay=${delayMs}|${delayMs}${label}`
    );
    mixInputs.push(label);
  });

  const masterChain =
    mixInputs.length > 1
      ? `${mixInputs.join("")}amix=inputs=${mixInputs.length}:duration=first:normalize=0,atrim=0:${resolvedDuration},loudnorm=I=${Number(targetLufs)}:TP=-1.5:LRA=7,aresample=48000[master]`
      : `[bgm]atrim=0:${resolvedDuration},loudnorm=I=${Number(targetLufs)}:TP=-1.5:LRA=7,aresample=48000[master]`;
  filters.push(masterChain);

  ffArgs.push(
    "-filter_complex",
    filters.join(";"),
    "-map",
    "[master]",
    "-ar",
    "48000",
    "-ac",
    "2",
    "-c:a",
    "pcm_s16le",
    absOut
  );

  const res = spawnSync("ffmpeg", ffArgs, { encoding: "utf8" });
  if (res.error) {
    throw new Error(`FFmpeg invocation failed: ${res.error.message}`);
  }
  if (res.status !== 0) {
    throw new Error(`FFmpeg mix failed (exit ${res.status}): ${(res.stderr || "").trim()}`);
  }

  const wavBuffer = fs.readFileSync(absOut);
  const decoded = decodePcm16WavBuffer(wavBuffer);
  const energyData = computeRmsEnergyFromStereo(
    decoded.left,
    decoded.right,
    decoded.sampleRate,
    resolvedDuration,
    fps,
    { bpm, energy }
  );

  if (energyOutPath) {
    const absEnergy = path.resolve(energyOutPath);
    fs.mkdirSync(path.dirname(absEnergy), { recursive: true });
    fs.writeFileSync(absEnergy, JSON.stringify(energyData, null, 2) + "\n", "utf8");
  }

  return {
    outPath: absOut,
    bytes: wavBuffer.length,
    sampleRate: decoded.sampleRate,
    durationSec: resolvedDuration,
    sfxCount: validCues.length,
    energyData,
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

function readJson(filePath, label) {
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) throw new UsageError(`${label} not found: ${abs}`);
  const raw = fs.readFileSync(abs, "utf8");
  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new UsageError(`Invalid JSON in ${abs}: ${err.message}`);
  }
}

class UsageError extends Error {}

/** Numeric CLI flag: `--duration abc` used to become NaN and produce a broken/empty WAV. */
export function parseNumberArg(args, flag, fallback, { min = -Infinity, positive = false } = {}) {
  const raw = getArg(args, flag);
  if (raw === null) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min || (positive && n <= 0)) {
    throw new UsageError(`${flag} must be a ${positive ? "positive " : ""}number${min > -Infinity ? ` >= ${min}` : ""} (got "${raw}")`);
  }
  return n;
}

export function runCli(argv = process.argv.slice(2)) {
  try {
    runCliInner(argv);
  } catch (err) {
    console.error(`FAIL: ${err.message}`);
    process.exitCode = err instanceof UsageError ? 2 : 1;
  }
}

function runCliInner(argv) {
  const args = argv;
  const cueSheetPath = getArg(args, "--cue-sheet");
  const bgmArg = getArg(args, "--bgm");
  const sfxManifestPath = getArg(args, "--sfx-manifest");
  const outPath = getArg(args, "--out", "soundtrack.wav");
  const energyOutPath = getArg(args, "--energy-out");
  const energyArg = getArg(args, "--energy");
  if (energyArg !== null && !(energyArg in ENERGY_AUDIO_DEFAULTS)) {
    throw new UsageError(`--energy must be one of ${Object.keys(ENERGY_AUDIO_DEFAULTS).join("|")} (got "${energyArg}")`);
  }

  const loadedCueSheet = cueSheetPath ? readJson(cueSheetPath, "Cue sheet") : null;

  const resolvedBgmPath = bgmArg || (loadedCueSheet && loadedCueSheet.bgm && loadedCueSheet.bgm.file) || null;
  if (resolvedBgmPath) {
    const manifestCues = sfxManifestPath ? readJson(sfxManifestPath, "SFX manifest") : null;
    const sfxCues = Array.isArray(manifestCues)
      ? manifestCues
      : manifestCues && Array.isArray(manifestCues.sfxCues)
      ? manifestCues.sfxCues
      : loadedCueSheet && Array.isArray(loadedCueSheet.sfxCues)
      ? loadedCueSheet.sfxCues
      : [];

    const bgmCfg = (loadedCueSheet && loadedCueSheet.bgm) || {};
    const result = mixExternalBgmWithFfmpeg({
      bgmPath: resolvedBgmPath,
      startSec: parseNumberArg(args, "--start-sec", Number(bgmCfg.startSec ?? 0), { min: 0 }),
      durationSec: parseNumberArg(args, "--duration", Number(loadedCueSheet?.durationSec ?? 15), { positive: true }),
      bgmDb: parseNumberArg(args, "--bgm-db", Number(bgmCfg.db ?? -1.5)),
      fadeInSec: parseNumberArg(args, "--fade-in", Number(bgmCfg.fadeInSec ?? 0.015), { min: 0 }),
      fadeOutSec: parseNumberArg(args, "--fade-out", Number(bgmCfg.fadeOutSec ?? 0.6), { min: 0 }),
      targetLufs: parseNumberArg(args, "--target-lufs", Number(bgmCfg.targetLufs ?? -13.5)),
      fps: parseNumberArg(args, "--fps", Number(loadedCueSheet?.fps ?? 30), { positive: true }),
      bpm: parseNumberArg(args, "--bpm", Number(loadedCueSheet?.bpm ?? 128), { positive: true }),
      energy: energyArg ?? String(loadedCueSheet?.energy ?? "kinetic"),
      sfxCues,
      outPath,
      energyOutPath,
    });

    console.log(
      `PASS: Mastered ${result.durationSec}s external BGM + ${result.sfxCount} SFX (${result.sampleRate} Hz, ${(result.bytes / 1024).toFixed(1)} KB) -> ${result.outPath}`
    );
    if (energyOutPath) {
      console.log(`PASS: Exported ${result.energyData.totalFrames} RMS energy frames -> ${path.resolve(energyOutPath)}`);
    }
    return;
  }

  const spec = loadedCueSheet
    ? loadedCueSheet
    : buildDefaultCueSheet({
        style: getArg(args, "--style", "electronic"),
        energy: energyArg ?? "commercial",
        durationSec: parseNumberArg(args, "--duration", 15, { positive: true }),
        bpm: parseNumberArg(args, "--bpm", undefined, { positive: true }),
        fps: parseNumberArg(args, "--fps", 30, { positive: true }),
      });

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

function resolveRealPath(filePath) {
  try {
    return fs.realpathSync(filePath);
  } catch {
    return path.resolve(filePath);
  }
}

const isMain =
  Boolean(process.argv[1]) &&
  resolveRealPath(process.argv[1]) === resolveRealPath(fileURLToPath(import.meta.url));
if (isMain) {
  runCli();
}
