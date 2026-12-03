#!/usr/bin/env node
/**
 * PERPLEX Studio v2 — Existing Brand / Brownfield Repo Absorber (Zero Dependencies)
 *
 * Scans an existing repository (read-only) to extract its real brand identity —
 * palette (CSS vars, Tailwind v3/v4, JSON design tokens), typography (Google Fonts,
 * next/font, @fontsource, CSS font stacks), logos/wordmarks, and existing brand docs —
 * so established brands can use /perplex-studio WITHOUT getting rebranded.
 *
 * Usage:
 *   node .agents/skills/perplex-studio/scripts/absorb-brand.mjs [repo-dir]
 *   node .agents/skills/perplex-studio/scripts/absorb-brand.mjs [repo-dir] --proposals-out proposals.json
 *   node .agents/skills/perplex-studio/scripts/absorb-brand.mjs [repo-dir] --lock --out content-studio/brand [--energy commercial] [--allow-defaults]
 *   node .agents/skills/perplex-studio/scripts/absorb-brand.mjs [repo-dir] --open-picker --out content-studio/brand
 */

import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { buildBrandArtifacts, computeContrastRatio, sanitizeFontStack, writeBrandFiles } from "./studio-picker.mjs";

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  ".nuxt",
  ".svelte-kit",
  ".astro",
  ".turbo",
  ".vercel",
  ".netlify",
  ".cache",
  ".agents",
  ".claude",
  "content-studio",
  "dist",
  "build",
  "out",
  "coverage",
  "vendor",
  "__pycache__",
  ".venv",
]);

const STYLE_EXTS = new Set([".css", ".scss", ".sass", ".less"]);
const CONFIG_NAME_RE = /^(tailwind\.config\.(js|cjs|mjs|ts)|theme\.json|tokens\.json|design-tokens\.json|brand\.tokens\.json)$/i;
// CSS-in-JS / design-token modules (styled-components, Emotion, Stitches, Chakra/MUI themes, vanilla-extract).
const THEME_FILE_RE = /^(theme|themes|tokens|colors|colours|palette|design-tokens|globalstyles?|global-styles?|stitches\.config|panda\.config|vars\.css)\.(ts|tsx|js|jsx|mjs|cjs)$/i;
const DOC_NAME_RE = /^(README\.md|DESIGN\.md|BRAND\.md|STYLEGUIDE\.md|BRAND_GUIDELINES\.md|brand-guidelines\.md)$/i;
// Whole-word logo names only ("logo.svg", "acme-logo-light.png") so icons like "bookmark.svg" are ignored.
// The lookahead (not a consuming group) lets the extension's own dot serve as the trailing boundary.
const LOGO_NAME_RE = /(^|[-_.])(logo|logotype|logomark|wordmark|brandmark)(?=[-_.])[^/\\]*\.(svg|png|webp)$/i;
const HTML_OR_LAYOUT_RE = /(index\.html|layout\.(tsx|jsx|ts|js)|_document\.(tsx|jsx|ts|js)|_app\.(tsx|jsx|ts|js)|app\.html|base\.html|root\.(tsx|jsx))$/i;
// Selectors / at-rules whose custom properties describe an alternate dark theme, not the default one.
const DARK_CONTEXT_RE = /(\.dark\b|\[data-(theme|mode|color-scheme)=["']?dark|prefers-color-scheme\s*:\s*dark|\.theme-dark\b|\[class~=["']?dark)/i;

function isRelevantFile(name) {
  return (
    STYLE_EXTS.has(path.extname(name).toLowerCase()) ||
    CONFIG_NAME_RE.test(name) ||
    THEME_FILE_RE.test(name) ||
    DOC_NAME_RE.test(name) ||
    LOGO_NAME_RE.test(name) ||
    HTML_OR_LAYOUT_RE.test(name)
  );
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const toHex = (rgb01) =>
  "#" + rgb01.map((v) => Math.round(clamp01(v) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();

function parseNumber(token, { percentScale = 1, hue = false } = {}) {
  const t = String(token || "").trim().toLowerCase();
  if (!t || t === "none") return 0;
  if (t.endsWith("%")) return (parseFloat(t) / 100) * percentScale;
  if (hue && t.endsWith("turn")) return parseFloat(t) * 360;
  if (hue && t.endsWith("rad")) return (parseFloat(t) * 180) / Math.PI;
  if (hue && t.endsWith("grad")) return parseFloat(t) * 0.9;
  return parseFloat(t);
}

function hslToRgb01(h, s, l) {
  const hh = (((h % 360) + 360) % 360) / 360;
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2 = (t) => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return [hue2(hh + 1 / 3), hue2(hh), hue2(hh - 1 / 3)];
}

function oklabToRgb01(L, a, b) {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return lin.map((c) => {
    const v = clamp01(c);
    return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  });
}

/**
 * Parse a CSS color value into "#RRGGBB". Supports #rgb/#rgba/#rrggbb/#rrggbbaa, rgb()/rgba() (comma or space
 * syntax), hsl()/hsla(), oklch(), oklab(), bare shadcn-style HSL triplets ("222 84% 5%") and white/black.
 * Returns null for anything else (var(), color-mix(), gradients, keywords).
 */
export function parseCssColor(raw) {
  if (!raw || typeof raw !== "string") return null;
  const s = raw.trim().replace(/\s*!important$/i, "").trim();
  const lower = s.toLowerCase();
  if (lower === "white") return "#FFFFFF";
  if (lower === "black") return "#000000";

  const hex = s.match(/^#([0-9a-fA-F]{3,8})$/);
  if (hex) {
    const h = hex[1];
    if (h.length === 3 || h.length === 4) return `#${[...h.slice(0, 3)].map((c) => c + c).join("")}`.toUpperCase();
    if (h.length === 6 || h.length === 8) return `#${h.slice(0, 6)}`.toUpperCase();
    return null;
  }

  const fn = s.match(/^([a-z]+)\(\s*([^)]*)\)$/i);
  if (fn) {
    const name = fn[1].toLowerCase();
    const parts = fn[2].split(/\s*\/\s*/)[0].split(/[\s,]+/).filter(Boolean);
    if (parts.length < 3) return null;
    if (name === "rgb" || name === "rgba") {
      return toHex(parts.slice(0, 3).map((p) => parseNumber(p, { percentScale: 255 }) / 255));
    }
    if (name === "hsl" || name === "hsla") {
      return toHex(hslToRgb01(parseNumber(parts[0], { hue: true }), clamp01(parseNumber(parts[1])), clamp01(parseNumber(parts[2]))));
    }
    if (name === "oklch") {
      const L = parseNumber(parts[0]);
      const C = parseNumber(parts[1], { percentScale: 0.4 });
      const H = (parseNumber(parts[2], { hue: true }) * Math.PI) / 180;
      return toHex(oklabToRgb01(L, C * Math.cos(H), C * Math.sin(H)));
    }
    if (name === "oklab") {
      return toHex(oklabToRgb01(parseNumber(parts[0]), parseNumber(parts[1], { percentScale: 0.4 }), parseNumber(parts[2], { percentScale: 0.4 })));
    }
    return null;
  }

  // shadcn/ui convention: --background: 222.2 84% 4.9%;  (consumed as hsl(var(--background)))
  const triplet = s.match(/^(-?[\d.]+)(?:deg)?\s+([\d.]+)%\s+([\d.]+)%(?:\s*\/\s*[\d.]+%?)?$/);
  if (triplet) {
    return toHex(hslToRgb01(Number(triplet[1]), clamp01(Number(triplet[2]) / 100), clamp01(Number(triplet[3]) / 100)));
  }
  return null;
}

const normalizeHex = parseCssColor;

function hexToRgb(hex) {
  const clean = String(hex || "#000000").replace("#", "");
  if (clean.length !== 6) return [0, 0, 0];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function saturation(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  const l = (max + min) / 2;
  return l > 0.5 ? d / (2 - max - min) : d / (max + min);
}

/**
 * Breadth-first scan that only collects brand-relevant files (styles, theme/token modules, layouts, logos, docs).
 * Breadth-first means shallow files (root configs, app/globals.css) are always seen before deep asset folders,
 * and filtering by name means a repo full of images can no longer exhaust the budget before reaching src/.
 */
function walkRepo(rootDir, { maxDepth = 8, maxFiles = 2000, maxDirs = 6000 } = {}) {
  const results = [];
  const queue = [[rootDir, 0]];
  let dirsSeen = 0;
  while (queue.length && results.length < maxFiles && dirsSeen < maxDirs) {
    const [dir, depth] = queue.shift();
    dirsSeen++;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (results.length >= maxFiles) break;
      if (entry.isDirectory()) {
        if (depth < maxDepth && !SKIP_DIRS.has(entry.name) && !entry.name.startsWith(".")) {
          queue.push([path.join(dir, entry.name), depth + 1]);
        }
      } else if (entry.isFile() && isRelevantFile(entry.name)) {
        results.push(path.join(dir, entry.name));
      }
    }
  }
  return results;
}

function readSafeText(filePath, maxBytes = 256 * 1024) {
  try {
    const stat = fs.statSync(filePath);
    if (stat.size > maxBytes) return fs.readFileSync(filePath, "utf8").slice(0, maxBytes);
    return fs.readFileSync(filePath, "utf8");
  } catch {
    return "";
  }
}

function classifyColorRole(varName) {
  const n = varName.toLowerCase();
  if (/(^|[-_])(bg|background|canvas|paper|page|base)($|[-_])/.test(n) && !/(surface|card|panel|muted|secondary|accent|primary|hover|fg|text)/.test(n)) {
    const exact = /^(bg|background|canvas|paper)$/.test(n);
    return { role: "paper", bonus: exact ? 12 : 0 };
  }
  if (/(^|[-_])(surface|card|panel|elevated|bg-2|bg-secondary|bg-card)($|[-_])/.test(n) && !/(fg|text|border)/.test(n)) {
    const exact = /^(surface|card|panel)$/.test(n);
    return { role: "surface", bonus: exact ? 8 : 0 };
  }
  if (/(^|[-_])(ink|fg|foreground|text|text-primary|on-background|body)($|[-_])/.test(n) && !/(muted|secondary|subtle|dim|accent|primary|brand|bg)/.test(n)) {
    const exact = /^(ink|fg|foreground|text)$/.test(n);
    return { role: "ink", bonus: exact ? 12 : 0 };
  }
  if (/(^|[-_])(accent|primary|brand|signal|cta|highlight|crimson|red|indigo|emerald|amber|blue)($|[-_])/.test(n) && !/(bg|soft|muted|hover|fg|foreground|text|border|ring|glow|contrast|on[-_])/.test(n)) {
    const exact = /^(accent|primary|brand|signal)$/.test(n);
    return { role: "accent", bonus: exact ? 14 : 0 };
  }
  if (/(^|[-_])(muted|secondary|subtle|dim|text-muted|text-secondary|neutral)($|[-_])/.test(n)) {
    return { role: "muted", bonus: 0 };
  }
  if (/(^|[-_])(border|line|hairline|divider|stroke)($|[-_])/.test(n)) {
    return { role: "border", bonus: 0 };
  }
  return { role: "other", bonus: 0 };
}

/**
 * Walk CSS declarations while tracking the enclosing selector / at-rule chain, so we can tell
 * `:root { --background: ... }` apart from `.dark { --background: ... }`.
 */
function forEachCustomProperty(css, cb) {
  const stack = [];
  let buf = "";
  const flush = () => {
    const decl = buf.match(/^\s*(--[a-zA-Z0-9_-]+)\s*:\s*([\s\S]+?)\s*$/);
    if (decl) cb(decl[1], decl[2], stack);
    buf = "";
  };
  for (const ch of css) {
    if (ch === "{") {
      stack.push(buf.trim());
      buf = "";
    } else if (ch === "}") {
      flush();
      stack.pop();
    } else if (ch === ";") {
      flush();
    } else {
      buf += ch;
    }
  }
  flush();
}

function extractCssColors(content, relPath, roleBuckets, darkBuckets, allHexes) {
  const clean = content.replace(/\/\*[\s\S]*?\*\//g, "");
  let order = 0;

  forEachCustomProperty(clean, (name, value, contextStack) => {
    const hex = parseCssColor(value);
    if (!hex) return;
    const isDark = contextStack.some((sel) => DARK_CONTEXT_RE.test(sel));
    allHexes.set(hex, (allHexes.get(hex) || 0) + (isDark ? 1 : 2));
    const { role, bonus } = classifyColorRole(name.replace(/^--color-|^--/, ""));
    if (role === "other") return;
    // Earlier declarations (usually :root / @theme at the top) win ties over later overrides.
    const earlyBonus = order < 24 ? 6 : 0;
    order++;
    (isDark ? darkBuckets : roleBuckets)[role].push({ hex, source: `${relPath} (${name})`, priority: 10 + bonus + earlyBonus });
  });

  // JS/JSON token objects: primary: '#123456', "accent": "hsl(220 90% 56%)", primary: { DEFAULT: "#..." }
  const colorLit = String.raw`#[0-9a-fA-F]{3,8}|(?:rgba?|hsla?|oklch|oklab)\([^)]+\)`;
  const kvRe = new RegExp(String.raw`["']?([a-zA-Z0-9_-]+)["']?\s*:\s*["'](${colorLit})["']`, "g");
  const defaultRe = new RegExp(String.raw`["']?([a-zA-Z0-9_-]+)["']?\s*:\s*\{\s*["']?DEFAULT["']?\s*:\s*["'](${colorLit})["']`, "g");
  for (const re of [defaultRe, kvRe]) {
    let m;
    while ((m = re.exec(clean)) !== null) {
      const hex = parseCssColor(m[2]);
      if (!hex) continue;
      allHexes.set(hex, (allHexes.get(hex) || 0) + 1);
      const { role, bonus } = classifyColorRole(m[1]);
      if (role !== "other") {
        roleBuckets[role].push({ hex, source: `${relPath} (${m[1]})`, priority: 8 + bonus });
      }
    }
  }
}

function cleanFontName(raw) {
  return String(raw || "")
    .replace(/['"`]/g, "")
    .replace(/\+/g, " ")
    .replace(/_/g, " ")
    .trim();
}

function classifyFontBucket(name, contextKey = "") {
  const lower = `${name} ${contextKey}`.toLowerCase();
  if (/(mono|code|courier|consolas|fira code|jetbrains|ibm plex mono|space mono|geist mono|source code)/.test(lower)) {
    return "mono";
  }
  if (/(serif|editorial|garamond|playfair|instrument|fraunces|cormorant|lora|merriweather|bodoni|caslon|times|georgia)/.test(lower)) {
    return "editorial";
  }
  if (/(display|heading|tight|grotesk|grotesque|syne|clash|cabinet|bebas|anton|oswald|unbounded|bricolage|archivo|satoshi)/.test(lower)) {
    return "display";
  }
  return "sans";
}

function isGenericFont(name) {
  return /^(sans-serif|serif|monospace|system-ui|-apple-system|blinkmacsystemfont|segoe ui|arial|helvetica|helvetica neue|inherit|initial|unset|var\(.*\))$/i.test(
    name.trim()
  );
}

const SAFE_FONT_NAME_RE = /^[A-Za-z0-9 ._-]{1,60}$/;

function addFont(fonts, name, stack, source, contextKey = "") {
  if (!name || isGenericFont(name) || !SAFE_FONT_NAME_RE.test(name)) return;
  const bucket = classifyFontBucket(name, contextKey);
  if (fonts[bucket].some((f) => f.name.toLowerCase() === name.toLowerCase())) return;
  const fallback = bucket === "mono" ? "monospace" : bucket === "editorial" ? "Georgia, serif" : "sans-serif";
  // Repo-supplied stacks are untrusted: keep them only if they are plain font lists.
  const safeStack = (stack && sanitizeFontStack(stack)) || `'${name}', ${fallback}`;
  fonts[bucket].push({ name, stack: safeStack, source });
}

function extractFonts(content, relPath, fonts) {
  let m;
  // 1. Google Fonts URL: family=Inter+Tight:wght@600;700&family=Instrument+Serif
  const gfRe = /family=([A-Za-z0-9+_-]+)(?::[^&"'\s)]*)?/g;
  while ((m = gfRe.exec(content)) !== null) {
    addFont(fonts, cleanFontName(m[1]), null, relPath);
  }

  // 2. next/font/google imports: import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google"
  const nextFontRe = /import\s*\{([^}]+)\}\s*from\s*["']next\/font\/google["']/g;
  while ((m = nextFontRe.exec(content)) !== null) {
    for (const part of m[1].split(",")) {
      addFont(fonts, cleanFontName(part.split(/\s+as\s+/i)[0]), null, relPath);
    }
  }

  // 3. CSS custom font vars: --font-display: 'Space Grotesk', sans-serif;
  //    Skip non-family tokens such as --font-size-base / --font-weight-bold / --font-feature-settings.
  const cssFontVarRe = /(--font(?:-[a-zA-Z0-9_-]+)?)\s*:\s*([^;}\n]+)/g;
  while ((m = cssFontVarRe.exec(content)) !== null) {
    const varName = m[1];
    if (/(size|weight|leading|line-height|tracking|letter|feature|variation|style|smoothing|stretch|optical|synthesis)/i.test(varName)) continue;
    const stackRaw = m[2].trim();
    const first = cleanFontName(stackRaw.split(",")[0]);
    if (/^[\d.]/.test(first)) continue;
    addFont(fonts, first, stackRaw, `${relPath} (${varName})`, varName);
  }

  // 4. Plain declarations: body { font-family: 'Satoshi', sans-serif; } and fontFamily: "Satoshi" in JS themes
  const familyRe = /(?:font-family|fontFamily)\s*:\s*([^;}{\n]+)/g;
  while ((m = familyRe.exec(content)) !== null) {
    let stackRaw = m[1].trim().replace(/,$/, "").trim();
    // JS form: fontFamily: "'Satoshi', sans-serif" -> strip the JS string quotes around the whole stack
    const outer = stackRaw.match(/^([`"'])([\s\S]*)\1$/);
    if (outer && /,/.test(outer[2])) stackRaw = outer[2];
    const first = cleanFontName(stackRaw.split(",")[0]);
    if (!first || /^[\d.]/.test(first)) continue;
    addFont(fonts, first, stackRaw, relPath);
  }
}

function titleCaseBrand(raw) {
  const cleaned = String(raw || "")
    .replace(/^@[^/]+\//, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b(web|site|app|frontend|landing|monorepo|repo)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";
  return cleaned
    .split(" ")
    .map((w) => (w === w.toUpperCase() && w.length <= 6 ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

function extractBrandIdentity(repoDir, files) {
  let brandName = "";
  let description = "";
  let handle = "";
  const identitySources = [];

  // 1. Check index.html <title> first (often cleanest human-facing brand name)
  const htmlFiles = files.filter((f) => /index\.html$/i.test(f)).sort((a, b) => a.length - b.length);
  for (const htmlFile of htmlFiles.slice(0, 2)) {
    const txt = readSafeText(htmlFile, 64 * 1024);
    const titleMatch = txt.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (titleMatch && !brandName) {
      const rawTitle = titleMatch[1].trim();
      brandName = rawTitle.split(/\s+[—–|·:-]\s+/)[0].trim();
      identitySources.push(path.relative(repoDir, htmlFile));
    }
    const descMatch = txt.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i);
    if (descMatch && !description) {
      description = descMatch[1].trim();
    }
  }

  // 2. Check package.json
  const pkgPath = path.join(repoDir, "package.json");
  let pkg = null;
  if (fs.existsSync(pkgPath)) {
    try {
      pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
      if (!brandName && pkg.name) {
        brandName = titleCaseBrand(pkg.name);
        identitySources.push("package.json");
      }
      if (!description && pkg.description) {
        description = String(pkg.description).trim();
      }
    } catch {
      // ignore invalid package.json
    }
  }

  // 3. Check README.md H1 if still empty
  const readmePath = path.join(repoDir, "README.md");
  if (!brandName && fs.existsSync(readmePath)) {
    const readme = readSafeText(readmePath, 16 * 1024);
    const h1 = readme.match(/^#\s+(.+)$/m);
    if (h1) {
      brandName = h1[1].replace(/[*_`[\]()]/g, "").split(/\s+[—–|·:-]\s+/)[0].trim();
      identitySources.push("README.md");
    }
  }

  if (!brandName) {
    brandName = titleCaseBrand(path.basename(repoDir)) || "My Brand";
  }

  const slug = brandName.toLowerCase().replace(/[^a-z0-9]+/g, "");
  handle = `@${slug || "brand"}`;

  return { brandName, description, handle, pkg, identitySources };
}

function inferEnergyDial({ isDarkMode, fonts, description, brandName }) {
  const text = `${brandName} ${description}`.toLowerCase();
  if (/(hardware|synth|audio|cnc|industrial|device|camera|instrument|watch|mechanical)/.test(text)) {
    return "hardware";
  }
  if (/(cafe|coffee|bakery|matcha|food|kitchen|ceramic|artisan|craft|studio print|riso|organic|botanical)/.test(text)) {
    return "tactile";
  }
  if (/(streetwear|drop|fashion|magazine|gallery|archive|lookbook|perfume|fragrance|editorial|luxury)/.test(text)) {
    return "editorial";
  }
  if (/(energy|sport|music|festival|creator|social|viral|agency|creative os|motion)/.test(text)) {
    return "kinetic";
  }
  if (fonts.editorial.length > 0 && !isDarkMode) return "editorial";
  return "commercial";
}

function pickBestColor(bucket, { preferChromatic = false } = {}) {
  if (!bucket || !bucket.length) return null;
  const counts = new Map();
  for (const item of bucket) {
    const cur = counts.get(item.hex) || { hex: item.hex, score: 0, source: item.source };
    cur.score += item.priority || 1;
    counts.set(item.hex, cur);
  }
  const ranked = [...counts.values()].sort((a, b) => {
    if (preferChromatic) {
      const aChroma = saturation(a.hex) >= 0.15 ? 1 : 0;
      const bChroma = saturation(b.hex) >= 0.15 ? 1 : 0;
      if (aChroma !== bChroma) return bChroma - aChroma;
    }
    return b.score - a.score;
  });
  return ranked[0];
}

export function analyzeRepoBrand(repoDir) {
  const absRoot = path.resolve(repoDir || process.cwd());
  const files = walkRepo(absRoot);
  const { brandName, description, handle, pkg, identitySources } = extractBrandIdentity(absRoot, files);

  const emptyBuckets = () => ({ paper: [], ink: [], accent: [], surface: [], muted: [], border: [] });
  const roleBuckets = emptyBuckets();
  const darkBuckets = emptyBuckets(); // alternate dark-theme overrides (.dark, prefers-color-scheme: dark)
  const allHexes = new Map();
  const fonts = { display: [], editorial: [], sans: [], mono: [] };
  const logos = { ink: null, light: null, all: [] };
  const existingDocs = [];
  const scannedSources = new Set(identitySources);

  // Extract @fontsource packages from package.json
  if (pkg) {
    const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
    for (const dep of Object.keys(deps)) {
      if (dep.startsWith("@fontsource/")) {
        const rawName = dep.replace("@fontsource/", "").replace(/-/g, " ");
        const pretty = rawName.replace(/\b\w/g, (c) => c.toUpperCase());
        addFont(fonts, pretty, null, `package.json (${dep})`);
        scannedSources.add("package.json");
      }
    }
  }

  for (const absFile of files) {
    const rel = path.relative(absRoot, absFile).replace(/\\/g, "/");
    const base = path.basename(absFile);
    const ext = path.extname(absFile).toLowerCase();

    if (DOC_NAME_RE.test(base)) {
      existingDocs.push(rel);
    }

    if (LOGO_NAME_RE.test(base)) {
      logos.all.push(rel);
      if (/(light|white|invert|dark-bg|on-dark|reverse)/i.test(base)) {
        if (!logos.light) logos.light = rel;
      } else if (!logos.ink) {
        logos.ink = rel;
      }
    }

    if (STYLE_EXTS.has(ext) || CONFIG_NAME_RE.test(base) || THEME_FILE_RE.test(base)) {
      const txt = readSafeText(absFile);
      if (txt) {
        const beforeCount = allHexes.size;
        extractCssColors(txt, rel, roleBuckets, darkBuckets, allHexes);
        extractFonts(txt, rel, fonts);
        if (allHexes.size > beforeCount) scannedSources.add(rel);
      }
    } else if (HTML_OR_LAYOUT_RE.test(base)) {
      const txt = readSafeText(absFile, 128 * 1024);
      if (txt) {
        extractFonts(txt, rel, fonts);
        const themeColor = txt.match(/<meta\s+name=["']theme-color["']\s+content=["']([^"']+)["']/i);
        if (themeColor) {
          const hex = normalizeHex(themeColor[1]);
          if (hex) {
            roleBuckets.paper.push({ hex, source: `${rel} (meta theme-color)`, priority: 4 });
            allHexes.set(hex, (allHexes.get(hex) || 0) + 1);
            scannedSources.add(rel);
          }
        }
      }
    }
  }

  // Default-theme declarations win; dark-theme overrides are only used for roles the default theme never set
  // (i.e. genuinely dark-only sites).
  for (const role of Object.keys(roleBuckets)) {
    if (!roleBuckets[role].length) roleBuckets[role] = darkBuckets[role];
  }

  // Resolve palette cleanly with contrast safety
  const sortedByFreq = [...allHexes.entries()].sort((a, b) => b[1] - a[1]).map(([hex]) => hex);
  const pickedPaper = pickBestColor(roleBuckets.paper);
  const pickedInk = pickBestColor(roleBuckets.ink);
  const pickedAccent = pickBestColor(roleBuckets.accent, { preferChromatic: true });
  const pickedSurface = pickBestColor(roleBuckets.surface);
  const pickedMuted = pickBestColor(roleBuckets.muted);
  const pickedBorder = pickBestColor(roleBuckets.border);

  let paper = pickedPaper?.hex || null;
  let ink = pickedInk?.hex || null;
  let accent = pickedAccent?.hex || null;

  // Fallback heuristics from discovered hexes when semantic var names weren't standard
  if (!paper && sortedByFreq.length) {
    const neutrals = sortedByFreq.filter((h) => saturation(h) < 0.22);
    const lightest = [...neutrals].sort((a, b) => luminance(b) - luminance(a))[0];
    const darkest = [...neutrals].sort((a, b) => luminance(a) - luminance(b))[0];
    paper = lightest || "#F7F7F5";
    if (!ink) ink = darkest || "#0A0A0A";
  }
  if (!paper) paper = "#F7F7F5";
  if (!ink) {
    ink = luminance(paper) < 0.35 ? "#F5F4F0" : "#0A0A0A";
  }

  // Ensure paper vs ink meets WCAG AA (>= 4.5)
  if ((computeContrastRatio(paper, ink) || 0) < 4.5) {
    ink = luminance(paper) < 0.35 ? "#F5F4F0" : "#0A0A0A";
  }

  const isDarkMode = luminance(paper) < luminance(ink);

  if (!accent) {
    const chromatic = sortedByFreq
      .filter((h) => h !== paper && h !== ink && saturation(h) >= 0.35)
      .sort((a, b) => saturation(b) - saturation(a));
    accent = chromatic[0] || "#2F5BEA";
  }

  let surface = pickedSurface?.hex || (isDarkMode ? "#141418" : "#FFFFFF");
  if ((computeContrastRatio(surface, ink) || 0) < 4.5) {
    surface = isDarkMode ? paper : "#FFFFFF";
  }
  const darkSurface = isDarkMode ? ink : ink;
  const muted = pickedMuted?.hex || (isDarkMode ? "#8E8E98" : "#6E6E73");
  const border = pickedBorder?.hex || (isDarkMode ? "#26262C" : "#DDD7CE");

  const resolvedTypography = {
    display: fonts.display[0]?.stack || fonts.sans[0]?.stack || "'Inter Tight', sans-serif",
    editorial: fonts.editorial[0]?.stack || fonts.display[0]?.stack || "'Instrument Serif', Georgia, serif",
    sans: fonts.sans[0]?.stack || fonts.display[0]?.stack || "'Inter', sans-serif",
    mono: fonts.mono[0]?.stack || "'IBM Plex Mono', monospace",
  };

  const detectedFontNames = [
    ...fonts.display,
    ...fonts.editorial,
    ...fonts.sans,
    ...fonts.mono,
  ].map((f) => f.name);

  const detectedColorCount = [pickedPaper, pickedInk, pickedAccent, pickedSurface].filter(Boolean).length;
  const detected = detectedColorCount > 0 || detectedFontNames.length > 0 || logos.all.length > 0;
  const confidence =
    detectedColorCount >= 2 && detectedFontNames.length >= 1
      ? "high"
      : detectedColorCount >= 1 || detectedFontNames.length >= 1 || logos.all.length > 0
      ? "medium"
      : "low";

  const suggestedEnergyDial = inferEnergyDial({ isDarkMode, fonts, description, brandName });

  // True only when at least one real color came from the repo (named role or raw hex frequency).
  const paletteDetected = Boolean(pickedPaper || pickedInk || pickedAccent) || sortedByFreq.length > 0;

  return {
    repoDir: absRoot,
    detected,
    paletteDetected,
    confidence,
    polarity: isDarkMode ? "dark" : "light",
    brandName,
    handle,
    description,
    suggestedEnergyDial,
    palette: {
      paper,
      ink,
      accent,
      surface,
      muted,
      darkSurface,
      border,
      darkBorder: isDarkMode ? border : "#2D2A2E",
    },
    paletteEvidence: {
      paper: pickedPaper?.source || "inferred",
      ink: pickedInk?.source || "inferred",
      accent: pickedAccent?.source || "inferred",
      surface: pickedSurface?.source || "inferred",
    },
    typography: resolvedTypography,
    detectedFonts: [...new Set(detectedFontNames)],
    logos: {
      ink: logos.ink,
      light: logos.light,
      all: logos.all.slice(0, 8),
    },
    existingDocs,
    sources: [...scannedSources].slice(0, 16),
  };
}

export function buildAbsorbedProposals(report) {
  const isDark = report.polarity === "dark";
  const pal = report.palette;
  const fontSummary = report.detectedFonts.length
    ? report.detectedFonts.slice(0, 3).join(" + ")
    : "Existing Repo Typography";

  const logoObj = {};
  if (report.logos.ink) logoObj.ink = report.logos.ink;
  if (report.logos.light) logoObj.light = report.logos.light;
  const hasLogo = Object.keys(logoObj).length > 0;

  return {
    brandName: report.brandName,
    handle: report.handle,
    projectTitle: `${report.brandName} — Existing Brand Absorbed`,
    niche: "existing-brand",
    product: report.description || report.brandName,
    price: "",
    dmKeyword: report.brandName.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "INFO",
    absorbedReport: {
      confidence: report.confidence,
      polarity: report.polarity,
      sources: report.sources,
      detectedFonts: report.detectedFonts,
      existingDocs: report.existingDocs,
    },
    directions: [
      {
        id: "keep-existing-brand",
        name: "Keep Existing Brand (Detected)",
        recommended: true,
        nicheFit: "existing-brand-preserve",
        stylePack: isDark ? "technical-spec" : "editorial-lookbook",
        energyDial: report.suggestedEnergyDial,
        rationale: `100% faithful to your existing repo (${report.sources.slice(0, 3).join(", ") || "detected tokens"}). Preserves exact hexes (${pal.paper} / ${pal.ink} / ${pal.accent}) and fonts (${fontSummary}) — zero rebranding. Just confirm your Energy Dial for motion, 3D & audio.`,
        format: "5-7-slide-carousel",
        quoteAccent: false,
        showPriceSeal: false,
        typographyPreset: "modern-tech",
        customTypography: report.typography,
        logo: hasLogo ? logoObj : undefined,
        absorbedFrom: report.sources,
        photoGrade: "natural-studio",
        palette: { ...pal },
        sample: {
          eyebrow: `${report.brandName.toUpperCase()} // DETECTED`,
          headline: `${report.brandName}, In Motion.`,
          subline: report.description || "Exact existing colors, fonts, and logos preserved.",
          priceBadge: "",
          ctaLabel: "LOCK EXISTING BRAND →",
        },
        visualAnchorPrefix: `Cohesive studio photography and clean product framing matched faithfully to ${report.brandName}'s existing ${report.polarity}-mode palette (${pal.paper}, ${pal.ink}, ${pal.accent}), zero text, zero watermarks`,
      },
      {
        id: "existing-brand-3pct-polish",
        name: "Existing Brand + 3% Campaign Polish",
        recommended: false,
        nicheFit: "existing-brand-campaign",
        stylePack: "technical-spec",
        energyDial: report.suggestedEnergyDial === "editorial" ? "commercial" : "kinetic",
        rationale: `Keeps your exact brand accent (${pal.accent}) and typography (${fontSummary}), while dialing up editorial contrast and kinetic pacing for high-converting launch trailers and social drops.`,
        format: "5-7-slide-carousel",
        quoteAccent: false,
        showPriceSeal: false,
        typographyPreset: "modern-tech",
        customTypography: report.typography,
        logo: hasLogo ? logoObj : undefined,
        absorbedFrom: report.sources,
        photoGrade: "full-color",
        palette: {
          ...pal,
          paper: isDark ? "#09090B" : pal.paper,
          ink: isDark ? "#F5F4F0" : pal.ink,
        },
        sample: {
          eyebrow: "CAMPAIGN EDITION // 3% TWIST",
          headline: "Same DNA. Louder Drop.",
          subline: "Preserves core brand identity with launch-grade contrast & pacing.",
          priceBadge: "",
          ctaLabel: "PREVIEW →",
        },
        visualAnchorPrefix: `High-contrast commercial launch photography aligned to ${report.brandName}'s accent (${pal.accent}) and brand materiality, crisp directional studio lighting, zero text, zero watermarks`,
      },
      {
        id: "existing-brand-inverted",
        name: isDark ? "Light Print Edition (Inverted)" : "Dark Launch Film Edition (Inverted)",
        recommended: false,
        nicheFit: "existing-brand-inverted",
        stylePack: isDark ? "editorial-lookbook" : "technical-spec",
        energyDial: isDark ? "editorial" : "hardware",
        rationale: isDark
          ? `Flips your dark-mode repo into an archival light-paper edition for print posters & lookbooks while keeping your exact accent (${pal.accent}) and fonts.`
          : `Flips your light-mode repo into a dark obsidian cinema edition for 16:9 launch trailers & 3D stages while keeping your exact accent (${pal.accent}) and fonts.`,
        format: "5-7-slide-carousel",
        quoteAccent: false,
        showPriceSeal: false,
        typographyPreset: "modern-tech",
        customTypography: report.typography,
        logo: hasLogo ? logoObj : undefined,
        absorbedFrom: report.sources,
        photoGrade: "natural-studio",
        palette: isDark
          ? {
              paper: "#F5F4F0",
              ink: "#09090B",
              accent: pal.accent,
              surface: "#FFFFFF",
              muted: "#6E6E73",
              darkSurface: "#09090B",
              border: "#DDD7CE",
              darkBorder: "#26262C",
            }
          : {
              paper: "#09090B",
              ink: "#F5F4F0",
              accent: pal.accent,
              surface: "#141418",
              muted: "#8E8E98",
              darkSurface: "#F5F4F0",
              border: "#26262C",
              darkBorder: "#26262C",
            },
        sample: {
          eyebrow: isDark ? "PRINT EDITION" : "CINEMA EDITION",
          headline: `${report.brandName}, Inverted.`,
          subline: "Opposite surface polarity using your exact brand accent & typography.",
          priceBadge: "",
          ctaLabel: "EXPLORE →",
        },
        visualAnchorPrefix: `Architectural studio photography for ${report.brandName} in ${isDark ? "bright daylight gallery" : "moody obsidian rim-lit"} contrast, accented by ${pal.accent}, zero text, zero watermarks`,
      },
    ],
  };
}

export function lockAbsorbedBrand(report, outDir, options = {}) {
  const proposals = buildAbsorbedProposals(report);
  const keepDir = proposals.directions[0];
  const energyDial = options.energyDial || keepDir.energyDial;

  const { tokens, brandMarkdown, selectionRecord } = buildBrandArtifacts({
    brandName: options.brandName || report.brandName,
    handle: options.handle || report.handle,
    product: report.description || report.brandName,
    price: "",
    dmKeyword: proposals.dmKeyword,
    directionId: keepDir.id,
    directionName: keepDir.name,
    stylePack: keepDir.stylePack,
    energyDial,
    format: keepDir.format,
    typographyPreset: keepDir.typographyPreset,
    customTypography: keepDir.customTypography,
    logo: keepDir.logo,
    absorbedFrom: report.sources,
    photoGrade: keepDir.photoGrade,
    quoteAccent: false,
    showPriceSeal: false,
    palette: keepDir.palette,
    visualAnchorPrefix: keepDir.visualAnchorPrefix,
    customInstructions: report.existingDocs.length
      ? `Preserve existing brand canon documented in: ${report.existingDocs.join(", ")}. Never rebrand or replace detected hexes/fonts unless explicitly requested.`
      : "Preserve detected existing repository colors, typography, and logos.",
    antiReferences: "Do not overwrite or deviate from the absorbed repository palette and typography.",
  });

  const absOut = path.resolve(outDir);
  const backupDir = writeBrandFiles(absOut, {
    "brand.tokens.json": JSON.stringify(tokens, null, 2) + "\n",
    "BRAND.md": brandMarkdown,
    "art-direction-selection.json": JSON.stringify(selectionRecord, null, 2) + "\n",
    "absorbed-brand-report.json": JSON.stringify(report, null, 2) + "\n",
  });

  return { outDir: absOut, tokens, report, backupDir };
}

function getArg(args, flag, fallback = null) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] && !args[idx + 1].startsWith("--") ? args[idx + 1] : fallback;
}

const VALUE_FLAGS = new Set(["--out", "--proposals-out", "--energy"]);

/** First argument that is neither a flag nor the value of a value-taking flag (e.g. `--out brand`). */
export function getPositional(argv) {
  for (let i = 0; i < argv.length; i++) {
    if (VALUE_FLAGS.has(argv[i])) {
      i++;
      continue;
    }
    if (!argv[i].startsWith("--")) return argv[i];
  }
  return null;
}

export function runCli(argv = process.argv.slice(2)) {
  const repoDir = path.resolve(getPositional(argv) || process.cwd());
  const outDir = getArg(argv, "--out", path.join(repoDir, "content-studio", "brand"));
  const proposalsOut = getArg(argv, "--proposals-out");
  const energyOverride = getArg(argv, "--energy");
  const shouldLock = argv.includes("--lock");
  const openPicker = argv.includes("--open-picker");
  const allowDefaults = argv.includes("--allow-defaults");

  if (!fs.existsSync(repoDir) || !fs.statSync(repoDir).isDirectory()) {
    console.error(`FAIL: repo directory not found: ${repoDir}`);
    process.exitCode = 2;
    return;
  }
  if (energyOverride && !["editorial", "commercial", "kinetic", "tactile", "hardware"].includes(energyOverride)) {
    console.error(`FAIL: --energy must be one of editorial|commercial|kinetic|tactile|hardware (got "${energyOverride}")`);
    process.exitCode = 2;
    return;
  }

  const report = analyzeRepoBrand(repoDir);
  if (!report.paletteDetected) {
    console.warn(
      `WARN: No brand colors detected in ${repoDir} (checked CSS custom properties, Tailwind config, theme/token modules, meta theme-color). ` +
        "The palette below is a neutral placeholder, not this repo's brand."
    );
  }

  if (proposalsOut) {
    const proposals = buildAbsorbedProposals(report);
    const absProp = path.resolve(proposalsOut);
    fs.mkdirSync(path.dirname(absProp), { recursive: true });
    fs.writeFileSync(absProp, JSON.stringify(proposals, null, 2) + "\n", "utf8");
    console.log(`PASS: Wrote absorbed brand proposals (${report.confidence} confidence) -> ${absProp}`);
  }

  if (shouldLock) {
    if (!report.paletteDetected && !allowDefaults) {
      console.error(
        "FAIL: Refusing to lock placeholder colors as this repo's brand. Use --open-picker to choose a palette, " +
          "or pass --allow-defaults to lock the neutral placeholder anyway."
      );
      process.exitCode = 3;
      return;
    }
    const locked = lockAbsorbedBrand(report, outDir, { energyDial: energyOverride || undefined });
    console.log(
      `PASS: Absorbed & locked existing brand "${report.brandName}" (${report.polarity}, ${report.confidence} confidence) -> ${locked.outDir}`
    );
    if (locked.backupDir) console.log(`  Previous brand files backed up to ${locked.backupDir}`);
    return;
  }

  if (openPicker) {
    const proposals = buildAbsorbedProposals(report);
    const absOut = path.resolve(outDir);
    fs.mkdirSync(absOut, { recursive: true });
    const propFile = path.join(absOut, "absorbed-proposals.json");
    fs.writeFileSync(propFile, JSON.stringify(proposals, null, 2) + "\n", "utf8");
    const pickerScript = path.join(path.dirname(fileURLToPath(import.meta.url)), "studio-picker.mjs");
    const child = spawn(process.execPath, [pickerScript, "--out", absOut, "--proposals", propFile], {
      stdio: "inherit",
    });
    child.on("exit", (code) => process.exit(code ?? 0));
    return;
  }

  console.log(JSON.stringify(report, null, 2));
}

function resolveRealPath(filePath) {
  try {
    return fs.realpathSync(filePath);
  } catch {
    return path.resolve(filePath);
  }
}

const isMain =
  Boolean(process.argv[1]) &&
  resolveRealPath(process.argv[1]) === resolveRealPath(fileURLToPath(import.meta.url));
if (isMain) {
  runCli();
}
