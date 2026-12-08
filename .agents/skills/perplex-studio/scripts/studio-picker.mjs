#!/usr/bin/env node
/**
 * PERPLEX Studio art-direction picker (zero dependencies)
 *
 * Serves a local page that shows the 3 or 4 directions the agent wrote for this business, each with
 * its preview. The user picks one, can adjust its colours and type, and clicks "Lock this look".
 * The lock writes brand.tokens.json, BRAND.md and art-direction-selection.json to --out (backing up
 * changed files to <out>/.history/<timestamp>/), prints a line starting "[locked]" and exits.
 *
 * Usage:
 *   node studio-picker.mjs --proposals <file.json> [--out <dir>] [--port 4173] [--no-open]
 *
 * Options:
 *   --proposals <file>  Required. Directions written for this business (see references/brand-file-schema.md).
 *                       preview and sound paths resolve against this file's folder.
 *   --out <dir>         Where the brand files go. Default: content-studio/brand
 *   --port <n>          Port to try first (0 picks a free one). Default: 4173
 *   --no-open           Do not open a browser (headless or SSH machines).
 *   -h, --help          Show this help.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const VALID_ENERGY_DIALS = ["editorial", "commercial", "kinetic", "tactile", "hardware"];
// Font stacks end up inside HTML style attributes and CSS, so only plain font-name characters are allowed.
const FONT_STACK_RE = /^[A-Za-z0-9 ,'"._-]{1,200}$/;
// Logo paths are repo-relative file paths; anything else (markup, URLs with quotes, etc.) is dropped.
const LOGO_PATH_RE = /^[A-Za-z0-9 _./@()+-]{1,300}$/;

/** Normalize "#abc" / "#AABBCC" to "#AABBCC"; returns null for anything else. */
export function normalizeHexColor(val) {
  const s = String(val ?? "").trim();
  const short = s.match(/^#([0-9a-fA-F]{3})$/);
  if (short) return `#${[...short[1]].map((c) => c + c).join("")}`.toUpperCase();
  const full = s.match(/^#([0-9a-fA-F]{6})$/);
  return full ? `#${full[1]}`.toUpperCase() : null;
}

/** Returns the font stack if it only contains font-name characters with balanced quotes, else null. */
export function sanitizeFontStack(val) {
  const s = String(val ?? "").trim();
  if (!FONT_STACK_RE.test(s)) return null;
  if ((s.match(/"/g) || []).length % 2 !== 0 || (s.match(/'/g) || []).length % 2 !== 0) return null;
  return s;
}

function sanitizeLogo(logo) {
  if (!logo || typeof logo !== "object") return undefined;
  const out = {};
  for (const key of ["ink", "light"]) {
    const v = typeof logo[key] === "string" ? logo[key].trim() : "";
    if (v && LOGO_PATH_RE.test(v) && !v.includes("..")) out[key] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

function sanitizeTypography(typo) {
  if (!typo || typeof typo !== "object") return null;
  const out = {};
  for (const key of ["display", "editorial", "sans", "mono"]) {
    const v = sanitizeFontStack(typo[key]);
    if (v) out[key] = v;
  }
  return Object.keys(out).length ? out : null;
}

/** A tempo between 40 and 220, or undefined. */
export function sanitizeBpm(v) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 40 && n <= 220 ? n : undefined;
}

/** "Felt piano, 76 BPM" -> 76. */
export function bpmFromMusic(music) {
  const m = /(\d{2,3})\s*bpm/i.exec(String(music || ""));
  return m ? sanitizeBpm(m[1]) : undefined;
}

/** First family of a font stack: "'Shrikhand', cursive" -> "Shrikhand". */
function fontFamilyName(stack) {
  return String(stack || "").split(",")[0].trim().replace(/^['"]|['"]$/g, "");
}

function mixHex(a, b, t) {
  const [ra, ga, ba] = hexToRgb(a);
  const [rb, gb, bb] = hexToRgb(b);
  const ch = (x, y) => Math.round(x + (y - x) * t).toString(16).padStart(2, "0");
  return `#${ch(ra, rb)}${ch(ga, gb)}${ch(ba, bb)}`.toUpperCase();
}

/**
 * Proposals come from agent-written JSON or from absorb-brand.mjs scanning a repo, so treat them as
 * untrusted data: keep only valid hex colors, plain font stacks, safe logo paths, and known enum values.
 */
export function normalizeProposals(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const dirs = Array.isArray(src.directions) ? src.directions : [];
  const directions = dirs
    .filter((d) => d && typeof d === "object")
    .map((d, idx) => {
      const pal = d.palette && typeof d.palette === "object" ? d.palette : {};
      const palette = {
        paper: normalizeHexColor(pal.paper) || "#F7F7F5",
        ink: normalizeHexColor(pal.ink) || "#111111",
        accent: normalizeHexColor(pal.accent) || "#2F5BEA",
      };
      for (const key of ["surface", "muted", "darkSurface", "border", "darkBorder"]) {
        const hex = normalizeHexColor(pal[key]);
        if (hex) palette[key] = hex;
      }
      const customTypography = sanitizeTypography(d.customTypography);
      const logo = sanitizeLogo(d.logo);
      const shortText = (v, max) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
      return {
        ...d,
        preview: shortText(d.preview, 300),
        previewAspect: PREVIEW_ASPECTS[d.previewAspect] ? d.previewAspect : "9:16",
        sound: shortText(d.sound, 300),
        idea: shortText(d.idea, 240),
        music: shortText(d.music, 200),
        id: String(d.id || `direction-${idx + 1}`),
        name: String(d.name || `Direction ${idx + 1}`),
        energyDial: VALID_ENERGY_DIALS.includes(d.energyDial) ? d.energyDial : undefined,
        bpm: sanitizeBpm(d.bpm),
        motion: shortText(d.motion, 240),
        photoStyle: shortText(d.photoStyle, 300),
        palette,
        customTypography: customTypography || undefined,
        logo,
        rationale: shortText(d.rationale, 400),
        absorbedFrom: Array.isArray(d.absorbedFrom) ? d.absorbedFrom.map(String) : undefined,
      };
    });
  return { ...src, directions };
}

/** Logical canvas size of a direction preview, by aspect. The picker scales it down to fit the card. */
export const PREVIEW_ASPECTS = {
  "9:16": [1080, 1920],
  "1:1": [1080, 1080],
  "4:5": [1080, 1350],
  "16:9": [1920, 1080],
};
const MEDIA_RULES = {
  preview: { ext: ".html", maxBytes: 2 * 1024 * 1024 },
  sound: { ext: ".wav", maxBytes: 8 * 1024 * 1024 },
};

/**
 * Resolve an agent-written preview or sound path. It must be relative to (or inside) baseDir after symlinks
 * are followed, carry the right extension and stay under the size cap. Returns { path } or { error }.
 */
export function resolveMediaPath(baseDir, rel, kind) {
  const rule = MEDIA_RULES[kind];
  if (!rule) return { error: `unknown media kind ${kind}` };
  if (typeof rel !== "string" || !rel.trim()) return { error: "no path" };
  if (!baseDir) return { error: "no proposals folder to resolve against" };
  if (path.extname(rel).toLowerCase() !== rule.ext) return { error: `${kind} must be a ${rule.ext} file` };
  let root;
  let real;
  try {
    root = fs.realpathSync(path.resolve(baseDir));
    real = fs.realpathSync(path.resolve(root, rel));
  } catch {
    return { error: `${kind} file not found: ${rel}` };
  }
  const inside = path.relative(root, real);
  if (!inside || inside.startsWith("..") || path.isAbsolute(inside)) {
    return { error: `${kind} must live inside the proposals folder: ${rel}` };
  }
  const stat = fs.statSync(real);
  if (!stat.isFile()) return { error: `${kind} is not a file: ${rel}` };
  if (stat.size > rule.maxBytes) return { error: `${kind} is larger than ${rule.maxBytes / 1024 / 1024} MB: ${rel}` };
  return { path: real };
}

/**
 * Check every direction's preview and sound. Invalid ones are dropped from the proposals (so the page never
 * points at them) and reported as warnings. Returns { proposals, media: [{ preview?, sound? }], warnings }.
 */
export function resolveDirectionMedia(proposals, baseDir) {
  const normalized = normalizeProposals(proposals);
  const warnings = [];
  const media = normalized.directions.map((d) => {
    const entry = {};
    for (const kind of ["preview", "sound"]) {
      if (!d[kind]) continue;
      const r = resolveMediaPath(baseDir, d[kind], kind);
      if (r.path) entry[kind] = r.path;
      else {
        warnings.push(`${d.id}: ${r.error}`);
        d[kind] = undefined;
      }
    }
    return entry;
  });
  return { proposals: normalized, media, warnings };
}

// display = headline face, editorial = accent-word face (this is how the film templates use them).
// Each preset differs in what actually renders, using only the fonts bundled in film/public/fonts.
export const TYPOGRAPHY_PRESETS = {
  "heritage-editorial": {
    label: "Serif headlines, Inter body",
    display: "'Instrument Serif', Georgia, serif",
    editorial: "'Instrument Serif', Georgia, serif",
    sans: "'Inter', sans-serif",
    mono: "'IBM Plex Mono', monospace",
  },
  "streetwear-editorial": {
    label: "Tight sans headlines, serif accent",
    display: "'Inter Tight', sans-serif",
    editorial: "'Instrument Serif', Georgia, serif",
    sans: "'Inter', sans-serif",
    mono: "'IBM Plex Mono', monospace",
  },
  "modern-tech": {
    label: "All sans, mono details",
    display: "'Inter Tight', sans-serif",
    editorial: "'Inter Tight', sans-serif",
    sans: "'Inter', sans-serif",
    mono: "'IBM Plex Mono', monospace",
  },
  "bold-pop": {
    label: "Heavy sans headlines, mono accent",
    display: "'Inter Tight', sans-serif",
    editorial: "'IBM Plex Mono', monospace",
    sans: "'Inter', sans-serif",
    mono: "'IBM Plex Mono', monospace",
  },
};

export const PHOTO_GRADE_PRESETS = {
  "full-color": {
    label: "Rich full color",
    filter: "contrast(1.06) saturate(1.08)",
  },
  "warm-film": {
    label: "Warm analog film",
    filter: "contrast(1.05) sepia(0.1) saturate(1.08)",
  },
  "monochrome-35mm": {
    label: "35mm black and white",
    filter: "grayscale(1) contrast(1.14) brightness(0.99)",
  },
  "natural-studio": {
    label: "Natural studio, unfiltered",
    filter: "none",
  },
};

export const ENERGY_DIALS = {
  editorial: {
    label: "Editorial (A24 / Gallery Restraint)",
    bpm: 92,
    motionSummary: "Heavy damped eases, slow holds (2.5-4.5s), sparse sub hits & analog shutter.",
  },
  commercial: {
    label: "Commercial Launch (Apple / Linear)",
    bpm: 116,
    motionSummary: "Snappy damped springs, beat-synced 4-6 beat arc, warm tonal bed & soft thuds.",
  },
  kinetic: {
    label: "Kinetic Viral (Nike / Studio Dumbar)",
    bpm: 128,
    motionSummary: "Fast 0.8-2s cuts, strong 1.5s hook interrupt, punchy rhythmic hits.",
  },
  tactile: {
    label: "Tactile Craft (Risograph / Artisan F&B)",
    bpm: 102,
    motionSummary: "Organic paper-slide & stamp reveals, warm daylight materiality, acoustic foley.",
  },
  hardware: {
    label: "Technical Hardware (Teenage Eng. / Braun)",
    bpm: 120,
    motionSummary: "Zero-overshoot mechanical detent snaps, 85-100mm telephoto lighting, relay clicks.",
  },
};

function hexToRgb(hex) {
  const clean = String(hex || "#000000").replace("#", "");
  if (clean.length !== 6) return [0, 0, 0];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function computeContrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2));
}

function sanitizeHex(val, fallback) {
  return normalizeHexColor(val) || fallback;
}

/**
 * Write brand files into outDir. Any existing file whose content would change is first copied to
 * outDir/.history/<timestamp>/ so a re-lock never silently destroys hand-edited BRAND.md / tokens.
 * Returns the backup directory, or null when nothing needed backing up.
 */
export function writeBrandFiles(outDir, files) {
  fs.mkdirSync(outDir, { recursive: true });
  const changed = Object.entries(files).filter(([name, content]) => {
    const target = path.join(outDir, name);
    return fs.existsSync(target) && fs.readFileSync(target, "utf8") !== content;
  });
  let backupDir = null;
  if (changed.length) {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    backupDir = path.join(outDir, ".history", stamp);
    fs.mkdirSync(backupDir, { recursive: true });
    for (const [name] of changed) {
      fs.copyFileSync(path.join(outDir, name), path.join(backupDir, name));
    }
  }
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(outDir, name), content, "utf8");
  }
  return backupDir;
}

export function buildBrandArtifacts(selection) {
  const brandName = String(selection.brandName || "").trim();
  // Never invent a handle: only the proposals file or the user supplies one.
  const handleRaw = String(selection.handle || "").trim().replace(/\s+/g, "");
  const handle = !handleRaw ? "" : handleRaw.startsWith("@") ? handleRaw : `@${handleRaw}`;
  const product = String(selection.product || "").trim();
  const price = String(selection.price || "").trim();
  const dmKeyword = String(selection.dmKeyword || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

  const paper = sanitizeHex(selection.palette?.paper, "#F7F7F5");
  const ink = sanitizeHex(selection.palette?.ink, "#0A0A0A");
  const accent = sanitizeHex(selection.palette?.accent, "#C8102E");
  const isDarkCanvas = relativeLuminance(paper) < relativeLuminance(ink);
  // Missing palette roles are mixed from the brand's own paper and ink, never a fixed studio grey.
  const muted = sanitizeHex(selection.palette?.muted, mixHex(ink, paper, 0.42));
  let surface = sanitizeHex(selection.palette?.surface, isDarkCanvas ? mixHex(paper, ink, 0.06) : mixHex(paper, "#FFFFFF", 0.6));
  if (computeContrastRatio(surface, ink) < 4.5) {
    surface = isDarkCanvas ? paper : "#FFFFFF";
  }
  let darkSurface = sanitizeHex(selection.palette?.darkSurface, ink);
  if (computeContrastRatio(darkSurface, paper) < 4.5) {
    darkSurface = ink;
  }
  const border = sanitizeHex(selection.palette?.border, mixHex(paper, ink, 0.14));
  const darkBorder = sanitizeHex(selection.palette?.darkBorder, mixHex(darkSurface, paper, 0.16));

  const typoKey = selection.typographyPreset in TYPOGRAPHY_PRESETS
    ? selection.typographyPreset
    : "heritage-editorial";
  const typo = TYPOGRAPHY_PRESETS[typoKey];
  const customTypo = sanitizeTypography(selection.customTypography);
  // A direction's own fonts fill each other's gaps; a preset face is never mixed into them.
  const resolvedTypography = customTypo
    ? (() => {
        const display = customTypo.display || customTypo.sans || customTypo.editorial || customTypo.mono;
        const sans = customTypo.sans || display;
        return {
          display,
          editorial: customTypo.editorial || display,
          sans,
          mono: customTypo.mono || sans,
        };
      })()
    : { display: typo.display, editorial: typo.editorial, sans: typo.sans, mono: typo.mono };

  const gradeKey = selection.photoGrade in PHOTO_GRADE_PRESETS
    ? selection.photoGrade
    : "full-color";
  const photoFilter = PHOTO_GRADE_PRESETS[gradeKey].filter;

  // Energy, tempo, motion and photo style come from the direction; nothing generic fills a gap.
  const energyKey = Object.hasOwn(ENERGY_DIALS, selection.energyDial) ? selection.energyDial : "";
  const energyInfo = energyKey ? ENERGY_DIALS[energyKey] : null;
  const bpm = sanitizeBpm(selection.bpm) ?? bpmFromMusic(selection.music) ?? energyInfo?.bpm ?? null;
  const oneLine = (v) => String(v || "").replace(/\s+/g, " ").trim();
  const motionLine = oneLine(selection.motion) || energyInfo?.motionSummary || "";
  const photoStyle =
    oneLine(selection.photoStyle) ||
    oneLine(selection.visualAnchorPrefix) ||
    "Real photos of this business, zero text, zero watermarks";

  const ghostParts = brandName
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  if (price && ghostParts.length < 2) {
    ghostParts.push(price);
  }

  const tokens = {
    brandName,
    // No ™: trademark status is a legal claim the tool cannot know.
    wordmark: brandName.toUpperCase(),
    handle,
    aesthetic: String(selection.directionId || "custom-direction"),
    energyDial: energyKey,
    ...(sanitizeLogo(selection.logo) ? { logo: sanitizeLogo(selection.logo) } : {}),
    ghostLines: ghostParts,
    palette: {
      paper,
      ink,
      accent,
      surface,
      muted,
      darkSurface,
      border,
      darkBorder,
    },
    typography: resolvedTypography,
    motion: {
      bpm,
      ...(motionLine ? { character: motionLine } : {}),
      fps: 30,
      minSecondsPerWord: 0.3,
    },
    rules: {
      oneAccentWordOnly: true,
      quoteAccent: Boolean(selection.quoteAccent),
      showPriceSeal: Boolean(selection.showPriceSeal),
      grainOpacity: gradeKey === "monochrome-35mm" ? 0.045 : 0.03,
      logoPosition: "top-left",
      banEmDash: true,
      maxWordsPerHeadline: 9,
      maxWordsPerSlideBody: 28,
      bannedPhrases: [
        "delve",
        "unlock",
        "elevate",
        "revolutionize",
        "game-changer",
        "seamlessly",
        "supercharge",
        "unleash",
        "next-level",
        "skyrocket",
        "tapestry",
      ],
    },
    visualAnchor: {
      stylePrefix: photoStyle,
      photoFilter,
    },
    funnel: {
      defaultPsLine: dmKeyword ? `P.S. DM "${dmKeyword}"` : "",
      followLeft: brandName.toUpperCase(),
      followRight: price ? `ONLY ${price}` : handle,
    },
  };

  const customNotes = String(selection.customInstructions || "").trim();
  const antiRefs = String(selection.antiReferences || "").trim();
  const format = String(selection.format || "custom");
  const absorbedFrom = Array.isArray(selection.absorbedFrom) ? selection.absorbedFrom.filter(Boolean) : [];
  const typoSummary = customTypo
    ? (() => {
        const parts = [[resolvedTypography.display, "display"]];
        if (fontFamilyName(resolvedTypography.editorial) !== fontFamilyName(resolvedTypography.display)) {
          parts.push([resolvedTypography.editorial, "accent"]);
        }
        if (fontFamilyName(resolvedTypography.sans) !== fontFamilyName(resolvedTypography.display)) {
          parts.push([resolvedTypography.sans, "text"]);
        }
        if (fontFamilyName(resolvedTypography.mono) !== fontFamilyName(resolvedTypography.sans)) {
          parts.push([resolvedTypography.mono, "mono"]);
        }
        return parts.map(([stack, role]) => `${fontFamilyName(stack)} (${role})`).join(" + ");
      })()
    : typo.label;

  const brandMarkdown = [
    `# ${brandName}: Brand and Art Direction`,
    "",
    absorbedFrom.length
      ? `> Absorbed from existing repository (${absorbedFrom.slice(0, 6).join(", ")}) with no rebranding.`
      : `> Locked via PERPLEX Studio Interactive Art-Direction Picker`,
    "",
    "## Core Offer & Identity",
    `- **Brand Name:** ${brandName}`,
    `- **Handle:** ${handle || "none yet"}`,
    `- **Product / Offer:** ${product || "not set"}${price ? ` (${price})` : ""}`,
    `- **Chosen Direction:** ${selection.directionName || selection.directionId || "Custom"}`,
    ...(selection.idea ? [`- **Idea:** ${String(selection.idea).trim()}`] : []),
    ...(selection.music ? [`- **Music:** ${String(selection.music).trim()}`] : []),
    `- **Creative Energy Dial:** ${energyKey ? `\`${energyKey}\`, ${energyInfo.label}` : "not set"}`,
    `- **Tempo:** ${bpm ? `${bpm} BPM` : "not set"}`,
    `- **Motion:** ${motionLine || "not set"}`,
    `- **Target Format:** \`${format}\``,
    ...(dmKeyword ? [`- **DM Trigger Keyword:** \`${dmKeyword}\``] : []),
    "",
    "## Visual Tokens",
    `- **Canvas / Paper:** \`${paper}\``,
    `- **Primary Ink / Dark:** \`${ink}\``,
    `- **Accent Color:** \`${accent}\``,
    `- **Typography:** ${typoSummary}`,
    ...(tokens.logo
      ? [`- **Detected Logos:** ${Object.entries(tokens.logo).map(([k, v]) => `${k}=\`${v}\``).join(", ")}`]
      : []),
    `- **Photo Color Grade:** ${PHOTO_GRADE_PRESETS[gradeKey].label} (\`${photoFilter}\`)`,
    "",
    "## Visual Shoot Anchor (Role 4)",
    tokens.visualAnchor.stylePrefix,
    "",
    "## Specific Art-Direction Instructions (User Notes)",
    customNotes || "_None specified._",
    "",
    "## Anti-References (Banned Forever)",
    antiRefs || "_No generic Canva templates, no mismatched stock photos, no em-dashes or AI cliches._",
    "",
  ].join("\n");

  const selectionRecord = {
    lockedAt: new Date().toISOString(),
    ...selection,
    ...(dmKeyword ? { dmKeyword } : {}),
    contrastPaperInk: computeContrastRatio(paper, ink),
    contrastAccentWhite: computeContrastRatio(accent, "#FFFFFF"),
  };

  return { tokens, brandMarkdown, selectionRecord };
}

function escapeHtmlText(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Fonts the page may load from the skill's bundled film fonts (served at /fonts/<file>). Missing files fall back to system fonts. */
export const PICKER_FONTS = [
  ["Inter", 400, "normal", "Inter-400.woff2"],
  ["Inter", 500, "normal", "Inter-500.woff2"],
  ["Inter", 600, "normal", "Inter-600.woff2"],
  ["Inter Tight", 600, "normal", "InterTight-600.woff2"],
  ["Inter Tight", 700, "normal", "InterTight-700.woff2"],
  ["Instrument Serif", 400, "normal", "InstrumentSerif-400.woff2"],
  ["Instrument Serif", 400, "italic", "InstrumentSerif-400i.woff2"],
  ["IBM Plex Mono", 400, "normal", "IBMPlexMono-400.woff2"],
];
const FONTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "templates", "film", "public", "fonts");

/**
 * The picker page. Each card shows the agent's own preview of the real deliverable in a sandboxed iframe
 * (no allow-same-origin, so it can never read the lock token), with the direction's name, why it fits,
 * palette and music. A direction without a preview (absorb-brand's detected brand) gets a swatch card.
 * The user can adjust the selected direction's colours and type before locking.
 */
export function renderPickerHtml(proposals, { nonce = "", lockToken = "" } = {}) {
  const normalized = normalizeProposals(proposals);
  const safeDataJson = JSON.stringify(normalized)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
  const brandName = String(normalized.brandName || "").trim();
  const count = normalized.directions.length;
  const hasSound = normalized.directions.some((d) => d.sound);
  const lede =
    String(normalized.pickerNote || "").trim() ||
    `Each one is a first look at your piece in that style.${hasSound ? " Press play to hear its music." : ""} Pick one, adjust it if you like, then lock it.`;
  const typeOptions = Object.fromEntries(
    Object.entries(TYPOGRAPHY_PRESETS).map(([k, v]) => [k, { label: v.label, display: v.display, sans: v.sans }])
  );
  const fontFaces = PICKER_FONTS.map(
    ([family, weight, style, file]) =>
      `@font-face { font-family: "${family}"; font-weight: ${weight}; font-style: ${style}; font-display: swap; src: url("/fonts/${file}") format("woff2"); }`
  ).join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtmlText(brandName ? `Pick a look for ${brandName}` : "Pick a look")}</title>
<style>
${fontFaces}
:root {
  --bg: #09090b;
  --bg-2: #0f0f12;
  --bg-3: #16161a;
  --ink: #f5f4f0;
  --ink-2: #c9c8c2;
  --muted: #8f8f98;
  --line: rgba(245, 244, 240, 0.1);
  --line-hi: rgba(245, 244, 240, 0.24);
  --accent: #d4ff3a;
  --accent-fg: #09090b;
  --warn: #ff8a7a;
  --font-display: "Inter Tight", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --font-serif: "Instrument Serif", Georgia, serif;
  --font-sans: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --font-mono: "IBM Plex Mono", ui-monospace, Consolas, monospace;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --pad: clamp(20px, 4vw, 48px);
  --max: 1440px;
}
*, *::before, *::after { box-sizing: border-box; }
html, body { margin: 0; background: var(--bg); color: var(--ink); }
body {
  font-family: var(--font-sans);
  font-size: 16px;
  line-height: 1.55;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
  padding-bottom: 132px;
}
button, input, select { font: inherit; color: inherit; }
button { cursor: pointer; }
h1, h2, p { margin: 0; }
::selection { background: var(--accent); color: var(--accent-fg); }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
.wrap { width: 100%; max-width: var(--max); margin: 0 auto; padding-left: var(--pad); padding-right: var(--pad); }

.topbar {
  position: sticky; top: 0; z-index: 20;
  background: rgba(9, 9, 11, 0.72);
  backdrop-filter: blur(14px) saturate(140%);
  -webkit-backdrop-filter: blur(14px) saturate(140%);
  border-bottom: 1px solid var(--line);
}
.topbar .wrap { display: flex; align-items: center; gap: 16px; height: 64px; }
.wordmark { font-family: var(--font-display); font-weight: 700; font-size: 15px; letter-spacing: 0.02em; }
.wordmark span { color: var(--muted); font-weight: 600; }
.topbar .step { margin-left: auto; font-size: 14px; color: var(--muted); }

header.intro { padding-top: clamp(36px, 6vh, 72px); padding-bottom: clamp(28px, 4vh, 48px); }
.kicker { display: flex; align-items: center; gap: 10px; font-size: 14px; color: var(--ink-2); margin-bottom: 20px; }
.dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 0 4px rgba(212, 255, 58, 0.22); }
h1 { font-family: var(--font-display); font-weight: 600; font-size: clamp(36px, 4.4vw, 64px); line-height: 1.0; letter-spacing: -0.032em; }
h1 em { font-family: var(--font-serif); font-style: italic; font-weight: 400; letter-spacing: -0.01em; color: var(--accent); font-size: 1.1em; }
.lede { margin-top: 18px; max-width: 34em; font-size: 17px; line-height: 1.6; color: var(--ink-2); }

.grid { display: flex; flex-wrap: wrap; gap: 56px 32px; }
.card {
  /* as wide as the row allows, but short enough that the frame and its text fit on one screen */
  --w: clamp(240px, min(calc((min(100vw, var(--max)) - 2 * var(--pad) - (var(--n) - 1) * 32px) / var(--n)), calc((100vh - 330px) * var(--ratio))), var(--cap));
  width: var(--w);
  cursor: pointer;
  outline: none;
}
.frame {
  position: relative; width: 100%; overflow: hidden;
  border-radius: 6px;
  background: var(--bg-3);
  border: 1px solid var(--line);
  transition: border-color 200ms var(--ease), box-shadow 200ms var(--ease);
}
.frame iframe { position: absolute; top: 0; left: 0; border: 0; transform-origin: 0 0; pointer-events: none; background: transparent; }
.card:hover .frame { border-color: var(--line-hi); }
.card[aria-checked="true"] .frame { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent); }
.card:focus-visible .frame { box-shadow: 0 0 0 3px var(--ink), 0 0 0 6px rgba(245, 244, 240, 0.2); }
.badge {
  position: absolute; top: 12px; left: 12px; z-index: 1;
  padding: 4px 10px; border-radius: 999px;
  background: rgba(9, 9, 11, 0.78); color: var(--ink);
  font-size: 12px; font-weight: 600; border: 1px solid var(--line-hi);
}
.badge.chosen-badge { display: none; left: auto; right: 12px; background: var(--accent); color: var(--accent-fg); border-color: var(--accent); }
.card[aria-checked="true"] .chosen-badge { display: block; }

.mock { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: space-between; padding: 9% 9% 10%; }
.mock-mark { font-size: clamp(13px, 1.1vw, 15px); font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.72; }
.mock-head { font-size: clamp(26px, 2.6vw, 40px); line-height: 1.02; letter-spacing: -0.02em; font-weight: 700; overflow-wrap: anywhere; }
.mock-bar { display: flex; gap: 8px; align-items: center; }
.mock-bar i { display: block; height: 10px; border-radius: 999px; }

.meta { padding-top: 18px; }
.meta-top { display: flex; align-items: flex-start; gap: 14px; }
.meta-text { flex: 1; min-width: 0; }
.num { font-family: var(--font-mono); font-size: 12px; color: var(--muted); margin-bottom: 6px; }
.name { font-family: var(--font-display); font-size: 21px; font-weight: 600; letter-spacing: -0.015em; line-height: 1.15; }
.why { margin-top: 6px; color: var(--ink-2); font-size: 15px; line-height: 1.5; }
.facts { margin-top: 14px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; font-size: 13px; color: var(--muted); }
.swatches { display: flex; gap: 6px; }
.swatches span { width: 22px; height: 22px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(245, 244, 240, 0.24); }
.adjusted { color: var(--accent); }
.play {
  flex: none; width: 44px; height: 44px; border-radius: 50%;
  border: 1px solid var(--line-hi); background: transparent;
  display: grid; place-items: center;
  transition: background 200ms var(--ease), border-color 200ms var(--ease), color 200ms var(--ease);
}
.play:hover { border-color: var(--ink); }
.play[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: var(--accent-fg); }

.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 48px; padding: 0 22px; border-radius: 999px;
  border: 1px solid var(--line-hi); background: transparent;
  font-weight: 600; font-size: 15px; white-space: nowrap;
  transition: background 200ms var(--ease), color 200ms var(--ease), border-color 200ms var(--ease), transform 200ms var(--ease);
}
.btn:hover { border-color: var(--ink); }
.btn:active { transform: scale(0.98); }
.btn[aria-expanded="true"] { background: rgba(245, 244, 240, 0.08); border-color: var(--ink); }
.lock { background: var(--accent); color: var(--accent-fg); border-color: var(--accent); padding: 0 30px; }
.lock:hover { background: var(--ink); border-color: var(--ink); color: var(--bg); }
.lock:disabled { opacity: 0.6; cursor: progress; }

.bar {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 30;
  background: rgba(9, 9, 11, 0.9);
  backdrop-filter: blur(14px) saturate(140%);
  -webkit-backdrop-filter: blur(14px) saturate(140%);
  border-top: 1px solid var(--line);
}
.bar-row { display: flex; align-items: center; gap: 12px; padding-top: 16px; padding-bottom: 16px; }
.chosen { font-size: 14px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 28ch; }
.chosen b { color: var(--ink); font-weight: 600; }
.field {
  height: 48px; padding: 0 16px; min-width: 0;
  background: var(--bg-2); border: 1px solid var(--line-hi); border-radius: 12px;
  font-size: 15px;
}
.field::placeholder { color: var(--muted); }
.field:focus { outline: none; border-color: var(--ink); }
.field[aria-invalid="true"] { border-color: var(--warn); }
#in-brand { flex: 0 1 220px; }
#in-notes { flex: 1; }
.done { flex: 1; font-size: 15px; color: var(--ink-2); }
.done b { color: var(--accent); font-weight: 600; }
.err { color: var(--warn); font-size: 14px; }

.adjust { border-bottom: 1px solid var(--line); }
.adjust[hidden] { display: none; }
.adjust-inner { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 20px 28px; padding-top: 20px; padding-bottom: 20px; }
.adjust label, .adjust .label { display: block; font-size: 12px; color: var(--muted); margin-bottom: 8px; }
.color { display: flex; align-items: center; gap: 8px; }
.color input[type="color"] { width: 44px; height: 44px; padding: 0; border: 1px solid var(--line-hi); border-radius: 10px; background: none; cursor: pointer; }
.color input[type="color"]::-webkit-color-swatch-wrapper { padding: 3px; }
.color input[type="color"]::-webkit-color-swatch { border: 0; border-radius: 7px; }
.color input[type="text"] { width: 96px; height: 44px; font-family: var(--font-mono); font-size: 14px; text-transform: uppercase; }
.adjust select { height: 44px; padding: 0 12px; background: var(--bg-2); border: 1px solid var(--line-hi); border-radius: 12px; font-size: 14px; min-width: 260px; }
.contrast { font-size: 13px; color: var(--ink-2); line-height: 1.5; min-width: 200px; }
.contrast .low { color: var(--warn); }
.adjust .hint { flex: 1 1 100%; font-size: 13px; color: var(--muted); }
.linkish { border: 0; background: none; padding: 0; font-size: 13px; color: var(--ink-2); text-decoration: underline; text-underline-offset: 4px; text-decoration-color: var(--accent); }

@media (max-width: 760px) {
  .card { width: 100%; max-width: 420px; }
  .topbar .step { display: none; }
  .bar-row { flex-wrap: wrap; gap: 10px; padding-top: 12px; padding-bottom: 12px; }
  .chosen { flex: 1 1 100%; max-width: none; }
  .field, #in-brand, #in-notes { flex: 1 1 100%; }
  .btn { flex: 1 1 auto; }
  body { padding-bottom: 240px; }
}
@media (prefers-reduced-motion: reduce) {
  * { transition: none !important; }
}
</style>
</head>
<body>
<div class="topbar"><div class="wrap">
  <span class="wordmark">PERPLEX <span>Studio</span></span>
  <span class="step">Art direction</span>
</div></div>
<header class="wrap intro">
  <p class="kicker"><span class="dot" aria-hidden="true"></span>${escapeHtmlText(
    `${count} ${count === 1 ? "direction" : "directions"}${brandName ? ` for ${brandName}` : ""}`
  )}</p>
  <h1>Pick a <em>look</em>${brandName ? ` for ${escapeHtmlText(brandName)}` : ""}</h1>
  <p class="lede">${escapeHtmlText(lede)}</p>
</header>
<main class="wrap">
  <div class="grid" id="grid" role="radiogroup" aria-label="Directions"></div>
</main>
<div class="bar">
  <div class="adjust" id="adjust" hidden>
    <div class="wrap adjust-inner">
      <div><span class="label" id="lbl-paper">Background</span><div class="color"><input type="color" id="c-paper" aria-labelledby="lbl-paper" /><input class="field" type="text" id="t-paper" maxlength="7" aria-label="Background hex" spellcheck="false" /></div></div>
      <div><span class="label" id="lbl-ink">Text</span><div class="color"><input type="color" id="c-ink" aria-labelledby="lbl-ink" /><input class="field" type="text" id="t-ink" maxlength="7" aria-label="Text hex" spellcheck="false" /></div></div>
      <div><span class="label" id="lbl-accent">Accent</span><div class="color"><input type="color" id="c-accent" aria-labelledby="lbl-accent" /><input class="field" type="text" id="t-accent" maxlength="7" aria-label="Accent hex" spellcheck="false" /></div></div>
      <div><label for="in-type">Type</label><select id="in-type"></select></div>
      <p class="contrast" id="contrast" aria-live="polite"></p>
      <p class="hint">Previews show the original. Your changes are saved when you lock. <button class="linkish" id="reset" type="button">Reset this direction</button></p>
    </div>
  </div>
  <div class="wrap bar-row" id="bar-row">
    <span class="chosen" id="chosen"></span>
    ${brandName ? "" : `<input class="field" id="in-brand" type="text" placeholder="Brand name" aria-label="Brand name" autocomplete="off" maxlength="80" />`}
    <input class="field" id="in-notes" type="text" placeholder="Anything to change? (optional)" aria-label="Anything to change?" autocomplete="off" maxlength="600" />
    <button class="btn" id="adjust-btn" type="button" aria-expanded="false" aria-controls="adjust">Adjust colours and type</button>
    <button class="btn lock" id="lock-btn" type="button">Lock this look</button>
  </div>
</div>
<script${nonce ? ` nonce="${nonce}"` : ""}>
const PROPOSALS = ${safeDataJson};
const LOCK_TOKEN = ${JSON.stringify(String(lockToken))};
const ASPECTS = ${JSON.stringify(PREVIEW_ASPECTS)};
const TYPE_OPTIONS = ${JSON.stringify(typeOptions).replace(/</g, "\\u003c")};
const directions = PROPOSALS.directions || [];
const tweaks = directions.map(() => ({}));
let selected = Math.max(0, directions.findIndex((d) => d.recommended));
let playing = -1;
const audio = new Audio();
audio.loop = true;
audio.preload = "none";

const SVG_NS = "http://www.w3.org/2000/svg";
function icon(kind) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", "14");
  svg.setAttribute("height", "14");
  svg.setAttribute("viewBox", "0 0 14 14");
  svg.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(SVG_NS, "path");
  p.setAttribute("fill", "currentColor");
  p.setAttribute("d", kind === "pause" ? "M3 2h3v10H3zM8 2h3v10H8z" : "M4 2.2v9.6L11.6 7z");
  svg.appendChild(p);
  return svg;
}
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function firstFont(stack) {
  return String(stack || "").split(",")[0].replace(/["']/g, "").trim();
}
function lum(hex) {
  const c = String(hex || "#000000").replace("#", "");
  const v = [0, 2, 4].map((i) => {
    const s = parseInt(c.slice(i, i + 2), 16) / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
function contrast(a, b) {
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function paletteOf(i) {
  return { ...(directions[i].palette || {}), ...(tweaks[i].palette || {}) };
}
function typeOf(i) {
  const t = tweaks[i].type;
  const d = directions[i];
  if (t && TYPE_OPTIONS[t]) return { key: t, display: TYPE_OPTIONS[t].display, sans: TYPE_OPTIONS[t].sans };
  if (d.customTypography) return { key: "own", display: d.customTypography.display || d.customTypography.sans, sans: d.customTypography.sans || d.customTypography.display };
  const k = TYPE_OPTIONS[d.typographyPreset] ? d.typographyPreset : Object.keys(TYPE_OPTIONS)[0];
  return { key: k, display: TYPE_OPTIONS[k].display, sans: TYPE_OPTIONS[k].sans };
}
function typeName(i) {
  const t = typeOf(i);
  const a = firstFont(t.display);
  const b = firstFont(t.sans);
  return a && b && a !== b ? a + " and " + b : a || b;
}
function isTweaked(i) {
  return Boolean(tweaks[i].palette || tweaks[i].type);
}

const grid = document.getElementById("grid");
const capByAspect = { "9:16": 420, "4:5": 460, "1:1": 500, "16:9": 760 };
const cards = [];
const frames = [];
const parts = [];

directions.forEach((d, i) => {
  const aspect = ASPECTS[d.previewAspect] ? d.previewAspect : "9:16";
  const [W, H] = ASPECTS[aspect];
  const card = el("div", "card");
  card.setAttribute("role", "radio");
  card.setAttribute("tabindex", "-1");
  card.setAttribute("aria-label", d.name);
  card.style.setProperty("--n", String(Math.min(directions.length, aspect === "16:9" ? 2 : 4)));
  card.style.setProperty("--cap", capByAspect[aspect] + "px");
  card.style.setProperty("--ratio", String(W / H));

  const frame = el("div", "frame");
  frame.style.aspectRatio = W + " / " + H;
  if (d.recommended) frame.appendChild(el("span", "badge", "Our pick"));
  frame.appendChild(el("span", "badge chosen-badge", "Chosen"));
  let mock = null;
  if (d.preview) {
    const f = document.createElement("iframe");
    f.setAttribute("sandbox", "allow-scripts");
    f.setAttribute("src", "/preview/" + i);
    f.setAttribute("title", d.name + " preview");
    f.setAttribute("tabindex", "-1");
    f.setAttribute("referrerpolicy", "no-referrer");
    f.setAttribute("scrolling", "no");
    f.width = W;
    f.height = H;
    frame.appendChild(f);
    frames.push({ frame, f, W });
  } else {
    mock = el("div", "mock");
    mock.setAttribute("aria-hidden", "true");
    mock.appendChild(el("div", "mock-mark", PROPOSALS.brandName || d.name));
    mock.appendChild(el("div", "mock-head", d.idea || d.name));
    const bar = el("div", "mock-bar");
    bar.appendChild(el("i"));
    bar.appendChild(el("i"));
    mock.appendChild(bar);
    frame.appendChild(mock);
  }
  card.appendChild(frame);

  const meta = el("div", "meta");
  const top = el("div", "meta-top");
  const text = el("div", "meta-text");
  text.appendChild(el("p", "num", String(i + 1).padStart(2, "0")));
  text.appendChild(el("h2", "name", d.name));
  const why = d.idea || d.rationale;
  if (why) text.appendChild(el("p", "why", why));
  top.appendChild(text);
  if (d.sound) {
    const play = el("button", "play");
    play.type = "button";
    play.setAttribute("aria-pressed", "false");
    play.setAttribute("aria-label", "Play the music for " + d.name);
    play.title = d.music || "Play the music";
    play.appendChild(icon("play"));
    play.addEventListener("click", (e) => {
      e.stopPropagation();
      togglePlay(i);
    });
    top.appendChild(play);
  }
  meta.appendChild(top);
  const facts = el("div", "facts");
  const sw = el("div", "swatches");
  facts.appendChild(sw);
  const type = el("span");
  facts.appendChild(type);
  if (d.music) facts.appendChild(el("span", null, d.music));
  const adjusted = el("span", "adjusted", "Adjusted");
  facts.appendChild(adjusted);
  meta.appendChild(facts);
  card.appendChild(meta);

  card.addEventListener("click", () => select(i));
  card.addEventListener("keydown", (e) => {
    if (e.target !== card) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(i); }
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); select((i + 1) % directions.length, true); }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); select((i - 1 + directions.length) % directions.length, true); }
  });
  grid.appendChild(card);
  cards.push(card);
  parts.push({ sw, type, adjusted, mock });
  paint(i);
});

function paint(i) {
  const { sw, type, adjusted, mock } = parts[i];
  const pal = paletteOf(i);
  sw.replaceChildren();
  for (const k of ["paper", "ink", "accent"]) {
    if (!pal[k]) continue;
    const s = el("span");
    s.style.background = pal[k];
    s.title = k + " " + pal[k];
    sw.appendChild(s);
  }
  sw.setAttribute("aria-label", "Palette " + ["paper", "ink", "accent"].map((k) => pal[k]).filter(Boolean).join(", "));
  type.textContent = typeName(i);
  adjusted.hidden = !isTweaked(i);
  if (mock) {
    const t = typeOf(i);
    mock.style.background = pal.paper;
    mock.style.color = pal.ink;
    mock.style.fontFamily = t.sans;
    mock.querySelector(".mock-head").style.fontFamily = t.display;
    const bars = mock.querySelectorAll(".mock-bar i");
    bars[0].style.cssText = "width:42%;background:" + pal.accent;
    bars[1].style.cssText = "width:18%;opacity:.35;background:" + pal.ink;
  }
}

function fit() {
  for (const { frame, f, W } of frames) f.style.transform = "scale(" + frame.clientWidth / W + ")";
}
if ("ResizeObserver" in window) {
  const ro = new ResizeObserver(fit);
  frames.forEach(({ frame }) => ro.observe(frame));
}
window.addEventListener("resize", fit);

const adjust = document.getElementById("adjust");
const adjustBtn = document.getElementById("adjust-btn");
const typeSelect = document.getElementById("in-type");
const contrastOut = document.getElementById("contrast");

function syncAdjust() {
  const d = directions[selected];
  const pal = paletteOf(selected);
  for (const k of ["paper", "ink", "accent"]) {
    document.getElementById("c-" + k).value = pal[k].toLowerCase();
    const t = document.getElementById("t-" + k);
    t.value = pal[k];
    t.removeAttribute("aria-invalid");
  }
  typeSelect.replaceChildren();
  if (d.customTypography) {
    const o = el("option", null, "Its own type (" + firstFont(d.customTypography.display || d.customTypography.sans) + ")");
    o.value = "own";
    typeSelect.appendChild(o);
  }
  for (const [k, v] of Object.entries(TYPE_OPTIONS)) {
    const o = el("option", null, v.label);
    o.value = k;
    typeSelect.appendChild(o);
  }
  typeSelect.value = typeOf(selected).key;
  const inkOnPaper = contrast(pal.ink, pal.paper);
  const accentOnPaper = contrast(pal.accent, pal.paper);
  contrastOut.replaceChildren();
  const line = (label, r, min) => {
    const s = el("span", r < min ? "low" : null, label + " " + r.toFixed(1) + ":1" + (r < min ? " (low)" : ""));
    contrastOut.appendChild(s);
    contrastOut.appendChild(document.createElement("br"));
  };
  line("Text on background", inkOnPaper, 4.5);
  line("Accent on background", accentOnPaper, 3);
}

function setColor(k, hex) {
  const v = String(hex || "").trim().toUpperCase();
  if (!/^#[0-9A-F]{6}$/.test(v)) return false;
  const base = (directions[selected].palette || {})[k];
  const next = { ...(tweaks[selected].palette || {}) };
  if (v === base) delete next[k];
  else next[k] = v;
  tweaks[selected].palette = Object.keys(next).length ? next : undefined;
  paint(selected);
  syncAdjust();
  return true;
}
for (const k of ["paper", "ink", "accent"]) {
  document.getElementById("c-" + k).addEventListener("input", (e) => setColor(k, e.target.value));
  const t = document.getElementById("t-" + k);
  t.addEventListener("change", () => {
    const v = t.value.trim().startsWith("#") ? t.value.trim() : "#" + t.value.trim();
    if (!setColor(k, v)) t.setAttribute("aria-invalid", "true");
  });
}
typeSelect.addEventListener("change", () => {
  const d = directions[selected];
  const own = d.customTypography ? "own" : (TYPE_OPTIONS[d.typographyPreset] ? d.typographyPreset : Object.keys(TYPE_OPTIONS)[0]);
  tweaks[selected].type = typeSelect.value === own ? undefined : typeSelect.value;
  paint(selected);
});
document.getElementById("reset").addEventListener("click", () => {
  tweaks[selected] = {};
  paint(selected);
  syncAdjust();
});
adjustBtn.addEventListener("click", () => {
  adjust.hidden = !adjust.hidden;
  adjustBtn.setAttribute("aria-expanded", String(!adjust.hidden));
  if (!adjust.hidden) syncAdjust();
});

function select(i, focus) {
  selected = i;
  cards.forEach((c, j) => {
    c.setAttribute("aria-checked", String(j === i));
    c.setAttribute("tabindex", j === i ? "0" : "-1");
  });
  const chosen = document.getElementById("chosen");
  chosen.replaceChildren(document.createTextNode("Chosen: "), el("b", null, directions[i].name));
  if (!adjust.hidden) syncAdjust();
  if (focus) cards[i].focus();
}

function setPlaying(i) {
  playing = i;
  cards.forEach((c, j) => {
    const b = c.querySelector(".play");
    if (!b) return;
    const on = j === i;
    b.setAttribute("aria-pressed", String(on));
    b.replaceChildren(icon(on ? "pause" : "play"));
    b.setAttribute("aria-label", (on ? "Pause" : "Play") + " the music for " + directions[j].name);
  });
}
function togglePlay(i) {
  if (playing === i) {
    audio.pause();
    setPlaying(-1);
    return;
  }
  audio.pause();
  audio.src = "/sound/" + i;
  audio.currentTime = 0;
  setPlaying(i);
  audio.play().catch(() => setPlaying(-1));
}
audio.addEventListener("error", () => setPlaying(-1));

select(selected);
fit();

const brandInput = document.getElementById("in-brand");
if (brandInput) brandInput.addEventListener("input", () => brandInput.removeAttribute("aria-invalid"));

document.getElementById("lock-btn").addEventListener("click", async () => {
  const btn = document.getElementById("lock-btn");
  const d = directions[selected];
  const brandName = String(PROPOSALS.brandName || (brandInput && brandInput.value) || "").trim();
  if (!brandName) {
    brandInput.setAttribute("aria-invalid", "true");
    brandInput.focus();
    return;
  }
  const t = typeOf(selected);
  const payload = {
    directionId: d.id,
    directionName: d.name,
    idea: d.idea || "",
    music: d.music || "",
    brandName,
    handle: PROPOSALS.handle || "",
    product: PROPOSALS.product || "",
    price: PROPOSALS.price || "",
    dmKeyword: PROPOSALS.dmKeyword || "",
    palette: paletteOf(selected),
    typographyPreset: t.key === "own" ? (d.typographyPreset || "") : t.key,
    customTypography: t.key === "own" && d.customTypography ? { ...d.customTypography } : null,
    logo: d.logo ? { ...d.logo } : null,
    absorbedFrom: Array.isArray(d.absorbedFrom) ? [...d.absorbedFrom] : [],
    photoGrade: d.photoGrade || "",
    energyDial: d.energyDial || "",
    bpm: d.bpm || null,
    motion: d.motion || "",
    photoStyle: d.photoStyle || "",
    format: d.format || PROPOSALS.format || "custom",
    visualAnchorPrefix: d.visualAnchorPrefix || "",
    adjusted: isTweaked(selected),
    customInstructions: document.getElementById("in-notes").value.trim(),
    antiReferences: "",
  };
  btn.disabled = true;
  btn.textContent = "Saving";
  try {
    const res = await fetch("/api/lock", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Studio-Token": LOCK_TOKEN },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Save failed");
    audio.pause();
    setPlaying(-1);
    adjust.hidden = true;
    const row = document.getElementById("bar-row");
    const done = el("p", "done");
    done.appendChild(el("b", null, "Locked. "));
    done.appendChild(document.createTextNode(d.name + " is saved. You can close this tab."));
    row.replaceChildren(done);
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "Lock this look";
    const row = document.getElementById("bar-row");
    let msg = row.querySelector(".err");
    if (!msg) { msg = el("span", "err"); row.insertBefore(msg, btn); }
    msg.textContent = "Could not save: " + err.message;
  }
});
</script>
</body>
</html>`;
}

/**
 * Previews are untrusted agent output. They get their own CSP (no network at all, inline style and script only)
 * and the CSP sandbox, so even opened directly they run in an opaque origin and cannot reach /api/lock.
 */
export const PREVIEW_CSP = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  "img-src data: blob:",
  "font-src data:",
  "script-src 'unsafe-inline'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'self'",
  "sandbox allow-scripts",
].join("; ");

function sendNotFound(res) {
  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("Not found");
}

const FONT_FILES = new Set(PICKER_FONTS.map((f) => f[3]));

/** Serve one of the bundled picker fonts. Unknown names and missing files are 404 (the page falls back to system fonts). */
function serveFont(req, res, name) {
  if (!FONT_FILES.has(name)) {
    sendNotFound(res);
    return;
  }
  let body;
  try {
    body = fs.readFileSync(path.join(FONTS_DIR, name));
  } catch {
    sendNotFound(res);
    return;
  }
  res.writeHead(200, {
    "Content-Type": "font/woff2",
    "Content-Length": body.length,
    "Cache-Control": "max-age=3600",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(req.method === "HEAD" ? undefined : body);
}

function servePreview(req, res, file) {
  let body;
  try {
    body = fs.readFileSync(file);
  } catch {
    sendNotFound(res);
    return;
  }
  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Length": body.length,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": PREVIEW_CSP,
  });
  res.end(req.method === "HEAD" ? undefined : body);
}

/** Serve a wav with byte-range support so <audio> can seek and loop. */
function serveSound(req, res, file) {
  let size;
  try {
    size = fs.statSync(file).size;
  } catch {
    sendNotFound(res);
    return;
  }
  const base = {
    "Content-Type": "audio/wav",
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
  let start = 0;
  let end = size - 1;
  const range = String(req.headers.range || "").trim();
  const partial = Boolean(range);
  if (partial) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    let ok = Boolean(m && (m[1] || m[2]));
    if (ok && m[1]) {
      start = Number(m[1]);
      end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    } else if (ok) {
      start = Math.max(0, size - Number(m[2]));
    }
    if (!ok || start > end || start >= size) {
      res.writeHead(416, { ...base, "Content-Range": `bytes */${size}` });
      res.end();
      return;
    }
  }
  res.writeHead(partial ? 206 : 200, {
    ...base,
    "Content-Length": end - start + 1,
    ...(partial ? { "Content-Range": `bytes ${start}-${end}/${size}` } : {}),
  });
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  fs.createReadStream(file, { start, end }).on("error", () => res.destroy()).pipe(res);
}

function safeTokenEqual(a, b) {
  const ab = Buffer.from(String(a || ""));
  const bb = Buffer.from(String(b || ""));
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/**
 * Local-only picker server. Hardening:
 *  - binds to 127.0.0.1 only
 *  - rejects requests whose Host header is not 127.0.0.1/localhost:<port> (DNS-rebinding guard)
 *  - /api/lock requires application/json (forces a CORS preflight that we never answer),
 *    a matching Origin when one is sent, and a per-session token embedded in the served page
 *  - strict CSP with a per-response script nonce, so injected markup cannot run script
 */
export function startPickerServer({ outDir, proposals, proposalsDir = null, port = 4173, onLocked }) {
  // Previews and sounds resolve against the proposals file's folder; without one they are dropped.
  const { proposals: normalized, media, warnings: mediaWarnings } = resolveDirectionMedia(proposals, proposalsDir);
  if (!normalized.directions.length) {
    return Promise.reject(new Error(NO_PROPOSALS_MESSAGE));
  }
  const lockToken = crypto.randomBytes(24).toString("hex");
  let boundPort = port;

  const allowedHost = (host) => {
    const h = String(host || "").toLowerCase();
    return h === `127.0.0.1:${boundPort}` || h === `localhost:${boundPort}`;
  };
  const sendJson = (res, status, body) => {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(JSON.stringify(body));
  };

  const server = http.createServer((req, res) => {
    const urlPath = (req.url || "/").split("?")[0];

    if (!allowedHost(req.headers.host)) {
      sendJson(res, 403, { error: "Forbidden host" });
      return;
    }

    if (req.method === "GET" && urlPath === "/") {
      const nonce = crypto.randomBytes(16).toString("base64");
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "X-Frame-Options": "DENY",
        "Content-Security-Policy": [
          "default-src 'none'",
          `script-src 'nonce-${nonce}'`,
          "style-src 'unsafe-inline'",
          "font-src 'self'",
          "img-src data:",
          "connect-src 'self'",
          "frame-src 'self'",
          "media-src 'self'",
          "base-uri 'none'",
          "form-action 'none'",
          "frame-ancestors 'none'",
        ].join("; "),
      });
      res.end(renderPickerHtml(normalized, { nonce, lockToken }));
      return;
    }

    const fontMatch = /^\/fonts\/([A-Za-z0-9-]+\.woff2)$/.exec(urlPath);
    if ((req.method === "GET" || req.method === "HEAD") && fontMatch) {
      serveFont(req, res, fontMatch[1]);
      return;
    }

    const mediaMatch = /^\/(preview|sound)\/(\d{1,3})$/.exec(urlPath);
    if ((req.method === "GET" || req.method === "HEAD") && mediaMatch) {
      const [, kind, idxStr] = mediaMatch;
      const file = media[Number(idxStr)]?.[kind];
      if (!file) {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end("Not found");
        return;
      }
      if (kind === "preview") servePreview(req, res, file);
      else serveSound(req, res, file);
      return;
    }

    if (req.method === "GET" && urlPath === "/api/proposals") {
      sendJson(res, 200, normalized);
      return;
    }

    if (req.method === "POST" && urlPath === "/api/lock") {
      const origin = req.headers.origin;
      if (origin && origin !== `http://127.0.0.1:${boundPort}` && origin !== `http://localhost:${boundPort}`) {
        sendJson(res, 403, { error: "Cross-origin request rejected" });
        return;
      }
      if (!/^application\/json\b/i.test(String(req.headers["content-type"] || ""))) {
        sendJson(res, 415, { error: "Content-Type must be application/json" });
        return;
      }
      if (!safeTokenEqual(req.headers["x-studio-token"], lockToken)) {
        sendJson(res, 403, { error: "Missing or invalid picker session token" });
        return;
      }

      let body = "";
      let tooLarge = false;
      req.setEncoding("utf8");
      req.on("data", (chunk) => {
        if (tooLarge) return;
        body += chunk;
        if (body.length > 1024 * 1024) {
          tooLarge = true;
          sendJson(res, 413, { error: "Payload too large" });
          req.destroy();
        }
      });
      req.on("end", () => {
        if (tooLarge) return;
        try {
          const selection = JSON.parse(body || "{}");
          if (!String(selection.brandName || "").trim()) {
            sendJson(res, 400, { error: "Brand name is required" });
            return;
          }
          const { tokens, brandMarkdown, selectionRecord } = buildBrandArtifacts(selection);
          const backupDir = writeBrandFiles(outDir, {
            "brand.tokens.json": JSON.stringify(tokens, null, 2) + "\n",
            "BRAND.md": brandMarkdown,
            "art-direction-selection.json": JSON.stringify(selectionRecord, null, 2) + "\n",
          });
          const tokensPath = path.join(outDir, "brand.tokens.json");
          const brandMdPath = path.join(outDir, "BRAND.md");
          const selectionPath = path.join(outDir, "art-direction-selection.json");

          sendJson(res, 200, { ok: true, files: { tokensPath, brandMdPath, selectionPath }, backupDir });

          if (typeof onLocked === "function") {
            onLocked({ tokensPath, brandMdPath, selectionPath, selectionRecord, backupDir });
          }
        } catch (err) {
          sendJson(res, 400, { error: err.message });
        }
      });
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      const addr = server.address();
      boundPort = typeof addr === "object" && addr ? addr.port : port;
      resolve({ server, port: boundPort, url: `http://127.0.0.1:${boundPort}`, lockToken, mediaWarnings, previewCount: media.filter((m) => m.preview).length });
    });
  });
}

/** Read a JSON file, tolerating a UTF-8 BOM (Windows editors / PowerShell 5 `Out-File` add one). */
export function readJsonFile(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(`Invalid JSON in ${filePath}: ${err.message}`);
  }
}

/** True when this process can plausibly open a GUI browser (false on headless Linux / SSH sessions). */
export function canOpenBrowser(platform = process.platform, env = process.env) {
  if (platform === "win32" || platform === "darwin") return true;
  return Boolean(env.DISPLAY || env.WAYLAND_DISPLAY);
}

function openBrowser(url) {
  if (!/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(String(url || ""))) {
    return false;
  }
  if (!canOpenBrowser()) return false;
  const [cmd, cmdArgs] =
    process.platform === "win32"
      ? ["cmd", ["/d", "/c", "start", "", url]]
      : process.platform === "darwin"
        ? ["open", [url]]
        : ["xdg-open", [url]];
  try {
    const child = spawn(cmd, cmdArgs, { detached: true, stdio: "ignore", shell: false });
    // A missing opener (e.g. no xdg-open) emits 'error' asynchronously; without a listener it crashes the picker.
    child.on("error", () => console.log(`(Could not open a browser automatically. Open ${url} yourself.)`));
    child.unref();
    return true;
  } catch {
    return false;
  }
}

export const NO_PROPOSALS_MESSAGE =
  "studio-picker needs --proposals <file.json>: write 3 or 4 directions made for this business first, each with a preview page (see references/brand-file-schema.md).";

export const USAGE = `Usage: node studio-picker.mjs --proposals <file.json> [--out <dir>] [--port 4173] [--no-open]

Shows the directions you wrote for this business, each with its preview, and waits for the user
to click "Lock this look". The lock writes brand.tokens.json, BRAND.md and
art-direction-selection.json to --out, prints a line starting "[locked]" and exits.

Options:
  --proposals <file>  Required. Directions written for this business (see references/brand-file-schema.md).
                      preview and sound paths resolve against this file's folder.
  --out <dir>         Where the brand files go. Default: content-studio/brand
  --port <n>          Port to try first (0 picks a free one). Default: 4173
  --no-open           Do not open a browser (headless or SSH machines).
  -h, --help          Show this help.`;

const VALUE_FLAGS = new Set(["--out", "--proposals", "--port"]);
const BOOL_FLAGS = new Set(["--no-open", "--help", "-h"]);

/** Parse CLI args. Returns { help, error, values, noOpen }. */
export function parseArgs(args) {
  const values = {};
  let noOpen = false;
  let help = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (VALUE_FLAGS.has(arg)) {
      const v = args[i + 1];
      if (v === undefined || v.startsWith("--")) return { error: `${arg} needs a value` };
      values[arg] = v;
      i++;
    } else if (BOOL_FLAGS.has(arg)) {
      if (arg === "--no-open") noOpen = true;
      else help = true;
    } else {
      return { error: `Unknown option: ${arg}` };
    }
  }
  return { help, values, noOpen };
}

export async function runCli(args = process.argv.slice(2)) {
  const parsed = parseArgs(args);
  if (parsed.help) {
    console.log(USAGE);
    return;
  }
  if (parsed.error) {
    console.error(parsed.error);
    console.error(USAGE);
    process.exitCode = 2;
    return;
  }
  const { values, noOpen } = parsed;

  const outDir = values["--out"]
    ? path.resolve(process.cwd(), values["--out"])
    : path.join(process.cwd(), "content-studio", "brand");
  const portArg = Number(values["--port"] ?? 4173);
  if (!Number.isInteger(portArg) || portArg < 0 || portArg > 65535) {
    console.error(`--port must be an integer between 0 and 65535 (got "${values["--port"]}")`);
    process.exitCode = 2;
    return;
  }

  if (!values["--proposals"]) {
    console.error(NO_PROPOSALS_MESSAGE);
    process.exitCode = 2;
    return;
  }
  const proposalsPath = path.resolve(process.cwd(), values["--proposals"]);
  if (!fs.existsSync(proposalsPath)) {
    console.error(`Proposals file not found: ${proposalsPath}`);
    process.exitCode = 2;
    return;
  }
  let proposals;
  try {
    proposals = readJsonFile(proposalsPath);
  } catch (err) {
    console.error(err.message);
    process.exitCode = 2;
    return;
  }
  if (!normalizeProposals(proposals).directions.length) {
    console.error(`No directions in ${proposalsPath}. ${NO_PROPOSALS_MESSAGE}`);
    process.exitCode = 2;
    return;
  }
  const proposalsDir = path.dirname(proposalsPath);

  let running;
  const handleLocked = ({ tokensPath, brandMdPath, selectionPath, backupDir }) => {
    console.log(`\n[locked] Art direction saved:`);
    if (backupDir) console.log(`  (previous brand files backed up to ${backupDir})`);
    console.log(`  - ${tokensPath}`);
    console.log(`  - ${brandMdPath}`);
    console.log(`  - ${selectionPath}`);
    setTimeout(() => {
      running.server.close(() => process.exit(0));
    }, 350);
  };

  try {
    running = await startPickerServer({
      outDir,
      proposals,
      proposalsDir,
      port: portArg,
      onLocked: handleLocked,
    });
  } catch (err) {
    if (err && err.code === "EADDRINUSE") {
      running = await startPickerServer({
        outDir,
        proposals,
        proposalsDir,
        port: 0,
        onLocked: handleLocked,
      });
    } else {
      throw err;
    }
  }

  for (const w of running.mediaWarnings || []) console.log(`(preview skipped) ${w}`);
  console.log(`\nStudio Art-Direction Picker running at: ${running.url}`);
  console.log(`Saving locked selection into: ${outDir}`);
  const count = normalizeProposals(proposals).directions.length;
  console.log(`Showing ${count} directions (${running.previewCount || 0} with previews). Waiting for "Lock this look" in the browser...`);

  if (!noOpen && !openBrowser(running.url)) {
    console.log(`(No display detected: open ${running.url} in a browser on this machine.)`);
  }
}

function resolveRealPath(filePath) {
  try {
    return fs.realpathSync(filePath);
  } catch {
    return path.resolve(filePath);
  }
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  resolveRealPath(process.argv[1]) === resolveRealPath(fileURLToPath(import.meta.url));

if (isDirectRun) {
  await runCli();
}
