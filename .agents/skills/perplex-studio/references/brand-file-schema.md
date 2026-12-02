# Brand Project File Schema (`BRAND.md` + `brand.tokens.json`)

Every role in `/studio` reads these files before generating anything. They can live globally at `content-studio/brand/` OR per-campaign at `content-studio/campaigns/<NNN>-<slug>/brand.tokens.json` (which automatically overrides global tokens for multi-brand work).

## Fast Setup via Interactive Visual Picker (Recommended)
Run Role 0 (`/studio init`) by launching the zero-dependency browser picker:
```bash
node content-studio/scripts/studio-picker.mjs --out content-studio/brand
```
Pass `--proposals <proposals.json>` to load 3-4 custom visual directions tailored to the user's exact product. Clicking **LOCK ART DIRECTION & SAVE** writes `brand.tokens.json`, `BRAND.md`, and `art-direction-selection.json` directly to `--out`.

## 1. `BRAND.md` (Human-Readable Voice & Art Direction)
Include these sections:
- **Core Offer & Identity:** Brand name, handle, product/price, chosen visual direction, target format, DM keyword.
- **Visual Tokens:** 3-color palette (Canvas/Paper, Ink/Dark, Accent), typography pairing, photo color grade.
- **Visual Shoot Anchor:** Prompt prefix used by Role 4 so every generated or staged photo belongs to one cohesive session.
- **Custom Art-Direction Notes:** Specific instructions from the user.
- **Anti-References:** Banned colors, clichés, or aesthetics never to use.

## 2. `brand.tokens.json` (Machine-Readable Tokens)
Enforced by `validate-campaign.mjs` and read dynamically by Remotion (100% white-label — zero hardcoded brand leaks):
```json
{
  "brandName": "Your Brand",
  "wordmark": "YOUR BRAND™",
  "handle": "@yourbrand",
  "aesthetic": "your-chosen-direction",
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
      "tapestry"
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
*(Omit `logo` if you don't have PNG logos yet — Remotion automatically renders your clean typographic `wordmark` instead.)*
