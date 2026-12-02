# Role 5: Code Editor & Renderer (`/studio render`)

## Mission
Render the validated campaign in code using Remotion. Produce high-res static carousel PNGs (1080x1350), looping 30fps animated MP4 carousel cards (1080x1350), and a vertical 9:16 Reel (1080x1920) from the exact same JSON data.

## Inputs
- `content-studio/brand/brand.tokens.json`
- `<campaign>/02_storyboard.json`
- `<campaign>/03_copy.json`
- `<campaign>/04_assets/*`

## Preflight Gate (Mandatory)
Run typecheck and campaign validation first. Never render an unvalidated campaign:
```bash
node content-studio/scripts/validate-campaign.mjs content-studio/campaigns/<campaign> --strict-assets
```

## Render Command
Render everything (PNG slides + animated MP4 cards + 9:16 Reel) in one command:
```bash
node content-studio/scripts/render-campaign.mjs content-studio/campaigns/<campaign> --strict-assets
```

### Optional Flags
- `--slides-only` — Render only static 1080x1350 PNG slides (`05_out/slides/slide-01.png`...)
- `--cards-only` — Render only 30fps animated 1080x1350 MP4 carousel cards (`05_out/cards/slide-01.mp4`...)
- `--reel-only` — Render only the 9:16 vertical Reel (`05_out/reel-9x16.mp4`)
- `--slide N` — Fast single-slide re-render when iterating on one frame

## Production Reliability Rules (Hard-Won Engineering Standards)
1. **Bundled Local `.woff2` Fonts Only:** Never rely on OS fallback fonts. Load local `.woff2` fonts via a per-component `<StudioFontStyles />` (`useState(() => delayRender(...))` + `useEffect` awaiting `document.fonts.load` & `document.fonts.ready`). Never call `delayRender()` at module top level (it times out during multi-tab Remotion MP4/Reel renders).
2. **Unified Photographic Color Grade in Code:** Apply one shared CSS grade (`STUDIO_BW_GRADE = "grayscale(1) contrast(1.14) brightness(0.99)"` for monochrome campaigns) across every photo plate so minor AI color-cast drift never breaks cross-slide coherence.
3. **Never Overwrite Cloud-Synced Folders Directly:** `render-campaign.mjs` renders to `os.tmpdir()` first and atomically copies into `05_out/` to prevent Windows OneDrive / Dropbox file-lock crashes.
4. **Paths With Spaces:** Always invoke `@remotion/cli/remotion-cli.js` directly via `process.execPath` (`shell: false`), never `remotion.cmd` with `shell: true`.
5. **Official Brand Mark Only:** Composite the user's real transparent logo (`public/brand/perplex-logo-*.png`), never approximated SVG stand-ins.

## Visual Verification Gate (Before Done)
Render `--slides-only` FIRST and visually inspect **every single PNG slide (`slide-01.png` .. final CTA)** before running slower MP4/Reel encodes. Check specifically for:
1. **Cross-slide coherence:** Do all 7 slides feel like one unified campaign shoot?
2. **Role/subject hierarchy:** Is the main title unmistakably the largest visual element?
3. **Header contrast:** Does the top logo & slide counter contrast sharply against the top edge of that photo?
4. **Clean typography:** Zero clipped text, zero orphan trailing words, preserved acronym casing (`AI`, `ChatGPT`), zero fake clip-art overlays.
5. **Final output check:** Confirm all PNGs, MP4 cards, and `reel-9x16.mp4` exist and are freshly timestamped and non-empty.
