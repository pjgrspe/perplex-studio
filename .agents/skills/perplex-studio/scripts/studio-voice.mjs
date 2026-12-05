#!/usr/bin/env node
/**
 * PERPLEX Studio: optional voiceover. Nothing here is installed until `setup <engine> --yes`.
 *
 *   studio-voice.mjs status [--json]                     what is installed, and the brand's saved choice
 *   studio-voice.mjs setup <kokoro|qwen> --yes           install an engine into ~/.perplex-studio/voice
 *   studio-voice.mjs lock <engine|none> [--voice name]   remember the choice in content-studio/brand/voice.json
 *   studio-voice.mjs design <name> "<description>" --yes  qwen: create a new brand voice from a description, and lock it
 *   studio-voice.mjs make <voiceover.json> [--music soundtrack.wav] [--out mix.wav]
 *
 * voiceover.json: { "bpm": 112.5, "lines": [ { "atBeat": 0.5, "text": "..." }, { "atSec": 4, "text": "..." } ] }
 * Clips are cached beside the script in voice/, so a re-run only speaks the lines that changed.
 */
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { probePython } from "./detect-engines.mjs";
import { decodePcm16WavBuffer, encodeStereoWav } from "./studio-sfx.mjs";

const here = path.dirname(fs.realpathSync(fileURLToPath(import.meta.url)));
const HOUSE = path.join(here, "../templates/voices");
const RATE = 44100;
/** A narrated film carries its music 6 dB lower throughout, so it never jumps out between lines. */
const BED = 0.5;

export const ENGINES = {
  kokoro: { packages: ["kokoro-onnx==0.6.1", "soundfile==0.14.0", "truststore==0.10.5"], download: "about 350 MB", about: "fast, even read", voice: "af_heart" },
  qwen: { packages: ["qwen-tts==0.1.1", "soundfile==0.14.0", "truststore==0.10.5"], download: "about 5 GB", about: "expressive, slower than real time on a CPU", voice: "june" },
  elevenlabs: { packages: null, download: "nothing", about: "paid API; needs ELEVENLABS_API_KEY and a voice ID", voice: null },
};

class UsageError extends Error {}
const engineHome = (e) => path.join(process.env.PERPLEX_VOICE_HOME || path.join(os.homedir(), ".perplex-studio", "voice"), e);
const enginePython = (e) => path.join(engineHome(e), "venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const isReady = (e) => (e === "elevenlabs" ? Boolean(process.env.ELEVENLABS_API_KEY?.trim()) : fs.existsSync(path.join(engineHome(e), "ready")));
const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));

export function readBrandVoice(brandDir) {
  const f = path.join(brandDir, "voice.json");
  return fs.existsSync(f) ? readJson(f) : null;
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: "inherit", windowsHide: true });
  if (r.error || r.status !== 0) throw new Error(`${path.basename(cmd)} failed${r.error ? `: ${r.error.message}` : ` (exit ${r.status})`}`);
}

function worker(engine, job) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "studio-voice-")), "job.json");
  fs.writeFileSync(file, JSON.stringify({ engine, home: engineHome(engine), language: "English", ...job }));
  try {
    run(enginePython(engine), [path.join(here, "studio_voice.py"), file]);
  } finally {
    fs.rmSync(path.dirname(file), { recursive: true, force: true });
  }
}

// ─────────────────────────────────────────────── audio

/** Windowed-sinc resample (speech clips only: short, and upsampled to the music's rate). */
export function resample(x, from, to) {
  if (from === to) return x;
  const out = new Float32Array(Math.floor((x.length * to) / from));
  const cut = Math.min(1, to / from);
  const R = 16;
  for (let i = 0; i < out.length; i++) {
    const p = (i * from) / to;
    let s = 0;
    for (let k = Math.max(0, Math.ceil(p - R)); k <= Math.min(x.length - 1, Math.floor(p + R)); k++) {
      const d = p - k;
      const a = Math.PI * d * cut;
      s += x[k] * cut * (Math.abs(a) < 1e-9 ? 1 : Math.sin(a) / a) * (0.5 + 0.5 * Math.cos((Math.PI * d) / R));
    }
    out[i] = s;
  }
  return out;
}

/** Cut leading and trailing silence and bring the spoken part to one level, so every line matches. */
export function prepareClip(x, rate, level = 0.16) {
  const win = Math.round(rate * 0.01);
  const env = [];
  for (let i = 0; i < x.length; i += win) {
    let s = 0;
    const e = Math.min(x.length, i + win);
    for (let j = i; j < e; j++) s += x[j] * x[j];
    env.push(Math.sqrt(s / (e - i)));
  }
  const loud = env.reduce((a, b) => Math.max(a, b), 0);
  if (loud < 0.003) throw new Error("a voice clip came back silent");
  const on = env.map((v) => v > loud * 0.04);
  const a = Math.max(0, (on.indexOf(true) - 2) * win);
  const b = Math.min(x.length, (on.lastIndexOf(true) + 8) * win);
  const voiced = env.filter((v) => v > loud * 0.15);
  const gain = level / Math.sqrt(voiced.reduce((s, v) => s + v * v, 0) / voiced.length);
  const fade = Math.round(rate * 0.008);
  return x.slice(a, b).map((v, i, all) => v * gain * Math.min(1, i / fade, (all.length - 1 - i) / fade));
}

/** Music ducks just before each line and comes back after it; short gaps stay ducked so it never pumps. */
export function duckGain(sec, clips, { down = 10 ** (-10 / 20), attack = 0.25, release = 0.6 } = {}) {
  let g = 1;
  for (const c of clips) {
    const p = sec < c.start ? 1 - (c.start - sec) / attack : sec > c.end ? 1 - (sec - c.end) / release : 1;
    if (p > 0) g = Math.min(g, down ** Math.min(1, p));
  }
  return g;
}

export function mix(music, clips) {
  const len = music ? music[0].length : Math.ceil((Math.max(...clips.map((c) => c.end)) + 0.5) * RATE);
  const out = [0, 1].map((c) => {
    const y = new Float32Array(len);
    if (music) for (let i = 0; i < len; i++) y[i] = BED * music[c][i] * duckGain(i / RATE, clips);
    for (const k of clips) {
      const at = Math.round(k.start * RATE);
      for (let i = 0; i < k.audio.length && at + i < len; i++) y[at + i] += k.audio[i];
    }
    // soft knee above 0.8: peaks round off instead of clipping
    return y.map((v) => (Math.abs(v) <= 0.8 ? v : Math.sign(v) * (0.8 + 0.18 * Math.tanh((Math.abs(v) - 0.8) / 0.18))));
  });
  return out;
}

// ─────────────────────────────────────────────── script

export function validateVoiceover(spec) {
  if (!Array.isArray(spec?.lines) || !spec.lines.length) throw new UsageError("voiceover.json needs a non-empty `lines` array");
  return spec.lines.map((l, i) => {
    const id = `line ${i + 1}`;
    if (typeof l.text !== "string" || !l.text.trim()) throw new UsageError(`${id}: missing text`);
    const start = Number.isFinite(l.atSec) ? l.atSec : Number.isFinite(l.atBeat) && spec.bpm > 0 ? (l.atBeat * 60) / spec.bpm : NaN;
    if (!(start >= 0)) throw new UsageError(`${id}: give atSec, or atBeat with a top-level bpm`);
    return { ...l, id, start };
  });
}

/** Lines that collide with the next one, and takes whose pace gives away a bad generation. */
export function checkTiming(clips) {
  const problems = [];
  clips.forEach((c, i) => {
    const next = clips[i + 1];
    if (next && c.end > next.start) problems.push(`${c.id} runs ${(c.end - next.start).toFixed(2)}s into ${next.id}: shorten it or move ${next.id}`);
    const pace = c.text.trim().split(/\s+/).length / (c.end - c.start);
    if (c.text.trim().split(/\s+/).length > 3 && (pace < 1.2 || pace > 5.5)) problems.push(`${c.id} speaks at ${pace.toFixed(1)} words per second: give it another "seed" and listen`);
  });
  return problems;
}

async function speakElevenLabs(text, voice, out) {
  if (!/^[A-Za-z0-9]+$/.test(voice ?? "")) throw new UsageError("elevenlabs needs a voice ID: lock elevenlabs --voice <id>");
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=pcm_24000`, {
    method: "POST",
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({ text, model_id: "eleven_multilingual_v2" }),
  });
  if (!res.ok) throw new Error(`ElevenLabs answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const pcm = Buffer.from(await res.arrayBuffer());
  const x = Float32Array.from({ length: pcm.length >> 1 }, (_, i) => pcm.readInt16LE(2 * i) / 32768);
  fs.writeFileSync(out, encodeStereoWav(x, x, 24000));
}

function resolveVoice(choice, brandDir) {
  if (choice.engine !== "qwen") return { voice: choice.voice };
  const house = readJson(path.join(HOUSE, "voices.json"));
  const own = choice.file ? { file: path.resolve(brandDir, choice.file), refText: choice.refText } : null;
  const v = own ?? (house[choice.voice] && { file: path.join(HOUSE, house[choice.voice].file), refText: house[choice.voice].refText });
  if (!v) throw new UsageError(`unknown voice "${choice.voice}". House voices: ${Object.keys(house).join(", ")}`);
  return { voice: choice.voice, ref: v.file, refText: v.refText };
}

async function make(file, { music, out, brandDir }) {
  const spec = readJson(file);
  const lines = validateVoiceover(spec);
  const choice = spec.engine ? { engine: spec.engine, voice: spec.voice ?? ENGINES[spec.engine]?.voice } : readBrandVoice(brandDir);
  if (!choice || choice.engine === "none") throw new UsageError("no voice chosen yet. Ask the user, then: studio-voice.mjs lock <engine>");
  if (!ENGINES[choice.engine]) throw new UsageError(`unknown engine "${choice.engine}"`);
  const v = resolveVoice(choice, brandDir);
  const ref = v.ref ? fs.readFileSync(v.ref).toString("base64") : "";
  const dir = path.join(path.dirname(path.resolve(file)), "voice");
  fs.mkdirSync(dir, { recursive: true });
  const jobs = lines.map((l) => {
    const key = crypto.createHash("sha256").update(JSON.stringify([choice.engine, v.voice, ref, l.text, l.seed ?? 7, l.speed ?? 1])).digest("hex").slice(0, 12);
    return { ...l, out: path.join(dir, `${key}.wav`) };
  });
  const todo = jobs.filter((j, i) => !fs.existsSync(j.out) && jobs.findIndex((k) => k.out === j.out) === i);
  if (todo.length) {
    if (!isReady(choice.engine)) throw new UsageError(choice.engine === "elevenlabs" ? "ELEVENLABS_API_KEY is not set" : `${choice.engine} is not installed (${ENGINES[choice.engine].download}). Ask the user, then: studio-voice.mjs setup ${choice.engine} --yes`);
    console.log(`Speaking ${todo.length} of ${jobs.length} lines with ${choice.engine}...`);
    // written to .part first: an interrupted run must not leave a broken clip in the cache
    const parts = todo.map((j) => ({ id: j.id, text: j.text, seed: j.seed ?? 7, speed: j.speed ?? 1, out: j.out.replace(/\.wav$/, ".part.wav") }));
    if (choice.engine === "elevenlabs") for (const p of parts) await speakElevenLabs(p.text, v.voice, p.out);
    else worker(choice.engine, { task: "speak", ...v, lines: parts });
    parts.forEach((p, i) => fs.renameSync(p.out, todo[i].out));
  }
  const clips = jobs.map((j) => {
    const w = decodePcm16WavBuffer(fs.readFileSync(j.out));
    const audio = prepareClip(resample(w.left, w.sampleRate, RATE), RATE);
    return { id: j.id, text: j.text, start: j.start, end: j.start + audio.length / RATE, audio };
  }).sort((a, b) => a.start - b.start);
  for (const c of clips) console.log(`  ${c.start.toFixed(2)}s to ${c.end.toFixed(2)}s  ${c.text}`);

  let bed = null;
  if (music) {
    const m = decodePcm16WavBuffer(fs.readFileSync(music));
    if (m.sampleRate !== RATE) throw new UsageError(`music must be ${RATE} Hz WAV (studio-sfx output)`);
    bed = [m.left, m.right];
    const last = clips[clips.length - 1];
    if (last.end > bed[0].length / RATE) throw new UsageError(`${last.id} ends at ${last.end.toFixed(2)}s, after the music (${(bed[0].length / RATE).toFixed(2)}s)`);
  }
  const problems = checkTiming(clips);
  const [l, r] = mix(bed, clips);
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, encodeStereoWav(l, r, RATE));
  // caption timing for on-screen text
  fs.writeFileSync(path.join(dir, "timing.json"), `${JSON.stringify(clips.map(({ text, start, end }) => ({ text, start: +start.toFixed(3), end: +end.toFixed(3) })), null, 2)}\n`);
  for (const p of problems) console.error(`FAIL: ${p}`);
  if (problems.length) return 1;
  console.log(`PASS: ${clips.length} lines -> ${path.resolve(out)}`);
  return 0;
}

// ─────────────────────────────────────────────── commands

function setup(engine) {
  const py = probePython();
  if (!py.available) throw new Error("Python 3.10 to 3.12 is needed for this engine");
  const home = engineHome(engine);
  fs.mkdirSync(home, { recursive: true });
  if (!fs.existsSync(enginePython(engine))) run(py.command, ["-m", "venv", path.join(home, "venv")]);
  run(enginePython(engine), ["-m", "pip", "install", "--disable-pip-version-check", ...ENGINES[engine].packages]);
  console.log("Downloading the voice model...");
  worker(engine, { task: "speak", voice: ENGINES[engine].voice });
  fs.writeFileSync(path.join(home, "ready"), "");
  console.log(`PASS: ${engine} is ready`);
}

function lock(brandDir, choice) {
  fs.mkdirSync(brandDir, { recursive: true });
  fs.writeFileSync(path.join(brandDir, "voice.json"), `${JSON.stringify(choice, null, 2)}\n`);
  console.log(`PASS: saved to ${path.join(brandDir, "voice.json")}`);
}

const DESIGN_TEXT = "Here's something most people never notice. It looks small at first, almost nothing. But give it a little time, and it changes everything.";

export async function runCli(argv = process.argv.slice(2)) {
  const opt = (name) => {
    const i = argv.indexOf(`--${name}`);
    return i < 0 ? undefined : argv[i + 1];
  };
  const brandDir = path.resolve(opt("brand") ?? "content-studio/brand");
  const [cmd, a, b] = argv;
  try {
    if (cmd === "status") {
      const report = { brand: readBrandVoice(brandDir), engines: Object.fromEntries(Object.entries(ENGINES).map(([k, e]) => [k, { ready: isReady(k), download: e.download, about: e.about }])) };
      if (argv.includes("--json")) console.log(JSON.stringify(report, null, 2));
      else {
        console.log(`Brand voice: ${report.brand ? [report.brand.engine, report.brand.voice].filter(Boolean).join(" / ") : "not chosen yet"}`);
        for (const [k, e] of Object.entries(report.engines)) console.log(`  [${e.ready ? "OK" : "--"}] ${k.padEnd(11)} ${e.about}; download ${e.download}`);
      }
    } else if (cmd === "setup") {
      if (!ENGINES[a]?.packages) throw new UsageError("setup needs an engine: kokoro or qwen");
      if (!argv.includes("--yes")) throw new UsageError(`${a} downloads ${ENGINES[a].download}. Ask the user first, then add --yes`);
      setup(a);
    } else if (cmd === "lock") {
      if (a !== "none" && !ENGINES[a]) throw new UsageError("lock needs: kokoro, qwen, elevenlabs or none");
      const choice = a === "none" ? { engine: a } : { engine: a, voice: opt("voice") ?? ENGINES[a].voice };
      if (a !== "none") resolveVoice(choice, brandDir);
      lock(brandDir, choice);
    } else if (cmd === "design") {
      if (!/^[a-z0-9-]+$/.test(a ?? "") || !b || b.startsWith("--")) throw new UsageError('design needs a lowercase name and a description: design maya "Warm, low..."');
      if (!isReady("qwen")) throw new UsageError("design needs qwen: studio-voice.mjs setup qwen --yes");
      if (!argv.includes("--yes")) throw new UsageError("the first design downloads another 4 GB. Ask the user first, then add --yes");
      fs.mkdirSync(brandDir, { recursive: true });
      const file = `voice-${a}.wav`;
      worker("qwen", { task: "design", text: DESIGN_TEXT, describe: b, seed: Number(opt("seed") ?? 7), out: path.join(brandDir, file) });
      lock(brandDir, { engine: "qwen", voice: a, file, refText: DESIGN_TEXT, about: b });
    } else if (cmd === "make") {
      if (!a || !fs.existsSync(a)) throw new UsageError("make needs a voiceover.json");
      process.exitCode = await make(a, { music: opt("music"), out: opt("out") ?? path.join(path.dirname(a), "voiceover.wav"), brandDir });
    } else throw new UsageError("commands: status, setup, lock, design, make");
  } catch (e) {
    console.error(`FAIL: ${e.message}`);
    process.exitCode = e instanceof UsageError ? 2 : 1;
  }
}

const isMain = Boolean(process.argv[1]) && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
if (isMain) await runCli();
