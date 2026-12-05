# Role 5: Code Editor & Renderer (`/perplex-studio render`)

## Mission
Bring Role 2's art direction to life in **PERPLEX Render film code** (React, importing `@perplex/frames`) across every visual & video surface: **static posts (`4:5`, `1:1`), animated carousel cards, TikToks/Reels (`9:16`), and full product/brand launch videos (`16:9`)**. Use existing starter templates when they fit, or **author bespoke React compositions** whenever a brand needs its own visual language or video storytelling cadence.

**For a film, Reel, explainer or poster with its own idea, use the [film kit](./film-kit.md).** The template slides below are for fast, regular campaign posts.

## Multi-Format Video & Post Specs
- **Social Posts & Carousels (`1080x1350` 4:5 or `1080x1080` 1:1):** Crisp PNGs + looping MP4 cards. Card length = slide `durationSec` > storyboard `cardDurationSec` > 5s.
- **TikToks / IG Reels / Shorts (`1080x1920` 9:16):** Beat length = `reelFramesPerSlide / fps` (default 110 frames @ 30fps). 0.3s thumb-stop hook frame. **Safe zone (single source of truth, enforced by `visual-critic.mjs`): text between y = 13% and 80% of height (250px–1536px at 1920) and clear of the lower-right 140px engagement rail.** Declare `reelTextBox: { yTop, yBottom, xRight }` on a storyboard slide to have the critic check it. `04_assets/soundtrack.wav` (or storyboard `soundtrack`) is mixed in automatically; without it the reel is silent (fine for native trending audio).
- **Promo & Product Launch Videos (`1920x1080` 16:9):** Dedicated multi-scene composition (`Intro Hook -> Problem/Tension -> Product/Demo Reveal -> Proof -> CTA End Card`). Each slide renders as `scene-NN.mp4`; with FFmpeg installed they are also joined into `launch-16x9.mp4`.
- **Reading-time gate:** every card window *and* reel beat must give `>= 0.3s/word` (headline + subline + body) after a 0.5s transition. `visual-critic.mjs audit` prints the exact frames/seconds needed when it fails.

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
node "$SKILL/scripts/validate-campaign.mjs" content-studio/campaigns/<campaign> --strict-assets

# 2. Render PNGs first for fast visual QA
node "$SKILL/scripts/render-campaign.mjs" content-studio/campaigns/<campaign> --slides-only --strict-assets

# 3. Render animated MP4 cards, 9:16 Reel, or 16:9 Launch Video after visual approval
node "$SKILL/scripts/render-campaign.mjs" content-studio/campaigns/<campaign> --cards-only --strict-assets
node "$SKILL/scripts/render-campaign.mjs" content-studio/campaigns/<campaign> --reel-only --strict-assets
node "$SKILL/scripts/render-campaign.mjs" content-studio/campaigns/<campaign> --video-16x9 --strict-assets
```
*(Use `--slide N` to fast-iterate on a single slide.)*

## Production Reliability Rules
1. **Bundled Local `.woff2` Fonts Only:** Load fonts inside per-component `<StudioFontStyles />` (`useState(() => delayRender(...))` + `useEffect` awaiting `document.fonts.load` & `document.fonts.ready`). Never call `delayRender()` at module top level.
2. **Token-Driven Photo Grading:** Apply `brand.visualAnchor?.photoFilter ?? "none"` so monochrome brands stay cohesive B&W while food/lifestyle brands stay rich full color.
3. **Cloud-Sync Safe Staging:** `render-campaign.mjs` renders to `os.tmpdir()` first and atomically copies into `05_out/` to prevent OneDrive/Dropbox file locks.
4. **Paths With Spaces:** Always invoke the engine (`scripts/engine/render.mjs`) via `process.execPath` (`shell: false`).

## Mandatory Visual Verification Gate
Inspect **every rendered PNG slide** (`slide-01.png` .. final slide) before encoding MP4/Reel or declaring done:
1. **Niche & Brand Fit:** Does this genuinely look like the user's business (e.g., mouth-watering holiday food shop vs. luxury streetwear vs. sharp SaaS), with zero leaked house styling?
2. **Hierarchy & Offer Clarity:** Are the main hook, price/offer, and CTA readable in under 2 seconds?
3. **Header Contrast & Polish:** Crisp legibility over photos, zero clipped text, zero orphan words, zero broken assets.
