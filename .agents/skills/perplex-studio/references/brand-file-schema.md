# Brand Project File Schema (`BRAND.md` + `brand.tokens.json`)

Every role in PERPLEX Studios reads these two files before generating anything. Together they form the Single Source of Truth that prevents AI drift.

## 1. `content-studio/brand/BRAND.md` (Human-Readable Voice & Positioning)
Include these exact sections:
- **Identity:** Brand name, handle, wordmark, 1-line mission, target audience.
- **Products & Offers:** Free lead magnets, open-source/starter kits, paid packs/bundles, and how each solves a concrete pain.
- **Voice & Tone:** Grade 6-8 readability, short declarative sentences, engineer-to-builder clarity, zero hype.
- **Hard Rules (Non-Negotiable):**
  1. One accent word per headline, never mixed.
  2. Light photographic grain on every hero visual.
  3. Wordmark top center (`PERPLEX STUDIOS`) on every slide.
  4. Zero em-dashes in slide copy or captions.
  5. Zero invented metrics or unverified claims.
  6. Show real proof artifacts (code, diffs, folder trees, live renders) on teaching slides.
- **Visual Anchor Style:** Prompt prefix used by the Visual Director so every generated cover/mascot/texture belongs to the same world.

## 2. `content-studio/brand/brand.tokens.json` (Machine-Readable Tokens)
Required JSON shape enforced by `validate-campaign.mjs` and read by Remotion:
```json
{
  "brandName": "PERPLEX Studios",
  "wordmark": "PERPLEX STUDIOS",
  "handle": "@perplexstudios",
  "palette": {
    "paper": "#E8E4DC",
    "ink": "#111113",
    "accent": "#FF4D1C",
    "surface": "#F5F2EC",
    "muted": "#5C5A55",
    "darkSurface": "#1A1A1E"
  },
  "typography": {
    "display": "Georgia, 'Instrument Serif', 'Playfair Display', serif",
    "sans": "'Inter', 'Segoe UI', system-ui, sans-serif",
    "mono": "'JetBrains Mono', 'Cascadia Code', Consolas, monospace"
  },
  "rules": {
    "oneAccentWordOnly": true,
    "grainOpacity": 0.06,
    "logoPosition": "top-center",
    "banEmDash": true,
    "maxWordsPerHeadline": 9,
    "maxWordsPerSlideBody": 28,
    "bannedPhrases": [
      "delve", "unlock", "elevate", "revolutionize", "game-changer",
      "seamlessly", "supercharge", "unleash", "next-level", "skyrocket",
      "tapestry", "in today's fast-paced world", "leverage the power"
    ]
  },
  "visualAnchor": {
    "stylePrefix": "Studio macro product photography, matte ceramic and anodized aluminum modular hardware sculpture, dramatic directional studio lighting, subtle 35mm film grain, clean minimalist background, high contrast editorial art direction"
  },
  "funnel": {
    "defaultPsLine": "P.S. check your DM requests",
    "followLeft": "FOLLOW",
    "followRight": "FOR MORE"
  }
}
```
