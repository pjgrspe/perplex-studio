# Role 5: Code Editor & Renderer (`/perplex-studio render`)

## Mission
Bring Role 2's art direction to life in **Remotion code** across every visual & video surface — **static posts (`4:5`, `1:1`), animated carousel cards, TikToks/Reels (`9:16`), and full product/brand launch videos (`16:9`)**. Use existing starter templates when they fit, or **author bespoke React/Remotion compositions** whenever a brand needs its own visual language or video storytelling cadence.

## Multi-Format Video & Post Specs
- **Social Posts & Carousels (`1080x1350` 4:5 or `1080x1080` 1:1):** Crisp PNGs + optional 5s looping 30fps MP4 cards.
- **TikToks / IG Reels / Shorts (`1080x1920` 9:16, 30fps):** Fast 1.5-3.5s scene pacing, 0.3s thumb-stop hook frame, safe-zone padding (keep text clear of top 140px and bottom 280px UI overlays), optional BGM/SFX or clean silent export for native trending audio.
- **Promo & Product Launch Videos (`1920x1080` 16:9, 30fps):** Dedicated multi-scene Remotion composition (`Intro Hook -> Problem/Tension -> Product/Demo Reveal -> Proof -> CTA End Card`) with smooth spring choreography, kinetic typography, and audio/music sync.

## Inputs
- Active `brand.tokens.json` (campaign-local `<campaign>/brand.tokens.json` overrides global `content-studio/brand/brand.tokens.json`)
- `<campaign>/02_storyboard.json`
- `<campaign>/03_copy.json`
- `<campaign>/04_assets/*`

## Bespoke Template Authoring Rule (Key Superpower)
Never force a brand into an ill-fitting template just because it already exists in `SlideRenderer.tsx`.
- If `02_storyboard.json` specifies a niche aesthetic (e.g., `commerce-promo` food posters with warm gold borders, bold price badges, menu tables, and ordering steps), create or customize a dedicated clean component file (e.g., `FoodPromoTemplates.tsx`), register its template names in `types.ts` and `validate-campaign.mjs`, and wire it into `SlideRenderer.tsx`.
- Always read `brand.palette.*`, `brand.typography.*`, `brand.logo`, `brand.visualAnchor.photoFilter` (default `"none"`), and dynamic `slide.totalSlides` — zero hardcoded branding leaks!

## Preflight & Render Commands
```bash
# 1. Validate copy, schema & assets
node .agents/skills/perplex-studio/scripts/validate-campaign.mjs content-studio/campaigns/<campaign> --strict-assets

# 2. Render PNGs first for fast visual QA
node .agents/skills/perplex-studio/scripts/render-campaign.mjs content-studio/campaigns/<campaign> --slides-only --strict-assets

# 3. Render animated MP4 cards, 9:16 Reel, or 16:9 Launch Video after visual approval
node .agents/skills/perplex-studio/scripts/render-campaign.mjs content-studio/campaigns/<campaign> --cards-only --strict-assets
node .agents/skills/perplex-studio/scripts/render-campaign.mjs content-studio/campaigns/<campaign> --reel-only --strict-assets
node .agents/skills/perplex-studio/scripts/render-campaign.mjs content-studio/campaigns/<campaign> --video-16x9 --strict-assets
```
*(Use `--slide N` to fast-iterate on a single slide.)*

## Production Reliability Rules
1. **Bundled Local `.woff2` Fonts Only:** Load fonts inside per-component `<StudioFontStyles />` (`useState(() => delayRender(...))` + `useEffect` awaiting `document.fonts.load` & `document.fonts.ready`). Never call `delayRender()` at module top level.
2. **Token-Driven Photo Grading:** Apply `brand.visualAnchor?.photoFilter ?? "none"` so monochrome brands stay cohesive B&W while food/lifestyle brands stay rich full color.
3. **Cloud-Sync Safe Staging:** `render-campaign.mjs` renders to `os.tmpdir()` first and atomically copies into `05_out/` to prevent OneDrive/Dropbox file locks.
4. **Paths With Spaces:** Always invoke `@remotion/cli/remotion-cli.js` via `process.execPath` (`shell: false`).

## Mandatory Visual Verification Gate
Inspect **every rendered PNG slide** (`slide-01.png` .. final slide) before encoding MP4/Reel or declaring done:
1. **Niche & Brand Fit:** Does this genuinely look like the user's business (e.g., mouth-watering holiday food shop vs. luxury streetwear vs. sharp SaaS), with zero leaked house styling?
2. **Hierarchy & Offer Clarity:** Are the main hook, price/offer, and CTA readable in under 2 seconds?
3. **Header Contrast & Polish:** Crisp legibility over photos, zero clipped text, zero orphan words, zero broken assets.
