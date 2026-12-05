#!/usr/bin/env node
/**
 * PERPLEX Studio — Interactive Visual Art-Direction Picker (Zero Dependencies)
 *
 * Launches a local browser UI so users can SEE tailored visual directions side-by-side,
 * customize palette/typography/photo-grade/format live, review smart contrast & niche
 * recommendations, type custom art-direction notes & anti-references, and click
 * "LOCK ART DIRECTION" to save brand.tokens.json + BRAND.md + art-direction-selection.json.
 *
 * Usage:
 *   node content-studio/scripts/studio-picker.mjs [--out <dir>] [--proposals <file.json>] [--port 4173] [--no-open]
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

/**
 * Proposals come from agent-written JSON or from absorb-brand.mjs scanning a repo, so treat them as
 * untrusted data: keep only valid hex colors, plain font stacks, safe logo paths, and known enum values.
 */
export function normalizeProposals(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const dirs = Array.isArray(src.directions) && src.directions.length ? src.directions : DEFAULT_PROPOSALS.directions;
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
        palette,
        customTypography: customTypography || undefined,
        logo,
        absorbedFrom: Array.isArray(d.absorbedFrom) ? d.absorbedFrom.map(String) : undefined,
        sample: d.sample && typeof d.sample === "object" ? d.sample : {},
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

export const DEFAULT_PROPOSALS = {
  projectTitle: "New Brand / Campaign",
  niche: "general",
  product: "Your Product or Offer",
  price: "",
  dmKeyword: "INFO",
  directions: [
    {
      id: "warm-artisanal-food",
      name: "Warm Artisanal Promo",
      recommended: true,
      nicheFit: "food-commerce",
      stylePack: "commerce-promo",
      energyDial: "tactile",
      rationale:
        "Warm cream, antique gold framing, bold price badge, and full-color appetizing photography built to convert local food & retail buyers fast.",
      format: "3-slide-promo",
      quoteAccent: false,
      showPriceSeal: true,
      typographyPreset: "heritage-editorial",
      photoGrade: "full-color",
      palette: {
        paper: "#FAF3E6",
        ink: "#1E1113",
        accent: "#A81C3B",
        surface: "#FFFFFF",
        muted: "#7A6A6E",
      },
      sample: {
        eyebrow: "SEASONAL SPECIAL",
        headline: "Freshly Made Every Night",
        subline: "Warm, handcrafted quality served fresh to order.",
        priceBadge: "$12",
        ctaLabel: "MENU & ORDER →",
      },
      visualAnchorPrefix:
        "Warm luxury editorial food/product photography shot on 50mm lens, rich full color, soft golden warm ambient lighting, tactile surface detail, zero text, zero watermarks",
    },
    {
      id: "monochrome-streetwear",
      name: "High-Fashion Monochrome",
      recommended: false,
      nicheFit: "fashion-streetwear",
      stylePack: "editorial-lookbook",
      energyDial: "editorial",
      rationale:
        "Stark off-white & obsidian lookbook rhythm, oversized serif/grotesque display titles, surgical single-color accent, and cohesive 35mm B&W photography.",
      format: "5-7-slide-carousel",
      quoteAccent: true,
      showPriceSeal: false,
      typographyPreset: "streetwear-editorial",
      photoGrade: "monochrome-35mm",
      palette: {
        paper: "#F7F7F5",
        ink: "#0A0A0A",
        accent: "#C8102E",
        surface: "#FFFFFF",
        muted: "#767672",
      },
      sample: {
        eyebrow: "COLLECTION 001",
        headline: "Built to Stand Out.",
        subline: "Heavyweight craft. Zero shortcuts.",
        priceBadge: "",
        ctaLabel: "SWIPE →",
      },
      visualAnchorPrefix:
        "High-fashion 35mm black-and-white direct-flash editorial studio photograph, brutalist raw concrete backdrop, crisp specular highlights, fine silver-gelatin film grain, pure B&W, zero text",
    },
    {
      id: "clean-modern-saas",
      name: "Sharp Builder / SaaS",
      recommended: false,
      nicheFit: "saas-tech",
      stylePack: "technical-spec",
      energyDial: "commercial",
      rationale:
        "High-contrast clean typography, crisp cobalt/signal accents, real artifact proof framing, and fast 2-second scroll clarity for tech & creator audiences.",
      format: "5-7-slide-carousel",
      quoteAccent: false,
      showPriceSeal: false,
      typographyPreset: "modern-tech",
      photoGrade: "natural-studio",
      palette: {
        paper: "#F5F7FA",
        ink: "#0E131F",
        accent: "#2563EB",
        surface: "#FFFFFF",
        muted: "#64748B",
      },
      sample: {
        eyebrow: "WORKFLOW BREAKDOWN",
        headline: "Ship 10x Faster in Code.",
        subline: "One repeatable pipeline. Zero manual busywork.",
        priceBadge: "FREE",
        ctaLabel: "SEE HOW →",
      },
      visualAnchorPrefix:
        "Clean minimalist studio product photography on matte architectural slate and soft diffused daylight, ultra-crisp edges, modern industrial design feel, zero text, zero watermarks",
    },
    {
      id: "vibrant-pop-drop",
      name: "Bold Street / Gen Z Pop",
      recommended: false,
      nicheFit: "cpg-streetfood",
      stylePack: "commerce-promo",
      energyDial: "kinetic",
      rationale:
        "Punchy saturated contrast, expressive poster typography, and immediate price/drop energy built for fast TikTok & IG Reels thumb-stops.",
      format: "3-slide-promo",
      quoteAccent: false,
      showPriceSeal: true,
      typographyPreset: "bold-pop",
      photoGrade: "warm-film",
      palette: {
        paper: "#FFF8E7",
        ink: "#1A1026",
        accent: "#6D28D9",
        surface: "#FFFFFF",
        muted: "#6B5B7B",
      },
      sample: {
        eyebrow: "LIMITED DROP",
        headline: "Don't Miss Tonight's Drop",
        subline: "Small batch. Bold flavor. Limited slots nightly.",
        priceBadge: "$12",
        ctaLabel: "GRAB YOURS →",
      },
      visualAnchorPrefix:
        "Vibrant candid night-market editorial photography, rich saturated natural color, crisp flash pop against moody evening lights, authentic tactile energy, zero text, zero watermarks",
    },
  ],
};

// display = headline face, editorial = accent-word face (this is how the Remotion templates use them).
// Each preset differs in what actually renders, using only the fonts bundled in remotion/public/fonts.
export const TYPOGRAPHY_PRESETS = {
  "heritage-editorial": {
    label: "Heritage Editorial (Serif Headlines + Inter Body)",
    display: "'Instrument Serif', Georgia, serif",
    editorial: "'Instrument Serif', Georgia, serif",
    sans: "'Inter', sans-serif",
    mono: "'IBM Plex Mono', monospace",
  },
  "streetwear-editorial": {
    label: "Streetwear Editorial (Tight Sans Headlines + Italic Serif Accent)",
    display: "'Inter Tight', sans-serif",
    editorial: "'Instrument Serif', Georgia, serif",
    sans: "'Inter', sans-serif",
    mono: "'IBM Plex Mono', monospace",
  },
  "modern-tech": {
    label: "Sharp Modern Tech (All-Sans Headlines + Mono Details)",
    display: "'Inter Tight', sans-serif",
    editorial: "'Inter Tight', sans-serif",
    sans: "'Inter', sans-serif",
    mono: "'IBM Plex Mono', monospace",
  },
  "bold-pop": {
    label: "Bold Pop Poster (Heavy Sans Headlines + Mono Accent)",
    display: "'Inter Tight', sans-serif",
    editorial: "'IBM Plex Mono', monospace",
    sans: "'Inter', sans-serif",
    mono: "'IBM Plex Mono', monospace",
  },
};

export const PHOTO_GRADE_PRESETS = {
  "full-color": {
    label: "Rich Full Color (Food / Lifestyle)",
    filter: "contrast(1.06) saturate(1.08)",
  },
  "warm-film": {
    label: "Warm Analog Film",
    filter: "contrast(1.05) sepia(0.1) saturate(1.08)",
  },
  "monochrome-35mm": {
    label: "35mm Silver-Gelatin B&W",
    filter: "grayscale(1) contrast(1.14) brightness(0.99)",
  },
  "natural-studio": {
    label: "Natural Clean Studio (Unfiltered)",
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
  const brandName = String(selection.brandName || "My Studio Brand").trim();
  // Derive a handle from the brand name rather than shipping a placeholder like "@mybrand".
  const handleRaw =
    String(selection.handle || "").trim() || brandName.toLowerCase().replace(/[^a-z0-9_.]/g, "") || "brand";
  const handle = handleRaw.startsWith("@") ? handleRaw : `@${handleRaw}`;
  const product = String(selection.product || "").trim();
  const price = String(selection.price || "").trim();
  const dmKeyword = String(selection.dmKeyword || "INFO")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "") || "INFO";

  const paper = sanitizeHex(selection.palette?.paper, "#F7F7F5");
  const ink = sanitizeHex(selection.palette?.ink, "#0A0A0A");
  const accent = sanitizeHex(selection.palette?.accent, "#C8102E");
  const isDarkCanvas = relativeLuminance(paper) < relativeLuminance(ink);
  const muted = sanitizeHex(selection.palette?.muted, isDarkCanvas ? "#8E8E98" : "#767672");
  let surface = sanitizeHex(selection.palette?.surface, isDarkCanvas ? "#141418" : "#FFFFFF");
  if (computeContrastRatio(surface, ink) < 4.5) {
    surface = isDarkCanvas ? paper : "#FFFFFF";
  }
  let darkSurface = sanitizeHex(selection.palette?.darkSurface, ink);
  if (computeContrastRatio(darkSurface, paper) < 4.5) {
    darkSurface = ink;
  }
  const border = sanitizeHex(selection.palette?.border, isDarkCanvas ? "#26262C" : "#DDD7CE");
  const darkBorder = sanitizeHex(selection.palette?.darkBorder, isDarkCanvas ? "#26262C" : "#2D2A2E");

  const typoKey = selection.typographyPreset in TYPOGRAPHY_PRESETS
    ? selection.typographyPreset
    : "heritage-editorial";
  const typo = TYPOGRAPHY_PRESETS[typoKey];
  const customTypo = sanitizeTypography(selection.customTypography);
  const resolvedTypography = {
    display: String(customTypo?.display || typo.display),
    editorial: String(customTypo?.editorial || typo.editorial),
    sans: String(customTypo?.sans || typo.sans),
    mono: String(customTypo?.mono || typo.mono),
  };

  const gradeKey = selection.photoGrade in PHOTO_GRADE_PRESETS
    ? selection.photoGrade
    : "full-color";
  const photoFilter = PHOTO_GRADE_PRESETS[gradeKey].filter;

  const energyKey = selection.energyDial in ENERGY_DIALS
    ? selection.energyDial
    : "commercial";
  const energyInfo = ENERGY_DIALS[energyKey];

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
    stylePack: String(selection.stylePack || "commerce-promo"),
    ...(sanitizeLogo(selection.logo) ? { logo: sanitizeLogo(selection.logo) } : {}),
    ghostLines: ghostParts.length ? ghostParts : ["BRAND", "DROP"],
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
      bpm: energyInfo.bpm,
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
      stylePrefix: String(
        selection.visualAnchorPrefix ||
          "Cohesive editorial studio photography matched to brand palette, zero text, zero watermarks"
      ).trim(),
      photoFilter,
    },
    funnel: {
      defaultPsLine: "P.S. check your DM requests",
      followLeft: brandName.toUpperCase(),
      followRight: price ? `ONLY ${price}` : "FOLLOW FOR MORE",
    },
  };

  const customNotes = String(selection.customInstructions || "").trim();
  const antiRefs = String(selection.antiReferences || "").trim();
  const format = String(selection.format || "3-slide-promo");
  const absorbedFrom = Array.isArray(selection.absorbedFrom) ? selection.absorbedFrom.filter(Boolean) : [];
  const typoSummary = customTypo
    ? `Existing Repo Fonts (Display: ${resolvedTypography.display} · Sans: ${resolvedTypography.sans} · Mono: ${resolvedTypography.mono})`
    : typo.label;

  const brandMarkdown = [
    `# ${brandName} — Brand & Art Direction Bible`,
    "",
    absorbedFrom.length
      ? `> Absorbed from existing repository (${absorbedFrom.slice(0, 6).join(", ")}) — zero rebranding.`
      : `> Locked via PERPLEX Studio Interactive Art-Direction Picker`,
    "",
    "## Core Offer & Identity",
    `- **Brand Name:** ${brandName} (${handle})`,
    `- **Product / Offer:** ${product || "TBD"}${price ? ` (${price})` : ""}`,
    `- **Chosen Direction:** ${selection.directionName || selection.directionId || "Custom"} (\`${tokens.stylePack}\`)`,
    ...(selection.idea ? [`- **Idea:** ${String(selection.idea).trim()}`] : []),
    ...(selection.music ? [`- **Music:** ${String(selection.music).trim()}`] : []),
    `- **Creative Energy Dial:** \`${energyKey}\` — ${energyInfo.label} (${energyInfo.bpm} BPM)`,
    `- **Motion & Audio Character:** ${energyInfo.motionSummary}`,
    `- **Target Format:** \`${format}\``,
    `- **DM Trigger Keyword:** \`${dmKeyword}\``,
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
    `- **Streetwear Quote Accents:** ${tokens.rules.quoteAccent ? "Enabled" : "Disabled"}`,
    `- **Prominent Price Seal:** ${tokens.rules.showPriceSeal ? "Enabled" : "Disabled"}`,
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
    dmKeyword,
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

/**
 * Preview mode: used when at least one direction ships a `preview` page. Each card shows the agent's own mock
 * of the real deliverable in a sandboxed iframe (no allow-same-origin, so it can never read the lock token),
 * plus the direction name, one line and its music. Everything else comes from the proposals file.
 */
function renderPreviewPickerHtml(normalized, { nonce = "", lockToken = "" } = {}) {
  const safeDataJson = JSON.stringify(normalized)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
  const brandName = String(normalized.brandName || "").trim();
  const title = brandName ? `Pick a look for ${brandName}` : "Pick a look";
  const hasSound = normalized.directions.some((d) => d.sound);
  const subtitle =
    String(normalized.pickerNote || "").trim() ||
    `Each one is a first look at your piece in that style.${hasSound ? " Press play to hear its music." : ""}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtmlText(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700&display=swap" rel="stylesheet" />
<style>
:root {
  --ink: #0B0B0B;
  --paper: #F5F4EF;
  --lime: #D4FF3A;
  --dim: rgba(245,244,239,0.56);
  --faint: rgba(245,244,239,0.14);
}
* { box-sizing: border-box; }
html, body { margin: 0; background: var(--ink); color: var(--paper); }
body {
  font-family: "Archivo", system-ui, -apple-system, "Segoe UI", sans-serif;
  -webkit-font-smoothing: antialiased;
  padding-bottom: 120px;
}
button, input { font: inherit; color: inherit; }
.wrap { max-width: 1480px; margin: 0 auto; padding: 0 40px; }
header.wrap { padding-top: 32px; padding-bottom: 36px; text-align: center; }
.mark { font-size: 12px; font-weight: 600; letter-spacing: 0.04em; color: var(--dim); margin: 0 0 18px; }
.mark i { display: inline-block; width: 7px; height: 7px; background: var(--lime); margin-right: 8px; vertical-align: 1px; }
h1 { font-size: clamp(30px, 3vw, 42px); line-height: 1.04; letter-spacing: -0.025em; font-weight: 600; margin: 0; }
.sub { margin: 12px auto 0; color: var(--dim); font-size: 16px; line-height: 1.45; max-width: 560px; }
.mark { position: absolute; left: 40px; top: 30px; margin: 0; }
header.wrap { position: relative; padding-top: 64px; }
.grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 48px 40px;
}
.card {
  /* as wide as the row allows, but short enough that the frame and its name fit on one screen */
  --w: clamp(240px, min(calc((min(100vw, 1480px) - 80px - (var(--n) - 1) * 40px) / var(--n)), calc((100vh - 390px) * var(--ratio))), var(--max));
  width: var(--w);
  cursor: pointer;
  outline: none;
}
.frame {
  position: relative;
  width: 100%;
  border-radius: 18px;
  overflow: hidden;
  background: #151515;
  box-shadow: 0 0 0 1px var(--faint);
  transition: box-shadow 220ms ease, transform 220ms ease;
}
.frame iframe {
  position: absolute; top: 0; left: 0;
  border: 0;
  transform-origin: 0 0;
  pointer-events: none;
  background: transparent;
}
.card:hover .frame { box-shadow: 0 0 0 1px rgba(245,244,239,0.4); }
.card[aria-checked="true"] .frame { box-shadow: 0 0 0 2px var(--lime), 0 0 0 7px rgba(212,255,58,0.14); }
.card:focus-visible .frame { box-shadow: 0 0 0 2px var(--paper), 0 0 0 6px rgba(245,244,239,0.2); }
.tick {
  flex: none; margin-top: 1px; margin-right: -4px;
  width: 22px; height: 22px; border-radius: 50%;
  box-shadow: inset 0 0 0 1.5px rgba(245,244,239,0.3);
  color: var(--ink);
  display: grid; place-items: center;
  transition: background 160ms ease, box-shadow 160ms ease;
}
.tick svg { opacity: 0; transform: scale(0.5); transition: opacity 160ms ease, transform 220ms cubic-bezier(.2,.9,.3,1.3); }
.card[aria-checked="true"] .tick { background: var(--lime); box-shadow: none; }
.card[aria-checked="true"] .tick svg { opacity: 1; transform: scale(1); }

.meta { display: flex; align-items: flex-start; gap: 14px; padding: 18px 2px 0; }
.meta-text { flex: 1; min-width: 0; }
.name { font-size: 18px; font-weight: 600; letter-spacing: -0.01em; margin: 0; }
.idea { margin: 6px 0 0; color: var(--dim); font-size: 14.5px; line-height: 1.45; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.play {
  flex: none;
  width: 40px; height: 40px; border-radius: 50%;
  border: 1px solid rgba(245,244,239,0.28);
  background: transparent;
  display: grid; place-items: center;
  cursor: pointer;
  transition: background 160ms ease, border-color 160ms ease, color 160ms ease;
}
.play:hover { border-color: var(--paper); }
.play[aria-pressed="true"] { background: var(--lime); border-color: var(--lime); color: var(--ink); }
.play:focus-visible { outline: 2px solid var(--paper); outline-offset: 3px; }
.more {
  margin: 10px 0 0; padding: 0; border: 0; background: none;
  color: var(--dim); font-size: 12.5px; cursor: pointer; text-decoration: underline; text-underline-offset: 3px;
  text-decoration-color: rgba(245,244,239,0.25);
}
.more:hover { color: var(--paper); }
.details { margin-top: 10px; font-size: 13px; color: var(--dim); line-height: 1.6; }
.swatches { display: flex; gap: 6px; margin-bottom: 6px; }
.swatches span { width: 18px; height: 18px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(245,244,239,0.2); }
.bar {
  position: fixed; left: 0; right: 0; bottom: 0;
  background: rgba(11,11,11,0.9);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-top: 1px solid var(--faint);
  z-index: 10;
}
.bar .wrap { max-width: 1040px; display: flex; align-items: center; gap: 16px; padding-top: 16px; padding-bottom: 16px; }
.bar input {
  flex: 1; min-width: 0;
  height: 48px; padding: 0 16px;
  background: rgba(245,244,239,0.06);
  border: 1px solid var(--faint);
  border-radius: 12px;
  font-size: 15px;
}
.bar input.brand { flex: 0 1 220px; }
.bar input::placeholder { color: rgba(245,244,239,0.42); }
.bar input:focus { outline: none; border-color: rgba(245,244,239,0.5); }
.bar input[aria-invalid="true"] { border-color: #ff6b5a; }
.chosen { color: var(--dim); font-size: 14px; white-space: nowrap; }
.chosen b { color: var(--paper); font-weight: 600; }
.lock {
  height: 48px; padding: 0 26px;
  border: 0; border-radius: 12px;
  background: var(--lime); color: var(--ink);
  font-weight: 600; font-size: 15px;
  cursor: pointer; white-space: nowrap;
  transition: transform 120ms ease, filter 120ms ease;
}
.lock:hover { filter: brightness(1.06); }
.lock:active { transform: scale(0.98); }
.lock:disabled { opacity: 0.6; cursor: default; }
.lock:focus-visible { outline: 2px solid var(--paper); outline-offset: 3px; }
.done { flex: 1; font-size: 15px; }
.done b { color: var(--lime); font-weight: 600; }
.err { color: #ff8a7a; font-size: 13.5px; }
@media (max-width: 720px) {
  .wrap { padding: 0 20px; }
  header.wrap { padding-top: 24px; padding-bottom: 28px; text-align: left; }
  .mark { position: static; margin-bottom: 14px; }
  .sub { margin-left: 0; }
  .card { width: min(100%, 380px); }
  .grid { gap: 40px; }
  .chosen { order: -1; flex: 1 1 100%; font-size: 13px; }
  .chosen::before { content: "Chosen: "; }
  .bar .wrap { flex-wrap: wrap; gap: 10px; padding-top: 12px; padding-bottom: 12px; }
  .bar input, .bar input.brand { flex: 1 1 100%; height: 44px; }
  .lock { flex: 1 1 100%; height: 48px; }
  body { padding-bottom: 190px; }
}
@media (prefers-reduced-motion: reduce) {
  * { transition: none !important; }
}
</style>
</head>
<body>
<header class="wrap">
  <p class="mark"><i></i>PERPLEX Studio</p>
  <h1>${escapeHtmlText(title)}</h1>
  <p class="sub">${escapeHtmlText(subtitle)}</p>
</header>
<main class="wrap">
  <div class="grid" id="grid" role="radiogroup" aria-label="Looks"></div>
</main>
<div class="bar">
  <div class="wrap" id="bar-inner">
    ${brandName ? "" : `<input class="brand" id="in-brand" type="text" placeholder="Brand name" aria-label="Brand name" autocomplete="off" />`}
    <input id="in-notes" type="text" placeholder="Anything to change? (optional)" aria-label="Anything to change?" autocomplete="off" maxlength="600" />
    <span class="chosen" id="chosen"></span>
    <button class="lock" id="lock-btn" type="button">Lock this look</button>
  </div>
</div>
<script${nonce ? ` nonce="${nonce}"` : ""}>
const PROPOSALS = ${safeDataJson};
const LOCK_TOKEN = ${JSON.stringify(String(lockToken))};
const ASPECTS = ${JSON.stringify(PREVIEW_ASPECTS)};
const TYPO_LABELS = ${JSON.stringify(Object.fromEntries(Object.entries(TYPOGRAPHY_PRESETS).map(([k, v]) => [k, v.label]))).replace(/</g, "\\u003c")};
const directions = PROPOSALS.directions || [];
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
  p.setAttribute("d", kind === "pause" ? "M3 2h3v10H3zM8 2h3v10H8z" : kind === "tick" ? "M5.6 10.2 2.4 7l1-1 2.2 2.2 5-5 1 1z" : "M4 2.2v9.6L11.6 7z");
  svg.appendChild(p);
  return svg;
}
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function typeLine(d) {
  const t = d.customTypography;
  if (t) return [t.display, t.sans].filter(Boolean).map((s) => s.split(",")[0].replace(/["']/g, "").trim()).join(" and ");
  return TYPO_LABELS[d.typographyPreset] || "";
}

const grid = document.getElementById("grid");
const maxByAspect = { "9:16": 360, "4:5": 400, "1:1": 420, "16:9": 620 };
grid.style.setProperty("--n", String(Math.min(directions.length, 4)));
const cards = [];
const frames = [];

directions.forEach((d, i) => {
  const [W, H] = ASPECTS[d.previewAspect] || ASPECTS["9:16"];
  const card = el("div", "card");
  card.setAttribute("role", "radio");
  card.setAttribute("tabindex", "-1");
  card.setAttribute("aria-label", d.name);
  card.style.setProperty("--max", maxByAspect[d.previewAspect] + "px");
  card.style.setProperty("--ratio", String(W / H));

  const frame = el("div", "frame");
  frame.style.aspectRatio = W + " / " + H;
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
    const pal = d.palette || {};
    frame.style.background = pal.paper || "#151515";
    const label = el("div", null, d.name);
    label.style.cssText = "position:absolute;inset:0;display:grid;place-items:center;padding:24px;text-align:center;font-size:22px;font-weight:600;color:" + (pal.ink || "#F5F4EF");
    frame.appendChild(label);
  }
  card.appendChild(frame);

  const meta = el("div", "meta");
  const tick = el("span", "tick");
  tick.appendChild(icon("tick"));
  meta.appendChild(tick);
  const text = el("div", "meta-text");
  text.appendChild(el("p", "name", d.name));
  if (d.idea) {
    const idea = el("p", "idea", d.idea);
    idea.title = d.idea;
    text.appendChild(idea);
  }

  const pal = d.palette || {};
  const type = typeLine(d);
  if (d.music || type || pal.paper) {
    const more = el("button", "more", "Details");
    more.type = "button";
    more.setAttribute("aria-expanded", "false");
    const details = el("div", "details");
    details.hidden = true;
    const sw = el("div", "swatches");
    for (const k of ["paper", "ink", "accent"]) {
      if (!pal[k]) continue;
      const s = el("span");
      s.style.background = pal[k];
      s.title = pal[k];
      sw.appendChild(s);
    }
    details.appendChild(sw);
    if (type) details.appendChild(el("div", null, "Type: " + type));
    if (d.music) details.appendChild(el("div", null, "Music: " + d.music));
    more.addEventListener("click", (e) => {
      e.stopPropagation();
      details.hidden = !details.hidden;
      more.setAttribute("aria-expanded", String(!details.hidden));
      more.textContent = details.hidden ? "Details" : "Hide details";
    });
    text.appendChild(more);
    text.appendChild(details);
  }
  meta.appendChild(text);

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
    meta.appendChild(play);
  }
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
});

function fit() {
  for (const { frame, f, W } of frames) f.style.transform = "scale(" + frame.clientWidth / W + ")";
}
if ("ResizeObserver" in window) {
  const ro = new ResizeObserver(fit);
  frames.forEach(({ frame }) => ro.observe(frame));
}
window.addEventListener("resize", fit);

function select(i, focus) {
  selected = i;
  cards.forEach((c, j) => {
    c.setAttribute("aria-checked", String(j === i));
    c.setAttribute("tabindex", j === i ? "0" : "-1");
  });
  const chosen = document.getElementById("chosen");
  chosen.textContent = "";
  chosen.appendChild(el("b", null, directions[i].name));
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
  const payload = {
    directionId: d.id,
    directionName: d.name,
    idea: d.idea || "",
    music: d.music || "",
    stylePack: d.stylePack,
    brandName,
    handle: PROPOSALS.handle || "",
    product: PROPOSALS.product || "",
    price: PROPOSALS.price || "",
    dmKeyword: PROPOSALS.dmKeyword || "INFO",
    palette: { ...d.palette },
    typographyPreset: d.typographyPreset || "heritage-editorial",
    customTypography: d.customTypography ? { ...d.customTypography } : null,
    logo: d.logo ? { ...d.logo } : null,
    absorbedFrom: Array.isArray(d.absorbedFrom) ? [...d.absorbedFrom] : [],
    photoGrade: d.photoGrade || "full-color",
    energyDial: d.energyDial || "commercial",
    format: d.format || PROPOSALS.format || "custom",
    quoteAccent: Boolean(d.quoteAccent),
    showPriceSeal: Boolean(d.showPriceSeal),
    visualAnchorPrefix: d.visualAnchorPrefix || "",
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
    const bar = document.getElementById("bar-inner");
    const done = el("p", "done");
    done.appendChild(el("b", null, "Locked. "));
    done.appendChild(document.createTextNode(d.name + " is saved. You can close this tab; the studio takes it from here."));
    bar.replaceChildren(done);
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "Lock this look";
    const bar = document.getElementById("bar-inner");
    let msg = bar.querySelector(".err");
    if (!msg) { msg = el("span", "err"); bar.insertBefore(msg, btn); }
    msg.textContent = "Could not save: " + err.message;
  }
});
</script>
</body>
</html>`;
}

export function renderPickerHtml(proposals, { nonce = "", lockToken = "" } = {}) {
  const normalizedProposals = normalizeProposals(proposals);
  // Agent-made previews of the real deliverable replace the generic poster cards and the campaign form.
  if (normalizedProposals.directions.some((d) => d.preview)) {
    return renderPreviewPickerHtml(normalizedProposals, { nonce, lockToken });
  }
  const safeDataJson = JSON.stringify(normalizedProposals)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>PERPLEX Studio — Art-Direction Picker</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=Instrument+Serif:ital@0;1&family=Inter+Tight:wght@600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
<style>
:root {
  --bg: #0c0c0e;
  --panel: #141418;
  --panel-2: #1b1b21;
  --line: rgba(255,255,255,0.11);
  --line-hi: rgba(255,255,255,0.26);
  --fg: #f4f4f6;
  --muted: #9898a3;
  --good: #22c55e;
  --warn: #f59e0b;
  --bad: #ef4444;
}
* { box-sizing: border-box; }
html, body {
  margin: 0;
  background: var(--bg);
  color: var(--fg);
  font-family: "Inter", -apple-system, BlinkMacSystemFont, sans-serif;
  -webkit-font-smoothing: antialiased;
}
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 28px;
  border-bottom: 1px solid var(--line);
  background: rgba(12,12,14,0.92);
  position: sticky;
  top: 0;
  z-index: 20;
  backdrop-filter: blur(10px);
}
.brand-pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-family: "IBM Plex Mono", monospace;
  font-size: 12px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.brand-dot {
  width: 8px;
  height: 8px;
  background: #e11d48;
  display: inline-block;
}
.top-hint {
  font-size: 12.5px;
  color: var(--muted);
}
.layout {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: 24px;
  max-width: 1420px;
  margin: 0 auto;
  padding: 24px 28px 64px;
}
@media (max-width: 1024px) {
  .layout { grid-template-columns: 1fr; }
}
.section-title {
  font-family: "IBM Plex Mono", monospace;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--muted);
  margin: 0 0 12px;
}
.cards-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
@media (max-width: 640px) {
  .cards-grid { grid-template-columns: 1fr; }
}
.dir-card {
  background: var(--panel);
  border: 1.5px solid var(--line);
  padding: 14px;
  cursor: pointer;
  transition: border-color 160ms ease, transform 160ms ease, box-shadow 160ms ease;
  display: flex;
  flex-direction: column;
  gap: 11px;
}
.dir-card:hover {
  border-color: var(--line-hi);
  transform: translateY(-2px);
}
.dir-card.selected {
  border-color: #ffffff;
  box-shadow: 0 0 0 1px #ffffff, 0 14px 32px rgba(0,0,0,0.45);
}
.dir-card:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 3px;
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
  .dir-card:hover { transform: none; }
}
.mini-poster {
  aspect-ratio: 4 / 5;
  width: 100%;
  padding: 16px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  position: relative;
  overflow: hidden;
  border: 1px solid rgba(255,255,255,0.10);
  transition: filter 220ms ease;
}
.mini-poster.aspect-16x9 {
  aspect-ratio: 16 / 9;
  padding: 16px 20px;
}
.mini-poster.aspect-9x16 {
  aspect-ratio: 9 / 14;
  max-width: 240px;
  margin: 0 auto;
}
.mini-poster.aspect-web {
  aspect-ratio: 16 / 10;
  padding-top: 34px;
}
.mini-poster::after {
  content: "";
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(255,255,255,0.035) 1px, transparent 0);
  background-size: 3px 3px;
  pointer-events: none;
  z-index: 1;
}
.mini-frame {
  position: absolute;
  inset: 9px;
  border: 1px solid rgba(212,163,74,0.45);
  pointer-events: none;
  z-index: 2;
}
.mini-eyebrow-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  position: relative;
  z-index: 3;
}
.mini-eyebrow {
  font-family: "IBM Plex Mono", monospace;
  font-size: 9px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  opacity: 0.85;
}
.mini-dial-tag {
  font-family: "IBM Plex Mono", monospace;
  font-size: 8.5px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  padding: 2px 6px;
  border: 1px solid currentColor;
  opacity: 0.72;
}
.mini-visual-stage {
  position: relative;
  z-index: 2;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 10px 0;
  min-height: 92px;
}
/* Archetype 1: Editorial 35mm Cinema Frame */
.stage-editorial {
  width: 100%;
  height: 100%;
  min-height: 112px;
  border: 1px solid rgba(255,255,255,0.18);
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 10px;
  overflow: hidden;
}
.stage-editorial .film-ticks {
  display: flex;
  justify-content: space-between;
  font-family: "IBM Plex Mono", monospace;
  font-size: 7.5px;
  letter-spacing: 0.14em;
  opacity: 0.65;
}
.stage-editorial .film-vignette {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 65% 38%, var(--card-accent-soft, rgba(245,166,35,0.28)), transparent 62%),
              linear-gradient(180deg, rgba(0,0,0,0.06) 0%, rgba(0,0,0,0.52) 100%);
  pointer-events: none;
}
.stage-editorial .crop-mark {
  position: absolute;
  width: 10px;
  height: 10px;
  border-color: currentColor;
  opacity: 0.45;
}
/* Archetype 2: Hardware Blueprint + PCB Schematic */
.stage-hardware {
  width: 100%;
  height: 100%;
  min-height: 112px;
  border: 1px solid rgba(255,255,255,0.16);
  background-image: linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px),
                    linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px);
  background-size: 16px 16px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  position: relative;
}
.hw-svg {
  width: 100%;
  height: 76px;
  display: block;
}
.hw-spec-bar {
  display: flex;
  justify-content: space-between;
  font-family: "IBM Plex Mono", monospace;
  font-size: 7.5px;
  letter-spacing: 0.1em;
  border-top: 1px solid rgba(255,255,255,0.14);
  padding-top: 5px;
  opacity: 0.78;
}
/* Archetype 3: Commercial Control Room Floating App UI */
.stage-commercial {
  width: 100%;
  min-height: 112px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.16);
  background: rgba(255,255,255,0.05);
  backdrop-filter: blur(6px);
  padding: 9px 10px;
  box-shadow: 0 12px 24px rgba(0,0,0,0.34);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ui-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: "IBM Plex Mono", monospace;
  font-size: 7.5px;
  opacity: 0.8;
}
.ui-dots { display: inline-flex; gap: 4px; }
.ui-dots i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; opacity: 0.4; display: inline-block; }
.ui-metrics {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.ui-tile {
  padding: 6px 7px;
  border-radius: 5px;
  background: rgba(0,0,0,0.22);
  border: 1px solid rgba(255,255,255,0.08);
}
.ui-tile small { display: block; font-family: "IBM Plex Mono", monospace; font-size: 7px; opacity: 0.6; }
.ui-tile strong { font-family: "Inter Tight", sans-serif; font-size: 13px; }
.ui-bars {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 26px;
}
.ui-bars span { flex: 1; border-radius: 2px 2px 0 0; opacity: 0.85; }
/* Archetype 4: Kinetic Brutalist Typographic Poster */
.stage-kinetic {
  width: 100%;
  min-height: 98px;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 6px;
  overflow: hidden;
}
.kinetic-ghost {
  position: absolute;
  top: -10px;
  right: -8px;
  font-family: "Inter Tight", sans-serif;
  font-weight: 700;
  font-size: 74px;
  line-height: 0.82;
  letter-spacing: -0.06em;
  opacity: 0.09;
  pointer-events: none;
  user-select: none;
}
.kinetic-slash {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  font-family: "IBM Plex Mono", monospace;
  font-size: 8.5px;
  font-weight: 600;
  letter-spacing: 0.14em;
  width: fit-content;
  transform: rotate(-1.5deg);
}
.kinetic-ticker {
  font-family: "IBM Plex Mono", monospace;
  font-size: 8px;
  letter-spacing: 0.2em;
  opacity: 0.6;
  border-top: 1px solid currentColor;
  border-bottom: 1px solid currentColor;
  padding: 4px 0;
  white-space: nowrap;
  overflow: hidden;
}
/* Archetype 5: Tactile Risograph / Print Paper Stock */
.stage-tactile {
  width: 100%;
  min-height: 104px;
  border: 1.5px dashed currentColor;
  opacity: 0.9;
  padding: 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.tactile-emblem {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  border: 2px solid currentColor;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: "Instrument Serif", Georgia, serif;
  font-style: italic;
  font-size: 24px;
  flex-shrink: 0;
}
/* Format overlays for Live Preview */
.preview-timeline {
  position: relative;
  z-index: 4;
  margin-top: 10px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: "IBM Plex Mono", monospace;
  font-size: 8px;
  opacity: 0.82;
}
.preview-timeline-track {
  flex: 1;
  height: 3px;
  background: rgba(255,255,255,0.2);
  position: relative;
  overflow: hidden;
}
.preview-timeline-fill {
  width: 42%;
  height: 100%;
}
.preview-safezone {
  position: absolute;
  top: 13%;
  bottom: 20%;
  left: 6%;
  right: 13%;
  border: 1px dashed rgba(255,255,255,0.38);
  pointer-events: none;
  z-index: 4;
}
.preview-safezone::before {
  content: "9:16 SAFE ZONE";
  position: absolute;
  top: -13px;
  left: 0;
  font-family: "IBM Plex Mono", monospace;
  font-size: 7.5px;
  letter-spacing: 0.12em;
  opacity: 0.7;
}
.preview-browser-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 24px;
  background: rgba(0,0,0,0.42);
  border-bottom: 1px solid rgba(255,255,255,0.14);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 10px;
  font-family: "IBM Plex Mono", monospace;
  font-size: 8px;
  z-index: 4;
}
/* Energy-Dial Motion Preview Animations */
@keyframes animEditorial {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes animHardware {
  from { opacity: 0; transform: translateX(-10px); }
  to { opacity: 1; transform: translateX(0); }
}
@keyframes animCommercial {
  from { opacity: 0; transform: translateY(10px) scale(0.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes animKinetic {
  0% { opacity: 0; transform: scale(1.16) rotate(-1.5deg); }
  65% { opacity: 1; transform: scale(0.98) rotate(0.3deg); }
  100% { opacity: 1; transform: scale(1) rotate(0); }
}
@keyframes animTactile {
  from { opacity: 0; transform: translateY(12px) rotate(-0.8deg); }
  to { opacity: 1; transform: translateY(0) rotate(0); }
}
.motion-editorial .mini-copy-block, .motion-editorial .mini-visual-stage { animation: animEditorial 780ms cubic-bezier(0.22, 1, 0.36, 1) both; }
.motion-hardware .mini-copy-block, .motion-hardware .mini-visual-stage { animation: animHardware 240ms cubic-bezier(0.12, 0.8, 0.2, 1) both; }
.motion-commercial .mini-copy-block, .motion-commercial .mini-visual-stage { animation: animCommercial 420ms cubic-bezier(0.16, 1, 0.3, 1) both; }
.motion-kinetic .mini-copy-block, .motion-kinetic .mini-visual-stage { animation: animKinetic 280ms cubic-bezier(0.19, 1, 0.22, 1) both; }
.motion-tactile .mini-copy-block, .motion-tactile .mini-visual-stage { animation: animTactile 520ms cubic-bezier(0.25, 1, 0.5, 1) both; }

.mini-seal {
  position: absolute;
  top: 34px;
  right: 16px;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-family: "Inter Tight", sans-serif;
  font-weight: 700;
  font-size: 16px;
  color: #ffffff;
  border: 2px solid #d4a34a;
  transform: rotate(6deg);
  z-index: 4;
}
.mini-copy-block {
  position: relative;
  z-index: 3;
}
.mini-headline {
  margin: 0;
  font-size: 25px;
  line-height: 0.96;
  letter-spacing: -0.025em;
}
.mini-headline.is-editorial {
  font-size: 29px;
  font-weight: 400;
  font-style: italic;
  letter-spacing: -0.01em;
}
.mini-headline.is-kinetic {
  font-size: 31px;
  font-weight: 700;
  text-transform: uppercase;
  line-height: 0.88;
  letter-spacing: -0.04em;
}
.mini-sub {
  margin: 7px 0 0;
  font-size: 11px;
  line-height: 1.35;
  opacity: 0.84;
}
.mini-cta {
  margin-top: 10px;
  padding: 6px 10px;
  font-family: "IBM Plex Mono", monospace;
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.12em;
  display: inline-block;
}
.mini-cta.cta-editorial {
  background: transparent !important;
  padding: 4px 0;
  border-bottom: 1.5px solid currentColor;
}
.mini-cta.cta-hardware {
  border-radius: 0;
  border: 1px solid currentColor;
}
.mini-cta.cta-commercial {
  border-radius: 999px;
  padding: 6px 13px;
}
.mini-cta.cta-kinetic {
  transform: skewX(-6deg);
  padding: 7px 12px;
}
.card-meta-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.card-name {
  font-family: "Inter Tight", sans-serif;
  font-size: 17px;
  font-weight: 700;
}
.rec-badge {
  font-family: "IBM Plex Mono", monospace;
  font-size: 9.5px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  padding: 3px 7px;
  background: #ffffff;
  color: #0a0a0a;
}
.card-rationale {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--muted);
}
.card-footer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.swatch-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.swatch-chip {
  width: 16px;
  height: 16px;
  border: 1px solid rgba(255,255,255,0.28);
}
.meta-pills {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.meta-pill {
  font-family: "IBM Plex Mono", monospace;
  font-size: 9px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  padding: 2px 6px;
  background: rgba(255,255,255,0.06);
  border: 1px solid var(--line);
  color: rgba(244,244,246,0.82);
}

/* Right Customizer Panel */
.customizer {
  background: var(--panel);
  border: 1px solid var(--line);
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  height: fit-content;
}
.live-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.replay-btn {
  appearance: none;
  background: var(--panel-2);
  border: 1px solid var(--line-hi);
  color: var(--fg);
  font-family: "IBM Plex Mono", monospace;
  font-size: 9.5px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  padding: 5px 10px;
  cursor: pointer;
}
.replay-btn:hover {
  border-color: #ffffff;
}
.live-preview-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line);
}
.live-poster-shell {
  width: 100%;
  background: #09090b;
  border: 1px solid var(--line);
  padding: 12px;
  display: flex;
  justify-content: center;
}
.live-poster-shell .mini-poster {
  max-width: 100%;
}
.live-poster-shell .mini-poster:not(.aspect-16x9):not(.aspect-web) {
  max-width: 280px;
}
.live-preview-wrap .mini-seal {
  width: 44px;
  height: 44px;
  font-size: 13px;
  top: 26px;
  right: 14px;
}
.live-preview-wrap .mini-headline {
  font-size: 22px;
}
.live-preview-wrap .mini-headline.is-kinetic {
  font-size: 26px;
}
.live-preview-wrap .mini-sub {
  font-size: 10.5px;
}
.field-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.field.full { grid-column: 1 / -1; }
.field label {
  font-family: "IBM Plex Mono", monospace;
  font-size: 10.5px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--muted);
}
.field input[type="text"],
.field select,
.field textarea {
  width: 100%;
  background: var(--bg);
  border: 1px solid var(--line-hi);
  color: var(--fg);
  font-family: "Inter", sans-serif;
  font-size: 13.5px;
  padding: 9px 11px;
  outline: none;
}
.field input:focus,
.field select:focus,
.field textarea:focus {
  border-color: #ffffff;
}
.field textarea {
  min-height: 68px;
  resize: vertical;
  line-height: 1.45;
}
.color-pickers {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.color-box {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--bg);
  border: 1px solid var(--line-hi);
  padding: 6px 8px;
}
.color-box input[type="color"] {
  width: 26px;
  height: 26px;
  border: none;
  background: transparent;
  padding: 0;
  cursor: pointer;
}
.color-box span {
  font-family: "IBM Plex Mono", monospace;
  font-size: 11px;
}
.toggles {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
}
.toggle-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  cursor: pointer;
}
.suggestions {
  background: var(--panel-2);
  border: 1px solid var(--line);
  padding: 14px;
}
.suggestions ul {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12.5px;
  line-height: 1.42;
  color: rgba(244,244,246,0.88);
}
.sug-ok { color: var(--good); }
.sug-warn { color: var(--warn); }
.lock-btn {
  appearance: none;
  border: 1px solid #ffffff;
  background: #ffffff;
  color: #0a0a0a;
  font-family: "IBM Plex Mono", monospace;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  padding: 15px 18px;
  cursor: pointer;
  width: 100%;
  transition: background 140ms ease, color 140ms ease;
}
.lock-btn:hover {
  background: #e11d48;
  border-color: #e11d48;
  color: #ffffff;
}
.lock-btn:disabled {
  opacity: 0.6;
  cursor: wait;
}
.locked-banner {
  background: rgba(34, 197, 94, 0.14);
  border: 1px solid var(--good);
  padding: 16px;
  font-size: 13.5px;
  line-height: 1.5;
}
.locked-banner strong {
  color: #86efac;
  font-family: "IBM Plex Mono", monospace;
  letter-spacing: 0.08em;
}
</style>
</head>
<body>
<header class="topbar">
  <div class="brand-pill">
    <span class="brand-dot"></span>
    <span>PERPLEX STUDIO // ART-DIRECTION PICKER</span>
  </div>
  <div class="top-hint">Pick a visual direction, tweak live, add instructions, then lock it in.</div>
</header>

<main class="layout">
  <section>
    <p class="section-title">01 / Visual Directions — Click Any Option to Preview</p>
    <div id="cards-grid" class="cards-grid" role="radiogroup" aria-label="Art directions"></div>
  </section>

  <aside class="customizer">
    <div class="live-header-row">
      <p class="section-title" style="margin:0">02 / Live Preview &amp; Custom Controls</p>
      <button id="replay-motion-btn" type="button" class="replay-btn">&#9654; Replay Motion</button>
    </div>

    <div class="live-preview-wrap">
      <div class="live-poster-shell">
        <div id="live-poster" class="mini-poster"></div>
      </div>
      <div class="field-grid">
        <div class="field">
          <label for="in-brand">Brand Name (required)</label>
          <input id="in-brand" type="text" required aria-required="true" placeholder="Your brand" />
        </div>
        <div class="field">
          <label for="in-handle">Social Handle</label>
          <input id="in-handle" type="text" placeholder="@yourbrand" />
        </div>
        <div class="field">
          <label for="in-product">Product / Offer</label>
          <input id="in-product" type="text" />
        </div>
        <div class="field">
          <label for="in-price">Price / Badge</label>
          <input id="in-price" type="text" placeholder="e.g. $12 or FREE" />
        </div>
        <div class="field">
          <label for="in-keyword">DM Keyword</label>
          <input id="in-keyword" type="text" placeholder="e.g. LAUNCH" />
        </div>
      </div>
    </div>

    <div>
      <p class="section-title">Palette (Live Update)</p>
      <div class="color-pickers">
        <div class="color-box">
          <input id="col-paper" type="color" />
          <div><div style="font-size:10px;color:var(--muted)">Canvas</div><span id="hex-paper"></span></div>
        </div>
        <div class="color-box">
          <input id="col-ink" type="color" />
          <div><div style="font-size:10px;color:var(--muted)">Ink / Dark</div><span id="hex-ink"></span></div>
        </div>
        <div class="color-box">
          <input id="col-accent" type="color" />
          <div><div style="font-size:10px;color:var(--muted)">Accent</div><span id="hex-accent"></span></div>
        </div>
      </div>
    </div>

    <div class="field-grid">
      <div class="field">
        <label for="in-typo">Typography Pairing</label>
        <select id="in-typo">
          ${Object.entries(TYPOGRAPHY_PRESETS)
            .map(([key, p]) => `<option value="${key}">${p.label}</option>`) /* static, trusted labels */
            .join("\n          ")}
        </select>
      </div>
      <div class="field">
        <label for="in-grade">Photo Color Grade</label>
        <select id="in-grade">
          <option value="full-color">Rich Full Color (Food / Lifestyle)</option>
          <option value="warm-film">Warm Analog Film</option>
          <option value="monochrome-35mm">35mm Silver-Gelatin B&amp;W</option>
          <option value="natural-studio">Natural Clean Studio</option>
        </select>
      </div>
      <div class="field full">
        <label for="in-energy">Creative Energy Dial (Pacing, Motion Physics &amp; Sound)</label>
        <select id="in-energy">
          <option value="editorial">Editorial — A24 / Gallery Restraint (Slow holds, sparse hits)</option>
          <option value="commercial">Commercial Launch — Apple / Linear (Snappy springs, 15-25s arc)</option>
          <option value="kinetic">Kinetic Viral — Nike / Studio Dumbar (Fast cuts, rhythmic punch)</option>
          <option value="tactile">Tactile Craft — Risograph / Artisan F&amp;B (Warm paper/daylight, organic foley)</option>
          <option value="hardware">Technical Hardware — Teenage Eng. / Braun (Precision detents, 85mm rim light)</option>
        </select>
      </div>
      <div class="field full">
        <label for="in-format">Primary Deliverable / Surface</label>
        <select id="in-format">
          <option value="3-slide-promo">Social Promo Carousel (3 Slides — Hero + Menu/Offer + Order)</option>
          <option value="1-slide-poster">Single High-Impact Social Ad (4:5 or 1:1 Poster)</option>
          <option value="5-7-slide-carousel">Editorial Story Carousel (5-7 Slides)</option>
          <option value="reel-9x16">TikTok / IG Reel / Short (9:16 Vertical Video)</option>
          <option value="launch-video-16x9">Product / Brand Launch Video (16:9 Widescreen)</option>
          <option value="landing-drop-page">Website / Mobile Drop Page (Email or Order Capture)</option>
          <option value="interactive-brand-app">Interactive Brand Mini-App / Tool / Storefront</option>
          <option value="full-brand-launch">Full Multi-Surface Launch (Posts + Reel + Website + Funnel)</option>
        </select>
      </div>
    </div>

    <div class="toggles">
      <label class="toggle-item"><input id="chk-price" type="checkbox" /> Show bold price seal</label>
      <label class="toggle-item"><input id="chk-quotes" type="checkbox" /> Streetwear &ldquo;quotation&rdquo; accent</label>
    </div>

    <div class="suggestions">
      <p class="section-title" style="margin:0 0 8px">Live Smart Recommendations</p>
      <ul id="suggestions-list"></ul>
    </div>

    <div class="field">
      <label for="in-notes">Specific Art-Direction Instructions</label>
      <textarea id="in-notes" placeholder="e.g., Make the price huge on Slide 1, warm golden-hour lighting, emphasize pickup &amp; delivery slots..."></textarea>
    </div>

    <div class="field">
      <label for="in-anti">Anti-References (What to Ban)</label>
      <textarea id="in-anti" placeholder="e.g., No orange, no monochrome streetwear quotes, no generic Canva clipart..."></textarea>
    </div>

    <button id="lock-btn" type="button" class="lock-btn">LOCK ART DIRECTION &amp; SAVE &rarr;</button>
    <div id="locked-banner" class="locked-banner" hidden></div>
  </aside>
</main>

<script${nonce ? ` nonce="${nonce}"` : ""}>
const PROPOSALS = ${safeDataJson};
const LOCK_TOKEN = ${JSON.stringify(String(lockToken))};
const TYPO_PRESETS = ${JSON.stringify(TYPOGRAPHY_PRESETS).replace(/</g, "\\u003c")};
const directions = PROPOSALS.directions || [];
let selectedDir = directions.find((d) => d.recommended) || directions[0];

const state = {
  directionId: selectedDir.id,
  directionName: selectedDir.name,
  stylePack: selectedDir.stylePack,
  // Never invent a brand name: an empty name blocks locking so the user must type their own.
  // projectTitle is a page heading ("New Brand / Campaign", "X — Existing Brand Absorbed"), never a brand name.
  brandName: PROPOSALS.brandName || "",
  handle: PROPOSALS.handle || "",
  product: PROPOSALS.product || "",
  // Sample prices are preview filler only; they must not leak into locked brand tokens.
  price: PROPOSALS.price || "",
  dmKeyword: PROPOSALS.dmKeyword || "INFO",
  palette: { ...selectedDir.palette },
  typographyPreset: selectedDir.typographyPreset || "heritage-editorial",
  customTypography: selectedDir.customTypography ? { ...selectedDir.customTypography } : null,
  logo: selectedDir.logo ? { ...selectedDir.logo } : null,
  absorbedFrom: Array.isArray(selectedDir.absorbedFrom) ? [...selectedDir.absorbedFrom] : [],
  photoGrade: selectedDir.photoGrade || "full-color",
  energyDial: selectedDir.energyDial || "commercial",
  format: selectedDir.format || "3-slide-promo",
  quoteAccent: Boolean(selectedDir.quoteAccent),
  showPriceSeal: Boolean(selectedDir.showPriceSeal),
  visualAnchorPrefix: selectedDir.visualAnchorPrefix || "",
  customInstructions: "",
  antiReferences: "",
};

function escHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function hexLum(hex) {
  const c = (hex || "#000000").replace("#", "");
  if (c.length !== 6) return 0;
  const rgb = [0, 2, 4].map((i) => {
    const v = parseInt(c.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrast(a, b) {
  const l1 = hexLum(a), l2 = hexLum(b);
  return ((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(1);
}

const DIAL_META = {
  editorial: { label: "Editorial", bpm: 92, cue: "35MM · GALLERY" },
  hardware: { label: "Hardware", bpm: 120, cue: "85MM · DETENT" },
  commercial: { label: "Commercial", bpm: 116, cue: "APP · SPRING" },
  kinetic: { label: "Kinetic", bpm: 128, cue: "HARD CUT · SLAM" },
  tactile: { label: "Tactile", bpm: 102, cue: "PRINT · STOCK" },
};

function inferArchetype(dir, idx, usedSet) {
  const valid = ["editorial", "hardware", "commercial", "kinetic", "tactile"];
  let pick = valid.includes(dir.energyDial) ? dir.energyDial : "";
  if (!pick) {
    const blob = ((dir.name || "") + " " + (dir.rationale || "") + " " + (dir.stylePack || "")).toLowerCase();
    if (/(board|firmware|hardware|pcb|bench|cnc|synth|relay|machined)/.test(blob)) pick = "hardware";
    else if (/(control|app|dashboard|screen|saas|sync|cloud|software)/.test(blob)) pick = "commercial";
    else if (/(loud|dumb|smart|poster|hard cut|kinetic|viral|punch|contrast)/.test(blob)) pick = "kinetic";
    else if (/(riso|craft|food|warm|paper|artisan|print|cafe|matcha|commerce-promo)/.test(blob)) pick = "tactile";
    else pick = "editorial";
  }
  // If multiple cards share the exact same archetype, differentiate visually using keywords or fallback order
  if (usedSet && usedSet.has(pick)) {
    const blob = ((dir.name || "") + " " + (dir.rationale || "")).toLowerCase();
    const hints = [
      ["hardware", /(board|firmware|hardware|pcb|bench|macro|relay)/],
      ["commercial", /(app|control|screen|sync|machine|saas|ui)/],
      ["kinetic", /(loud|poster|hard cut|dumb|smart|vs|scroll-stopper|bold)/],
      ["tactile", /(paper|print|riso|warm|craft|food|light)/],
      ["editorial", /(night|shift|film|story|lookbook|calm|documentary)/],
    ];
    for (const [cand, re] of hints) {
      if (!usedSet.has(cand) && re.test(blob)) { pick = cand; break; }
    }
    if (usedSet.has(pick)) {
      pick = valid.find((v) => !usedSet.has(v)) || valid[idx % valid.length];
    }
  }
  if (usedSet) usedSet.add(pick);
  return pick;
}

function getCardPolarity(archetype, pal, stylePack) {
  const paperLum = hexLum(pal.paper);
  const inkLum = hexLum(pal.ink);
  // Tactile / light print cards render on the light canvas; dark brands render on dark canvas
  const lightCanvas = (archetype === "tactile" || stylePack === "editorial-lookbook") && paperLum > 0.45 && inkLum < 0.25;
  const bgColor = lightCanvas ? pal.paper : (paperLum < inkLum ? pal.paper : pal.ink);
  const fgColor = lightCanvas ? pal.ink : (paperLum < inkLum ? pal.ink : pal.paper);
  const btnText = hexLum(pal.accent) > 0.42 ? "#0A0A0A" : "#FFFFFF";
  return { lightCanvas, bgColor, fgColor, btnText };
}

function buildVisualStage(archetype, pal, fgColor, btnText, opts) {
  const accent = pal.accent;
  if (archetype === "editorial") {
    return (
      '<div class="stage-editorial" style="--card-accent-soft:' + accent + '44;color:' + fgColor + '">' +
        '<div class="film-vignette"></div>' +
        '<span class="crop-mark" style="top:6px;left:6px;border-top:1.5px solid;border-left:1.5px solid;"></span>' +
        '<span class="crop-mark" style="top:6px;right:6px;border-top:1.5px solid;border-right:1.5px solid;"></span>' +
        '<span class="crop-mark" style="bottom:6px;left:6px;border-bottom:1.5px solid;border-left:1.5px solid;"></span>' +
        '<span class="crop-mark" style="bottom:6px;right:6px;border-bottom:1.5px solid;border-right:1.5px solid;"></span>' +
        '<div class="film-ticks"><span>35MM · F/1.8</span><span>FRAME 01A</span></div>' +
        '<div style="text-align:center;position:relative;z-index:2;padding:8px 0;">' +
          '<div style="width:44px;height:1px;background:' + accent + ';margin:0 auto 6px;"></div>' +
          '<div style="font-family:Instrument Serif,Georgia,serif;font-style:italic;font-size:15px;opacity:0.9;">Gallery Sequence · Atmospheric Hold</div>' +
        '</div>' +
        '<div class="film-ticks"><span>ISO 800</span><span>92 BPM</span></div>' +
      '</div>'
    );
  }
  if (archetype === "hardware") {
    return (
      '<div class="stage-hardware" style="color:' + fgColor + '">' +
        '<svg class="hw-svg" viewBox="0 0 240 84" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<rect x="14" y="10" width="212" height="62" rx="3" stroke="' + fgColor + '" stroke-opacity="0.38" stroke-width="1.2" fill="' + fgColor + '" fill-opacity="0.04"/>' +
          '<rect x="26" y="20" width="66" height="42" stroke="' + accent + '" stroke-width="1.4" fill="' + accent + '" fill-opacity="0.12"/>' +
          '<rect x="34" y="28" width="24" height="24" stroke="' + fgColor + '" stroke-opacity="0.55" stroke-width="1"/>' +
          '<circle cx="74" cy="30" r="4" fill="' + accent + '"/>' +
          '<circle cx="74" cy="46" r="4" stroke="' + fgColor + '" stroke-opacity="0.45"/>' +
          '<path d="M92 31H134M92 41H154M92 51H124" stroke="' + fgColor + '" stroke-opacity="0.45" stroke-width="1.2"/>' +
          '<rect x="158" y="22" width="56" height="38" stroke="' + fgColor + '" stroke-opacity="0.35" stroke-dasharray="3 2"/>' +
          '<circle cx="172" cy="41" r="7" stroke="' + accent + '" stroke-width="1.5"/>' +
          '<circle cx="198" cy="41" r="7" stroke="' + fgColor + '" stroke-opacity="0.5" stroke-width="1.2"/>' +
          '<circle cx="20" cy="16" r="2" fill="' + fgColor + '" fill-opacity="0.4"/><circle cx="220" cy="16" r="2" fill="' + fgColor + '" fill-opacity="0.4"/>' +
          '<circle cx="20" cy="66" r="2" fill="' + fgColor + '" fill-opacity="0.4"/><circle cx="220" cy="66" r="2" fill="' + fgColor + '" fill-opacity="0.4"/>' +
        '</svg>' +
        '<div class="hw-spec-bar"><span>PCB // REV 2.4</span><span style="color:' + accent + '">● 85MM RIM</span><span>120 BPM</span></div>' +
      '</div>'
    );
  }
  if (archetype === "commercial") {
    return (
      '<div class="stage-commercial" style="color:' + fgColor + '">' +
        '<div class="ui-bar"><span class="ui-dots"><i></i><i></i><i></i></span><span style="color:' + accent + '">● LIVE SYNC</span></div>' +
        '<div class="ui-metrics">' +
          '<div class="ui-tile"><small>ACTIVE NODES</small><strong>24 / 24</strong></div>' +
          '<div class="ui-tile"><small>UPTIME</small><strong style="color:' + accent + '">99.98%</strong></div>' +
        '</div>' +
        '<div class="ui-bars">' +
          '<span style="height:42%;background:' + fgColor + ';opacity:0.25"></span>' +
          '<span style="height:68%;background:' + fgColor + ';opacity:0.35"></span>' +
          '<span style="height:55%;background:' + fgColor + ';opacity:0.28"></span>' +
          '<span style="height:88%;background:' + accent + '"></span>' +
          '<span style="height:74%;background:' + fgColor + ';opacity:0.35"></span>' +
          '<span style="height:100%;background:' + accent + '"></span>' +
        '</div>' +
      '</div>'
    );
  }
  if (archetype === "kinetic") {
    // Double backslash: this code lives inside a template literal, so "\s" would be served as "s".
    const ghostWord = (opts.headline || "BOLD").split(/\\s+/)[0].replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 7) || "DROP";
    return (
      '<div class="stage-kinetic" style="color:' + fgColor + '">' +
        '<div class="kinetic-ghost">' + ghostWord + '</div>' +
        '<div class="kinetic-slash" style="background:' + accent + ';color:' + btnText + '">128 BPM // HARD CUT</div>' +
        '<div class="kinetic-ticker">HIGH CONTRAST · ZERO SLOP · BEAT SYNCED · HIGH CONTRAST ·</div>' +
      '</div>'
    );
  }
  // Tactile / Risograph / Print
  const monogram = (opts.eyebrow || "PR").replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "01";
  return (
    '<div class="stage-tactile" style="color:' + fgColor + '">' +
      '<div class="tactile-emblem" style="border-color:' + accent + ';color:' + accent + '">' + monogram + '</div>' +
      '<div style="flex:1;font-family:IBM Plex Mono,monospace;font-size:8.5px;line-height:1.5;opacity:0.85;">' +
        '<div>UNCOATED STOCK</div>' +
        '<div style="color:' + accent + ';font-weight:600;">SPOT INK EDITION</div>' +
        '<div>102 BPM · TACTILE</div>' +
      '</div>' +
    '</div>'
  );
}

function getPosterBackground(archetype, pal, pol) {
  if (pol.lightCanvas) {
    return "linear-gradient(160deg, " + pal.paper + " 0%, " + (pal.surface || pal.paper) + " 100%)";
  }
  if (archetype === "kinetic") {
    return "linear-gradient(155deg, " + pol.bgColor + " 0%, " + pol.bgColor + " 66%, " + pal.accent + "28 100%)";
  }
  if (archetype === "hardware") {
    return "radial-gradient(circle at 82% 18%, " + pal.accent + "24, transparent 48%), linear-gradient(180deg, " + pol.bgColor + " 0%, #07090d 100%)";
  }
  if (archetype === "commercial") {
    return "radial-gradient(circle at 50% 0%, " + pal.accent + "22, transparent 58%), linear-gradient(170deg, #161c24 0%, " + pol.bgColor + " 100%)";
  }
  if (archetype === "editorial") {
    return "radial-gradient(circle at 20% 25%, rgba(255,255,255,0.06), transparent 50%), linear-gradient(180deg, #101318 0%, " + pol.bgColor + " 100%)";
  }
  return "linear-gradient(165deg, " + pol.bgColor + " 0%, #2d1815 48%, " + pol.bgColor + " 100%)";
}

function buildPosterHtml(dir, pal, opts) {
  const archetype = opts.archetype || "commercial";
  const pol = getCardPolarity(archetype, pal, opts.stylePack || dir.stylePack);
  const dialInfo = DIAL_META[archetype] || DIAL_META.commercial;
  // Mirror the Remotion renderer: headlines use typography.display, the accent word uses typography.editorial.
  const preset = TYPO_PRESETS[opts.typographyPreset] || TYPO_PRESETS["heritage-editorial"];
  const headFont = opts.customTypography?.display || preset.display;
  const accentFont = opts.customTypography?.editorial || preset.editorial;
  const accentOnBg = parseFloat(contrast(pal.accent, pol.bgColor)) >= 3.2 ? pal.accent : pol.fgColor;
  const rawHead = escHtml(opts.headline || dir.sample?.headline || "Headline");
  const headText = opts.quoteAccent
    ? rawHead.replace(/(\\S+)$/, '<span style="font-family:' + escHtml(accentFont) + ';font-style:italic;"><span style="color:' + pal.accent + '">&ldquo;</span>$1<span style="color:' + pal.accent + '">&rdquo;</span></span>')
    : rawHead.replace(/(\\S+)$/, '<span style="font-family:' + escHtml(accentFont) + ';color:' + accentOnBg + '">$1</span>');
  const seal = opts.showPriceSeal && opts.price
    ? '<div class="mini-seal" style="background:' + pal.accent + ';color:' + pol.btnText + '">' + escHtml(opts.price) + '</div>'
    : "";
  const goldFrame = archetype === "tactile" ? '<div class="mini-frame"></div>' : "";
  const headClass = "mini-headline" + (archetype === "editorial" ? " is-editorial" : archetype === "kinetic" ? " is-kinetic" : "");
  const ctaClass = "mini-cta cta-" + archetype;
  const safeAccentText = parseFloat(contrast(pal.accent, pol.bgColor)) >= 3.2 ? pal.accent : pol.fgColor;
  const ctaStyle = archetype === "editorial"
    ? "color:" + safeAccentText + ";border-color:" + safeAccentText
    : "background:" + pal.accent + ";color:" + pol.btnText + (archetype === "hardware" ? ";border-color:" + pol.fgColor : "");

  const browserBar = opts.previewFormat === "landing-drop-page" || opts.previewFormat === "interactive-brand-app"
    ? '<div class="preview-browser-bar" style="color:' + pol.fgColor + '"><span>● ● ●</span><span>' + escHtml((opts.eyebrow || "BRAND").toLowerCase().replace(/[^a-z0-9]/g, "")) + '.app</span></div>'
    : "";
  const safeZone = opts.previewFormat === "reel-9x16" ? '<div class="preview-safezone"></div>' : "";
  const timeline = opts.previewFormat === "launch-video-16x9"
    ? '<div class="preview-timeline" style="color:' + pol.fgColor + '"><span>00:00</span><div class="preview-timeline-track"><div class="preview-timeline-fill" style="background:' + pal.accent + '"></div></div><span>00:18 · ' + dialInfo.bpm + ' BPM</span></div>'
    : "";

  const visualStage = buildVisualStage(archetype, pal, pol.fgColor, pol.btnText, opts);
  const compactStage = opts.previewFormat === "launch-video-16x9" ? "" : ('<div class="mini-visual-stage">' + visualStage + '</div>');

  return {
    bg: getPosterBackground(archetype, pal, pol),
    html:
      browserBar +
      safeZone +
      goldFrame +
      seal +
      '<div class="mini-eyebrow-row" style="color:' + pol.fgColor + '">' +
        '<span class="mini-eyebrow">' + escHtml(opts.eyebrow || dir.sample?.eyebrow || "DROP 001") + '</span>' +
        '<span class="mini-dial-tag" style="color:' + safeAccentText + ';border-color:' + safeAccentText + '">' + dialInfo.cue + '</span>' +
      '</div>' +
      compactStage +
      '<div class="mini-copy-block">' +
        '<h3 class="' + headClass + '" style="font-family:' + escHtml(headFont) + ';color:' + pol.fgColor + '">' + headText + '</h3>' +
        '<p class="mini-sub" style="color:' + pol.fgColor + '">' + escHtml(opts.subline || dir.sample?.subline || "") + '</p>' +
        '<span class="' + ctaClass + '" style="' + ctaStyle + '">' + escHtml(dir.sample?.ctaLabel || "SWIPE →") + '</span>' +
      '</div>' +
      timeline,
  };
}

// Compute distinct visual archetype per card once on load
const usedArchetypes = new Set();
const cardArchetypes = directions.map((dir, idx) => inferArchetype(dir, idx, usedArchetypes));

function renderCards() {
  const grid = document.getElementById("cards-grid");
  grid.innerHTML = "";
  directions.forEach((dir, idx) => {
    const archetype = cardArchetypes[idx];
    // The pill reports the dial that will actually be locked (authored), not the visual variety archetype.
    const dialInfo = DIAL_META[dir.energyDial] || DIAL_META[archetype] || DIAL_META.commercial;
    const card = document.createElement("div");
    const isSelected = dir.id === state.directionId;
    card.className = "dir-card" + (isSelected ? " selected" : "");
    card.setAttribute("role", "radio");
    card.setAttribute("aria-checked", isSelected ? "true" : "false");
    card.setAttribute("aria-label", dir.name || "Direction " + (idx + 1));
    card.tabIndex = isSelected || (!state.directionId && idx === 0) ? 0 : -1;
    const built = buildPosterHtml(dir, dir.palette, {
      archetype,
      stylePack: dir.stylePack,
      typographyPreset: dir.typographyPreset,
      customTypography: dir.customTypography,
      quoteAccent: dir.quoteAccent,
      showPriceSeal: dir.showPriceSeal,
      price: dir.sample?.priceBadge || state.price,
      eyebrow: dir.sample?.eyebrow,
      headline: dir.sample?.headline,
      subline: dir.sample?.subline,
    });
    const gradeFilter = dir.photoGrade === "monochrome-35mm" ? "grayscale(1) contrast(1.12)" : dir.photoGrade === "warm-film" ? "sepia(0.14) saturate(1.1)" : "none";
    card.innerHTML =
      '<div class="mini-poster" style="background:' + built.bg + ';filter:' + gradeFilter + '">' +
        built.html +
      '</div>' +
      '<div class="card-meta-top">' +
        '<span class="card-name">' + escHtml(dir.name) + '</span>' +
        (dir.recommended ? '<span class="rec-badge">Recommended</span>' : '') +
      '</div>' +
      '<p class="card-rationale">' + escHtml(dir.rationale) + '</p>' +
      '<div class="card-footer-row">' +
        '<div class="swatch-row">' +
          '<span class="swatch-chip" style="background:' + dir.palette.paper + '" title="Canvas: ' + dir.palette.paper + '"></span>' +
          '<span class="swatch-chip" style="background:' + dir.palette.ink + '" title="Ink: ' + dir.palette.ink + '"></span>' +
          '<span class="swatch-chip" style="background:' + dir.palette.accent + '" title="Accent: ' + dir.palette.accent + '"></span>' +
        '</div>' +
        '<div class="meta-pills">' +
          '<span class="meta-pill">' + dialInfo.label + ' · ' + dialInfo.bpm + ' BPM</span>' +
        '</div>' +
      '</div>';
    card.addEventListener("click", () => selectDirection(dir, archetype));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        selectDirection(dir, archetype, true);
      } else if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
        const next = (idx + step + directions.length) % directions.length;
        selectDirection(directions[next], cardArchetypes[next], true);
      }
    });
    grid.appendChild(card);
  });
}

function triggerMotionReplay() {
  const poster = document.getElementById("live-poster");
  if (!poster) return;
  poster.classList.remove("motion-editorial", "motion-hardware", "motion-commercial", "motion-kinetic", "motion-tactile");
  void poster.offsetWidth;
  poster.classList.add("motion-" + (state.energyDial || "commercial"));
}

function renderLivePreview(replay = false) {
  const poster = document.getElementById("live-poster");
  const dir = directions.find((d) => d.id === state.directionId) || directions[0];
  const archetype = state.energyDial || "commercial";
  const built = buildPosterHtml(dir, state.palette, {
    archetype,
    stylePack: state.stylePack,
    typographyPreset: state.typographyPreset,
    customTypography: state.customTypography,
    quoteAccent: state.quoteAccent,
    showPriceSeal: state.showPriceSeal,
    price: state.price,
    eyebrow: state.brandName.toUpperCase(),
    headline: state.product || dir.sample?.headline,
    subline: dir.sample?.subline,
    previewFormat: state.format,
  });

  poster.className = "mini-poster";
  if (state.format === "launch-video-16x9") poster.classList.add("aspect-16x9");
  else if (state.format === "reel-9x16") poster.classList.add("aspect-9x16");
  else if (state.format === "landing-drop-page" || state.format === "interactive-brand-app") poster.classList.add("aspect-web");

  const gradeFilter = state.photoGrade === "monochrome-35mm" ? "grayscale(1) contrast(1.12)" : state.photoGrade === "warm-film" ? "sepia(0.14) saturate(1.1)" : "none";
  poster.style.background = built.bg;
  poster.style.filter = gradeFilter;
  poster.innerHTML = built.html;
  if (replay) triggerMotionReplay();

  document.getElementById("hex-paper").textContent = state.palette.paper.toUpperCase();
  document.getElementById("hex-ink").textContent = state.palette.ink.toUpperCase();
  document.getElementById("hex-accent").textContent = state.palette.accent.toUpperCase();

  const sugs = [];
  const cRatio = parseFloat(contrast(state.palette.paper, state.palette.ink));
  if (cRatio < 4.5) {
    sugs.push('<li class="sug-warn">Low Canvas/Ink contrast (' + cRatio + ':1). Darken Ink or lighten Canvas above 4.5:1 for mobile readability.</li>');
  } else {
    sugs.push('<li class="sug-ok">Strong Canvas/Ink readability (' + cRatio + ':1 WCAG AA+ pass).</li>');
  }

  if (state.stylePack === "commerce-promo" && state.quoteAccent) {
    sugs.push('<li class="sug-warn">Tip: Turning OFF streetwear quotation accents keeps food &amp; retail promos warmer and less fashion-editorial.</li>');
  }
  if (state.stylePack === "commerce-promo" && state.photoGrade === "monochrome-35mm") {
    sugs.push('<li class="sug-warn">Tip: Food &amp; seasonal products usually convert better in Rich Full Color or Warm Analog Film than B&amp;W.</li>');
  }
  if (state.price && !state.showPriceSeal) {
    sugs.push('<li>You entered a price (' + escHtml(state.price) + ') — enabling the bold Price Seal on Slide 1 boosts scroll-stop conversion.</li>');
  }
  if (state.format === "3-slide-promo") {
    sugs.push('<li>3-Slide Promo Arc: Slide 1 Craving Hero + Price → Slide 2 Menu/Offer → Slide 3 How to Order (' + escHtml(state.dmKeyword) + ').</li>');
  } else if (state.format === "5-7-slide-carousel") {
    sugs.push('<li>Editorial Carousel Arc: Cover Hook → 3–5 Focused Plates (1 hero idea per slide) → Clean Monogram CTA.</li>');
  } else if (state.format === "reel-9x16") {
    sugs.push('<li>9:16 TikTok/Reel Spec: Keep key text inside safe zones (away from top/bottom UI) with fast 2–3s visual cuts.</li>');
  } else if (state.format === "launch-video-16x9") {
    sugs.push('<li>16:9 Launch Video Arc: 3s Visual Hook → Problem Tension → Live Product Reveal → Proof → Brand End Card.</li>');
  } else if (state.format === "landing-drop-page") {
    sugs.push('<li>Drop Page Spec: Mobile-first 390x844 above-the-fold CTA + Netlify Forms email/order capture using these exact CSS tokens.</li>');
  } else if (state.format === "interactive-brand-app") {
    sugs.push('<li>Brand App Spec: Map these exact palette &amp; font tokens into CSS variables so the interactive app matches your social identity 1:1.</li>');
  } else if (state.format === "full-brand-launch") {
    sugs.push('<li>Full Launch Spec: One Brand Project File powers your Carousel + 9:16 Reel + Mobile Drop Page + DM Automation together.</li>');
  }
  document.getElementById("suggestions-list").innerHTML = sugs.join("");
}

function syncInputs() {
  document.getElementById("in-brand").value = state.brandName;
  document.getElementById("in-handle").value = state.handle;
  document.getElementById("in-product").value = state.product;
  document.getElementById("in-price").value = state.price;
  document.getElementById("in-keyword").value = state.dmKeyword;
  document.getElementById("col-paper").value = state.palette.paper;
  document.getElementById("col-ink").value = state.palette.ink;
  document.getElementById("col-accent").value = state.palette.accent;
  document.getElementById("in-typo").value = state.typographyPreset;
  document.getElementById("in-grade").value = state.photoGrade;
  document.getElementById("in-energy").value = state.energyDial;
  document.getElementById("in-format").value = state.format;
  document.getElementById("chk-price").checked = state.showPriceSeal;
  document.getElementById("chk-quotes").checked = state.quoteAccent;
}

function selectDirection(dir, resolvedArchetype, keepFocus = false) {
  state.directionId = dir.id;
  state.directionName = dir.name;
  state.stylePack = dir.stylePack;
  state.palette = { ...dir.palette };
  state.typographyPreset = dir.typographyPreset;
  state.customTypography = dir.customTypography ? { ...dir.customTypography } : null;
  state.logo = dir.logo ? { ...dir.logo } : null;
  state.absorbedFrom = Array.isArray(dir.absorbedFrom) ? [...dir.absorbedFrom] : [];
  state.photoGrade = dir.photoGrade;
  // The authored dial wins; the inferred archetype only fills in when the direction has none.
  state.energyDial = dir.energyDial || resolvedArchetype || "commercial";
  state.format = dir.format;
  state.quoteAccent = Boolean(dir.quoteAccent);
  state.showPriceSeal = Boolean(dir.showPriceSeal);
  state.visualAnchorPrefix = dir.visualAnchorPrefix || "";
  syncInputs();
  renderCards();
  renderLivePreview(true);
  if (keepFocus) {
    const cards = document.querySelectorAll("#cards-grid .dir-card");
    const i = directions.indexOf(dir);
    if (cards[i]) cards[i].focus();
  }
}

document.getElementById("replay-motion-btn").addEventListener("click", () => triggerMotionReplay());
document.getElementById("in-brand").addEventListener("input", (e) => { state.brandName = e.target.value; e.target.removeAttribute("aria-invalid"); renderLivePreview(); });
document.getElementById("in-handle").addEventListener("input", (e) => { state.handle = e.target.value.trim(); });
document.getElementById("in-product").addEventListener("input", (e) => { state.product = e.target.value; renderLivePreview(); });
document.getElementById("in-price").addEventListener("input", (e) => { state.price = e.target.value; renderLivePreview(); });
document.getElementById("in-keyword").addEventListener("input", (e) => { state.dmKeyword = e.target.value.toUpperCase(); renderLivePreview(); });
document.getElementById("col-paper").addEventListener("input", (e) => { state.palette.paper = e.target.value; renderLivePreview(); });
document.getElementById("col-ink").addEventListener("input", (e) => { state.palette.ink = e.target.value; renderLivePreview(); });
document.getElementById("col-accent").addEventListener("input", (e) => { state.palette.accent = e.target.value; renderLivePreview(); });
document.getElementById("in-typo").addEventListener("change", (e) => { state.typographyPreset = e.target.value; state.customTypography = null; renderLivePreview(); });
document.getElementById("in-grade").addEventListener("change", (e) => { state.photoGrade = e.target.value; renderLivePreview(); });
document.getElementById("in-energy").addEventListener("change", (e) => { state.energyDial = e.target.value; renderLivePreview(true); });
document.getElementById("in-format").addEventListener("change", (e) => { state.format = e.target.value; renderLivePreview(); });
document.getElementById("chk-price").addEventListener("change", (e) => { state.showPriceSeal = e.target.checked; renderLivePreview(); });
document.getElementById("chk-quotes").addEventListener("change", (e) => { state.quoteAccent = e.target.checked; renderLivePreview(); });
document.getElementById("in-notes").addEventListener("input", (e) => { state.customInstructions = e.target.value; });
document.getElementById("in-anti").addEventListener("input", (e) => { state.antiReferences = e.target.value; });

document.getElementById("lock-btn").addEventListener("click", async () => {
  const btn = document.getElementById("lock-btn");
  const banner = document.getElementById("locked-banner");
  if (!String(state.brandName || "").trim()) {
    const input = document.getElementById("in-brand");
    input.setAttribute("aria-invalid", "true");
    input.focus();
    alert("Enter your brand name before locking.");
    return;
  }
  btn.disabled = true;
  btn.textContent = "SAVING ART DIRECTION...";
  try {
    const res = await fetch("/api/lock", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Studio-Token": LOCK_TOKEN },
      body: JSON.stringify(state),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Save failed");
    btn.hidden = true;
    banner.hidden = false;
    banner.innerHTML =
      "<strong>ART DIRECTION LOCKED ✓</strong><br/>Saved <code>brand.tokens.json</code>, <code>BRAND.md</code>, and <code>art-direction-selection.json</code>.<br/>You can close this tab — your agent has everything it needs to build your campaign.";
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "LOCK ART DIRECTION & SAVE ->";
    alert("Could not save selection: " + err.message);
  }
});

const initialIdx = directions.indexOf(selectedDir);
if (initialIdx >= 0 && !selectedDir.energyDial && cardArchetypes[initialIdx]) {
  state.energyDial = cardArchetypes[initialIdx];
}
syncInputs();
renderCards();
renderLivePreview();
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
export function startPickerServer({ outDir, proposals = DEFAULT_PROPOSALS, proposalsDir = null, port = 4173, onLocked }) {
  // Previews and sounds resolve against the proposals file's folder; without one they are dropped.
  const { proposals: normalized, media, warnings: mediaWarnings } = resolveDirectionMedia(proposals, proposalsDir);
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
          "style-src 'unsafe-inline' https://fonts.googleapis.com",
          "font-src https://fonts.gstatic.com",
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

export async function runCli(args = process.argv.slice(2)) {
  const getArg = (flag) => {
    const idx = args.indexOf(flag);
    return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : null;
  };

  const outArg = getArg("--out");
  const outDir = outArg
    ? path.resolve(process.cwd(), outArg)
    : path.join(process.cwd(), "content-studio", "brand");
  const proposalsArg = getArg("--proposals");
  const portArg = Number(getArg("--port") || 4173);
  if (!Number.isInteger(portArg) || portArg < 0 || portArg > 65535) {
    console.error(`--port must be an integer between 0 and 65535 (got "${getArg("--port")}")`);
    process.exitCode = 2;
    return;
  }
  const noOpen = args.includes("--no-open");

  let proposals = DEFAULT_PROPOSALS;
  let proposalsDir = null;
  if (proposalsArg) {
    const proposalsPath = path.resolve(process.cwd(), proposalsArg);
    if (!fs.existsSync(proposalsPath)) {
      console.error(`Proposals file not found: ${proposalsPath}`);
      process.exitCode = 2;
      return;
    }
    proposals = readJsonFile(proposalsPath);
    proposalsDir = path.dirname(proposalsPath);
  }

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
  const previewMode = (running.previewCount || 0) > 0;
  console.log(
    previewMode
      ? `Showing ${running.previewCount} previews. Waiting for you to click "Lock this look" in the browser...`
      : `Waiting for you to click "LOCK ART DIRECTION & SAVE" in the browser...`
  );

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
