// Reads a film's source and warns about default UI lighting: shadows with no light direction,
// shadows that disagree about where the light is, pure black shadows, and centred glow vignettes.
// These read as generic app components, not light falling on real objects (film-kit.md "Light").
import fs from "node:fs";
import path from "node:path";

const SHADOW = /box-?shadow\s*[:=]\s*[`"']([^`"']+)[`"']/gi;
const DROP = /drop-shadow\(\s*(-?[\d.]+)px\s+(-?[\d.]+)px/gi;
const CENTRED_GLOW = /radial-gradient\(\s*(?:ellipse|circle)?\s*at\s+50%\s+50%/gi;

function splitTop(v) {
  const out = [];
  let depth = 0, cur = "";
  for (const ch of v) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** Returns warning strings for one source text. */
export function lintSource(src, name = "source") {
  const offsets = [];
  let black = 0;
  for (const m of src.matchAll(SHADOW)) {
    for (const part of splitTop(m[1])) {
      if (/\binset\b/.test(part) || part.includes("${")) continue;
      const n = part.match(/(-?[\d.]+)(?:px)?\s+(-?[\d.]+)(?:px)?/);
      if (!n) continue;
      const x = Number(n[1]), y = Number(n[2]);
      if (x === 0 && y === 0) continue;
      offsets.push({ x, y });
      if (/rgba?\(\s*0\s*,\s*0\s*,\s*0\b/.test(part)) black++;
    }
  }
  for (const m of src.matchAll(DROP)) {
    const x = Number(m[1]), y = Number(m[2]);
    if (x || y) offsets.push({ x, y });
  }
  const warn = [];
  const straight = offsets.filter((o) => o.x === 0).length;
  if (straight >= 2) warn.push(`${name}: ${straight} shadows fall straight down (x offset 0), so there is no light direction. Derive every shadow from one light position.`);
  const signs = new Set(offsets.filter((o) => o.x !== 0).map((o) => Math.sign(o.x)));
  if (signs.size > 1) warn.push(`${name}: shadows point both left and right, as if lit by two suns. Use one light.`);
  if (black >= 2) warn.push(`${name}: ${black} shadows are pure black. Tint shadows with the scene's ambient colour.`);
  const glows = (src.match(CENTRED_GLOW) || []).length;
  if (glows) warn.push(`${name}: ${glows} centred radial glow${glows > 1 ? "s" : ""} (at 50% 50%). Light comes from a place in the scene, not from the middle of the frame.`);
  return warn;
}

/** Lints every .tsx/.ts/.css/.html file under dir (skipping node_modules). */
export function lintDir(dir) {
  const warn = [];
  const walk = (d) => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name.startsWith(".")) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(tsx?|css|html)$/.test(e.name)) warn.push(...lintSource(fs.readFileSync(p, "utf8"), path.relative(dir, p)));
    }
  };
  walk(dir);
  return warn;
}
