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
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";

const MAX_SKIP = 90; // frames a running decoder may read past before a fresh seek is cheaper

function probe(file) {
  const r = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate,nb_frames:format=duration", "-of", "json", file], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`ffprobe failed on ${file}: ${r.stderr}`);
  const j = JSON.parse(r.stdout);
  const s = j.streams[0];
  const [a, b] = s.r_frame_rate.split("/").map(Number);
  const fps = a / (b || 1);
  const duration = Number(j.format.duration);
  const frames = Number(s.nb_frames) || Math.floor(duration * fps);
  return { width: s.width, height: s.height, fps, frames };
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
    this.proc = spawn("ffmpeg", ["-v", "error", "-ss", ss.toFixed(6), "-i", file, "-an", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], { stdio: ["ignore", "pipe", "ignore"] });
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

export function createFrameServer({ publicDir, maxPerFile = 4, cacheFrames = 160 }) {
  const infos = new Map();
  const pools = new Map();
  // decoded frames, shared by every worker: workers render neighbouring frames at the same time, so a
  // frame one decoder reads past is usually asked for a moment later by another worker
  const cache = new Map();
  const remember = (key, raw) => {
    cache.delete(key);
    cache.set(key, raw);
    while (cache.size > cacheFrames) cache.delete(cache.keys().next().value);
  };

  async function frame(file, t) {
    if (!infos.has(file)) infos.set(file, probe(file));
    const info = infos.get(file);
    const index = Math.max(0, Math.min(info.frames - 1, Math.floor(t * info.fps + 1e-3)));
    const key = (i) => `${file}:${i}`;
    if (cache.has(key(index))) return cache.get(key(index));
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
      pool.push(best);
    }
    const d = best;
    d.queued++;
    d.target = Math.max(d.target, index);
    const run = d.queue.then(async () => {
      if (cache.has(key(index))) return cache.get(key(index));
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
      const src = decodeURIComponent(url.searchParams.get("src") ?? "").replace(/^https?:\/\/[^/]+/, "");
      const file = path.join(publicDir, decodeURIComponent(src).replace(/^\/+/, ""));
      if (!file.startsWith(publicDir)) {
        res.writeHead(403).end();
        return true;
      }
      frame(file, Number(url.searchParams.get("t") ?? 0)).then(
        (raw) => bmp(raw, infos.get(file).width, infos.get(file).height),
      ).then(
        (buf) => res.writeHead(200, { "Content-Type": "image/bmp", "Content-Length": buf.length, "Cache-Control": "no-store" }).end(buf),
        (e) => res.writeHead(500, { "Content-Type": "text/plain" }).end(String(e.message)),
      );
      return true;
    },
    close() {
      for (const pool of pools.values()) for (const d of pool) d.close();
    },
  };
}
