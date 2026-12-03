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
 *   node .agents/skills/perplex-studio/scripts/absorb-brand.mjs [repo-dir] --lock --out content-studio/brand [--energy commercial]
 *   node .agents/skills/perplex-studio/scripts/absorb-brand.mjs [repo-dir] --open-picker --out content-studio/brand
 */

import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { buildBrandArtifacts, computeContrastRatio } from "./studio-picker.mjs";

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
const DOC_NAME_RE = /^(README\.md|DESIGN\.md|BRAND\.md|STYLEGUIDE\.md|BRAND_GUIDELINES\.md|brand-guidelines\.md)$/i;
const LOGO_NAME_RE = /(logo|wordmark|brandmark|mark).*\.(svg|png|webp)$/i;
const HTML_OR_LAYOUT_RE = /(index\.html|layout\.(tsx|jsx|ts|js)|_document\.(tsx|jsx|ts|js)|app\.html|base\.html)$/i;

function normalizeHex(raw) {
  if (!raw || typeof raw !== "string") return null;
  const s = raw.trim();
  const shortHex = s.match(/^#([0-9a-fA-F]{3})$/);
  if (shortHex) {
    const [r, g, b] = shortHex[1].split("");
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const fullHex = s.match(/^#([0-9a-fA-F]{6})(?:[0-9a-fA-F]{2})?$/);
  if (fullHex) {
    return `#${fullHex[1]}`.toUpperCase();
  }
  const rgbMatch = s.match(/^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})/i);
  if (rgbMatch) {
    const vals = [rgbMatch[1], rgbMatch[2], rgbMatch[3]].map((n) => Math.max(0, Math.min(255, Number(n))));
    return (
      "#" +
      vals.map((v) => v.toString(16).padStart(2, "0")).join("")
    ).toUpperCase();
  }
  return null;
}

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

function walkRepo(rootDir, maxDepth = 5, maxFiles = 400) {
  const results = [];
  function visit(dir, depth) {
    if (depth > maxDepth || results.length >= maxFiles) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (results.length >= maxFiles) break;
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
        visit(path.join(dir, entry.name), depth + 1);
      } else if (entry.isFile()) {
        results.push(path.join(dir, entry.name));
      }
    }
  }
  visit(rootDir, 0);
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

function extractCssColors(content, relPath, roleBuckets, allHexes) {
  // Strip block comments
  const clean = content.replace(/\/\*[\s\S]*?\*\//g, "");
  // Match CSS custom properties: --name: value;
  const varRe = /(--[a-zA-Z0-9_-]+)\s*:\s*([^;}\n]+)/g;
  let m;
  let seenRootOrder = 0;
  while ((m = varRe.exec(clean)) !== null) {
    const name = m[1];
    const hex = normalizeHex(m[2].split(/\s+/)[0]);
    if (!hex) continue;
    allHexes.set(hex, (allHexes.get(hex) || 0) + 2);
    const { role, bonus } = classifyColorRole(name.replace(/^--color-|^--/, ""));
    if (role !== "other") {
      // First declarations (typically :root at top of stylesheet) get a small order bonus over later theme overrides
      const earlyBonus = seenRootOrder < 24 ? 6 : 0;
      seenRootOrder++;
      roleBuckets[role].push({ hex, source: `${relPath} (${name})`, priority: 10 + bonus + earlyBonus });
    }
  }

  // Also scan Tailwind config style keys: primary: '#123456' or "accent": "#ABCDEF"
  const kvRe = /["']?([a-zA-Z0-9_-]+)["']?\s*:\s*["'](#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))["']/g;
  while ((m = kvRe.exec(clean)) !== null) {
    const key = m[1];
    const hex = normalizeHex(m[2]);
    if (!hex) continue;
    allHexes.set(hex, (allHexes.get(hex) || 0) + 1);
    const { role, bonus } = classifyColorRole(key);
    if (role !== "other") {
      roleBuckets[role].push({ hex, source: `${relPath} (${key})`, priority: 8 + bonus });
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

function extractFonts(content, relPath, fonts) {
  // 1. Google Fonts URL: family=Inter+Tight:wght@600;700&family=Instrument+Serif
  const gfRe = /family=([A-Za-z0-9+_-]+)(?::[^&"'\s)]*)?/g;
  let m;
  while ((m = gfRe.exec(content)) !== null) {
    const name = cleanFontName(m[1]);
    if (!name || isGenericFont(name)) continue;
    const bucket = classifyFontBucket(name);
    if (!fonts[bucket].some((f) => f.name.toLowerCase() === name.toLowerCase())) {
      fonts[bucket].push({ name, stack: `'${name}', ${bucket === "mono" ? "monospace" : bucket === "editorial" ? "Georgia, serif" : "sans-serif"}`, source: relPath });
    }
  }

  // 2. next/font/google imports: import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google"
  const nextFontRe = /import\s*\{([^}]+)\}\s*from\s*["']next\/font\/google["']/g;
  while ((m = nextFontRe.exec(content)) !== null) {
    for (const part of m[1].split(",")) {
      const name = cleanFontName(part.split(/\s+as\s+/i)[0]);
      if (!name || isGenericFont(name)) continue;
      const bucket = classifyFontBucket(name);
      if (!fonts[bucket].some((f) => f.name.toLowerCase() === name.toLowerCase())) {
        fonts[bucket].push({ name, stack: `'${name}', ${bucket === "mono" ? "monospace" : bucket === "editorial" ? "Georgia, serif" : "sans-serif"}`, source: relPath });
      }
    }
  }

  // 3. CSS custom font vars: --font-display: 'Space Grotesk', sans-serif;
  const cssFontVarRe = /(--font(?:-[a-zA-Z0-9_-]+)?)\s*:\s*([^;}\n]+)/g;
  while ((m = cssFontVarRe.exec(content)) !== null) {
    const varName = m[1];
    const stackRaw = m[2].trim();
    const first = cleanFontName(stackRaw.split(",")[0]);
    if (!first || isGenericFont(first)) continue;
    const bucket = classifyFontBucket(first, varName);
    if (!fonts[bucket].some((f) => f.name.toLowerCase() === first.toLowerCase())) {
      fonts[bucket].push({ name: first, stack: stackRaw, source: `${relPath} (${varName})` });
    }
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

  const roleBuckets = { paper: [], ink: [], accent: [], surface: [], muted: [], border: [] };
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
        const bucket = classifyFontBucket(pretty);
        if (!fonts[bucket].some((f) => f.name.toLowerCase() === pretty.toLowerCase())) {
          fonts[bucket].push({
            name: pretty,
            stack: `'${pretty}', ${bucket === "mono" ? "monospace" : bucket === "editorial" ? "Georgia, serif" : "sans-serif"}`,
            source: `package.json (${dep})`,
          });
          scannedSources.add("package.json");
        }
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
      if (/(light|white|invert|dark-bg)/i.test(base) && !logos.light) {
        logos.light = rel;
      } else if (!logos.ink) {
        logos.ink = rel;
      }
    }

    if (STYLE_EXTS.has(ext) || CONFIG_NAME_RE.test(base)) {
      const txt = readSafeText(absFile);
      if (txt) {
        const beforeCount = allHexes.size;
        extractCssColors(txt, rel, roleBuckets, allHexes);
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
    accent = chromatic[0] || "#C8102E";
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

  return {
    repoDir: absRoot,
    detected,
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
  fs.mkdirSync(absOut, { recursive: true });
  fs.writeFileSync(path.join(absOut, "brand.tokens.json"), JSON.stringify(tokens, null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(absOut, "BRAND.md"), brandMarkdown, "utf8");
  fs.writeFileSync(path.join(absOut, "art-direction-selection.json"), JSON.stringify(selectionRecord, null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(absOut, "absorbed-brand-report.json"), JSON.stringify(report, null, 2) + "\n", "utf8");

  return { outDir: absOut, tokens, report };
}

function getArg(args, flag, fallback = null) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] && !args[idx + 1].startsWith("--") ? args[idx + 1] : fallback;
}

export function runCli(argv = process.argv.slice(2)) {
  const positional = argv.find((a) => !a.startsWith("--"));
  const repoDir = positional || process.cwd();
  const outDir = getArg(argv, "--out", path.join(repoDir, "content-studio", "brand"));
  const proposalsOut = getArg(argv, "--proposals-out");
  const energyOverride = getArg(argv, "--energy");
  const shouldLock = argv.includes("--lock");
  const openPicker = argv.includes("--open-picker");

  const report = analyzeRepoBrand(repoDir);

  if (proposalsOut) {
    const proposals = buildAbsorbedProposals(report);
    const absProp = path.resolve(proposalsOut);
    fs.mkdirSync(path.dirname(absProp), { recursive: true });
    fs.writeFileSync(absProp, JSON.stringify(proposals, null, 2) + "\n", "utf8");
    console.log(`PASS: Wrote absorbed brand proposals (${report.confidence} confidence) -> ${absProp}`);
  }

  if (shouldLock) {
    const locked = lockAbsorbedBrand(report, outDir, { energyDial: energyOverride || undefined });
    console.log(
      `PASS: Absorbed & locked existing brand "${report.brandName}" (${report.polarity}, ${report.confidence} confidence) -> ${locked.outDir}`
    );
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
