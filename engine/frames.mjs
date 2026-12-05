/**
 * PERPLEX Render video frames: decodes video files with FFmpeg in Node and serves single frames as BMP,
 * so <OffthreadVideo> shows exactly the frame for a time, in any codec FFmpeg reads, with FFmpeg's
 * colour conversion (it honours the file's range and matrix tags; the browser's video path does not always).
 *
 *   GET /__perplex/frame?src=/showcase/x.mp4&t=1.2333   ->   image/bmp
 *
 * Decoders are kept open and read forward: each render worker asks for frames in increasing order
 * (k, k + N, k + 2N, ...), so a running decoder usually only has to skip a few frames.
 */
import { spawn } from "node:child_process";
import os from "node:os";
import { ffmpegPath, ffprobePath } from "./ffmpeg.mjs";
import { safeJoin } from "./server.mjs";

const MAX_SKIP = 90; // frames a running decoder may read past before a fresh seek is cheaper

/** Size, fps and frame count of a video (async: a slow probe must not stall the server). */
function probe(file) {
  return new Promise((ok, bad) => {
    const p = spawn(ffprobePath(), ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate,nb_frames:format=duration", "-of", "json", file], { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("error", bad);
    p.on("exit", (code) => {
      if (code !== 0) return bad(new Error(`ffprobe failed on ${file}: ${err.trim()}`));
      const j = JSON.parse(out);
      const s = j.streams[0];
      if (!s) return bad(new Error(`no video stream in ${file}`));
      const [a, b] = s.r_frame_rate.split("/").map(Number);
      const fps = a / (b || 1);
      const duration = Number(j.format.duration);
      const frames = Number(s.nb_frames) || Math.floor(duration * fps);
      ok({ width: s.width, height: s.height, fps, frames });
    });
  });
}

/** A BMP (bottom-up BGR, rows padded to 4 bytes) around a raw top-down BGR frame. */
function bmp(raw, w, h) {
  const row = w * 3;
  const pad = (4 - (row % 4)) % 4;
  const size = 54 + (row + pad) * h;
  const out = Buffer.alloc(size);
  out.write("BM", 0, "ascii");
  out.writeUInt32LE(size, 2);
  out.writeUInt32LE(54, 10);
  out.writeUInt32LE(40, 14);
  out.writeInt32LE(w, 18);
  out.writeInt32LE(h, 22);
  out.writeUInt16LE(1, 26);
  out.writeUInt16LE(24, 28);
  out.writeUInt32LE((row + pad) * h, 34);
  for (let y = 0; y < h; y++) raw.copy(out, 54 + (h - 1 - y) * (row + pad), y * row, (y + 1) * row);
  return out;
}

class Decoder {
  constructor(file, info, index) {
    this.info = info;
    this.next = index;
    this.busy = false;
    this.frameBytes = info.width * info.height * 3;
    this.chunks = [];
    this.have = 0;
    this.waiters = [];
    this.ended = false;
    this.queued = 0;
    this.target = index;
    this.queue = Promise.resolve();
    // seek half a frame early so the wanted frame is the first one at or after the seek point
    const ss = index > 0 ? (index - 0.5) / info.fps : 0;
    this.proc = spawn(ffmpegPath(), ["-v", "error", "-ss", ss.toFixed(6), "-i", file, "-an", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], { stdio: ["ignore", "pipe", "ignore"] });
    this.proc.stdout.on("data", (c) => {
      this.chunks.push(c);
      this.have += c.length;
      this.pump();
      if (this.have > this.frameBytes * 4) this.proc.stdout.pause();
    });
    this.proc.stdout.on("end", () => {
      this.ended = true;
      this.pump();
    });
  }
  pump() {
    while (this.waiters.length && (this.have >= this.frameBytes || this.ended)) {
      const w = this.waiters.shift();
      if (this.have < this.frameBytes) {
        w(null);
        continue;
      }
      const all = Buffer.concat(this.chunks);
      w(all.subarray(0, this.frameBytes));
      const rest = all.subarray(this.frameBytes);
      this.chunks = rest.length ? [rest] : [];
      this.have = rest.length;
    }
    if (this.have <= this.frameBytes * 4) this.proc.stdout.resume();
  }
  read() {
    return new Promise((r) => {
      this.waiters.push(r);
      this.pump();
    });
  }
  close() {
    this.proc.kill();
  }
}

/** Bytes of decoded frames to keep: an eighth of the memory, between 512 MB and 3 GB (PERPLEX_FRAME_CACHE_MB overrides). */
export function cacheBudget(total = os.totalmem(), env = process.env) {
  if (Number(env.PERPLEX_FRAME_CACHE_MB) > 0) return Number(env.PERPLEX_FRAME_CACHE_MB) * 1e6;
  return Math.max(512e6, Math.min(3e9, total / 8));
}

export function createFrameServer({ publicDir, maxPerFile = 4, cacheBytes = cacheBudget() }) {
  const infos = new Map();
  const pools = new Map();
  // decoded frames, shared by every worker: workers render neighbouring frames at the same time, so a
  // frame one decoder reads past is usually asked for a moment later by another worker. Kept by bytes, not
  // by count, so a wall of twenty clips does not push out the frames the next worker is about to ask for
  // (a miss behind a running decoder costs a fresh seek).
  const cache = new Map();
  const stats = { decoders: 0, served: 0 };
  let bytes = 0;
  const remember = (key, raw) => {
    const old = cache.get(key);
    if (old) {
      bytes -= old.length;
      cache.delete(key);
    }
    cache.set(key, raw);
    bytes += raw.length;
    while (bytes > cacheBytes && cache.size > 1) {
      const [k, v] = cache.entries().next().value;
      cache.delete(k);
      bytes -= v.length;
    }
  };
  const recall = (key) => {
    const v = cache.get(key);
    if (v) {
      // most recently used goes to the back
      cache.delete(key);
      cache.set(key, v);
    }
    return v;
  };

  async function frame(file, t) {
    // one probe per file, remembered (a missing file fails fast after the first time)
    if (!infos.has(file)) infos.set(file, probe(file));
    const info = await infos.get(file);
    const index = Math.max(0, Math.min(info.frames - 1, Math.floor(t * info.fps + 1e-3)));
    const key = (i) => `${file}:${i}`;
    const hit = recall(key(index));
    if (hit) return hit;
    const pool = pools.get(file) ?? [];
    pools.set(file, pool);
    // a decoder that will pass this frame (it is cached on the way) or reach it within MAX_SKIP frames;
    // requests on one decoder run in order
    let best = null;
    for (const d of pool) if (!d.ended && index >= d.next && index - Math.max(d.next, d.target) <= MAX_SKIP && (!best || d.next > best.next)) best = d;
    if (!best) {
      if (pool.length >= maxPerFile) {
        const idle = pool.findIndex((d) => d.queued === 0);
        if (idle >= 0) pool.splice(idle, 1)[0].close();
      }
      best = new Decoder(file, info, index);
      stats.decoders++;
      pool.push(best);
    }
    const d = best;
    d.queued++;
    d.target = Math.max(d.target, index);
    const run = d.queue.then(async () => {
      const got = recall(key(index));
      if (got) return got;
      if (d.next > index) return frame(file, t); // another request moved this decoder past us: seek fresh
      let raw = null;
      while (d.next <= index) {
        const f = await d.read();
        if (!f) break;
        raw = Buffer.from(f);
        remember(key(d.next), raw);
        d.next++;
      }
      if (!raw) throw new Error(`no frame ${index} in ${file}`);
      return cache.get(key(index)) ?? raw;
    });
    d.queue = run.catch(() => {}).finally(() => d.queued--);
    return run;
  }

  return {
    /** Handles /__perplex/frame requests; returns false for anything else. */
    handle(req, res) {
      const url = new URL(req.url, "http://x");
      if (url.pathname !== "/__perplex/frame") return false;
      // the src is a staticFile() path (still percent-encoded once); safeJoin decodes it
      const src = (url.searchParams.get("src") ?? "").replace(/^https?:\/\/[^/]+/, "");
      const file = safeJoin(publicDir, src);
      if (!file) {
        res.writeHead(403).end();
        return true;
      }
      stats.served++;
      frame(file, Number(url.searchParams.get("t") ?? 0)).then(
        async (raw) => {
          const { width, height } = await infos.get(file);
          return bmp(raw, width, height);
        },
      ).then(
        (buf) => res.writeHead(200, { "Content-Type": "image/bmp", "Content-Length": buf.length, "Cache-Control": "no-store" }).end(buf),
        (e) => {
          if (process.env.DEBUG) console.log("[debug] frame failed", src, e.message);
          res.writeHead(500, { "Content-Type": "text/plain" }).end(String(e.message));
        },
      );
      return true;
    },
    stats: () => ({ ...stats, cachedMB: Math.round(bytes / 1e6) }),
    close() {
      for (const pool of pools.values()) for (const d of pool) d.close();
    },
  };
}
