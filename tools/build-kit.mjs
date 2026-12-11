#!/usr/bin/env node
// Maintainer tool: trims the CC0 sample kit, writes it to ../PERPLEX WEB/docs/kit/v1 (or --out <dir>)
// and writes the skill's manifest templates/beat/kit.json (role, recorded pitch, sha256, credit).
//   node tools/build-kit.mjs <folder of source wavs with a Freesound kit.json> [--out <dir>]
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = process.argv[2];
if (!src || !fs.existsSync(path.join(src, "kit.json"))) { console.error("usage: build-kit.mjs <source folder with kit.json>"); process.exit(2); }
const credits = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(src, "kit.json"))).map((c) => [c.name, c]));

// role, longest useful length in seconds, recorded pitch as a MIDI note (69 = A4; omitted = untuned), what it is
const KIT = {
  kick: ["drums", 1.2, null, "808-style kick"], kick2: ["drums", 1.2, null, "punchy kick"],
  snare: ["drums", 1.2, null, "snare"], snare2: ["drums", 1.2, null, "trap snare"],
  clap: ["drums", 1.2, null, "clap"], clap2: ["drums", 1.2, null, "layered clap"], snap: ["drums", 0.8, null, "finger snap"],
  hat: ["drums", 0.5, null, "closed hat"], hat2: ["drums", 0.5, null, "closed hat, brighter"], ohat: ["drums", 1.5, null, "open hat"],
  "808long": ["bass", 4, 33, "long 808, A1"], 808: ["bass", 1.5, null, "short 808 hit"],
  piano: ["keys", 4, 72, "felt piano, C5"], musicbox: ["keys", 4, 90, "music box, F#6"], metal: ["keys", 4, 64, "metallophone, E4"],
  celloG2: ["strings", 5, 43, "cello, G2"], violin: ["strings", 5, 79, "violin, G5"],
  flute: ["winds", 4, 63, "flute, D#4"], fluteC: ["winds", 4, null, "breathy flute phrase"],
  horns: ["brass", 3, 70, "horn section, A#4"], hornhit: ["brass", 2, null, "brass stab"], orch: ["fx", 3, null, "orchestra hit"],
  femaah: ["voice", 5, 68.25, "female 'ah', G#4"], choirah: ["voice", 5, 59.88, "choir 'ah', C4"], uuh: ["voice", 5, 65.69, "male 'uuh', F#4"],
  laa: ["voice", 4, 67.57, "female 'laa', G#4 (for chops)"], choir: ["voice", 5, 71.24, "choir, B4"], choirchord: ["voice", 5, 64, "choir chord, E major"],
  hallelujah: ["voice", 4, null, "choir phrase"], hey: ["voice", 1.5, null, "crowd 'hey'"], hey2: ["voice", 1.5, null, "shouted 'hey'"],
  impact: ["fx", 4, null, "cinematic impact"], impactlow: ["fx", 4, null, "low boom"], subdrop: ["fx", 3, null, "sub drop"],
  riser: ["fx", 6, null, "riser, about 3 s to its peak"], riser2: ["fx", 4, null, "short riser, about 2 s"], revcrash: ["fx", 4, null, "reverse cymbal, about 3 s"],
  whoosh: ["fx", 2, null, "whoosh"], whoosh2: ["fx", 2, null, "air whoosh"], pop: ["fx", 0.6, null, "soft pop (a tap, a send)"],
  typing: ["foley", 6, null, "phone typing"], scratch: ["fx", 1.5, null, "record scratch"], vinylstop: ["fx", 1.5, null, "vinyl stop"],
  vinyldust: ["texture", 8, null, "vinyl crackle bed"],
};

// where the audible hit is, in seconds, for samples that swell into it (measured: first sample above 50% of the peak)
const HIT_AT = { impact: 0.995, subdrop: 0.138, hey: 0.137, hey2: 0.074, hornhit: 0.052, clap: 0.049, scratch: 0.051, whoosh: 0.048 };

const outIdx = process.argv.indexOf("--out");
const out = outIdx > 0 && process.argv[outIdx + 1]
  ? path.resolve(root, process.argv[outIdx + 1])
  : path.resolve(root, "../PERPLEX WEB/docs/kit/v1");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const manifest = { version: 1, license: "CC0 1.0 (public domain); credits are a courtesy", base: "https://perplextheworld.com/kit/v1/", samples: {} };
for (const [name, [role, max, midi, about]] of Object.entries(KIT)) {
  const from = path.join(src, `${name}.wav`);
  if (!fs.existsSync(from)) throw new Error(`missing ${from}`);
  const file = `${name}.wav`;
  const fade = Math.min(0.25, max / 6);
  // trim to the useful length, fade the tail, drop leading silence on one-shots, 44.1 kHz 16-bit stereo
  const filters = [role === "drums" || role === "fx" ? "silenceremove=start_periods=1:start_threshold=-60dB" : null, `atrim=0:${max}`, `afade=t=out:st=${Math.max(0, max - fade)}:d=${fade}`].filter(Boolean).join(",");
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", from, "-af", filters, "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", path.join(out, file)]);
  const buf = fs.readFileSync(path.join(out, file));
  const c = credits[name];
  manifest.samples[name] = { file, role, about, ...(midi != null ? { midi } : {}), ...(HIT_AT[name] ? { hitAt: HIT_AT[name] } : {}), bytes: buf.length, sha256: crypto.createHash("sha256").update(buf).digest("hex"), credit: { title: c.title, by: c.user, source: c.source } };
}
fs.writeFileSync(path.join(root, ".agents/skills/perplex-studio/templates/beat/kit.json"), JSON.stringify(manifest, null, 2) + "\n");
const total = Object.values(manifest.samples).reduce((s, x) => s + x.bytes, 0);
console.log(`PASS: ${Object.keys(manifest.samples).length} samples, ${(total / 1e6).toFixed(1)} MB in ${out}`);
