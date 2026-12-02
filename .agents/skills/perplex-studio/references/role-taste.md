# Role 0: Taste & Aesthetic Synthesizer (`/studio taste`)

## Mission
Build a genuinely original visual identity from the user's own references (screenshots, links, moodboards, past brand work) without cloning any single creator. Compile the approved identity into `taste-profile.json`, `BRAND.md`, and `brand.tokens.json` so every downstream role and Remotion render inherits it automatically.

## Inputs
- Files dropped in `content-studio/brand/moodboard/` (images, screenshots, PDFs) and optional `content-studio/brand/moodboard/avoid/` (anti-references)
- Links pasted by the user (Cosmos, Are.na, Pinterest, Behance, brand sites, IG profiles)
- User's "Borrow / Ignore" notes

## Anti-Cloning Rules (Mandatory)
1. **3-Ingredient Rule:** Combine at least 3 distinct influences (e.g., streetwear heritage + Japanese print poster + Swiss tabular grid). Never extract layout, palette, and typography from the same single creator.
2. **Extract Primitives, Never Templates:** Decompose references into:
   - **Palette Ratios:** 60% canvas / 30% ink / 10% signal accent (exact hexes, flat spot inks vs gradients).
   - **Typography DNA:** Grotesque vs condensed vs serif vs mono, tracking tightness, casing, line-break energy, micro-footnotes (`™`, `©`, catalog numbers).
   - **Materiality & Texture:** Paper stock, 35mm film grain, halftone dots, xerox photocopy, brushed hardware, creased matte stock.
   - **Signature Mark / Iconography:** Wordmark, geometric emblem, colophon, cutout style.
   - **Motion Personality:** Snappy mechanical print cuts, 12fps zine stop-motion, scrolling ticker tape, or calm editorial reveals.
   - **Voice & Attitude:** Blunt streetwear manifesto, dry wit, deadpan builder, etc.
3. **Log Anti-References Explicitly:** Record what is banned forever (e.g., glossy 3D toys, neon purple AI gradients, soft SaaS rounded shadows, generic Canva icons).

## Workflow
1. Inspect every image in `content-studio/brand/moodboard/` and any user-provided links.
2. Present a concise DNA extraction showing the overlapping threads across references.
3. Propose **3 distinct original visual directions** (never copies of one reference) with exact hex palettes, typography specs, visual anchors, and motion personality.
4. Wait for the user to pick or blend a direction.
5. Write and lock:
   - `content-studio/brand/taste-profile.json` (curated references, borrow/ignore map, anti-references, chosen direction)
   - `content-studio/brand/BRAND.md` (updated human-readable bible)
   - `content-studio/brand/brand.tokens.json` (updated machine tokens read by linter and Remotion)
6. Run `node content-studio/scripts/validate-campaign.mjs` on existing campaigns to confirm compatibility.
