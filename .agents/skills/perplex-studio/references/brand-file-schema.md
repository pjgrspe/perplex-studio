# Brand Project File Schema (`BRAND.md` + `brand.tokens.json`)

Every role, film, 3D stage, and web builder in `/perplex-studio` reads these files before generating anything. They live globally at `content-studio/brand/` OR per-campaign at `content-studio/campaigns/<NNN>-<slug>/brand.tokens.json` (which automatically overrides global tokens for multi-brand client work).

## Already Have an Existing Brand / Codebase? (`/perplex-studio absorb`)
Never rebrand a repo that already has colors, fonts, and logos. Run the zero-dependency read-only repo absorber first:
```bash
# Inspect detected brand DNA (CSS vars, Tailwind, Google/next fonts, logos, docs)
node "$SKILL/scripts/absorb-brand.mjs" .

# Option A: Open the picker with "Keep your current brand" first, plus two variations of it
node "$SKILL/scripts/absorb-brand.mjs" . --open-picker --out content-studio/brand

# Option B: Headless 1-shot lock preserving exact existing tokens (zero rebrand)
node "$SKILL/scripts/absorb-brand.mjs" . --lock --out content-studio/brand
```

## Fast Setup for New Brands via Interactive Visual Picker (`/perplex-studio init`)
Run Role 0 (`/perplex-studio init`): write 3 or 4 directions made for this business, then launch the zero-dependency browser picker with them:
```bash
node "$SKILL/scripts/studio-picker.mjs" --proposals p/proposals.json --out content-studio/brand
```
`--proposals` is required; the picker has no built-in directions and exits 2 without it. Each card shows the direction's preview, name, one line on why it fits, palette and music. The user can adjust the chosen direction's colours and type, then clicks **Lock this look**, which writes `brand.tokens.json`, `BRAND.md`, and `art-direction-selection.json` directly to `--out`.

### Show the real thing: previews and sound (preferred)
Generic cards don't help anyone choose. For each direction, write a preview page and point to it from the proposals file. The picker shows one big live preview per direction, its name, one line, its palette, a play button for its music, an optional "Anything to change?" note, an **Adjust colours and type** panel and a **Lock this look** button. A direction without a `preview` gets a plain swatch card.

- **`preview`**: an HTML page that shows the deliverable's key frame for THIS business, in that direction's palette and type: the real subject, the real headline, the real price. For a Reel, that is its opening frame. Animate it subtly if that is cheap (CSS keyframes or a few lines of script).
- **`previewAspect`**: `9:16` (default, 1080x1920), `4:5` (1080x1350), `1:1` (1080x1080) or `16:9` (1920x1080). Lay the page out at that size; the picker scales it to fit.
- **`sound`** (optional): a short `.wav` loop of the music for that direction. If the kit is installed (`node "$SKILL/scripts/studio-beat.mjs" status`), write a tiny 8-bar arrangement per direction in its genre and render it: `node "$SKILL/scripts/studio-beat.mjs" render dusk-beat.mjs --out dusk.wav`.
- **`idea`**: one short sentence, under 15 words. **`music`**: one line naming the genre and instruments.
- Optional, per direction: **`energyDial`** (`editorial | commercial | kinetic | tactile | hardware`), **`bpm`** (40 to 220), **`motion`** (one line on how it moves), **`photoStyle`** (one line, becomes `visualAnchor.stylePrefix`), and **`customTypography.mono`**. The lock never fills these with a generic preset: no dial stays empty, `bpm` falls back to an "NN BPM" in `music`, `mono` falls back to the direction's `sans`, and BRAND.md says "not set". A top-level **`handle`** is used only if given; none is ever made up from the brand name.

Rules the picker enforces: `preview` and `sound` are paths relative to the proposals file's folder and must stay inside it; previews are `.html` up to 2 MB, sounds are `.wav` up to 8 MB. A file that breaks a rule is skipped with a warning. Previews run sandboxed with no network: put everything inline (CSS, SVG, script, data: images) and use system fonts or data: fonts. Put `brandName`, `product` and `price` at the top level; the page does not ask for them.

```json
{
  "brandName": "Wrenwater",
  "product": "Electric water taxi across Bristol harbour",
  "price": "£3 a ride",
  "format": "reel-9x16",
  "directions": [
    {
      "id": "harbour-dusk",
      "name": "Harbour Dusk",
      "recommended": true,
      "idea": "The evening route at golden hour, lit windows past the cranes.",
      "music": "Felt piano, cello and a soft choir, 76 BPM",
      "preview": "dusk.html",
      "previewAspect": "9:16",
      "sound": "dusk.wav",
      "palette": { "paper": "#F4E9D6", "ink": "#0D1826", "accent": "#F2A65A" },
      "customTypography": { "display": "Georgia, serif", "sans": "Segoe UI, Arial, sans-serif" }
    }
  ]
}
```
Run it with `node "$SKILL/scripts/studio-picker.mjs" --proposals p/proposals.json --out content-studio/brand`. The lock writes the same three files; `art-direction-selection.json` and `BRAND.md` also record the chosen direction's `idea` and `music`.

## 1. `BRAND.md` (Human-Readable Voice, Philosophy & Art Direction)
Include these sections:
- **Core Offer & Identity:** Brand name, handle, product/price, chosen visual direction, **Creative Energy Dial** (`editorial | commercial | kinetic | tactile | hardware`), target surface, DM keyword.
- **Brand Philosophy Anchor:** The **3% twist**, Tourist hook vs. Purist detail, and Context Shift framing (`design-philosophy.md`).
- **Visual Tokens:** 3-color palette (Canvas/Paper, Ink/Dark, Accent), typography pairing, photo color grade.
- **Visual Shoot Anchor:** Prompt prefix used by Role 4 so every generated or staged photo belongs to one cohesive session.
- **Custom Art-Direction Notes & Anti-References:** Specific instructions and banned aesthetics never to use.

## 2. `brand.tokens.json` (Machine-Readable Tokens)
Enforced by `validate-campaign.mjs` + `visual-critic.mjs` and read dynamically by PERPLEX Render films, Three.js, Blender, and web templates (100% white-label, zero hardcoded brand leaks):
```json
{
  "brandName": "Your Brand",
  "wordmark": "YOUR BRAND",
  "handle": "@yourbrand",
  "aesthetic": "your-chosen-direction",
  "energyDial": "commercial",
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
    "character": "Stamp-down reveals, slow holds on the product",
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
    "stylePrefix": "Real photos of this business, zero text, zero watermarks",
    "photoFilter": "none"
  },
  "funnel": {
    "defaultPsLine": "P.S. DM \"BREAD\"",
    "followLeft": "YOUR BRAND",
    "followRight": "ONLY $7"
  }
}
```
*(Omit `logo` if you don't have logo files yet. The campaign's compositions then set the typographic `wordmark` instead.)*
