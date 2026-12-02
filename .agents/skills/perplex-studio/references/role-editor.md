# Role 5: Code Editor & Renderer (`/studio render`)

## Mission
Render the validated campaign in code using Remotion. Produce high-res static carousel PNGs (1080x1350), looping 30fps animated MP4 carousel cards (1080x1350), and a vertical 9:16 Reel (1080x1920) from the exact same JSON data.

## Inputs
- `content-studio/brand/brand.tokens.json`
- `<campaign>/02_storyboard.json`
- `<campaign>/03_copy.json`
- `<campaign>/04_assets/*`

## Preflight Gate (Mandatory)
Run validation first. Never render an unvalidated campaign:
```bash
node content-studio/scripts/validate-campaign.mjs content-studio/campaigns/<campaign>
```

## Render Command
Render everything (PNG slides + animated MP4 cards + 9:16 Reel) in one command:
```bash
node content-studio/scripts/render-campaign.mjs content-studio/campaigns/<campaign>
```

### Optional Flags
- `--slides-only` — Render only static 1080x1350 PNG slides (`05_out/slides/slide-01.png`...)
- `--cards-only` — Render only 30fps animated 1080x1350 MP4 carousel cards (`05_out/cards/slide-01.mp4`...)
- `--reel-only` — Render only the 9:16 vertical Reel (`05_out/reel-9x16.mp4`)

## Visual Verification Gate (Before Done)
After rendering, inspect at least:
1. `05_out/slides/slide-01.png` (Cover hook legibility, wordmark spacing, accent contrast)
2. One middle step card PNG (e.g., `slide-03.png` — typography wrap, widget alignment, 5-tab bar)
3. The final CTA slide PNG (giant keyword legibility, P.S. line alignment)

Check for clipped text, overlapping pills, low contrast, or missing assets. Fix in code or copy, re-render, and re-verify.
