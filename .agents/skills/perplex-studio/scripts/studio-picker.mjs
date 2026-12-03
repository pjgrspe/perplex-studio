#!/usr/bin/env node
/**
 * PERPLEX Studios — Interactive Visual Art-Direction Picker (Zero Dependencies)
 *
 * Launches a local browser UI so users can SEE tailored visual directions side-by-side,
 * customize palette/typography/photo-grade/format live, review smart contrast & niche
 * recommendations, type custom art-direction notes & anti-references, and click
 * "LOCK ART DIRECTION" to save brand.tokens.json + BRAND.md + art-direction-selection.json.
 *
 * Usage:
 *   node content-studio/scripts/studio-picker.mjs [--out <dir>] [--proposals <file.json>] [--port 4173] [--no-open]
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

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
        priceBadge: "₱70",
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
        priceBadge: "₱70",
        ctaLabel: "GRAB YOURS →",
      },
      visualAnchorPrefix:
        "Vibrant candid night-market editorial photography, rich saturated natural color, crisp flash pop against moody evening lights, authentic tactile energy, zero text, zero watermarks",
    },
  ],
};

export const TYPOGRAPHY_PRESETS = {
  "heritage-editorial": {
    label: "Heritage Editorial (Instrument Serif + Inter)",
    display: "'Inter Tight', sans-serif",
    editorial: "'Instrument Serif', Georgia, serif",
    sans: "'Inter', sans-serif",
    mono: "'IBM Plex Mono', monospace",
  },
  "streetwear-editorial": {
    label: "Streetwear Editorial (Inter Tight + Italic Serif + Mono)",
    display: "'Inter Tight', sans-serif",
    editorial: "'Instrument Serif', Georgia, serif",
    sans: "'Inter', sans-serif",
    mono: "'IBM Plex Mono', monospace",
  },
  "modern-tech": {
    label: "Sharp Modern Tech (Inter Tight + Inter + Mono)",
    display: "'Inter Tight', sans-serif",
    editorial: "'Inter Tight', sans-serif",
    sans: "'Inter', sans-serif",
    mono: "'IBM Plex Mono', monospace",
  },
  "bold-pop": {
    label: "Bold Pop Poster (Heavy Display + Clean Sans)",
    display: "'Inter Tight', sans-serif",
    editorial: "'Instrument Serif', Georgia, serif",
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
  return HEX_RE.test(String(val || "").trim()) ? String(val).trim().toUpperCase() : fallback;
}

export function buildBrandArtifacts(selection) {
  const brandName = String(selection.brandName || "My Studio Brand").trim();
  const handleRaw = String(selection.handle || "@mybrand").trim();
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
  const customTypo = selection.customTypography && typeof selection.customTypography === "object"
    ? selection.customTypography
    : null;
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
    wordmark: `${brandName.toUpperCase()}™`,
    handle,
    aesthetic: String(selection.directionId || "custom-direction"),
    energyDial: energyKey,
    stylePack: String(selection.stylePack || "commerce-promo"),
    ...(selection.logo && typeof selection.logo === "object" && (selection.logo.ink || selection.logo.light)
      ? {
          logo: {
            ...(selection.logo.ink ? { ink: String(selection.logo.ink) } : {}),
            ...(selection.logo.light ? { light: String(selection.logo.light) } : {}),
          },
        }
      : {}),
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
      followLeft: `${brandName.toUpperCase()}™`,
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
      : `> Locked via PERPLEX Studios Interactive Art-Direction Picker`,
    "",
    "## Core Offer & Identity",
    `- **Brand Name:** ${brandName} (${handle})`,
    `- **Product / Offer:** ${product || "TBD"}${price ? ` (${price})` : ""}`,
    `- **Chosen Direction:** ${selection.directionName || selection.directionId || "Custom"} (\`${tokens.stylePack}\`)`,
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

function renderPickerHtml(proposals) {
  const safeDataJson = JSON.stringify(proposals)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>PERPLEX Studios — Art-Direction Picker</title>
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
  transition: border-color 140ms ease, transform 140ms ease;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dir-card:hover {
  border-color: var(--line-hi);
  transform: translateY(-2px);
}
.dir-card.selected {
  border-color: #ffffff;
  box-shadow: 0 0 0 1px #ffffff;
}
.mini-poster {
  aspect-ratio: 4 / 5;
  width: 100%;
  padding: 18px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  position: relative;
  overflow: hidden;
  border: 1px solid rgba(255,255,255,0.08);
}
.mini-frame {
  position: absolute;
  inset: 10px;
  border: 1px solid rgba(212,163,74,0.42);
  pointer-events: none;
}
.mini-eyebrow {
  font-family: "IBM Plex Mono", monospace;
  font-size: 9.5px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  opacity: 0.85;
  position: relative;
  z-index: 2;
}
.mini-seal {
  position: absolute;
  top: 34px;
  right: 18px;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-family: "Inter Tight", sans-serif;
  font-weight: 700;
  font-size: 20px;
  color: #ffffff;
  border: 2px solid #d4a34a;
  transform: rotate(6deg);
  z-index: 3;
}
.mini-headline {
  margin: 0;
  font-size: 28px;
  line-height: 0.96;
  position: relative;
  z-index: 2;
}
.mini-sub {
  margin: 8px 0 0;
  font-size: 11.5px;
  line-height: 1.35;
  opacity: 0.84;
  position: relative;
  z-index: 2;
}
.mini-cta {
  margin-top: 12px;
  padding: 6px 10px;
  font-family: "IBM Plex Mono", monospace;
  font-size: 9.5px;
  font-weight: 600;
  letter-spacing: 0.12em;
  display: inline-block;
  position: relative;
  z-index: 2;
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
.swatch-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.swatch-chip {
  width: 18px;
  height: 18px;
  border: 1px solid rgba(255,255,255,0.28);
}

/* Right Customizer Panel */
.customizer {
  background: var(--panel);
  border: 1px solid var(--line);
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  height: fit-content;
}
.live-preview-wrap {
  display: grid;
  grid-template-columns: 196px 1fr;
  gap: 16px;
  align-items: stretch;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line);
}
.live-preview-wrap .mini-seal {
  width: 44px;
  height: 44px;
  font-size: 13px;
  top: 26px;
  right: 14px;
}
.live-preview-wrap .mini-headline {
  font-size: 21px;
}
.live-preview-wrap .mini-sub {
  font-size: 10.5px;
}
@media (max-width: 560px) {
  .live-preview-wrap { grid-template-columns: 1fr; }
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
    <span>PERPLEX STUDIOS // ART-DIRECTION PICKER</span>
  </div>
  <div class="top-hint">Pick a visual direction, tweak live, add instructions, then lock it in.</div>
</header>

<main class="layout">
  <section>
    <p class="section-title">01 / Visual Directions — Click Any Option to Preview</p>
    <div id="cards-grid" class="cards-grid"></div>
  </section>

  <aside class="customizer">
    <p class="section-title" style="margin:0">02 / Live Preview & Custom Controls</p>

    <div class="live-preview-wrap">
      <div id="live-poster" class="mini-poster"></div>
      <div style="display:flex;flex-direction:column;gap:10px;justify-content:center;">
        <div class="field">
          <label for="in-brand">Brand Name</label>
          <input id="in-brand" type="text" />
        </div>
        <div class="field">
          <label for="in-product">Product / Offer</label>
          <input id="in-product" type="text" />
        </div>
        <div class="field-grid">
          <div class="field">
            <label for="in-price">Price / Badge</label>
            <input id="in-price" type="text" placeholder="e.g. ₱70 or FREE" />
          </div>
          <div class="field">
            <label for="in-keyword">DM Keyword</label>
            <input id="in-keyword" type="text" placeholder="e.g. PUTO" />
          </div>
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
          <option value="heritage-editorial">Heritage Editorial (Warm Serif + Clean Sans)</option>
          <option value="streetwear-editorial">Streetwear Editorial (Tight Sans + Italic Serif)</option>
          <option value="modern-tech">Sharp Modern Tech (Geometric + Mono)</option>
          <option value="bold-pop">Bold Pop Poster (Heavy Display)</option>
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
      <textarea id="in-notes" placeholder="e.g., Make the ₱70 price huge on Slide 1, warm Simbang Gabi lighting, emphasize pickup &amp; delivery slots..."></textarea>
    </div>

    <div class="field">
      <label for="in-anti">Anti-References (What to Ban)</label>
      <textarea id="in-anti" placeholder="e.g., No orange, no monochrome streetwear quotes, no generic Canva clipart..."></textarea>
    </div>

    <button id="lock-btn" type="button" class="lock-btn">LOCK ART DIRECTION &amp; SAVE &rarr;</button>
    <div id="locked-banner" class="locked-banner" hidden></div>
  </aside>
</main>

<script>
const PROPOSALS = ${safeDataJson};
const directions = PROPOSALS.directions || [];
let selectedDir = directions.find((d) => d.recommended) || directions[0];

const state = {
  directionId: selectedDir.id,
  directionName: selectedDir.name,
  stylePack: selectedDir.stylePack,
  brandName: PROPOSALS.brandName || PROPOSALS.projectTitle || "My Brand",
  handle: PROPOSALS.handle || "@mybrand",
  product: PROPOSALS.product || "",
  price: PROPOSALS.price || selectedDir.sample?.priceBadge || "",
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

function buildPosterHtml(dir, pal, opts) {
  const isFood = dir.stylePack === "commerce-promo";
  const isHeritage = opts.typographyPreset === "heritage-editorial";
  const headFont = isHeritage ? "'Instrument Serif', Georgia, serif" : "'Inter Tight', sans-serif";
  const bg = isFood
    ? "linear-gradient(165deg, " + pal.ink + " 0%, #2d1815 48%, " + pal.ink + " 100%)"
    : "linear-gradient(165deg, #1b1b1e 0%, " + pal.ink + " 100%)";
  const rawHead = opts.headline || dir.sample?.headline || "Headline";
  const headText = opts.quoteAccent
    ? rawHead.replace(/(\\S+)$/, '<span style="font-family:\\'Instrument Serif\\',serif;font-style:italic;"><span style="color:' + pal.accent + '">&ldquo;</span>$1<span style="color:' + pal.accent + '">&rdquo;</span></span>')
    : rawHead;
  const seal = opts.showPriceSeal && opts.price
    ? '<div class="mini-seal" style="background:' + pal.accent + '">' + opts.price + '</div>'
    : "";
  const goldFrame = isFood ? '<div class="mini-frame"></div>' : "";
  return (
    goldFrame +
    seal +
    '<div class="mini-eyebrow" style="color:' + pal.paper + '">' + (opts.eyebrow || dir.sample?.eyebrow || "DROP 001") + '</div>' +
    '<div>' +
      '<h3 class="mini-headline" style="font-family:' + headFont + ';color:' + pal.paper + '">' + headText + '</h3>' +
      '<p class="mini-sub" style="color:' + pal.paper + '">' + (opts.subline || dir.sample?.subline || "") + '</p>' +
      '<span class="mini-cta" style="background:' + pal.accent + ';color:#fff">' + (dir.sample?.ctaLabel || "SWIPE →") + '</span>' +
    '</div>'
  );
}

function renderCards() {
  const grid = document.getElementById("cards-grid");
  grid.innerHTML = "";
  directions.forEach((dir) => {
    const card = document.createElement("div");
    card.className = "dir-card" + (dir.id === state.directionId ? " selected" : "");
    const posterBg = dir.stylePack === "commerce-promo"
      ? "linear-gradient(165deg, " + dir.palette.ink + " 0%, #321a16 48%, " + dir.palette.ink + " 100%)"
      : "linear-gradient(165deg, #222226 0%, " + dir.palette.ink + " 100%)";
    card.innerHTML =
      '<div class="mini-poster" style="background:' + posterBg + '">' +
        buildPosterHtml(dir, dir.palette, {
          typographyPreset: dir.typographyPreset,
          quoteAccent: dir.quoteAccent,
          showPriceSeal: dir.showPriceSeal,
          price: dir.sample?.priceBadge || state.price,
        }) +
      '</div>' +
      '<div class="card-meta-top">' +
        '<span class="card-name">' + dir.name + '</span>' +
        (dir.recommended ? '<span class="rec-badge">Recommended</span>' : '') +
      '</div>' +
      '<p class="card-rationale">' + dir.rationale + '</p>' +
      '<div class="swatch-row">' +
        '<span class="swatch-chip" style="background:' + dir.palette.paper + '" title="Paper"></span>' +
        '<span class="swatch-chip" style="background:' + dir.palette.ink + '" title="Ink"></span>' +
        '<span class="swatch-chip" style="background:' + dir.palette.accent + '" title="Accent"></span>' +
      '</div>';
    card.addEventListener("click", () => selectDirection(dir));
    grid.appendChild(card);
  });
}

function renderLivePreview() {
  const poster = document.getElementById("live-poster");
  const dir = directions.find((d) => d.id === state.directionId) || directions[0];
  poster.style.background = state.stylePack === "commerce-promo"
    ? "linear-gradient(165deg, " + state.palette.ink + " 0%, #321a16 48%, " + state.palette.ink + " 100%)"
    : "linear-gradient(165deg, #222226 0%, " + state.palette.ink + " 100%)";
  poster.innerHTML = buildPosterHtml(dir, state.palette, {
    typographyPreset: state.typographyPreset,
    quoteAccent: state.quoteAccent,
    showPriceSeal: state.showPriceSeal,
    price: state.price,
    eyebrow: state.brandName.toUpperCase(),
    headline: state.product || dir.sample?.headline,
    subline: dir.sample?.subline,
  });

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
    sugs.push('<li>You entered a price (' + state.price + ') — enabling the bold Price Seal on Slide 1 boosts scroll-stop conversion.</li>');
  }
  if (state.format === "3-slide-promo") {
    sugs.push('<li>3-Slide Promo Arc: Slide 1 Craving Hero + Price → Slide 2 Menu/Offer → Slide 3 How to Order (' + state.dmKeyword + ').</li>');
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

function selectDirection(dir) {
  state.directionId = dir.id;
  state.directionName = dir.name;
  state.stylePack = dir.stylePack;
  state.palette = { ...dir.palette };
  state.typographyPreset = dir.typographyPreset;
  state.customTypography = dir.customTypography ? { ...dir.customTypography } : null;
  state.logo = dir.logo ? { ...dir.logo } : null;
  state.absorbedFrom = Array.isArray(dir.absorbedFrom) ? [...dir.absorbedFrom] : [];
  state.photoGrade = dir.photoGrade;
  state.energyDial = dir.energyDial || "commercial";
  state.format = dir.format;
  state.quoteAccent = Boolean(dir.quoteAccent);
  state.showPriceSeal = Boolean(dir.showPriceSeal);
  state.visualAnchorPrefix = dir.visualAnchorPrefix || "";
  if (!state.price && dir.sample?.priceBadge) state.price = dir.sample.priceBadge;
  syncInputs();
  renderCards();
  renderLivePreview();
}

document.getElementById("in-brand").addEventListener("input", (e) => { state.brandName = e.target.value; renderLivePreview(); });
document.getElementById("in-product").addEventListener("input", (e) => { state.product = e.target.value; renderLivePreview(); });
document.getElementById("in-price").addEventListener("input", (e) => { state.price = e.target.value; renderLivePreview(); });
document.getElementById("in-keyword").addEventListener("input", (e) => { state.dmKeyword = e.target.value.toUpperCase(); renderLivePreview(); });
document.getElementById("col-paper").addEventListener("input", (e) => { state.palette.paper = e.target.value; renderLivePreview(); });
document.getElementById("col-ink").addEventListener("input", (e) => { state.palette.ink = e.target.value; renderLivePreview(); });
document.getElementById("col-accent").addEventListener("input", (e) => { state.palette.accent = e.target.value; renderLivePreview(); });
document.getElementById("in-typo").addEventListener("change", (e) => { state.typographyPreset = e.target.value; state.customTypography = null; renderLivePreview(); });
document.getElementById("in-grade").addEventListener("change", (e) => { state.photoGrade = e.target.value; renderLivePreview(); });
document.getElementById("in-energy").addEventListener("change", (e) => { state.energyDial = e.target.value; renderLivePreview(); });
document.getElementById("in-format").addEventListener("change", (e) => { state.format = e.target.value; renderLivePreview(); });
document.getElementById("chk-price").addEventListener("change", (e) => { state.showPriceSeal = e.target.checked; renderLivePreview(); });
document.getElementById("chk-quotes").addEventListener("change", (e) => { state.quoteAccent = e.target.checked; renderLivePreview(); });
document.getElementById("in-notes").addEventListener("input", (e) => { state.customInstructions = e.target.value; });
document.getElementById("in-anti").addEventListener("input", (e) => { state.antiReferences = e.target.value; });

document.getElementById("lock-btn").addEventListener("click", async () => {
  const btn = document.getElementById("lock-btn");
  const banner = document.getElementById("locked-banner");
  btn.disabled = true;
  btn.textContent = "SAVING ART DIRECTION...";
  try {
    const res = await fetch("/api/lock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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

syncInputs();
renderCards();
renderLivePreview();
</script>
</body>
</html>`;
}

export function startPickerServer({ outDir, proposals = DEFAULT_PROPOSALS, port = 4173, onLocked }) {
  const html = renderPickerHtml(proposals);

  const server = http.createServer((req, res) => {
    const urlPath = (req.url || "/").split("?")[0];

    if (req.method === "GET" && urlPath === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
      return;
    }

    if (req.method === "GET" && urlPath === "/api/proposals") {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(proposals));
      return;
    }

    if (req.method === "POST" && urlPath === "/api/lock") {
      let body = "";
      req.on("data", (chunk) => {
        body += chunk;
        if (body.length > 1024 * 1024) {
          res.writeHead(413, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Payload too large" }));
          req.destroy();
        }
      });
      req.on("end", () => {
        try {
          const selection = JSON.parse(body || "{}");
          const { tokens, brandMarkdown, selectionRecord } = buildBrandArtifacts(selection);
          fs.mkdirSync(outDir, { recursive: true });
          const tokensPath = path.join(outDir, "brand.tokens.json");
          const brandMdPath = path.join(outDir, "BRAND.md");
          const selectionPath = path.join(outDir, "art-direction-selection.json");

          fs.writeFileSync(tokensPath, JSON.stringify(tokens, null, 2) + "\n", "utf8");
          fs.writeFileSync(brandMdPath, brandMarkdown, "utf8");
          fs.writeFileSync(selectionPath, JSON.stringify(selectionRecord, null, 2) + "\n", "utf8");

          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(
            JSON.stringify({
              ok: true,
              files: { tokensPath, brandMdPath, selectionPath },
            })
          );

          if (typeof onLocked === "function") {
            onLocked({ tokensPath, brandMdPath, selectionPath, selectionRecord });
          }
        } catch (err) {
          res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ error: err.message }));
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
      const actualPort = typeof addr === "object" && addr ? addr.port : port;
      resolve({ server, port: actualPort, url: `http://127.0.0.1:${actualPort}` });
    });
  });
}

function openBrowser(url) {
  if (process.platform === "win32") {
    spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore" }).unref();
  } else if (process.platform === "darwin") {
    spawn("open", [url], { detached: true, stdio: "ignore" }).unref();
  } else {
    spawn("xdg-open", [url], { detached: true, stdio: "ignore" }).unref();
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
  const noOpen = args.includes("--no-open");

  let proposals = DEFAULT_PROPOSALS;
  if (proposalsArg) {
    const proposalsPath = path.resolve(process.cwd(), proposalsArg);
    proposals = JSON.parse(fs.readFileSync(proposalsPath, "utf8"));
  }

  let running;
  const handleLocked = ({ tokensPath, brandMdPath, selectionPath }) => {
    console.log(`\n[locked] Art direction saved:`);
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
      port: portArg,
      onLocked: handleLocked,
    });
  } catch (err) {
    if (err && err.code === "EADDRINUSE") {
      running = await startPickerServer({
        outDir,
        proposals,
        port: 0,
        onLocked: handleLocked,
      });
    } else {
      throw err;
    }
  }

  console.log(`\nStudio Art-Direction Picker running at: ${running.url}`);
  console.log(`Saving locked selection into: ${outDir}`);
  console.log(`Waiting for you to click "LOCK ART DIRECTION & SAVE" in the browser...`);

  if (!noOpen) {
    openBrowser(running.url);
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  await runCli();
}
