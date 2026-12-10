#!/usr/bin/env node
/**
 * PERPLEX Studio v2 — Procedural Music Bed, Beat Groove & Tactile SFX Engine (Zero Dependencies)
 *
 * Generates beat-quantized 16-bit stereo WAV soundtracks. Each Energy Dial has its own score
 * (harmony, instruments, drum kit and feel), rendered in layers (keys, bass, drums, lead, texture)
 * that a cue sheet can arrange with `sections` for intros, drops and breakdowns (each section restarts
 * the phrase on its beat; notes ring out across changes; `layers: []` is a hard stop), an `end`
 * button that resolves home, a seeded 4-bar motif on the lead, plus beat-locked
 * foley/SFX cues and a mastered bus with a per-frame normalized RMS JSON.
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
import { ffmpegPath, ffprobePath } from "./engine/ffmpeg.mjs";

const SAMPLE_RATE = 44100;

// Each dial sits in its own key and mode so two films never share a harmonic world.
export const ENERGY_AUDIO_DEFAULTS = {
  editorial: { bpm: 92, rootHz: 110.0, bedVolume: 0.34, grooveVolume: 0.24, arpVolume: 0.14 }, // A Dorian
  commercial: { bpm: 116, rootHz: 164.81, bedVolume: 0.36, grooveVolume: 0.42, arpVolume: 0.26 }, // E major
  kinetic: { bpm: 128, rootHz: 174.61, bedVolume: 0.34, grooveVolume: 0.54, arpVolume: 0.30 }, // F Phrygian
  tactile: { bpm: 102, rootHz: 155.56, bedVolume: 0.36, grooveVolume: 0.32, arpVolume: 0.20 }, // Eb major
  hardware: { bpm: 120, rootHz: 138.59, bedVolume: 0.36, grooveVolume: 0.48, arpVolume: 0.28 }, // C# minor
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











// ============================================================================
// DARK STREETWEAR HIP-HOP / HALF-TIME TRAP ENGINE (style: "hiphop")
// Half-time bounce (e.g. 128 BPM = 64 BPM head-nod pocket):
//   - Saturated Spinz-style 808 bass with harmonic warmth (audible on laptops) + pitch glides
//   - Layered 3-tap studio hip-hop clap/snare on beat 3 (step 8 of 16)
//   - Crisp trap hi-hats with 32nd-note triplet rolls & stereo swing
//   - Dark moody FM Rhodes electric piano minor-9th chords + dusty vinyl texture
// ============================================================================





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
    // Button on the last bar line that still leaves ~1.5 s to ring out
    ...(durationSec > 4 ? { end: { atBeat: Math.max(4, Math.floor((durationSec - 1.5) / beatSec / 4) * 4) } } : {}),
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
  problems.push(...validateSections(spec.sections));
  if (spec.end !== undefined) {
    const at = spec.end?.atSec !== undefined ? spec.end.atSec : spec.end?.atBeat;
    if (!spec.end || typeof spec.end !== "object" || at === undefined || !(Number.isFinite(Number(at)) && Number(at) >= 0)) problems.push("end needs a non-negative atSec or atBeat");
  }
  problems.push(...lintRisers(spec));
  (Array.isArray(spec.cues) ? spec.cues : []).forEach((cue, i) => {
    if (!CUE_TYPES.includes(cue?.type)) problems.push(`cues[${i}].type ${JSON.stringify(cue?.type)} is not one of ${CUE_TYPES.join("|")}`);
    const at = cue?.atSec !== undefined ? cue.atSec : cue?.atBeat;
    if (at !== undefined && !(Number.isFinite(Number(at)) && Number(at) >= 0)) problems.push(`cues[${i}] atSec/atBeat must be a non-negative number`);
    if (cue?.gain !== undefined && !Number.isFinite(Number(cue.gain))) problems.push(`cues[${i}].gain must be a number`);
    if (cue?.duration !== undefined && !isPositiveNumber(cue.duration)) problems.push(`cues[${i}].duration must be a positive number`);
  });
  return problems;
}

// ============================================================================
// SCORE ENGINE: one distinct arrangement per Energy Dial
//
// Every dial used to share one chord loop, one arp and one synth voice, so all
// films sounded alike. Each dial now has its own harmony, instruments, drum kit
// and feel, rendered into separate layers (keys, bass, drums, lead, texture) so
// a cue sheet can arrange them with `sections` (drops, breakdowns, builds).
//
//   editorial  92 BPM  felt piano + string pad, Dorian, no kick, tape hiss
//   commercial 116 BPM marimba + bright pad, major pop loop, four-on-floor house
//   kinetic    128 BPM Phrygian reese riff, sidechain pump, big snare, rolls
//   tactile    102 BPM swung lo-fi: Rhodes maj7 walk-down, upright bass, vinyl
//   hardware   120 BPM minimal techno: FM bass sequence, metal perc, dark pad
//   hiphop     any     half-time trap: FM Rhodes, 808 glides, clap, hat rolls
//   synthpop   any     arpeggio with ping-pong echo, gated snare, octave bass, wide pad
// ============================================================================

export const SCORE_LAYERS = ["keys", "bass", "drums", "lead", "texture"];

function makeBus(n) {
  return { L: new Float32Array(n), R: new Float32Array(n) };
}

function busAdd(bus, idx, l, r) {
  if (idx < 0 || idx >= bus.L.length) return;
  bus.L[idx] += l;
  bus.R[idx] += r;
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Schroeder reverb (4 combs + 2 allpasses per side), mixed back into the bus.
function applyReverb(bus, mix = 0.25, size = 1, damp = 0.35) {
  if (mix <= 0) return;
  const n = bus.L.length;
  const combsL = [1116, 1188, 1277, 1356].map((d) => Math.floor(d * size));
  const combsR = combsL.map((d) => d + 23);
  const aps = [556, 441];
  const fb = 0.8;
  const run = (input, combs) => {
    const out = new Float32Array(n);
    for (const d of combs) {
      const buf = new Float32Array(d);
      let idx = 0;
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const y = buf[idx];
        lp = y * (1 - damp) + lp * damp;
        buf[idx] = input[i] + lp * fb;
        out[i] += y * 0.25;
        idx = (idx + 1) % d;
      }
    }
    for (const d of aps) {
      const buf = new Float32Array(d);
      let idx = 0;
      for (let i = 0; i < n; i++) {
        const b = buf[idx];
        const y = -out[i] + b;
        buf[idx] = out[i] + b * 0.5;
        out[i] = y;
        idx = (idx + 1) % d;
      }
    }
    return out;
  };
  const wetL = run(bus.L, combsL);
  const wetR = run(bus.R, combsR);
  for (let i = 0; i < n; i++) {
    bus.L[i] = bus.L[i] * (1 - mix * 0.5) + wetL[i] * mix;
    bus.R[i] = bus.R[i] * (1 - mix * 0.5) + wetR[i] * mix;
  }
}

// Ducks a bus on every beat, the classic "pump" under a kick.
function applySidechain(bus, bpm, depth = 0.6, releaseFrac = 0.45) {
  const beatSamples = (60 / bpm) * SAMPLE_RATE;
  for (let i = 0; i < bus.L.length; i++) {
    const frac = (i % beatSamples) / beatSamples;
    const g = 1 - depth * Math.max(0, 1 - frac / releaseFrac) ** 2;
    bus.L[i] *= g;
    bus.R[i] *= g;
  }
}

function applyLowpass(bus, alpha) {
  let l = 0;
  let r = 0;
  for (let i = 0; i < bus.L.length; i++) {
    l += alpha * (bus.L[i] - l);
    r += alpha * (bus.R[i] - r);
    bus.L[i] = l;
    bus.R[i] = r;
  }
}

const panGains = (pan) => [Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4)];

// ---------- Instruments ----------

// Onset gate: a note only starts while its layer is playing, then rings out on its own.
function sounds(bus, start) {
  return !bus.gate || bus.gate(start);
}

function feltPiano(bus, start, hz, dur, gain, pan = 0) {
  if (!sounds(bus, start)) return;
  const len = Math.floor(SAMPLE_RATE * Math.max(0.2, dur + 0.8));
  const [gl, gr] = panGains(pan);
  const partials = [1, 2, 3, 4, 5, 6];
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const rel = t > dur ? Math.exp(-(t - dur) * 6) : 1;
    let s = 0;
    for (const k of partials) {
      const f = hz * k * (1 + 0.0004 * k * k);
      s += Math.sin(2 * Math.PI * f * t) * (1 / k ** 1.5) * Math.exp(-t * (1.1 + k * 0.9));
    }
    const env = Math.min(1, t / 0.006) * rel;
    const v = s * env * gain * 0.55;
    busAdd(bus, start + i, v * gl, v * gr);
  }
}

function mallet(bus, start, hz, gain, pan = 0) {
  if (!sounds(bus, start)) return;
  const len = Math.floor(SAMPLE_RATE * 0.9);
  const [gl, gr] = panGains(pan);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const s =
      Math.sin(2 * Math.PI * hz * t) * Math.exp(-t * 5.5) +
      Math.sin(2 * Math.PI * hz * 3.93 * t) * 0.32 * Math.exp(-t * 22) +
      Math.sin(2 * Math.PI * hz * 9.2 * t) * 0.1 * Math.exp(-t * 60);
    const v = s * Math.min(1, t / 0.002) * gain;
    busAdd(bus, start + i, v * gl, v * gr);
  }
}

function kalimba(bus, start, hz, gain, pan = 0) {
  if (!sounds(bus, start)) return;
  const len = Math.floor(SAMPLE_RATE * 1.4);
  const [gl, gr] = panGains(pan);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const s =
      Math.sin(2 * Math.PI * hz * t) * Math.exp(-t * 3.2) +
      Math.sin(2 * Math.PI * hz * 5.4 * t) * 0.18 * Math.exp(-t * 30) +
      Math.sin(2 * Math.PI * hz * 2 * t) * 0.12 * Math.exp(-t * 6);
    const v = s * Math.min(1, t / 0.003) * gain;
    busAdd(bus, start + i, v * gl, v * gr);
  }
}

function sawPad(bus, start, hzList, dur, gain, { attack = 0.4, release = 0.6, bright = 0.06 } = {}) {
  if (!sounds(bus, start)) return;
  const len = Math.floor(SAMPLE_RATE * (dur + release));
  const det = [-0.006, 0, 0.0065];
  let lpL = 0;
  let lpR = 0;
  const phases = hzList.map((_, n) => det.map((__, k) => (n * 0.371 + k * 0.613) % 1));
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    let sL = 0;
    let sR = 0;
    hzList.forEach((hz, n) => {
      det.forEach((d, k) => {
        const p = (t * hz * (1 + d) + phases[n][k]) % 1;
        const v = p * 2 - 1;
        if (k === 0) sL += v;
        else if (k === 2) sR += v;
        else {
          sL += v * 0.6;
          sR += v * 0.6;
        }
      });
    });
    const a = bright * (1 + 0.3 * Math.sin(2 * Math.PI * 0.18 * t));
    lpL += a * (sL - lpL);
    lpR += a * (sR - lpR);
    const env = Math.min(1, t / attack) * (t > dur ? Math.max(0, 1 - (t - dur) / release) : 1);
    const norm = gain / (hzList.length * 2);
    busAdd(bus, start + i, lpL * env * norm, lpR * env * norm);
  }
}

function subBass(bus, start, hz, dur, gain, glideTo = null) {
  if (!sounds(bus, start)) return;
  const len = Math.floor(SAMPLE_RATE * dur);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const p = i / len;
    const f = glideTo ? hz + (glideTo - hz) * Math.min(1, Math.max(0, (p - 0.6) / 0.4)) : hz;
    phase += (2 * Math.PI * f) / SAMPLE_RATE;
    const env = Math.min(1, t / 0.006) * Math.min(1, (len - i) / (SAMPLE_RATE * 0.03));
    const v = Math.tanh((Math.sin(phase) + 0.25 * Math.sin(phase * 2)) * 1.4) * env * gain;
    busAdd(bus, start + i, v, v);
  }
}

function reese(bus, start, hz, dur, gain, cutoff = 0.08) {
  if (!sounds(bus, start)) return;
  const len = Math.floor(SAMPLE_RATE * dur);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const a = ((t * hz) % 1) * 2 - 1;
    const b = ((t * hz * 1.012) % 1) * 2 - 1;
    const sub = Math.sin(2 * Math.PI * hz * 0.5 * t);
    const raw = Math.tanh((a + b) * 1.8) * 0.6 + sub * 0.55;
    lp += (cutoff + 0.12 * Math.exp(-t * 18)) * (raw - lp);
    const env = Math.min(1, t / 0.004) * Math.min(1, (len - i) / (SAMPLE_RATE * 0.012));
    const v = lp * env * gain;
    busAdd(bus, start + i, v, v);
  }
}

function fmBass(bus, start, hz, dur, gain, index = 2.2, cutoff = 0.2) {
  if (!sounds(bus, start)) return;
  const len = Math.floor(SAMPLE_RATE * dur);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const idx = index * Math.exp(-t * 14);
    const raw = Math.sin(2 * Math.PI * hz * t + idx * Math.sin(2 * Math.PI * hz * 2 * t));
    lp += cutoff * (raw - lp);
    const env = Math.min(1, t / 0.003) * Math.exp(-t * 6) * Math.min(1, (len - i) / (SAMPLE_RATE * 0.01));
    const v = lp * env * gain;
    busAdd(bus, start + i, v, v);
  }
}

function kick(bus, start, gain, { tight = false, soft = false } = {}) {
  if (!sounds(bus, start)) return;
  const len = Math.floor(SAMPLE_RATE * (tight ? 0.18 : 0.32));
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const f = (soft ? 46 : 50) + (soft ? 90 : 170) * Math.exp(-t * (tight ? 48 : 34));
    phase += (2 * Math.PI * f) / SAMPLE_RATE;
    const body = Math.sin(phase) * Math.exp(-t * (tight ? 20 : 11));
    const click = tight ? Math.sin(2 * Math.PI * 1800 * t) * Math.exp(-t * 400) * 0.25 : 0;
    const v = Math.tanh((body + click) * 1.3) * gain;
    busAdd(bus, start + i, v, v);
  }
}

function noiseHit(bus, start, gain, rand, { len = 0.05, decay = 80, hp = 0.85, tone = 0, toneHz = 200, pan = 0 } = {}) {
  if (!sounds(bus, start)) return;
  const n = Math.floor(SAMPLE_RATE * len);
  let prev = 0;
  const [gl, gr] = panGains(pan);
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const x = rand();
    const h = x - prev * hp;
    prev = x;
    const body = tone ? Math.sin(2 * Math.PI * toneHz * t) * Math.exp(-t * 35) * tone : 0;
    const v = (h * Math.exp(-t * decay) + body) * gain;
    busAdd(bus, start + i, v * gl, v * gr);
  }
}

function metalPerc(bus, start, hz, gain, pan = 0) {
  if (!sounds(bus, start)) return;
  const len = Math.floor(SAMPLE_RATE * 0.12);
  const [gl, gr] = panGains(pan);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const v = Math.sin(2 * Math.PI * hz * t + 3 * Math.exp(-t * 40) * Math.sin(2 * Math.PI * hz * 3.5 * t)) * Math.exp(-t * 38) * gain;
    busAdd(bus, start + i, v * gl, v * gr);
  }
}

function rhodes(bus, start, rootHz, semis, dur, gain) {
  if (!sounds(bus, start)) return;
  const len = Math.floor(SAMPLE_RATE * (dur + 0.4));
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const rel = t > dur ? Math.exp(-(t - dur) * 8) : 1;
    const env = Math.min(1, t / 0.01) * Math.exp(-t * 0.9) * rel;
    const wob = 1 + 0.002 * Math.sin(2 * Math.PI * 1.6 * t);
    let sL = 0;
    let sR = 0;
    semis.forEach((s, n) => {
      const f = semitone(rootHz, s) * wob;
      const mod = Math.sin(2 * Math.PI * f * 2 * t) * 1.4 * Math.exp(-t * 8);
      sL += Math.sin(2 * Math.PI * f * t + mod);
      sR += Math.sin(2 * Math.PI * f * 1.002 * t + mod + 0.3 * n);
    });
    const w = (env * gain) / semis.length;
    busAdd(bus, start + i, sL * w, sR * w);
  }
}

function noiseBed(bus, gain, rand, alpha = 0.08, crackle = false) {
  let l = 0;
  let r = 0;
  for (let i = 0; i < bus.L.length; i++) {
    l += alpha * (rand() - l);
    r += alpha * (rand() - r);
    const pop = crackle && Math.abs(rand()) > 0.9993 ? rand() * 3 : 0;
    busAdd(bus, i, (l + pop) * gain, (r + pop * 0.8) * gain);
  }
}

// ---------- Arrangements ----------

/**
 * The 16th-note grid, phrase-aware. Each phrase (a section that starts a new idea, or the
 * ending) restarts the bar count, so a drop on the picture lands on bar 1 of the progression
 * instead of wherever the loop happened to be. `bars` carries each bar's real length, which is
 * shorter for the last bar of a phrase that the picture cuts early.
 */
function grid(bpm, durationSec, swing = 0, phrases = [0]) {
  const step = 60 / bpm / 4;
  const steps = [];
  const bars = [];
  phrases.forEach((p0, pi) => {
    const p1 = pi + 1 < phrases.length ? phrases[pi + 1] : durationSec;
    for (let k = 0; p0 + k * step < p1 - 1e-6; k++) {
      const t = p0 + k * step + (k % 2 === 1 ? swing * step : 0);
      steps.push({ k, s: k % 16, bar: Math.floor(k / 16), t, at: Math.floor(t * SAMPLE_RATE), phrase: pi });
    }
    for (let j = 0; p0 + j * step * 16 < p1 - 1e-6; j++) {
      const t = p0 + j * step * 16;
      bars.push({ b: j, t, at: Math.floor(t * SAMPLE_RATE), len: Math.min(step * 16, p1 - t), phrase: pi, end: p1 });
    }
  });
  return { step, bar: step * 16, steps, bars };
}

const SCALES = {
  dorian: [0, 2, 3, 5, 7, 9, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
};

// Two-bar rhythms in 16th steps: [start, length].
const MOTIF_RHYTHMS = [
  [[0, 3], [3, 3], [6, 2], [8, 6], [16, 3], [19, 3], [22, 8]],
  [[0, 4], [6, 2], [8, 4], [12, 4], [16, 6], [24, 8]],
  [[2, 2], [4, 3], [7, 3], [10, 6], [18, 2], [20, 3], [23, 8]],
  [[0, 6], [6, 2], [8, 4], [14, 2], [16, 4], [20, 4], [24, 8]],
];

const pick = (rand, list) => list[Math.min(list.length - 1, Math.floor(((rand() + 1) / 2) * list.length))];

/**
 * The film's motif: one 4-bar melodic sentence composed once from the seed, so the tune is a
 * decision that repeats rather than per-note dice. Bars 1-2 state the idea and end open (on the
 * 2nd or the 5th); bars 3-4 restate its opening and walk down to the root. Notes on beats 1 and 3
 * snap to that bar's chord. Returns [{ st (0..63), len, semis }] relative to the root.
 */
export function composeMotif(rand, scale, chordAt) {
  const rhythm = pick(rand, MOTIF_RHYTHMS);
  const semisOf = (i) => scale[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7);
  const moves = [-2, -1, -1, 1, 1, 2, 0, 3, -3];
  let idx = pick(rand, [7, 9, 11]);
  const call = rhythm.map(([st, len], n) => {
    if (n > 0) idx = Math.max(4, Math.min(13, idx + pick(rand, moves)));
    return { st, len, idx };
  });
  call[call.length - 1].idx = rand() > 0 ? 11 : 8;
  const keep = Math.ceil(call.length * 0.6);
  const answer = call.map((n) => ({ ...n, st: n.st + 32 }));
  const from = answer[keep - 1].idx;
  for (let i = keep; i < answer.length; i++) {
    const p = (i - keep + 1) / (answer.length - keep);
    answer[i].idx = Math.round(from + (7 - from) * p);
  }
  return [...call, ...answer].map((n) => {
    let { idx: i } = n;
    if (n.st % 8 === 0) {
      const chord = chordAt(Math.floor(n.st / 16)).map((s) => ((s % 12) + 12) % 12);
      const fits = (j) => chord.includes(((semisOf(j) % 12) + 12) % 12);
      if (!fits(i)) i = fits(i - 1) ? i - 1 : fits(i + 1) ? i + 1 : fits(i - 2) ? i - 2 : fits(i + 2) ? i + 2 : i;
    }
    return { st: n.st, len: n.len, semis: semisOf(i) };
  });
}

/** Plays the motif over every 4-bar cycle of each phrase; a note cut by the phrase end is dropped. */
function playMotif(motif, bars, step, swing, voice) {
  for (const B of bars) {
    const c = B.b % 4;
    for (const n of motif) {
      if (Math.floor(n.st / 16) !== c) continue;
      const k = n.st % 16;
      const t = B.t + (k + (k % 2 === 1 ? swing : 0)) * step;
      if (t >= B.end - 1e-6) continue;
      voice(Math.floor(t * SAMPLE_RATE), n.semis, Math.min(n.len * step, B.end - t), n);
    }
  }
}

/** Renders the ending: a home-chord button on the downbeat that rings out, past every gate. */
function finale(ctx, draw) {
  if (ctx.endAt === null || ctx.endAt === undefined) return;
  ctx.flags.bypass = true;
  draw(Math.floor(ctx.endAt * SAMPLE_RATE), Math.max(0.3, ctx.durationSec - ctx.endAt));
  ctx.flags.bypass = false;
}

function scoreEditorial(L, ctx) {
  const { bpm, durationSec, rootHz, keysV, grooveV, leadV, texV, rand } = ctx;
  const { steps, bars, step } = grid(bpm, durationSec, 0, ctx.phrases);
  const chords = [
    [0, 7, 10, 14, 15],
    [5, 12, 19, 21],
    [10, 14, 17, 21],
    [7, 14, 17, 22],
  ];
  for (const B of bars) {
    const ch = chords[B.b % chords.length];
    ch.forEach((s, n) => feltPiano(L.keys, B.at + Math.floor(n * 0.045 * SAMPLE_RATE), semitone(rootHz, s), B.len, keysV * 0.5, -0.3 + n * 0.15));
    sawPad(L.keys, B.at, ch.slice(0, 3).map((s) => semitone(rootHz, s)), B.len, keysV * 0.35, { attack: 0.5, release: 1.6, bright: 0.025 });
    subBass(L.bass, B.at, semitone(rootHz / 2, ch[0]), B.len, grooveV * 0.55);
  }
  const motif = composeMotif(rand, SCALES.dorian, (c) => chords[c % 4]);
  playMotif(motif, bars, step, 0, (at, semis, dur) => feltPiano(L.lead, at, semitone(rootHz, semis), dur, leadV * 0.9, 0.25));
  for (const st of steps) {
    if (st.s === 0) kick(L.drums, st.at, grooveV * 0.5, { soft: true });
    if (st.s % 4 === 2) noiseHit(L.drums, st.at, grooveV * 0.12, rand, { len: 0.12, decay: 30, hp: 0.6, pan: 0.3 });
  }
  finale(ctx, (at, ring) => {
    chords[0].forEach((s, n) => feltPiano(L.keys, at + Math.floor(n * 0.06 * SAMPLE_RATE), semitone(rootHz, s), ring, keysV * 0.6, -0.3 + n * 0.15));
    sawPad(L.keys, at, chords[0].slice(0, 3).map((s) => semitone(rootHz, s)), ring, keysV * 0.35, { attack: 0.3, release: 1, bright: 0.025 });
    subBass(L.bass, at, semitone(rootHz / 2, 0), ring, grooveV * 0.55);
    kick(L.drums, at, grooveV * 0.55, { soft: true });
    feltPiano(L.lead, at, semitone(rootHz, motif[motif.length - 1].semis), ring, leadV * 0.9, 0.25);
  });
  noiseBed(L.texture, texV * 0.05, rand, 0.25);
  applyReverb(L.keys, 0.45, 1.25, 0.45);
  applyReverb(L.lead, 0.5, 1.3, 0.45);
}

function scoreCommercial(L, ctx) {
  const { bpm, durationSec, rootHz, keysV, grooveV, leadV, rand } = ctx;
  const { steps, bars, step } = grid(bpm, durationSec, 0, ctx.phrases);
  const chords = [
    [0, 4, 7, 14],
    [-5, 2, 7, 11],
    [-3, 4, 9, 12],
    [-7, 4, 9, 12],
  ];
  for (const B of bars) {
    sawPad(L.keys, B.at, chords[B.b % chords.length].map((s) => semitone(rootHz * 2, s)), B.len, keysV * 0.5, { attack: 0.05, release: 0.2, bright: 0.09 });
  }
  for (const st of steps) {
    const ch = chords[st.bar % chords.length];
    const s = st.s;
    if (s % 4 === 0) kick(L.drums, st.at, grooveV * 0.85);
    if (s === 4 || s === 12) {
      noiseHit(L.drums, st.at, grooveV * 0.5, rand, { len: 0.16, decay: 26, hp: 0.5, tone: 0.4, toneHz: 1100 });
      noiseHit(L.drums, st.at + 400, grooveV * 0.3, rand, { len: 0.12, decay: 30, hp: 0.5 });
    }
    noiseHit(L.drums, st.at, grooveV * (s % 4 === 2 ? 0.22 : 0.09), rand, { len: s % 4 === 2 ? 0.1 : 0.03, decay: s % 4 === 2 ? 30 : 110, hp: 0.95, pan: s % 2 ? 0.35 : -0.35 });
    if (s % 4 === 2) subBass(L.bass, st.at, semitone(rootHz / 2, ch[0]), step * 1.8, grooveV * 0.75);
  }
  const motif = composeMotif(rand, SCALES.major, (c) => chords[c % 4]);
  playMotif(motif, bars, step, 0, (at, semis, dur, n) => mallet(L.lead, at, semitone(rootHz, semis), leadV * 0.9, n.st % 2 ? 0.35 : -0.35));
  finale(ctx, (at, ring) => {
    sawPad(L.keys, at, chords[0].map((s) => semitone(rootHz * 2, s)), ring, keysV * 0.5, { attack: 0.02, release: 1, bright: 0.09 });
    subBass(L.bass, at, semitone(rootHz / 2, 0), ring, grooveV * 0.75);
    kick(L.drums, at, grooveV * 0.85);
    mallet(L.lead, at, semitone(rootHz, motif[motif.length - 1].semis), leadV * 0.9, 0);
  });
  applySidechain(L.keys, bpm, 0.55);
  applySidechain(L.bass, bpm, 0.7);
  applyReverb(L.lead, 0.22, 0.8);
  applyReverb(L.keys, 0.18, 0.9);
}

function scoreKinetic(L, ctx) {
  const { bpm, durationSec, rootHz, keysV, grooveV, leadV, rand } = ctx;
  const { steps, bars, step } = grid(bpm, durationSec, 0, ctx.phrases);
  const riff = [0, 0, 12, 0, 1, 0, 0, 12, 0, 0, 13, 0, 3, 0, 1, 0];
  const roots = [0, 0, 1, -2];
  for (const B of bars) {
    const r = roots[B.b % roots.length];
    for (const off of [0, 10]) {
      if (off * step >= B.len) continue;
      sawPad(L.keys, Math.floor((B.t + off * step) * SAMPLE_RATE), [0, 7, 12].map((s) => semitone(rootHz, s + r)), step * 1.5, keysV * 0.9, { attack: 0.004, release: 0.12, bright: 0.2 });
    }
  }
  for (const st of steps) {
    const s = st.s;
    const r = roots[st.bar % roots.length];
    const fill = st.bar % 4 === 3 && s >= 12;
    if (s % 4 === 0 || s === 14) kick(L.drums, st.at, grooveV * 0.95);
    if (s === 4 || s === 12) noiseHit(L.drums, st.at, grooveV * 0.75, rand, { len: 0.3, decay: 14, hp: 0.4, tone: 0.6, toneHz: 185 });
    if (fill) noiseHit(L.drums, st.at, grooveV * (0.25 + (s - 12) * 0.08), rand, { len: 0.08, decay: 40, hp: 0.4, tone: 0.3, toneHz: 200 });
    noiseHit(L.drums, st.at, grooveV * (s % 4 === 2 ? 0.26 : 0.12), rand, { len: 0.035, decay: 120, hp: 0.95, pan: s % 2 ? 0.4 : -0.4 });
    if (riff[s] !== 0 || s % 2 === 0) reese(L.bass, st.at, semitone(rootHz / 2, riff[s] + r), step * 0.95, grooveV * 0.62, 0.07);
  }
  const chordAt = (c) => {
    const r = roots[c % 4];
    return r === 0 ? [0, 3, 7] : [r, r + 4, r + 7];
  };
  const motif = composeMotif(rand, SCALES.phrygian, chordAt);
  playMotif(motif, bars, step, 0, (at, semis, dur) => sawPad(L.lead, at, [semitone(rootHz, semis)], dur * 0.9, leadV * 0.85, { attack: 0.003, release: 0.12, bright: 0.22 }));
  finale(ctx, (at, ring) => {
    sawPad(L.keys, at, [0, 7, 12].map((s) => semitone(rootHz, s)), ring, keysV * 0.9, { attack: 0.004, release: 0.9, bright: 0.2 });
    reese(L.bass, at, semitone(rootHz / 2, 0), ring, grooveV * 0.62, 0.07);
    kick(L.drums, at, grooveV * 0.95);
    noiseHit(L.drums, at, grooveV * 0.5, rand, { len: 1.4, decay: 3.2, hp: 0.9, pan: 0 });
    sawPad(L.lead, at, [semitone(rootHz, motif[motif.length - 1].semis)], ring, leadV * 0.85, { attack: 0.003, release: 0.8, bright: 0.22 });
  });
  noiseBed(L.texture, ctx.texV * 0.06, rand, 0.1);
  applySidechain(L.bass, bpm, 0.75, 0.5);
  applySidechain(L.keys, bpm, 0.6);
  applySidechain(L.texture, bpm, 0.5);
  applyReverb(L.drums, 0.12, 0.7);
  applyReverb(L.lead, 0.25, 0.9);
}

function scoreTactile(L, ctx) {
  const { bpm, durationSec, rootHz, keysV, grooveV, leadV, texV, rand } = ctx;
  const swing = 0.2;
  const { steps, bars, step } = grid(bpm, durationSec, swing, ctx.phrases);
  const chords = [
    [5, 9, 12, 16],
    [4, 7, 11, 14],
    [2, 5, 9, 12],
    [0, 4, 7, 11],
  ];
  for (const B of bars) {
    const ch = chords[B.b % chords.length];
    rhodes(L.keys, B.at, rootHz, ch, B.len * 0.55, keysV * 0.95);
    if (step * 10.2 < B.len) rhodes(L.keys, Math.floor((B.t + step * 10.2) * SAMPLE_RATE), rootHz, ch.slice(1), Math.min(B.len * 0.3, B.len - step * 10.2), keysV * 0.55);
  }
  for (const st of steps) {
    const s = st.s;
    const ch = chords[st.bar % chords.length];
    if (s === 0 || s === 7 || s === 10) kick(L.drums, st.at, grooveV * 0.8, { soft: true });
    if (s === 4 || s === 12) noiseHit(L.drums, st.at, grooveV * 0.55, rand, { len: 0.14, decay: 30, hp: 0.55, tone: 0.5, toneHz: 210 });
    if (s % 2 === 0) noiseHit(L.drums, st.at, grooveV * 0.1, rand, { len: 0.04, decay: 90, hp: 0.9, pan: 0.25 });
    if (s === 0) fmBass(L.bass, st.at, semitone(rootHz / 2, ch[0]), step * 5, grooveV * 0.85, 0.6, 0.12);
    if (s === 6) fmBass(L.bass, st.at, semitone(rootHz / 2, ch[0] + 7), step * 3, grooveV * 0.7, 0.6, 0.12);
    if (s === 14) fmBass(L.bass, st.at, semitone(rootHz / 2, ch[0] - 1), step * 2, grooveV * 0.6, 0.6, 0.12);
  }
  const motif = composeMotif(rand, SCALES.major, (c) => chords[c % 4]);
  playMotif(motif, bars, step, swing, (at, semis, dur, n) => kalimba(L.lead, at, semitone(rootHz, semis), leadV * 0.8, n.st % 2 ? 0.3 : -0.25));
  finale(ctx, (at, ring) => {
    rhodes(L.keys, at, rootHz, [0, 4, 7, 11], ring, keysV * 0.95);
    fmBass(L.bass, at, semitone(rootHz / 2, 0), ring, grooveV * 0.85, 0.6, 0.12);
    kick(L.drums, at, grooveV * 0.8, { soft: true });
    kalimba(L.lead, at, semitone(rootHz, motif[motif.length - 1].semis), leadV * 0.8, 0);
  });
  noiseBed(L.texture, texV * 0.07, rand, 0.06, true);
  applyLowpass(L.keys, 0.25);
  applyReverb(L.keys, 0.2, 0.7);
  applyReverb(L.lead, 0.3, 0.8);
}

function scoreHardware(L, ctx) {
  const { bpm, durationSec, rootHz, keysV, grooveV, leadV, rand } = ctx;
  const { steps, bars, step } = grid(bpm, durationSec, 0, ctx.phrases);
  const seq = [0, 12, 0, 7, 0, 12, 3, 0, 0, 12, 0, 10, 0, 7, 12, 15];
  const pads = [
    [0, 7, 14, 15],
    [-4, 3, 10, 15],
  ];
  bars.forEach((B, i) => {
    if (B.b % 2 !== 0) return;
    const next = bars[i + 1];
    const dur = B.len + (next && next.phrase === B.phrase ? next.len : 0);
    sawPad(L.keys, B.at, pads[(B.b / 2) % 2].map((s) => semitone(rootHz, s)), dur, keysV * 0.55, { attack: 0.9, release: 0.8, bright: 0.035 });
  });
  for (const st of steps) {
    const s = st.s;
    const shift = st.bar % 4 >= 2 ? -4 : 0;
    const progress = st.t / durationSec;
    if (s % 4 === 0) kick(L.drums, st.at, grooveV * 0.95, { tight: true });
    if (s % 4 === 2) noiseHit(L.drums, st.at, grooveV * 0.22, rand, { len: 0.05, decay: 70, hp: 0.95, pan: 0.2 });
    noiseHit(L.drums, st.at, grooveV * 0.05, rand, { len: 0.02, decay: 200, hp: 0.97, pan: -0.3 });
    if (s === 3 || s === 11 || s === 14) metalPerc(L.drums, st.at, s === 14 ? 1240 : 880, grooveV * 0.3, s === 11 ? 0.5 : -0.4);
    if (s === 4 || s === 12) noiseHit(L.drums, st.at, grooveV * 0.3, rand, { len: 0.06, decay: 60, hp: 0.6, tone: 0.5, toneHz: 1700 });
    fmBass(L.bass, st.at, semitone(rootHz / 2, seq[s] + shift), step * 0.9, grooveV * 0.6, 1.5 + progress * 2.5, 0.08 + progress * 0.22);
  }
  const motif = composeMotif(rand, SCALES.minor, (c) => pads[Math.floor(c / 2) % 2]);
  playMotif(motif, bars, step, 0, (at, semis, dur) => fmBass(L.lead, at, semitone(rootHz, semis), dur, leadV * 0.6, 1.2, 0.35));
  finale(ctx, (at, ring) => {
    sawPad(L.keys, at, pads[0].map((s) => semitone(rootHz, s)), ring, keysV * 0.55, { attack: 0.05, release: 1, bright: 0.035 });
    fmBass(L.bass, at, semitone(rootHz / 2, 0), ring, grooveV * 0.6, 3, 0.25);
    kick(L.drums, at, grooveV * 0.95, { tight: true });
    metalPerc(L.drums, at, 880, grooveV * 0.3, 0);
    fmBass(L.lead, at, semitone(rootHz, motif[motif.length - 1].semis), ring, leadV * 0.6, 1.2, 0.35);
  });
  noiseBed(L.texture, ctx.texV * 0.05, rand, 0.05);
  applySidechain(L.keys, bpm, 0.45);
  applyReverb(L.keys, 0.25, 1.1);
  applyReverb(L.lead, 0.4, 1.2);
  applyReverb(L.drums, 0.08, 0.6);
}

function scoreHipHop(L, ctx) {
  const { bpm, durationSec, rootHz, keysV, grooveV, leadV, texV, rand } = ctx;
  const { steps, bars, step } = grid(bpm, durationSec, 0, ctx.phrases);
  const prog = [
    { bass: 0, notes: [12, 15, 19, 22, 26] },
    { bass: -4, notes: [8, 12, 15, 19, 22] },
    { bass: -7, notes: [10, 14, 17, 20, 24] },
    { bass: -5, notes: [7, 11, 14, 17, 22] },
  ];
  for (const B of bars) {
    const ch = prog[B.b % prog.length];
    rhodes(L.keys, B.at, rootHz, ch.notes, B.len * 0.9, keysV * 1.1);
    if (B.b % 2 === 1 && step * 12 < B.len) rhodes(L.keys, Math.floor((B.t + step * 12) * SAMPLE_RATE), rootHz, ch.notes.slice(1), step * 4, keysV * 0.6);
    // Bell lead answering the chord, an octave up
    if (step * 6 < B.len) kalimba(L.lead, Math.floor((B.t + step * 6) * SAMPLE_RATE), semitone(rootHz * 2, ch.notes[2]), leadV * 0.7, 0.3);
    if (step * 7 < B.len) kalimba(L.lead, Math.floor((B.t + step * 7) * SAMPLE_RATE), semitone(rootHz * 2, ch.notes[1]), leadV * 0.55, -0.3);
  }
  const bassRoot = rootHz / 2;
  for (const st of steps) {
    const s = st.s;
    const ch = prog[st.bar % prog.length];
    const next = prog[(st.bar + 1) % prog.length];
    if (s === 0 || s === 6 || s === 10 || (st.bar % 2 === 1 && s === 14)) kick(L.drums, st.at, grooveV * 0.9);
    if (s === 0) subBass(L.bass, st.at, semitone(bassRoot, ch.bass), step * 5.6, grooveV * 0.9);
    if (s === 6) subBass(L.bass, st.at, semitone(bassRoot, ch.bass), step * 3.6, grooveV * 0.8);
    if (s === 10) subBass(L.bass, st.at, semitone(bassRoot, ch.bass), step * 4.2, grooveV * 0.85, semitone(bassRoot, st.bar % 2 ? ch.bass + 7 : next.bass));
    if (!sounds(L.drums, st.at)) continue;
    if (s === 8) synthTrapClap(L.drums.L, L.drums.R, st.at, grooveV * 0.9, rand);
    if (s % 2 === 0) synthTrapHat(L.drums.L, L.drums.R, st.at, grooveV * (s === 6 || s === 14 ? 0.32 : 0.22), s === 6 || s === 14, s % 4 === 0 ? -0.28 : 0.28, rand);
    if (s === 5 || s === 11 || (st.bar % 2 === 1 && s === 15)) {
      const sub = Math.floor((step / 3) * SAMPLE_RATE);
      for (let r = 0; r < 3; r++) synthTrapHat(L.drums.L, L.drums.R, st.at + r * sub, grooveV * (0.13 + r * 0.05), false, -0.35 + r * 0.35, rand);
    }
  }
  finale(ctx, (at, ring) => {
    rhodes(L.keys, at, rootHz, prog[0].notes, ring, keysV * 1.1);
    subBass(L.bass, at, semitone(bassRoot, 0), ring, grooveV * 0.9);
    kick(L.drums, at, grooveV * 0.9);
    synthTrapClap(L.drums.L, L.drums.R, at, grooveV * 0.6, rand);
    kalimba(L.lead, at, semitone(rootHz * 2, prog[0].notes[2]), leadV * 0.7, 0);
  });
  noiseBed(L.texture, texV * 0.04, rand, 0.08, true);
  applyReverb(L.keys, 0.22, 0.9);
  applyReverb(L.lead, 0.35, 1.1);
}

// Feedback delay (echo) mixed into a bus: `time` in seconds, ping-pongs left/right.
function applyDelay(bus, time, feedback = 0.35, mix = 0.3) {
  const d = Math.max(1, Math.floor(time * SAMPLE_RATE));
  const n = bus.L.length;
  const bl = new Float32Array(d);
  const br = new Float32Array(d);
  let idx = 0;
  for (let i = 0; i < n; i++) {
    const yl = bl[idx];
    const yr = br[idx];
    bl[idx] = bus.L[i] + yr * feedback;
    br[idx] = bus.R[i] + yl * feedback;
    bus.L[i] += yl * mix;
    bus.R[i] += yr * mix;
    idx = (idx + 1) % d;
  }
}

function scoreSynthpop(L, ctx) {
  const { bpm, durationSec, rootHz, keysV, grooveV, leadV, texV, rand } = ctx;
  const { steps, bars, step } = grid(bpm, durationSec, 0, ctx.phrases);
  // vi - IV - I - V in the major key: bittersweet, radio-friendly
  const chords = [
    [9, 12, 16, 19],
    [5, 9, 12, 16],
    [0, 4, 7, 11],
    [7, 11, 14, 19],
  ];
  for (const B of bars) {
    sawPad(L.keys, B.at, chords[B.b % chords.length].map((s) => semitone(rootHz, s)), B.len, keysV * 0.6, { attack: 0.08, release: 0.5, bright: 0.07 });
  }
  for (const st of steps) {
    const s = st.s;
    const ch = chords[st.bar % chords.length];
    if (s % 4 === 0) kick(L.drums, st.at, grooveV * 0.85);
    if (s === 4 || s === 12) {
      // Gated snare: a burst of noise with a hard-cut room tail
      noiseHit(L.drums, st.at, grooveV * 0.7, rand, { len: 0.22, decay: 9, hp: 0.35, tone: 0.5, toneHz: 200 });
    }
    if (s % 2 === 1) noiseHit(L.drums, st.at, grooveV * 0.12, rand, { len: 0.03, decay: 120, hp: 0.95, pan: s % 4 === 1 ? -0.3 : 0.3 });
    if (s % 2 === 0) subBass(L.bass, st.at, semitone(rootHz / 2, ch[0] - (ch[0] >= 9 ? 12 : 0) + (s % 4 === 2 ? 12 : 0)), step * 1.7, grooveV * 0.55);
    // 16th-note arpeggio over the chord, up two octaves and back
    const arp = [0, 1, 2, 3, 2, 1, 0, 1][s % 8];
    const oct = s >= 8 ? 24 : 12;
    sawPad(L.lead, st.at, [semitone(rootHz, ch[arp] + oct)], step * 0.8, leadV * 0.8, { attack: 0.002, release: 0.08, bright: 0.18 });
  }
  finale(ctx, (at, ring) => {
    sawPad(L.keys, at, chords[2].map((s) => semitone(rootHz, s)), ring, keysV * 0.6, { attack: 0.02, release: 1, bright: 0.07 });
    subBass(L.bass, at, semitone(rootHz / 2, 0), ring, grooveV * 0.55);
    kick(L.drums, at, grooveV * 0.85);
    noiseHit(L.drums, at, grooveV * 0.7, rand, { len: 0.22, decay: 9, hp: 0.35, tone: 0.5, toneHz: 200 });
    sawPad(L.lead, at, [semitone(rootHz, 12)], ring, leadV * 0.8, { attack: 0.002, release: 0.6, bright: 0.18 });
  });
  noiseBed(L.texture, texV * 0.03, rand, 0.12);
  applyDelay(L.lead, (60 / bpm) * 0.75, 0.38, 0.35);
  applySidechain(L.keys, bpm, 0.5);
  applyReverb(L.lead, 0.25, 1.0);
  applyReverb(L.keys, 0.3, 1.2);
  applyReverb(L.drums, 0.14, 0.8);
}

const SCORES = {
  editorial: scoreEditorial,
  commercial: scoreCommercial,
  kinetic: scoreKinetic,
  tactile: scoreTactile,
  hardware: scoreHardware,
  hiphop: scoreHipHop,
  synthpop: scoreSynthpop,
};

const timeOf = (o, beatSec) => (o.atSec !== undefined ? Number(o.atSec) : Number(o.atBeat || 0) * beatSec);

/**
 * Resolves sections + end into the arrangement:
 * - phrases: where the progression restarts at bar 1. Every non-empty section starts a phrase
 *   (opt out with `phrase: false`), snapped to the nearest beat so the groove never slips off
 *   the picture's beat grid. The ending starts the final phrase.
 * - onset gates: a layer's notes only START while its section plays them; once started they
 *   ring out, so a section change never chops a sustain or a reverb tail.
 * - an empty section (`layers: []`) is a deliberate stop: everything chokes until the next one.
 */
function planArrangement(sections, end, durationSec, beatSec, totalSamples) {
  const snap = (t) => Math.round(t / beatSec) * beatSec;
  const list = (Array.isArray(sections) ? sections : [])
    .map((s) => ({ t: timeOf(s, beatSec), layers: s.layers === "all" || s.layers === undefined ? SCORE_LAYERS : s.layers, phrase: s.phrase }))
    .sort((a, b) => a.t - b.t);
  const endAt = end ? Math.min(timeOf(end, beatSec), durationSec) : null;
  const phrases = [0];
  for (const s of list) {
    s.stop = s.layers.length === 0;
    s.gateAt = s.t;
    if (s.stop || s.phrase === false) continue;
    const p = snap(s.t);
    s.gateAt = Math.min(s.t, p) - 0.01;
    if (p > phrases[phrases.length - 1] + beatSec * 0.5 && p < durationSec && (endAt === null || p < endAt - beatSec * 0.5)) phrases.push(p);
  }
  if (endAt !== null && endAt > phrases[phrases.length - 1] + beatSec * 0.5) phrases.push(endAt);
  const stateAt = (sec) => {
    let cur = null;
    for (const s of list) if (s.gateAt <= sec) cur = s;
    return cur;
  };
  const onsetOn = (layer, sample) => {
    const sec = sample / SAMPLE_RATE;
    if (endAt !== null && sec >= endAt - 0.01) return false;
    const s = stateAt(sec);
    if (!s) return true;
    return s.layers.includes(layer);
  };
  // Amplitude: stops choke every layer; texture (a continuous bed) follows its layer state.
  const choke = new Float32Array(totalSamples).fill(1);
  const tex = new Float32Array(totalSamples).fill(1);
  const down = Math.floor(SAMPLE_RATE * 0.015);
  const texRamp = Math.floor(SAMPLE_RATE * 0.15);
  let c = 1;
  let x = 1;
  for (let i = 0; i < totalSamples; i++) {
    const sec = i / SAMPLE_RATE;
    const s = stateAt(sec);
    const stopped = !!(s && s.stop);
    c = stopped ? Math.max(0, c - 1 / down) : 1;
    const texOn = (!s || s.layers.includes("texture")) && (endAt === null || sec < endAt + beatSec * 2);
    x += Math.sign((texOn ? 1 : 0) - x) * Math.min(Math.abs((texOn ? 1 : 0) - x), 1 / texRamp);
    choke[i] = c;
    tex[i] = x;
  }
  return { phrases, endAt, onsetOn, choke, tex };
}

/** Renders the dial's score into left/right, arranged by spec.sections and spec.end. */
export function renderScore(left, right, { style, energy, durationSec, bpm, rootHz, bedVolume, grooveVolume, arpVolume, sections, end, seed = 0 }) {
  const key = style === "hiphop" || style === "trap" || style === "boom-bap" ? "hiphop" : style === "synthpop" ? "synthpop" : energy;
  const fn = SCORES[key] || SCORES.commercial;
  const n = left.length;
  const layers = Object.fromEntries(SCORE_LAYERS.map((l) => [l, makeBus(n)]));
  if (bedVolume <= 0 && grooveVolume <= 0 && arpVolume <= 0) return;
  const plan = planArrangement(sections, end, durationSec, 60 / bpm, n);
  const flags = { bypass: false };
  for (const name of SCORE_LAYERS) {
    layers[name].gate = name === "texture" ? null : (start) => flags.bypass || plan.onsetOn(name, start);
  }
  fn(layers, {
    bpm,
    durationSec,
    rootHz,
    step: 60 / bpm / 4,
    keysV: Math.max(0, bedVolume),
    grooveV: Math.max(0, grooveVolume),
    leadV: Math.max(0, arpVolume),
    texV: Math.max(0, bedVolume),
    rand: createPrng(hashSeed(`${key}:${seed}`)),
    phrases: plan.phrases,
    endAt: plan.endAt,
    flags,
  });
  for (const name of SCORE_LAYERS) {
    const bus = layers[name];
    const isTex = name === "texture";
    for (let i = 0; i < n; i++) {
      const k = plan.choke[i] * (isTex ? plan.tex[i] : 1);
      left[i] += bus.L[i] * k;
      right[i] += bus.R[i] * k;
    }
  }
}

export function validateSections(sections) {
  const problems = [];
  if (sections === undefined) return problems;
  if (!Array.isArray(sections)) return ["sections must be an array"];
  sections.forEach((s, i) => {
    const at = s?.atSec !== undefined ? s.atSec : s?.atBeat;
    if (at === undefined || !(Number.isFinite(Number(at)) && Number(at) >= 0)) problems.push(`sections[${i}] needs a non-negative atSec or atBeat`);
    if (s?.layers !== undefined && s.layers !== "all") {
      if (!Array.isArray(s.layers) || s.layers.some((l) => !SCORE_LAYERS.includes(l))) {
        problems.push(`sections[${i}].layers must be "all" or a list of ${SCORE_LAYERS.join("|")}`);
      }
    }
    if (s?.phrase !== undefined && typeof s.phrase !== "boolean") problems.push(`sections[${i}].phrase must be true or false`);
  });
  return problems;
}

/**
 * A riser's time is where it LANDS (its peak), not where it starts. Sheets kept giving the start,
 * so every swell died a few hundred ms before its hit. Flag a riser that ends just short of a hit.
 */
export function lintRisers(spec) {
  const problems = [];
  const energy = spec.energy in ENERGY_AUDIO_DEFAULTS ? spec.energy : "commercial";
  const beatSec = 60 / Number(spec.bpm || ENERGY_AUDIO_DEFAULTS[energy].bpm);
  const cues = Array.isArray(spec.cues) ? spec.cues : [];
  const hits = [
    ...cues.filter((c) => ["sub-impact", "soft-thud", "bell-chime", "shutter", "mech-click", "card-slide"].includes(c?.type)).map((c) => timeOf(c, beatSec)),
    ...(Array.isArray(spec.sections) ? spec.sections : []).map((s) => timeOf(s, beatSec)),
    ...(spec.end ? [timeOf(spec.end, beatSec)] : []),
  ];
  cues.forEach((c, i) => {
    if (c?.type !== "riser") return;
    const r = timeOf(c, beatSec);
    if (hits.some((h) => Math.abs(h - r) <= 0.03)) return;
    const late = hits.filter((h) => h > r && h <= r + 0.75).sort((a, b) => a - b)[0];
    if (late !== undefined) problems.push(`cues[${i}] riser lands at ${r.toFixed(3)}s, ${(late - r).toFixed(3)}s before the hit at ${late.toFixed(3)}s; a riser's time is where it lands, so set it to ${late.toFixed(3)}`);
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
  const rand = createPrng(20261203); // SFX cue noise only; the score seeds itself per dial

  const style = String(spec.style || "electronic").toLowerCase();

  // 1-2. The dial's own score (harmony, instruments, kit, feel), arranged by spec.sections
  renderScore(left, right, {
    style,
    energy,
    durationSec,
    bpm,
    rootHz,
    bedVolume,
    grooveVolume,
    arpVolume,
    sections: spec.sections,
    end: spec.end,
    seed: Number(spec.seed || 0),
  });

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

  // 4. Mastering: match loudness across dials (RMS target ~ -14 dBFS), then a soft-clip limiter
  let peak = 1e-6;
  let sumSq = 0;
  for (let i = 0; i < totalSamples; i++) {
    const m = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (m > peak) peak = m;
    sumSq += left[i] * left[i] + right[i] * right[i];
  }
  const rms = Math.sqrt(sumSq / (2 * totalSamples));
  const RMS_TARGET = 0.19;
  const masterGain = rms > 1e-5 ? Math.min(RMS_TARGET / rms, 1.7 / peak, 8) : 1;
  const ringFrom = spec.end ? Math.floor((timeOf(spec.end, beatSec) + 0.12) * SAMPLE_RATE) : Infinity;
  const tailFade = Math.min(Math.floor(SAMPLE_RATE * 0.25), totalSamples);

  for (let i = 0; i < totalSamples; i++) {
    let l = softClip(left[i] * masterGain);
    let r = softClip(right[i] * masterGain);
    if (i > ringFrom) {
      // the closing chord dies away to the last sample instead of stopping when its notes are released
      const g = (1 - (i - ringFrom) / (totalSamples - ringFrom)) ** 1.7;
      l *= g;
      r *= g;
    }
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
    ffprobePath(),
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

  const res = spawnSync(ffmpegPath(), ffArgs, { encoding: "utf8" });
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
  if (args.includes("--help") || args.includes("-h")) {
    console.log([
      "Usage: node studio-sfx.mjs [options]",
      "  --cue-sheet <audio-cues.json>    Render from a cue sheet JSON",
      "  --bgm <track.mp3>                Master external BGM + SFX via FFmpeg",
      "  --sfx-manifest <sfx-cues.json>   Optional SFX cues for --bgm mode",
      "  --energy <editorial|commercial|kinetic|tactile|hardware>",
      "  --style <electronic|hiphop>      Preset style (default: electronic)",
      "  --duration <sec>                 Duration in seconds (default: 15)",
      "  --bpm <num>  --fps <num>         Tempo and video frame rate",
      "  --out <soundtrack.wav>           Output WAV path (default: soundtrack.wav)",
      "  --energy-out <audio-energy.json> Optional per-frame RMS energy JSON",
      "  -h, --help                       Show this help and exit",
    ].join("\n"));
    return;
  }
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
