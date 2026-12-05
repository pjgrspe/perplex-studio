#!/usr/bin/env node
/**
 * PERPLEX Studio: scores built from real recorded samples (a CC0 kit of drums, 808, voices, strings, keys, effects).
 * Use it when a film needs music that sounds played, not synthesized. studio-sfx.mjs stays the zero-download option.
 *
 *   studio-beat.mjs status [--json]                 is the kit installed?
 *   studio-beat.mjs kit --yes [--from <folder>]     download the kit (about 20 MB) into ~/.perplex-studio/kit/v1, checked by sha256
 *   studio-beat.mjs list                            every sample: role, recorded pitch, what it is
 *   studio-beat.mjs check <arrangement.mjs>         lint only (bar grid, pitch range, timing)
 *   studio-beat.mjs render <arrangement.mjs> [--out soundtrack.wav] [--energy-out audio-energy.json] [--fps 30]
 *
 * An arrangement is an ES module (write loops to build bars) exporting:
 *   bpm, durationSec, tracks, events            required
 *   downbeat = 0    the beat of the first bar line (bar = 4 beats); sections must start on bar lines counted from here
 *   sections = []   [{ at: beat, name }]: the structure, checked against the bar grid
 *   end             { beat }: fade the tail from this beat to durationSec
 *   drive = 1.1     master saturation (1 = clean, 1.4 = pushed)
 * tracks: { name: { sample, gain=1, pan=0, choke?, lowpass? (Hz), send? (reverb 0..1), attack? (s), fade? (s), align? } }
 *   align: "hit" starts a sample that swells into its hit (impact, subdrop, a shouted "hey") early, so the hit lands on the beat
 * events: [{ beat, track, note? ("A4", "C#3", or a MIDI number; tuned samples only), semi? (raw shift), gain?, len? (beats), lowpass?, pan?, rev? }]
 * Output is 44.1 kHz 16-bit stereo, normalised to -1 dBFS, ready for studio-voice.mjs make --music.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { computeRmsEnergyFromStereo, decodePcm16WavBuffer, encodeStereoWav } from "./studio-sfx.mjs";

const here = path.dirname(fs.realpathSync(fileURLToPath(import.meta.url)));
export const SR = 44100;
const MANIFEST = path.join(here, "../templates/beat/kit.json");
export const readManifest = () => JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
export const kitHome = () => path.join(process.env.PERPLEX_KIT_HOME || path.join(os.homedir(), ".perplex-studio", "kit"), "v1");

class UsageError extends Error {}

const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "A4" -> 69, "C#3" -> 49, "Bb2" -> 46; numbers pass through. */
export function parseNote(n) {
  if (typeof n === "number" && Number.isFinite(n)) return n;
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(String(n ?? "").trim());
  if (!m) throw new UsageError(`bad note "${n}": use a name like A4, C#3 or Bb2, or a MIDI number`);
  return NAMES[m[1].toUpperCase()] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + (Number(m[3]) + 1) * 12;
}

/** How far each event is pitched from its recording, in semitones. */
export function shiftOf(e, sample) {
  if (e.note != null) {
    if (sample.midi == null) throw new UsageError(`${e.track} at beat ${e.beat}: "${sample.file}" is not a tuned sample; use semi instead of note`);
    return parseNote(e.note) - sample.midi + (e.semi ?? 0);
  }
  return e.semi ?? 0;
}

/**
 * The house rules, as checks. Each came from a real review (see references/lessons.md):
 * sections start on bar lines; voices stay near their natural range; nothing is pitched up into a shrill register.
 */
export function lintArrangement(A, manifest = readManifest()) {
  const errors = [];
  const warnings = [];
  for (const k of ["bpm", "durationSec"]) if (!(A[k] > 0)) errors.push(`${k} must be a positive number`);
  if (!A.tracks || typeof A.tracks !== "object") errors.push("tracks must be an object");
  if (!Array.isArray(A.events) || !A.events.length) errors.push("events must be a non-empty array");
  if (errors.length) return { errors, warnings };
  for (const [name, t] of Object.entries(A.tracks)) if (!manifest.samples[t.sample]) errors.push(`track ${name}: no sample "${t.sample}" in the kit (studio-beat.mjs list)`);
  const downbeat = A.downbeat ?? 0;
  for (const s of A.sections ?? []) {
    const off = (s.at - downbeat) / 4;
    if (Math.abs(off - Math.round(off)) > 1e-6) errors.push(`section "${s.name}" starts at beat ${s.at}, mid-bar: sections start on bar lines (downbeat ${downbeat} + 4n). Move it, or move the cut it follows`);
  }
  const lastBeat = (A.durationSec * A.bpm) / 60;
  const seen = new Set();
  for (const e of A.events) {
    const t = A.tracks[e.track];
    if (!t) { errors.push(`event at beat ${e.beat}: no track "${e.track}"`); continue; }
    const s = manifest.samples[t.sample];
    if (!s) continue;
    if (!(e.beat >= 0)) errors.push(`${e.track}: beat must be >= 0`);
    if (e.beat >= lastBeat) warnings.push(`${e.track} at beat ${e.beat} starts after the end (${lastBeat.toFixed(1)})`);
    let shift;
    try { shift = shiftOf(e, s); } catch (err) { errors.push(err.message); continue; }
    if (s.hitAt >= 0.09 && t.align !== "hit" && !seen.has(`align:${e.track}`)) { warnings.push(`${e.track}: ${t.sample} hits ${s.hitAt.toFixed(2)} s after it starts, so it lands late; add align: "hit" to the track to put the hit on the beat`); seen.add(`align:${e.track}`); }
    const key = `${e.track}:${Math.round(shift)}`;
    if (seen.has(key)) continue;
    if (shift > 19) { errors.push(`${e.track} (${s.about}) is pitched ${shift.toFixed(1)} semitones up: that far reads as a shrill, sped-up tone. Play it an octave lower`); seen.add(key); }
    else if (s.role === "voice" && shift > 9) { errors.push(`${e.track} (${s.about}) is pitched ${shift.toFixed(1)} semitones up: past +9 a voice sounds chipmunked. Choose a lower note`); seen.add(key); }
    else if (shift > 12) { warnings.push(`${e.track} (${s.about}) is pitched ${shift.toFixed(1)} semitones up; listen for a thin, toy-like tone`); seen.add(key); }
    else if (shift < -19) { warnings.push(`${e.track} (${s.about}) is pitched ${(-shift).toFixed(1)} semitones down and will sound slow and dull`); seen.add(key); }
  }
  return { errors, warnings };
}

function readWav(file) {
  const w = decodePcm16WavBuffer(fs.readFileSync(file));
  if (w.sampleRate !== SR) throw new Error(`${file}: expected ${SR} Hz`);
  return { L: w.left, R: w.right };
}

/** Plays every event into a stereo buffer with a reverb send, glue and a tail fade. `load(name)` returns { L, R }. */
export function renderArrangement(A, load, manifest = readManifest()) {
  const N = Math.ceil(A.durationSec * SR);
  const out = { L: new Float32Array(N), R: new Float32Array(N) };
  const send = { L: new Float32Array(N), R: new Float32Array(N) };
  const spb = 60 / A.bpm;
  const evs = [...A.events].sort((a, b) => a.beat - b.beat);
  // choke groups: a new hit cuts the one still ringing (808s, open hats)
  const stopAt = new Map();
  const lastIn = {};
  evs.forEach((e, i) => {
    const g = A.tracks[e.track].choke;
    if (!g) return;
    if (lastIn[g] != null) stopAt.set(lastIn[g], e.beat);
    lastIn[g] = i;
  });
  const cache = {};
  evs.forEach((e, idx) => {
    const tr = A.tracks[e.track];
    const meta = manifest.samples[tr.sample];
    const s = (cache[tr.sample] ??= load(tr.sample));
    const rate = Math.pow(2, shiftOf(e, meta) / 12);
    const g = (tr.gain ?? 1) * (e.gain ?? 1);
    const pan = e.pan ?? tr.pan ?? 0;
    const gl = g * Math.cos(((pan + 1) * Math.PI) / 4) * Math.SQRT2;
    const gr = g * Math.sin(((pan + 1) * Math.PI) / 4) * Math.SQRT2;
    const start = Math.round((e.beat * spb - (tr.align === "hit" ? meta.hitAt ?? 0 : 0)) * SR);
    let len = Math.floor((s.L.length - 1) / rate);
    const stop = Math.min(e.len != null ? e.beat + e.len : Infinity, stopAt.get(idx) ?? Infinity);
    if (stop !== Infinity) len = Math.min(len, Math.round((stop - e.beat) * spb * SR));
    const fade = Math.max(1, Math.round((e.fade ?? tr.fade ?? 0.03) * SR));
    const attack = Math.round((e.attack ?? tr.attack ?? 0) * SR);
    const lp = e.lowpass ?? tr.lowpass;
    const a = lp ? 1 - Math.exp((-2 * Math.PI * lp) / SR) : 1;
    const wet = tr.send ?? 0;
    let yl = 0;
    let yr = 0;
    for (let i = 0; i < len; i++) {
      const k = start + i;
      if (k < 0) continue;
      if (k >= N) break;
      const p = e.rev ? s.L.length - 1 - i * rate : i * rate;
      const i0 = Math.floor(p);
      if (i0 < 0 || i0 + 1 >= s.L.length) break;
      const f = p - i0;
      let l = s.L[i0] * (1 - f) + s.L[i0 + 1] * f;
      let r = s.R[i0] * (1 - f) + s.R[i0 + 1] * f;
      if (lp) { yl += a * (l - yl); yr += a * (r - yr); l = yl; r = yr; }
      const env = Math.min(i > len - fade ? (len - i) / fade : 1, attack > 0 && i < attack ? i / attack : 1);
      out.L[k] += l * gl * env;
      out.R[k] += r * gr * env;
      if (wet) { send.L[k] += l * gl * env * wet; send.R[k] += r * gr * env * wet; }
    }
  });
  const rl = plate(send.L, 0);
  const rr = plate(send.R, 23);
  const endAt = A.end ? A.end.beat * spb * SR : N;
  const drive = A.drive ?? 1.1;
  const L = new Float32Array(N);
  const R = new Float32Array(N);
  let peak = 1e-9;
  for (let k = 0; k < N; k++) {
    let l = Math.tanh((out.L[k] + rl[k] * 2.2) * drive) / Math.tanh(drive);
    let r = Math.tanh((out.R[k] + rr[k] * 2.2) * drive) / Math.tanh(drive);
    if (k > endAt) { const q = Math.pow(1 - (k - endAt) / (N - endAt), 2); l *= q; r *= q; }
    L[k] = l; R[k] = r;
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
  }
  const norm = 0.89 / peak; // -1 dBFS
  for (let k = 0; k < N; k++) { L[k] *= norm; R[k] *= norm; }
  return { L, R };
}

/** A small plate: four damped combs and two allpasses per side. */
function plate(x, spread) {
  const y = new Float32Array(x.length);
  const combs = [1557, 1617, 1491, 1422].map((d) => ({ d: d + spread, buf: new Float32Array(d + spread), i: 0, lp: 0 }));
  for (let n = 0; n < x.length; n++) {
    let s = 0;
    for (const c of combs) { const o = c.buf[c.i]; c.lp = o * 0.7 + c.lp * 0.3; c.buf[c.i] = x[n] * 0.015 + c.lp * 0.82; c.i = (c.i + 1) % c.d; s += o; }
    y[n] = s;
  }
  for (const d of [556 + spread, 441 + spread]) {
    const buf = new Float32Array(d);
    let i = 0;
    for (let n = 0; n < y.length; n++) { const b = buf[i]; const v = y[n] + b * 0.5; buf[i] = v; y[n] = b - v * 0.5; i = (i + 1) % d; }
  }
  return y;
}

const sha = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
export function kitStatus(manifest = readManifest()) {
  const dir = kitHome();
  const missing = Object.entries(manifest.samples).filter(([, s]) => {
    const f = path.join(dir, s.file);
    return !fs.existsSync(f) || fs.statSync(f).size !== s.bytes;
  }).map(([n]) => n);
  return { dir, installed: missing.length === 0, missing, samples: Object.keys(manifest.samples).length, megabytes: Number((Object.values(manifest.samples).reduce((t, s) => t + s.bytes, 0) / 1e6).toFixed(1)) };
}

async function installKit({ from } = {}) {
  const manifest = readManifest();
  const dir = kitHome();
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, s] of Object.entries(manifest.samples)) {
    const dest = path.join(dir, s.file);
    if (fs.existsSync(dest) && sha(fs.readFileSync(dest)) === s.sha256) continue;
    const buf = from ? fs.readFileSync(path.join(from, s.file)) : Buffer.from(await (await fetchOk(manifest.base + s.file)).arrayBuffer());
    if (sha(buf) !== s.sha256) throw new Error(`${name}: checksum mismatch, not installed`);
    fs.writeFileSync(dest + ".part", buf);
    fs.renameSync(dest + ".part", dest);
    console.log(`  ok ${name}`);
  }
  fs.writeFileSync(path.join(dir, "CREDITS.json"), JSON.stringify(Object.fromEntries(Object.entries(manifest.samples).map(([n, s]) => [n, s.credit])), null, 2));
  return kitStatus(manifest);
}

async function fetchOk(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res;
}

async function loadArrangement(file) {
  if (!file || !fs.existsSync(file)) throw new UsageError("give an arrangement .mjs file");
  return { ...(await import(pathToFileURL(path.resolve(file)).href)) };
}

function report({ errors, warnings }) {
  for (const w of warnings) console.log(`[warn] ${w}`);
  for (const e of errors) console.log(`FAIL: ${e}`);
  return errors.length === 0;
}

export async function runCli(argv = process.argv.slice(2)) {
  const flag = (name) => { const i = argv.indexOf(`--${name}`); return i < 0 ? undefined : argv[i + 1]; };
  const [cmd, a] = argv;
  try {
    if (cmd === "status") {
      const st = kitStatus();
      if (argv.includes("--json")) console.log(JSON.stringify(st, null, 2));
      else console.log(st.installed ? `PASS: kit installed at ${st.dir} (${st.samples} samples)` : `kit not installed (${st.megabytes} MB). Ask the user, then: studio-beat.mjs kit --yes`);
    } else if (cmd === "kit") {
      if (!argv.includes("--yes")) throw new UsageError(`the kit downloads about ${kitStatus().megabytes} MB of CC0 samples from perplextheworld.com. Ask the user first, then add --yes`);
      const st = await installKit({ from: flag("from") });
      console.log(`PASS: kit installed at ${st.dir} (${st.samples} samples; credits in CREDITS.json)`);
    } else if (cmd === "list") {
      const m = readManifest();
      const NOTE = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
      for (const [n, s] of Object.entries(m.samples).sort((x, y) => x[1].role.localeCompare(y[1].role))) {
        const pitch = s.midi == null ? "untuned" : `${NOTE[Math.round(s.midi) % 12]}${Math.floor(Math.round(s.midi) / 12) - 1}`;
        console.log(`${s.role.padEnd(8)} ${n.padEnd(11)} ${pitch.padEnd(8)} ${s.about}`);
      }
    } else if (cmd === "check" || cmd === "render") {
      const A = await loadArrangement(a);
      if (!report(lintArrangement(A))) { process.exitCode = 1; return; }
      if (cmd === "check") { console.log(`PASS: ${a} follows the grid and pitch rules`); return; }
      const st = kitStatus();
      if (!st.installed) throw new UsageError("the sample kit is not installed. Ask the user, then: studio-beat.mjs kit --yes");
      const m = readManifest();
      const { L, R } = renderArrangement(A, (name) => readWav(path.join(st.dir, m.samples[name].file)), m);
      const out = flag("out") ?? "soundtrack.wav";
      fs.writeFileSync(out, encodeStereoWav(L, R, SR));
      const energyOut = flag("energy-out");
      if (energyOut) fs.writeFileSync(energyOut, JSON.stringify(computeRmsEnergyFromStereo(L, R, SR, A.durationSec, Number(flag("fps") ?? 30), { bpm: A.bpm })));
      console.log(`PASS: ${out} (${A.durationSec}s at ${A.bpm} BPM, ${A.events.length} hits)`);
    } else throw new UsageError("commands: status, kit, list, check, render");
  } catch (e) {
    console.error(e instanceof UsageError ? `[err] ${e.message}` : e);
    process.exitCode = e instanceof UsageError ? 2 : 1;
  }
}

const isMain = Boolean(process.argv[1]) && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
if (isMain) await runCli();
