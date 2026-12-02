# Role 5: Code Editor & Renderer (`/studio render`)

## Mission
Bring Role 2's art direction to life in **Remotion code** — using existing starter templates when they fit, or **authoring bespoke React/Remotion slide components** when a brand needs its own visual language (e.g., festive food posters, skincare ads, streetwear lookbooks, SaaS demos). Render validated 4:5 PNGs, 30fps animated MP4 cards, and 9:16 Reels from JSON.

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
node content-studio/scripts/validate-campaign.mjs content-studio/campaigns/<campaign> --strict-assets

# 2. Render PNGs first for fast visual QA
node content-studio/scripts/render-campaign.mjs content-studio/campaigns/<campaign> --slides-only --strict-assets

# 3. Render animated MP4 cards & 9:16 Reel after visual approval
node content-studio/scripts/render-campaign.mjs content-studio/campaigns/<campaign> --cards-only --strict-assets
node content-studio/scripts/render-campaign.mjs content-studio/campaigns/<campaign> --reel-only --strict-assets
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
