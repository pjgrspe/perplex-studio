/**
 * PERPLEX Render audio mixer: places WAV files on a film's timeline and sums them into one track.
 * Pure Node (no FFmpeg): reads PCM 8/16/24/32-bit and float WAVs at any rate and channel count,
 * resamples linearly to 48 kHz stereo, writes 16-bit PCM.
 *
 * Each entry: { src, startFrame, fromFrame, toFrame, volume, playbackRate }
 *   startFrame  absolute film frame at which the file's own 0 plays (may be negative: trimmed head)
 *   fromFrame / toFrame  absolute window in which it is heard (its enclosing Sequences)
 */
import fs from "node:fs";
import path from "node:path";

export const RATE = 48000;

/** Parse a RIFF/WAVE buffer into { rate, channels: Float32Array[] } with samples in -1..1. */
export function readWav(buf) {
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") throw new Error("not a WAV file");
  let fmt = null;
  let data = null;
  for (let o = 12; o + 8 <= buf.length; ) {
    const id = buf.toString("ascii", o, o + 4);
    let size = buf.readUInt32LE(o + 4);
    if (o + 8 + size > buf.length) size = buf.length - o - 8;
    if (id === "fmt ") fmt = { format: buf.readUInt16LE(o + 8), channels: buf.readUInt16LE(o + 10), rate: buf.readUInt32LE(o + 12), bits: buf.readUInt16LE(o + 22) };
    if (id === "fmt " && fmt.format === 0xfffe && size >= 26) fmt.format = buf.readUInt16LE(o + 32);
    if (id === "data") data = buf.subarray(o + 8, o + 8 + size);
    o += 8 + size + (size & 1);
  }
  if (!fmt || !data) throw new Error("WAV without fmt or data chunk");
  const { format, channels: nch, rate, bits } = fmt;
  const bytes = bits / 8;
  const n = Math.floor(data.length / (bytes * nch));
  const channels = Array.from({ length: nch }, () => new Float32Array(n));
  const read =
    format === 3 && bits === 32 ? (o) => data.readFloatLE(o)
    : format === 3 && bits === 64 ? (o) => data.readDoubleLE(o)
    : bits === 8 ? (o) => (data[o] - 128) / 128
    : bits === 16 ? (o) => data.readInt16LE(o) / 32768
    : bits === 24 ? (o) => ((data[o] | (data[o + 1] << 8) | (data[o + 2] << 16)) << 8 >> 8) / 8388608
    : bits === 32 ? (o) => data.readInt32LE(o) / 2147483648
    : null;
  if (!read) throw new Error(`unsupported WAV format ${format} / ${bits} bit`);
  for (let i = 0; i < n; i++) for (let c = 0; c < nch; c++) channels[c][i] = read((i * nch + c) * bytes);
  return { rate, channels };
}

/** Write 16-bit stereo PCM. */
export function writeWav(file, left, right, rate = RATE) {
  const n = left.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(36 + n * 4, 4);
  buf.write("WAVE", 8, "ascii");
  buf.write("fmt ", 12, "ascii");
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36, "ascii");
  buf.writeUInt32LE(n * 4, 40);
  const q = (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32767)));
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(q(left[i]), 44 + i * 4);
    buf.writeInt16LE(q(right[i]), 46 + i * 4);
  }
  fs.writeFileSync(file, buf);
}

/**
 * Mix `entries` into `frames` frames of film starting at absolute frame `fromFrame`.
 * Returns the mixed channels and a one-line report per entry.
 */
export function mixAudio({ entries, publicDir, fps, fromFrame = 0, frames, out }) {
  const total = Math.round((frames / fps) * RATE);
  const L = new Float32Array(total);
  const R = new Float32Array(total);
  const cache = new Map();
  const report = [];
  for (const e of entries) {
    const rel = decodeURIComponent(e.src.replace(/^https?:\/\/[^/]+/, "")).replace(/^\/+/, "");
    const file = path.join(publicDir, rel);
    if (!cache.has(file)) cache.set(file, readWav(fs.readFileSync(file)));
    const wav = cache.get(file);
    const left = wav.channels[0];
    const right = wav.channels[1] ?? wav.channels[0];
    const rate = e.playbackRate ?? 1;
    const vol = e.volume ?? 1;
    // output sample window: where the entry is heard, clipped to the rendered span
    const lo = Math.max(e.fromFrame ?? -Infinity, fromFrame);
    const hi = Math.min(e.toFrame ?? Infinity, fromFrame + frames);
    if (!(hi > lo)) continue;
    const s0 = Math.max(0, Math.round(((lo - fromFrame) / fps) * RATE));
    const s1 = Math.min(total, Math.round(((hi - fromFrame) / fps) * RATE));
    // source position (in source samples) of output sample s
    const startSec = (e.startFrame - fromFrame) / fps;
    const step = (wav.rate / RATE) * rate;
    const len = left.length;
    let wrote = 0;
    for (let s = s0; s < s1; s++) {
      const pos = (s / RATE - startSec) * wav.rate * rate;
      if (pos < 0) continue;
      const i = Math.floor(pos);
      if (i + 1 >= len) {
        if (i < len) { L[s] += left[i] * vol; R[s] += right[i] * vol; wrote++; }
        if (step > 0 && i >= len) break;
        continue;
      }
      const f = pos - i;
      L[s] += (left[i] + (left[i + 1] - left[i]) * f) * vol;
      R[s] += (right[i] + (right[i + 1] - right[i]) * f) * vol;
      wrote++;
    }
    report.push(`${rel} at frame ${e.startFrame} (heard ${lo}-${hi}, ${(wrote / RATE).toFixed(2)}s, volume ${vol})`);
  }
  if (out) writeWav(out, L, R);
  return { left: L, right: R, report };
}
