# Brand Project File Schema (`BRAND.md` + `brand.tokens.json`)

Every role, motion template, 3D stage, and web builder in `/perplex-studio` reads these files before generating anything. They live globally at `content-studio/brand/` OR per-campaign at `content-studio/campaigns/<NNN>-<slug>/brand.tokens.json` (which automatically overrides global tokens for multi-brand client work).

## Already Have an Existing Brand / Codebase? (`/perplex-studio absorb`)
Never rebrand a repo that already has colors, fonts, and logos. Run the zero-dependency read-only repo absorber first:
```bash
# Inspect detected brand DNA (CSS vars, Tailwind, Google/next fonts, logos, docs)
node .agents/skills/perplex-studio/scripts/absorb-brand.mjs .

# Option A: Open visual picker pre-loaded with "Keep Existing Brand (Detected)" as Option #1
node .agents/skills/perplex-studio/scripts/absorb-brand.mjs . --open-picker --out content-studio/brand

# Option B: Headless 1-shot lock preserving exact existing tokens (zero rebrand)
node .agents/skills/perplex-studio/scripts/absorb-brand.mjs . --lock --out content-studio/brand
```

## Fast Setup for New Brands via Interactive Visual Picker (`/perplex-studio init`)
Run Role 0 (`/perplex-studio init`) by launching the zero-dependency browser picker:
```bash
node .agents/skills/perplex-studio/scripts/studio-picker.mjs --out content-studio/brand
```
Pass `--proposals <proposals.json>` to load 3–4 custom visual directions tailored to the user's exact product. Clicking **LOCK ART DIRECTION & SAVE** writes `brand.tokens.json`, `BRAND.md`, and `art-direction-selection.json` directly to `--out`.

## 1. `BRAND.md` (Human-Readable Voice, Philosophy & Art Direction)
Include these sections:
- **Core Offer & Identity:** Brand name, handle, product/price, chosen visual direction, **Creative Energy Dial** (`editorial | commercial | kinetic | tactile | hardware`), target surface, DM keyword.
- **Brand Philosophy Anchor:** The **3% twist**, Tourist hook vs. Purist detail, and Context Shift framing (`design-philosophy.md`).
- **Visual Tokens:** 3-color palette (Canvas/Paper, Ink/Dark, Accent), typography pairing, photo color grade.
- **Visual Shoot Anchor:** Prompt prefix used by Role 4 so every generated or staged photo belongs to one cohesive session.
- **Custom Art-Direction Notes & Anti-References:** Specific instructions and banned aesthetics never to use.

## 2. `brand.tokens.json` (Machine-Readable Tokens)
Enforced by `validate-campaign.mjs` + `visual-critic.mjs` and read dynamically by Remotion, Three.js, Blender, and web templates (100% white-label — zero hardcoded brand leaks):
```json
{
  "brandName": "Your Brand",
  "wordmark": "YOUR BRAND™",
  "handle": "@yourbrand",
  "aesthetic": "your-chosen-direction",
  "energyDial": "commercial",
  "stylePack": "commerce-promo",
  "logo": {
    "ink": "brand/your-logo-ink.png",
    "light": "brand/your-logo-light.png"
  },
  "ghostLines": ["YOUR", "BRAND"],
  "palette": {
    "paper": "#FAF3E6",
    "ink": "#1E1113",
    "accent": "#A81C3B",
    "surface": "#FFFFFF",
    "muted": "#7A6A6E",
    "darkSurface": "#26171C",
    "border": "#E5D8C5",
    "darkBorder": "#3C282F"
  },
  "typography": {
    "display": "'Inter Tight', sans-serif",
    "editorial": "'Instrument Serif', Georgia, serif",
    "sans": "'Inter', sans-serif",
    "mono": "'IBM Plex Mono', monospace"
  },
  "motion": {
    "bpm": 116,
    "fps": 30,
    "minSecondsPerWord": 0.3
  },
  "rules": {
    "oneAccentWordOnly": true,
    "quoteAccent": false,
    "showPriceSeal": true,
    "grainOpacity": 0.035,
    "logoPosition": "top-left",
    "banEmDash": true,
    "maxWordsPerHeadline": 9,
    "maxWordsPerSlideBody": 28,
    "bannedPhrases": [
      "delve", "unlock", "elevate", "revolutionize", "game-changer",
      "seamlessly", "supercharge", "unleash", "next-level", "skyrocket",
      "tapestry", "streamline your workflow"
    ]
  },
  "visualAnchor": {
    "stylePrefix": "Cohesive editorial studio photography matched to your brand's lighting and surfaces, zero text, zero watermarks",
    "photoFilter": "none"
  },
  "funnel": {
    "defaultPsLine": "P.S. check your DM requests",
    "followLeft": "YOUR BRAND™",
    "followRight": "FOLLOW FOR MORE"
  }
}
```
*(Omit `logo` if you don't have PNG logos yet — templates automatically render your clean typographic `wordmark` instead.)*
