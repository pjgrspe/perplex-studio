#!/usr/bin/env node
/**
 * PERPLEX Studios — Deterministic Campaign & Anti-Slop Copy Linter
 *
 * Enforces brand rules mechanically before any Remotion render runs:
 *  - Valid brand.tokens.json palette & rules
 *  - Valid 01_brief.json, 02_storyboard.json, 03_copy.json, caption.txt
 *  - Zero em-dashes / en-dashes (— / –)
 *  - Zero banned AI cliché words
 *  - Strict word budgets per headline & slide body
 *  - Single accent word rule (1 word, verbatim in headline)
 *  - Bold phrase verbatim check
 *  - DM keyword + P.S. line check in caption.txt
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const VALID_TEMPLATES = new Set([
  "cover-hook",
  "step-card",
  "terminal-proof",
  "before-after",
  "cta-closer",
  "arthouse-cover",
  "arthouse-gallery-plate",
  "arthouse-split-editorial",
  "arthouse-ink-poster",
  "arthouse-manuscript",
  "arthouse-cinema-bleed",
  "arthouse-monolith",
  "arthouse-cta",
  "promo-hero",
  "promo-menu",
  "promo-order",
  "riso-poster",
  "brutalist-poster",
  "swiss-zine-poster",
  "launch-video-16x9",
]);

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
const EM_EN_DASH_RE = /[—–]/;

function countWords(text) {
  return String(text || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function readJson(filePath, errors) {
  if (!fs.existsSync(filePath)) {
    errors.push(`Missing required file: ${filePath}`);
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (err) {
    errors.push(`Invalid JSON in ${filePath}: ${err.message}`);
    return null;
  }
}

function collectStrings(value, prefix = "", out = []) {
  if (typeof value === "string") {
    out.push({ field: prefix, text: value });
  } else if (Array.isArray(value)) {
    value.forEach((item, idx) => collectStrings(item, `${prefix}[${idx}]`, out));
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (
        k === "id" ||
        k === "asset" ||
        k === "template" ||
        k === "theme" ||
        k === "widgetType" ||
        k === "slashedWords"
      ) {
        continue;
      }
      collectStrings(v, prefix ? `${prefix}.${k}` : k, out);
    }
  }
  return out;
}

export function validateCampaign({ campaignDir, brandTokensPath, strictAssets = false }) {
  const errors = [];
  const warnings = [];

  const tokens = readJson(brandTokensPath, errors);
  const brief = readJson(path.join(campaignDir, "01_brief.json"), errors);
  const storyboard = readJson(path.join(campaignDir, "02_storyboard.json"), errors);
  const copy = readJson(path.join(campaignDir, "03_copy.json"), errors);

  const captionPath = path.join(campaignDir, "caption.txt");
  let caption = "";
  if (!fs.existsSync(captionPath)) {
    errors.push(`Missing required file: ${captionPath}`);
  } else {
    caption = fs.readFileSync(captionPath, "utf8").trim();
    if (!caption) {
      errors.push("caption.txt is empty");
    }
  }

  // 1. Validate brand tokens
  if (tokens) {
    for (const key of ["paper", "ink", "accent", "surface", "muted"]) {
      const hex = tokens.palette?.[key];
      if (!hex || !HEX_RE.test(hex)) {
        errors.push(`brand.tokens.json: invalid hex for palette.${key} ("${hex}")`);
      }
    }
    if (!tokens.wordmark || typeof tokens.wordmark !== "string") {
      errors.push("brand.tokens.json: missing wordmark");
    }
  }

  // 2. Validate brief
  if (brief) {
    if (!brief.dmKeyword || !/^[A-Z0-9]+$/.test(brief.dmKeyword)) {
      errors.push(
        `01_brief.json: dmKeyword must be a single uppercase word (got "${brief.dmKeyword}")`
      );
    }
    if (!Array.isArray(brief.proofArtifacts) || brief.proofArtifacts.length === 0) {
      errors.push("01_brief.json: must list at least 1 concrete proofArtifact");
    }
  }

  // 3. Validate storyboard
  const storyboardIds = new Set();
  if (storyboard) {
    if (!Array.isArray(storyboard.slides) || storyboard.slides.length < 3) {
      errors.push("02_storyboard.json: must contain at least 3 slides");
    } else {
      storyboard.slides.forEach((s, idx) => {
        if (s.index !== idx + 1) {
          errors.push(`02_storyboard.json: slide at position ${idx} must have index ${idx + 1}`);
        }
        if (!VALID_TEMPLATES.has(s.template)) {
          errors.push(`02_storyboard.json: slide "${s.id}" has unknown template "${s.template}"`);
        }
        if (storyboardIds.has(s.id)) {
          errors.push(`02_storyboard.json: duplicate slide id "${s.id}"`);
        }
        storyboardIds.add(s.id);

        if (s.asset) {
          const assetPath = path.join(campaignDir, "04_assets", s.asset);
          if (!fs.existsSync(assetPath)) {
            const msg = `Slide "${s.id}" references missing asset: 04_assets/${s.asset}`;
            if (strictAssets) errors.push(msg);
            else warnings.push(msg);
          }
        }
      });
    }
  }

  // 4. Validate copy parity & mechanical brand rules
  const rules = tokens?.rules ?? {};
  const maxHeadlineWords = rules.maxWordsPerHeadline ?? 9;
  const maxBodyWords = rules.maxWordsPerSlideBody ?? 28;
  const banEmDash = rules.banEmDash !== false;
  const oneAccentWordOnly = rules.oneAccentWordOnly !== false;
  const bannedPhrases = (rules.bannedPhrases ?? []).map((p) => p.toLowerCase());

  if (copy && storyboard) {
    if (!Array.isArray(copy.slides)) {
      errors.push("03_copy.json: slides must be an array");
    } else {
      const copyIds = new Set(copy.slides.map((s) => s.id));
      for (const id of storyboardIds) {
        if (!copyIds.has(id)) {
          errors.push(`03_copy.json: missing copy entry for storyboard slide "${id}"`);
        }
      }
      for (const id of copyIds) {
        if (!storyboardIds.has(id)) {
          errors.push(`03_copy.json: extra slide "${id}" not found in 02_storyboard.json`);
        }
      }

      for (const slide of copy.slides) {
        const prefix = `03_copy.json[${slide.id}]`;

        // Headline word budget
        if (slide.headline) {
          const hw = countWords(slide.headline);
          if (hw > maxHeadlineWords) {
            errors.push(`${prefix}.headline exceeds ${maxHeadlineWords} words (${hw} words)`);
          }
        }

        // Body word budget
        if (slide.body) {
          const bw = countWords(slide.body);
          if (bw > maxBodyWords) {
            errors.push(`${prefix}.body exceeds ${maxBodyWords} words (${bw} words)`);
          }
        }

        // Single accent word rule
        if (oneAccentWordOnly && slide.accentWord) {
          if (/\s/.test(slide.accentWord.trim())) {
            errors.push(
              `${prefix}.accentWord violates "One accent word, never mixed" (got "${slide.accentWord}")`
            );
          }
          if (slide.headline && !slide.headline.includes(slide.accentWord)) {
            errors.push(
              `${prefix}.accentWord ("${slide.accentWord}") must appear verbatim in headline ("${slide.headline}")`
            );
          }
        }

        // Bold phrase verbatim check
        if (slide.boldPhrase && slide.body && !slide.body.includes(slide.boldPhrase)) {
          errors.push(`${prefix}.boldPhrase ("${slide.boldPhrase}") must appear verbatim in body`);
        }
      }

      // Check all copy strings for em-dashes & banned clichés
      const allCopyStrings = collectStrings(copy.slides, "03_copy.slides");
      for (const { field, text } of allCopyStrings) {
        if (banEmDash && EM_EN_DASH_RE.test(text)) {
          errors.push(`${field} contains forbidden em-dash or en-dash: "${text}"`);
        }
        const lower = text.toLowerCase();
        for (const phrase of bannedPhrases) {
          const wordRe = new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
          if (wordRe.test(lower)) {
            errors.push(`${field} contains banned AI cliché "${phrase}": "${text}"`);
          }
        }
      }
    }
  }

  // 5. Validate caption
  if (caption) {
    if (banEmDash && EM_EN_DASH_RE.test(caption)) {
      errors.push("caption.txt contains forbidden em-dash or en-dash");
    }
    const lowerCap = caption.toLowerCase();
    for (const phrase of bannedPhrases) {
      const wordRe = new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
      if (wordRe.test(lowerCap)) {
        errors.push(`caption.txt contains banned AI cliché "${phrase}"`);
      }
    }
    if (brief?.dmKeyword && !caption.includes(brief.dmKeyword)) {
      errors.push(`caption.txt must include DM trigger keyword "${brief.dmKeyword}"`);
    }
    const psLine = tokens?.funnel?.defaultPsLine;
    if (psLine && !lowerCap.includes(psLine.toLowerCase())) {
      warnings.push(`caption.txt is missing default P.S. line ("${psLine}")`);
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}

// CLI entrypoint
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const args = process.argv.slice(2);
  const strictAssets = args.includes("--strict-assets");
  const positional = args.filter((a) => !a.startsWith("--"));
  const campaignArg = positional[0];

  if (!campaignArg) {
    console.error("Usage: node content-studio/scripts/validate-campaign.mjs <campaign-dir> [--strict-assets]");
    process.exit(1);
  }

  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const studioRoot = path.resolve(scriptDir, "..");
  const campaignDir = path.resolve(process.cwd(), campaignArg);
  const localBrandTokens = path.join(campaignDir, "brand.tokens.json");
  const brandTokensPath = fs.existsSync(localBrandTokens)
    ? localBrandTokens
    : path.join(studioRoot, "brand", "brand.tokens.json");

  const result = validateCampaign({ campaignDir, brandTokensPath, strictAssets });

  if (result.warnings.length > 0) {
    for (const w of result.warnings) {
      console.warn(`  [warn] ${w}`);
    }
  }

  if (!result.ok) {
    console.error(`FAIL: ${result.errors.length} violation(s) in ${path.basename(campaignDir)}:`);
    for (const e of result.errors) {
      console.error(`  [err]  ${e}`);
    }
    process.exit(1);
  }

  console.log(`PASS: ${path.basename(campaignDir)} passed all PERPLEX Studios brand & copy checks.`);
}
