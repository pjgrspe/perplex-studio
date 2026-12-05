/**
 * PERPLEX Render static server: the film's public folder at /, each bundled film at /__perplex/<id>/,
 * decoded video frames at /__perplex/frame (engine/frames.mjs). Only 127.0.0.1, only GET and HEAD, and
 * nothing outside the folders it was given.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

export const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".avif": "image/avif", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".otf": "font/otf", ".wav": "audio/wav", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg", ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime", ".glb": "model/gltf-binary", ".gltf": "model/gltf+json", ".hdr": "application/octet-stream", ".bin": "application/octet-stream", ".txt": "text/plain; charset=utf-8" };

/**
 * The file a URL path names inside root, or null when it would leave root, is malformed or names a
 * dotfile folder. `urlPath` is the raw (still percent-encoded) path from the request.
 */
export function safeJoin(root, urlPath) {
  let rel;
  try {
    rel = decodeURIComponent(String(urlPath).split(/[?#]/)[0]);
  } catch {
    return null;
  }
  if (rel.includes("\0")) return null;
  const parts = rel.replaceAll("\\", "/").split("/").filter(Boolean);
  if (parts.some((p) => p === ".." || p === "." || /^[a-zA-Z]:$/.test(p))) return null;
  const base = path.resolve(root);
  const full = path.resolve(base, ...parts);
  if (full !== base && !full.startsWith(base + path.sep)) return null;
  return full;
}

/** Serve one file with byte ranges, so <video> can seek without downloading the whole file. */
export function sendFile(req, res, file) {
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    stat = null;
  }
  if (!stat || !stat.isFile()) {
    res.writeHead(404).end();
    return;
  }
  const size = stat.size;
  const type = TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream";
  const head = { "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff" };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size) {
      res.writeHead(416, { "Content-Range": `bytes */${size}` }).end();
      return;
    }
    res.writeHead(206, { ...head, "Content-Length": end - start + 1, "Content-Range": `bytes ${start}-${end}/${size}` });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { ...head, "Content-Length": size });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(file).pipe(res);
}

/**
 * Start the server. `bundles` maps an id to a bundled film folder (served at /__perplex/<id>/);
 * `routes` is a list of (req, res, url) => boolean handlers tried first (the frame server, a preview page).
 */
export async function startServer({ publicDir, bundles = new Map(), routes = [], port = 0 }) {
  const server = http.createServer((req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405).end();
      return;
    }
    const url = new URL(req.url, "http://127.0.0.1");
    for (const r of routes) if (r(req, res, url)) return;
    const m = /^\/__perplex\/([\w-]+)(\/.*)?$/.exec(url.pathname);
    let file = null;
    if (m && bundles.has(m[1])) file = safeJoin(bundles.get(m[1]), !m[2] || m[2] === "/" ? "/index.html" : m[2]);
    else if (!url.pathname.startsWith("/__perplex/")) file = safeJoin(publicDir, url.pathname);
    if (!file) {
      res.writeHead(url.pathname.includes("..") ? 403 : 404).end();
      return;
    }
    sendFile(req, res, file);
  });
  await new Promise((ok, bad) => {
    server.once("error", bad);
    server.listen(port, "127.0.0.1", ok);
  });
  const sockets = new Set();
  server.on("connection", (s) => {
    sockets.add(s);
    s.on("close", () => sockets.delete(s));
  });
  return {
    server,
    base: `http://127.0.0.1:${server.address().port}`,
    close: () => {
      for (const s of sockets) s.destroy();
      return new Promise((r) => server.close(() => r()));
    },
  };
}
