#!/usr/bin/env node
// The website Earth's coastline: a signed distance field built from Natural Earth's land polygons (public domain).
//
//   node tools/build-coast.mjs [--src ne_50m_land.geojson] [--out "../PERPLEX WEB/docs/coast.png"] [--min-area 1500]
//
// Without --src it downloads ne_50m_land.geojson once from the natural-earth-vector repo into out/cache/natural-earth/.
// The land is filled at 4x the output size, then an exact distance transform runs on each side of the coast. Distances
// are measured on the sphere, not on the flat map: along a parallel a pixel is shortened by cos(latitude), so the
// offshore contour rings keep an even spacing all the way to the poles, and the field wraps at the date line.
// Output: an equirectangular 2048 x 1024 8-bit grey PNG, the encoding docs/globe.js reads:
//   value = 128 + 2 * d, where d is the distance to the coast in pixels of a 2048 px wide map (0.5 px steps,
//   +-64 px), negative on land.
// --min-area drops islands smaller than this many square kilometres (rocks and atolls the globe is too small to show).
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const W = 2048, H = 1024, S = 4, W4 = W * S, H4 = H * S;
const URL_50M = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_land.geojson";
const out = path.resolve(root, arg("--out", "../PERPLEX WEB/docs/coast.png"));
const minArea = Number(arg("--min-area", 1500));

async function source() {
  const given = arg("--src");
  if (given) return fs.readFileSync(given, "utf8");
  const cached = path.join(root, "out/cache/natural-earth/ne_50m_land.geojson");
  if (!fs.existsSync(cached)) {
    console.log(`downloading ${URL_50M}`);
    const r = await fetch(URL_50M);
    if (!r.ok) throw new Error(`download failed: ${r.status}`);
    fs.mkdirSync(path.dirname(cached), { recursive: true });
    fs.writeFileSync(cached, Buffer.from(await r.arrayBuffer()));
  }
  return fs.readFileSync(cached, "utf8");
}

/** Area of a lon/lat ring in square kilometres (equal-area approximation, fine for telling rocks from islands). */
function km2(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, y1] = ring[j], [x2, y2] = ring[i];
    a += (x1 - x2) * (Math.sin((y1 * Math.PI) / 180) + Math.sin((y2 * Math.PI) / 180));
  }
  return Math.abs(a / 2) * (Math.PI / 180) * 6371 ** 2;
}

/** Fill the land at W4 x H4, even-odd over every ring (holes such as the Caspian come out as sea). */
function rasterise(geo) {
  const rows = Array.from({ length: H4 }, () => []);
  let kept = 0, dropped = 0;
  for (const f of geo.features) {
    const g = f.geometry;
    const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
    for (const poly of polys) {
      if (km2(poly[0]) < minArea) { dropped++; continue; }
      kept++;
      for (const ring of poly) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const x1 = ((ring[j][0] + 180) / 360) * W4, y1 = ((90 - ring[j][1]) / 180) * H4;
          const x2 = ((ring[i][0] + 180) / 360) * W4, y2 = ((90 - ring[i][1]) / 180) * H4;
          if (y1 === y2) continue;
          const lo = Math.max(0, Math.ceil(Math.min(y1, y2) - 0.5)), hi = Math.min(H4 - 1, Math.ceil(Math.max(y1, y2) - 0.5) - 1);
          for (let y = lo; y <= hi; y++) {
            const yc = y + 0.5;
            rows[y].push(x1 + ((yc - y1) / (y2 - y1)) * (x2 - x1));
          }
        }
      }
    }
  }
  const land = new Uint8Array(W4 * H4);
  for (let y = 0; y < H4; y++) {
    const xs = rows[y].sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.max(0, Math.ceil(xs[k] - 0.5)), b = Math.min(W4 - 1, Math.ceil(xs[k + 1] - 0.5) - 1);
      land.fill(1, y * W4 + a, y * W4 + b + 1);
    }
    rows[y] = null;
  }
  console.log(`land polygons: ${kept} kept, ${dropped} under ${minArea} km2 dropped`);
  return land;
}

/** Squared distance (in 4x pixels, measured on the sphere) from every pixel to the nearest pixel where mask === want. */
function edt(mask, want) {
  const INF = 1e20, D = new Float32Array(W4 * H4);
  // rows: nearest feature along the (circular) parallel, shortened by cos(latitude)
  const near = new Float64Array(W4);
  for (let y = 0; y < H4; y++) {
    const c = Math.max(0.02, Math.cos(((y + 0.5) / H4 - 0.5) * Math.PI)), o = y * W4;
    let last = -INF;
    near.fill(INF);
    for (let pass = 0; pass < 2; pass++) for (let x = 0; x < W4; x++) { if (mask[o + x] === want) last = x + pass * W4; near[x] = Math.min(near[x], x + pass * W4 - last); }
    last = INF;
    for (let pass = 1; pass >= 0; pass--) for (let x = W4 - 1; x >= 0; x--) { if (mask[o + x] === want) last = x + pass * W4; near[x] = Math.min(near[x], last - (x + pass * W4)); }
    for (let x = 0; x < W4; x++) D[o + x] = near[x] >= W4 ? INF : (near[x] * c) ** 2;
  }
  // columns: the lower envelope of parabolas (Felzenszwalb and Huttenlocher)
  const f = new Float64Array(H4), v = new Int32Array(H4), z = new Float64Array(H4 + 1);
  for (let x = 0; x < W4; x++) {
    for (let y = 0; y < H4; y++) f[y] = D[y * W4 + x];
    let k = 0;
    v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < H4; q++) {
      let s;
      for (;;) { s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); if (s <= z[k]) k--; else break; }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < H4; q++) { while (z[k + 1] < q) k++; const d = q - v[k]; D[q * W4 + x] = d * d + f[v[k]]; }
  }
  return D;
}

/** A grey 8-bit PNG, each row filtered the way that packs smallest. */
function png(px, w, h) {
  const raw = Buffer.alloc((w + 1) * h);
  const pick = Buffer.alloc(w);
  for (let y = 0; y < h; y++) {
    let best = null, bestSum = Infinity, bestType = 0;
    for (let t = 0; t < 5; t++) {
      let sum = 0;
      for (let x = 0; x < w; x++) {
        const a = x ? px[y * w + x - 1] : 0, b = y ? px[(y - 1) * w + x] : 0, c = x && y ? px[(y - 1) * w + x - 1] : 0, p = px[y * w + x];
        let pr = 0;
        if (t === 1) pr = a; else if (t === 2) pr = b; else if (t === 3) pr = (a + b) >> 1;
        else if (t === 4) { const e = a + b - c, pa = Math.abs(e - a), pb = Math.abs(e - b), pc = Math.abs(e - c); pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
        const r = (p - pr) & 255;
        pick[x] = r;
        sum += r < 128 ? r : 256 - r;
      }
      if (sum < bestSum) { bestSum = sum; bestType = t; best = Buffer.from(pick); }
    }
    raw[y * (w + 1)] = bestType;
    best.copy(raw, y * (w + 1) + 1);
  }
  const crc = (buf) => { let c = ~0; for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const chunk = (type, data) => {
    const t = Buffer.concat([Buffer.from(type), data]), len = Buffer.alloc(4), c = Buffer.alloc(4);
    len.writeUInt32BE(data.length); c.writeUInt32BE(crc(t));
    return Buffer.concat([len, t, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9, memLevel: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

const t0 = Date.now();
const land = rasterise(JSON.parse(await source()));
const toLand = edt(land, 1), toSea = edt(land, 0);
const px = new Uint8Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  let sum = 0;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const k = (y * S + j) * W4 + x * S + i;
    sum += land[k] ? -(Math.sqrt(toSea[k]) - 0.5) : Math.sqrt(toLand[k]) - 0.5;
  }
  const d = sum / (S * S) / S; // 4x pixels to 2048 px map pixels
  px[y * W + x] = Math.max(0, Math.min(255, Math.round(128 + 2 * d)));
}
const file = png(px, W, H);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, file);
console.log(`PASS: ${path.relative(root, out)} ${W}x${H}, ${(file.length / 1024).toFixed(0)} KB, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
