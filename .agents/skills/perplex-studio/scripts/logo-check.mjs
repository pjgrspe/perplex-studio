#!/usr/bin/env node
// Checks logo SVGs and writes a sheet to look at: each mark at 16 / 32 / 64 / 128 / 512 px, in one colour, reversed,
// on the client's photo and in the corner of a Reel.
//   node logo-check.mjs mark-1.svg mark-2.svg [--photo product.jpg] [--out logo-check.html] [--allow-text]
// Exit codes: 0 all clear (warnings may remain), 1 a FAIL to fix, 2 bad arguments.
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const take = (k) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
const photo = take("--photo"), out = take("--out") ?? "logo-check.html";
const allowText = args.includes("--allow-text");
const files = args.filter((a) => !a.startsWith("--"));
if (!files.length) { console.error("usage: logo-check.mjs <mark.svg …> [--photo product.jpg] [--out logo-check.html] [--allow-text]"); process.exit(2); }

const COLOR = /#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b|rgba?\([^)]*\)|hsla?\([^)]*\)/gi;
const norm = (c) => { c = c.toLowerCase(); if (/^#[0-9a-f]{3}$/.test(c)) c = "#" + [...c.slice(1)].map((x) => x + x).join(""); return c.replace(/\s+/g, ""); };
let failed = false;
const results = [];
for (const f of files) {
  if (!fs.existsSync(f)) { console.error(`no such file: ${f}`); process.exit(2); }
  const svg = fs.readFileSync(f, "utf8");
  const issues = [];
  const fail = (m) => { issues.push(["FAIL", m]); failed = true; };
  const warn = (m) => issues.push(["WARN", m]);
  if (!/<svg[\s>]/i.test(svg)) fail("not an SVG");
  const vb = svg.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (!vb) fail("no viewBox: it can't scale cleanly");
  const [w, h] = vb ? [Number(vb[1]), Number(vb[2])] : [100, 100];
  if (/<image[\s>]/i.test(svg) || /data:image\//i.test(svg)) fail("contains a raster image: a logo must be pure vector");
  if (/<text[\s>]/i.test(svg) && !allowText) fail("has live <text>: outline the type so it looks the same everywhere");
  if (/<(linear|radial)Gradient/i.test(svg)) warn("uses a gradient: it won't reduce to one colour, so make sure a flat version exists");
  if (/<filter[\s>]|filter\s*=|blur/i.test(svg)) warn("uses filters or blur: these vanish or smear at small sizes and in print");
  // white and black are free: the limit is on the brand colours
  const colours = new Set((svg.match(COLOR) ?? []).map(norm).filter((c) => !/^#(?:ffffff|000000)(?:ff)?$/.test(c)));
  if (colours.size > 5) fail(`${colours.size} colours: a logo needs two at most (plus white or black)`);
  else if (colours.size > 3) warn(`${colours.size} colours: aim for two at most`);
  // thin strokes: a stroke narrower than 1 px when the whole mark is drawn 32 px tall disappears in a browser tab
  const sws = [...svg.matchAll(/stroke-width\s*[:=]\s*["']?([\d.]+)/gi)].map((m) => Number(m[1])).filter((n) => n > 0);
  const thinnest = sws.length ? Math.min(...sws) : null;
  if (thinnest != null) {
    const at32 = (thinnest * 32) / Math.max(w, h);
    if (at32 < 0.75) fail(`thinnest stroke is ${at32.toFixed(2)} px at 32 px: it disappears. Thicken it or drop it from the favicon version`);
    else if (at32 < 1.2) warn(`thinnest stroke is ${at32.toFixed(2)} px at 32 px: check the 16 and 32 px previews`);
  }
  const ratio = Math.max(w, h) / Math.min(w, h);
  if (ratio > 4.5) warn(`very wide (${ratio.toFixed(1)}:1): make a stacked or symbol-only version for square places like app icons`);
  const pathCount = (svg.match(/<path[\s>]/gi) ?? []).length;
  const points = (svg.match(/[MLHVCSQTAZmlhvcsqtaz]/g) ?? []).length;
  if (points > 2500) warn(`${points} path commands: complex marks are hard to reproduce (embroidery, signage, stamps); simplify`);
  results.push({ f, svg, issues, colours: [...colours], pathCount, w, h });
  console.log(`${issues.some(([k]) => k === "FAIL") ? "FAIL" : "PASS"} ${path.basename(f)}${issues.length ? "" : " (no issues)"}`);
  for (const [k, m] of issues) console.log(`  ${k}: ${m}`);
}

// the sheet: every mark at every size and on every ground, to judge by eye
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const mono = (svg, col) => svg.replace(COLOR, col).replace(/fill\s*=\s*["'](?!none)[^"']*["']/gi, `fill="${col}"`).replace(/stroke\s*=\s*["'](?!none)[^"']*["']/gi, `stroke="${col}"`);
const img = (svg, size) => `<img src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}" style="height:${size}px;width:auto;display:block">`;
const photoUrl = photo && fs.existsSync(photo) ? `data:image/${path.extname(photo).slice(1).replace("jpg", "jpeg")};base64,${fs.readFileSync(photo).toString("base64")}` : null;
const rows = results.map((r) => `
<section><h2>${esc(path.basename(r.f))}</h2>
<p class="iss">${r.issues.length ? r.issues.map(([k, m]) => `<b class="${k}">${k}</b> ${esc(m)}`).join("<br>") : "<b class=PASS>PASS</b> no issues"} · colours: ${r.colours.map((c) => `<i style="background:${c}"></i>${esc(c)}`).join(" ") || "none"}</p>
<div class="sizes">${[16, 32, 64, 128].map((s) => `<figure>${img(r.svg, s)}<figcaption>${s} px</figcaption></figure>`).join("")}<figure>${img(r.svg, 200)}<figcaption>large</figcaption></figure></div>
<div class="grounds">
<figure class="g white">${img(mono(r.svg, "#0b0b0b"), 90)}<figcaption>one colour</figcaption></figure>
<figure class="g black">${img(mono(r.svg, "#ffffff"), 90)}<figcaption>reversed</figcaption></figure>
<figure class="g">${img(r.svg, 90)}<figcaption>full colour</figcaption></figure>
${photoUrl ? `<figure class="g photo" style="background-image:url(${photoUrl})"><span class="scrim">${img(mono(r.svg, "#ffffff"), 56)}</span><figcaption>on their photo</figcaption></figure>
<figure class="reel" style="background-image:url(${photoUrl})"><span>${img(mono(r.svg, "#ffffff"), 26)}</span><figcaption>Reel corner</figcaption></figure>` : ""}
<figure class="g tab"><span class="tabbar">${img(r.svg, 16)}<em>Their brand · home</em></span><figcaption>browser tab</figcaption></figure>
</div></section>`).join("");
fs.writeFileSync(out, `<!doctype html><meta charset="utf-8"><title>Logo check</title><style>
body{font:15px/1.45 system-ui,sans-serif;margin:0;padding:28px;background:#efeee9;color:#111}h1{margin:0 0 18px}section{background:#fff;border-radius:16px;padding:20px;margin:0 0 18px}h2{margin:0 0 6px;font-size:18px}
.iss{margin:0 0 14px;color:#555}.iss b{font-size:12px;padding:1px 6px;border-radius:4px;margin-right:4px}.FAIL{background:#b3261e;color:#fff}.WARN{background:#f3d36b}.PASS{background:#c9f2b9}.iss i{display:inline-block;width:12px;height:12px;border-radius:3px;vertical-align:-1px;margin:0 3px 0 8px;box-shadow:0 0 0 1px #0002}
.sizes,.grounds{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-end}.sizes{margin-bottom:16px}figure{margin:0;display:grid;gap:6px;justify-items:center}figcaption{font-size:12px;color:#777}
.g{width:200px;height:150px;border-radius:12px;display:grid;place-items:center;align-content:center;box-shadow:0 0 0 1px #0001}.g.black{background:#0b0b0b}.g.white{background:#fff}.photo{background-size:cover;background-position:center}.scrim{background:#0006;padding:10px 14px;border-radius:10px}
.reel{width:120px;height:213px;border-radius:12px;background-size:cover;background-position:center;position:relative;align-content:start;justify-items:start;padding:10px;box-sizing:border-box;display:grid}.reel figcaption{position:absolute;bottom:-20px;left:0}
.tab{background:#dfe3ea}.tabbar{display:flex;align-items:center;gap:8px;background:#fff;border-radius:8px 8px 0 0;padding:7px 12px;font-size:12px}.tabbar em{font-style:normal;color:#333}
</style><h1>Logo check · ${results.length} mark${results.length > 1 ? "s" : ""}</h1>${rows}`);
console.log(`\nSheet: ${path.resolve(out)} (open it and look at every row before showing anyone).`);
process.exit(failed ? 1 : 0);
