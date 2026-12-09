#!/usr/bin/env node
/**
 * PERPLEX Studio — Deterministic Campaign & Anti-Slop Copy Linter
 *
 * Enforces brand & copy quality mechanically before any film render runs:
 *  - Valid brand.tokens.json palette & rules (campaign-local or project brand)
 *  - Valid 01_brief.json, 02_storyboard.json (1+ slides, optional `film` list), 03_copy.json, caption.txt
 *  - Zero em-dashes / en-dashes (— / –)
 *  - Zero banned AI cliché words
 *  - Strict word budgets per headline & slide body
 *  - Single accent word rule (1 word, verbatim in headline)
 *  - Optional DM keyword (enforced in caption.txt whenever declared in 01_brief.json)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Composition ids look like React component names: letters, digits, dashes. */
const COMP_ID_RE = /^[A-Za-z][A-Za-z0-9-]*$/;

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
const EM_EN_DASH_RE = /[—–]/;

/**
 * Patterns that make copy read as machine-written, whatever the words. Each returns a plain reason.
 * Written for PERPLEX Studio; the list of tells was informed by coreyhaines31/marketingskills (MIT).
 */
const AI_TELLS = [
  [/\b(it'?s|this is|that'?s|we'?re)\s+not\s+(just\s+|only\s+)?[^.?!\n]{1,48}[.,;]\s*(it'?s|this is|that'?s|we'?re)\b/i, 'a contrast reveal ("It\'s not X. It\'s Y"): say what it is'],
  [/\bnot (just|only) (a |an )?[^.?!,\n]{1,32}, but\b/i, 'a "not just X, but Y" contrast: say what it is'],
  [/\b[A-Za-z][^.?!\n]{0,40}\?\s+(because|simple|easy|the answer|here'?s why|it'?s simple)\b/i, "a question it answers itself: just say the answer"],
  [/\b(the secret|the result|the truth|the best part|the kicker|here'?s the thing|plot twist)\s*[:?]/i, 'a colon reveal ("The best part: ..."): say it plainly'],
  [/\bno [a-z]+, no [a-z]+,? (and )?no\b/i, 'a "no X, no Y, no Z" list: lead with what they get'],
  [/(\bagree\?|\bthoughts\?|\bwhat do you think\?|\btag (a friend|someone)\b|\bsmash that\b|\blet me know in the comments\b|\bwho else\b)/i, "an engagement-bait closer: end on one real action"],
  [/^\s*(tired of|struggling with|sick of)\b[^.?!\n]{1,60}\?/im, 'an infomercial hook ("Tired of X?"): open on a concrete fact, action, or tension instead'],
  [/^\s*(introducing|say hello to|meet the new)\b/im, 'a generic launch opener ("Introducing X"): lead with what it does or proves'],
  [/\bin today'?s (fast-paced|digital|modern|busy|ever-changing|competitive)\b/i, 'throat-clearing ("In today\'s fast-paced world"): cut the wind-up and start on the point'],
  [/\bready to (take your|transform your|level up|upgrade your|revolutionize)\b/i, 'generic CTA filler ("Ready to level up..."): name the exact action and outcome'],
];

/** Reasons a piece of copy reads as AI-written. Empty when it reads as a person. */
export function aiTells(text) {
  const t = String(text || "");
  const found = AI_TELLS.filter(([re]) => re.test(t)).map(([, why]) => why);
  // one short sentence per line, line after line ("broetry")
  const lines = t.split(/\n/).map((l) => l.trim()).filter(Boolean);
  let run = 0;
  for (const l of lines) {
    run = l.split(/\s+/).length <= 7 && !/^#/.test(l) ? run + 1 : 0;
    if (run >= 4) {
      found.push("four or more one-line sentences in a row: write it as a paragraph");
      break;
    }
  }
  return found;
}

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
    return readJsonFile(filePath);
  } catch (err) {
    errors.push(err.message);
    return null;
  }
}

/**
 * Shape errors in a storyboard's `film` object: the campaign's own compositions, one per format.
 * { posts: [id per slide], cards: [id per slide], reel: id, video: id, stillFrame: n | [n per post], entry: path }
 */
export function filmSpecErrors(film, slideCount) {
  const errors = [];
  const at = "02_storyboard.json: film";
  if (!film || typeof film !== "object" || Array.isArray(film)) return [`${at} must be an object like { "posts": [...], "reel": "..." }`];
  if (!["posts", "cards", "reel", "video"].some((k) => film[k] !== undefined)) {
    errors.push(`${at} must name at least one of posts, cards, reel or video`);
  }
  for (const key of ["posts", "cards"]) {
    if (film[key] === undefined) continue;
    if (!Array.isArray(film[key])) {
      errors.push(`${at}.${key} must be a list of composition ids, one per slide`);
      continue;
    }
    if (film[key].length !== slideCount) {
      errors.push(`${at}.${key} has ${film[key].length} ids but the storyboard has ${slideCount} slides (one id per slide, in slide order)`);
    }
    film[key].forEach((id, i) => {
      if (typeof id !== "string" || !COMP_ID_RE.test(id)) errors.push(`${at}.${key}[${i}] is not a composition id (got ${JSON.stringify(id)})`);
    });
  }
  for (const key of ["reel", "video"]) {
    if (film[key] !== undefined && (typeof film[key] !== "string" || !COMP_ID_RE.test(film[key]))) {
      errors.push(`${at}.${key} is not a composition id (got ${JSON.stringify(film[key])})`);
    }
  }
  const frameOk = (n) => Number.isInteger(n) && n >= 0;
  if (film.stillFrame !== undefined) {
    const list = Array.isArray(film.stillFrame) ? film.stillFrame : [film.stillFrame];
    if (!list.every(frameOk)) errors.push(`${at}.stillFrame must be a frame number (0 or more) or a list of them, one per post`);
    else if (Array.isArray(film.stillFrame) && Array.isArray(film.posts) && film.stillFrame.length !== film.posts.length) {
      errors.push(`${at}.stillFrame has ${film.stillFrame.length} frames but posts has ${film.posts.length}`);
    }
  }
  if (film.entry !== undefined && (typeof film.entry !== "string" || !film.entry.trim())) {
    errors.push(`${at}.entry must be a path inside film/, such as "src/index.ts"`);
  }
  return errors;
}

/** BOM-tolerant JSON read (Windows editors / PowerShell 5 write a UTF-8 BOM). Throws a path-qualified error. */
export function readJsonFile(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(`Invalid JSON in ${filePath}: ${err.message}`);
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
        k === "secondaryAsset" ||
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

export function resolveBrandTokensPath(campaignDir, cwd = process.cwd()) {
  const candidates = [
    path.join(campaignDir, "brand.tokens.json"),
    path.join(cwd, "content-studio", "brand", "brand.tokens.json"),
    path.resolve(campaignDir, "..", "..", "brand", "brand.tokens.json"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return candidates[1];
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

  // 2. Validate brief (dmKeyword is optional; when present, must be single uppercase token)
  const hasDmKeyword =
    brief && typeof brief.dmKeyword === "string" && brief.dmKeyword.trim().length > 0;
  if (brief) {
    if (hasDmKeyword && !/^[A-Z0-9]+$/.test(brief.dmKeyword.trim())) {
      errors.push(
        `01_brief.json: dmKeyword must be a single uppercase word (got "${brief.dmKeyword}")`
      );
    }
    if (!Array.isArray(brief.proofArtifacts) || brief.proofArtifacts.length === 0) {
      errors.push("01_brief.json: must list at least 1 concrete proofArtifact");
    }
  }

  // 2b. The idea went through the ideation method (ideation-craft.md): warnings, so older campaigns still pass
  const said = (v) => (Array.isArray(v) ? v.some((x) => String(x).trim()) : typeof v === "string" ? v.trim().length > 0 : !!v);
  if (brief && !said(brief.clichesKilled)) warnings.push("01_brief.json: no clichesKilled. List the 2 or 3 obvious ideas this campaign rejects (ideation-craft.md, step one)");
  if (storyboard && !said(storyboard.conceptEngine)) warnings.push("02_storyboard.json: no conceptEngine. Name which of the 8 engines the idea uses (ideation-craft.md, step three)");
  if (storyboard && !storyboard.qualityBudget?.level) warnings.push("02_storyboard.json: no qualityBudget. Offer Free, Smart or Max upgrades and record the user's choice before spending credits (quality-budget.md)");
  if (storyboard && !said(storyboard.replayMoment)) warnings.push("02_storyboard.json: no replayMoment. Name the one moment a viewer would replay; without one it isn't an idea yet");

  // 3. Validate storyboard (1+ slides allowed for single posters, promos, carousels, and 16:9 videos)
  const storyboardIds = new Set();
  if (storyboard) {
    if (!Array.isArray(storyboard.slides) || storyboard.slides.length < 1) {
      errors.push("02_storyboard.json: must contain at least 1 slide");
    } else {
      storyboard.slides.forEach((s, idx) => {
        if (s.index !== idx + 1) {
          errors.push(`02_storyboard.json: slide at position ${idx} must have index ${idx + 1}`);
        }
        if (s.layout !== undefined && typeof s.layout !== "string") {
          errors.push(`02_storyboard.json: slide "${s.id}" layout must be a short text note`);
        }
        if (storyboardIds.has(s.id)) {
          errors.push(`02_storyboard.json: duplicate slide id "${s.id}"`);
        }
        storyboardIds.add(s.id);

        for (const assetField of ["asset", "secondaryAsset"]) {
          if (s[assetField]) {
            const assetPath = path.join(campaignDir, "04_assets", s[assetField]);
            if (!fs.existsSync(assetPath)) {
              const msg = `Slide "${s.id}" references missing ${assetField}: 04_assets/${s[assetField]}`;
              if (strictAssets) errors.push(msg);
              else warnings.push(msg);
            }
          }
        }
      });
      if (storyboard.film !== undefined) errors.push(...filmSpecErrors(storyboard.film, storyboard.slides.length));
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

        if (slide.headline) {
          const hw = countWords(slide.headline);
          if (hw > maxHeadlineWords) {
            errors.push(`${prefix}.headline exceeds ${maxHeadlineWords} words (${hw} words)`);
          }
        }

        if (slide.body) {
          const bw = countWords(slide.body);
          if (bw > maxBodyWords) {
            errors.push(`${prefix}.body exceeds ${maxBodyWords} words (${bw} words)`);
          }
        }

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

        if (slide.boldPhrase && slide.body && !slide.body.includes(slide.boldPhrase)) {
          errors.push(`${prefix}.boldPhrase ("${slide.boldPhrase}") must appear verbatim in body`);
        }
      }

      const allCopyStrings = collectStrings(copy.slides, "03_copy.slides");
      for (const { field, text } of allCopyStrings) {
        if (banEmDash && EM_EN_DASH_RE.test(text)) {
          errors.push(`${field} contains forbidden em-dash or en-dash: "${text}"`);
        }
        for (const why of aiTells(text)) {
          warnings.push(`${field} reads as AI-written, ${why}: "${text.slice(0, 90)}"`);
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
    for (const why of aiTells(caption)) {
      warnings.push(`caption.txt reads as AI-written: ${why}`);
    }
    const lowerCap = caption.toLowerCase();
    for (const phrase of bannedPhrases) {
      const wordRe = new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
      if (wordRe.test(lowerCap)) {
        errors.push(`caption.txt contains banned AI cliché "${phrase}"`);
      }
    }
    if (hasDmKeyword && !caption.includes(brief.dmKeyword.trim())) {
      errors.push(`caption.txt must include DM trigger keyword "${brief.dmKeyword.trim()}"`);
    }
    const psLine = tokens?.funnel?.defaultPsLine;
    if (hasDmKeyword && psLine && !lowerCap.includes(psLine.toLowerCase())) {
      warnings.push(`caption.txt is missing default P.S. line ("${psLine}")`);
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}

export function runCli(argv = process.argv.slice(2)) {
  const strictAssets = argv.includes("--strict-assets");
  const positional = argv.filter((a) => !a.startsWith("--"));
  const campaignArg = positional[0];

  if (!campaignArg) {
    console.error(
      "Usage: node <skill>/scripts/validate-campaign.mjs <campaign-dir> [--strict-assets]"
    );
    process.exit(2);
  }

  const campaignDir = path.resolve(process.cwd(), campaignArg);
  if (!fs.existsSync(campaignDir) || !fs.statSync(campaignDir).isDirectory()) {
    console.error(`FAIL: campaign directory not found: ${campaignDir}`);
    process.exit(2);
  }
  const brandTokensPath = resolveBrandTokensPath(campaignDir, process.cwd());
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

  console.log(`PASS: ${path.basename(campaignDir)} passed all studio brand & copy checks.`);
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
  runCli();
}
