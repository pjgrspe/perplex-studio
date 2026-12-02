---
name: perplex-studio
description: >-
  Brand-agnostic cross-agent content, branding, and promo studio. Starts by
  locking the user's own art direction and niche, then splits production into
  specialized roles (Taste/Init, Strategist, Creative Director, Copywriter,
  Visual Director, Code Editor, Funnel Packager) bound to a shared Brand
  Project File with mechanical copy validation and bespoke Remotion
  code-rendered posts, carousels, and reels. Use for /studio commands or when
  creating promos, ads, carousels, reels, or product launch campaigns for any
  brand or industry.
---

# PERPLEX Studios — Universal Cross-Agent Content Studio

> Lock your own art direction first. Split production into specialized roles. Render bespoke posts & reels in code.

## Commands (`/studio <cmd>`)
Route directly to one mode:
- `/studio init` -> **Role 0 (Interactive Art-Direction Picker):** Generate 3-4 tailored visual directions for the user's product & launch `node content-studio/scripts/studio-picker.mjs` in the browser so the user can visually compare, tweak colors/fonts/format, read smart recommendations, add custom instructions, and lock `BRAND.md` + `brand.tokens.json`
- `/studio taste [links|folder]` -> **Role 0 (Taste Synthesizer):** Extract visual DNA from user's moodboard images/links & anti-references -> launch `studio-picker.mjs` with tailored visual proposals -> lock `taste-profile.json`, `BRAND.md`, `brand.tokens.json`
- `/studio scout <topic|product>` -> **Role 1 (Strategist):** Niche-native sales/content angles, pricing/offer hooks, and proof list -> `01_brief.json`
- `/studio plan <campaign>` -> **Role 2 (Creative Director):** Format & bespoke visual layout storyboard tailored to this brand -> `02_storyboard.json`
- `/studio write <campaign>` -> **Role 3 (Copywriter):** Slide copy, caption, CTA -> `03_copy.json` + `caption.txt` + run mechanical linter
- `/studio assets <campaign>` -> **Role 4 (Visual Director):** Cohesive single-shoot hero visuals (or stage user's real photos) -> `04_assets/`
- `/studio render <campaign>` -> **Role 5 (Code Editor):** Author/adapt Remotion layouts for this brand's art direction & render PNGs, MP4 cards, and 9:16 Reels -> `05_out/`
- `/studio package <campaign>` -> **Role 6 (Funnel Packager):** DM autoresponder, order/lead flow, bio & launch kit -> `06_funnel/`
- `/studio verify <campaign>` -> Run `validate-campaign.mjs` (schema, word budgets, zero em-dashes, zero cliché words)
- `/studio ship <topic>` -> Run Roles 0-6 end-to-end with checkpoints after Art Direction and Copy

## Non-Negotiable Architecture Rules
1. **Mandatory Art Direction Gate FIRST (Never Force a House Style):** Never assume monochrome streetwear or reuse another brand's templates. Before planning or rendering ANY campaign for a new brand, product, or niche (e.g., food/F&B, fashion drop, skincare, SaaS, local service), verify that a matching `BRAND.md` + `brand.tokens.json` exists for **that specific brand**. If not, run Role 0 (`/studio init` or `/studio taste`) first to settle the user's art direction, color world, typography mood, and conversion format.
2. **Niche-Matched Layouts (Code Bespoke Templates):** The coding agent's superpower is writing React/Remotion code — not stuffing every business into one fixed template. If the user is selling ₱70 Christmas food, build a warm appetizing food poster + price badge + menu card; if they're launching a streetwear drop, build an editorial lookbook; if they're shipping a dev tool, build a sharp spec showcase.
3. **Single Source of Truth & Multi-Brand Isolation:** Every role reads `<campaign>/brand.tokens.json` (if present for multi-brand/client work) or `content-studio/brand/brand.tokens.json`. Never leak one brand's logo, quotation-mark styling, or color filter onto another brand.
4. **Lazy-Load References (Token Discipline):** Open ONLY the reference file needed for the active role:
   - Brand setup -> [brand-file-schema.md](./references/brand-file-schema.md)
   - Moodboard synthesis -> [role-taste.md](./references/role-taste.md)
   - Role 1 (`/studio scout`) -> [role-strategist.md](./references/role-strategist.md)
   - Role 2 (`/studio plan`) -> [role-creative.md](./references/role-creative.md)
   - Role 3 (`/studio write`) -> [role-copywriter.md](./references/role-copywriter.md)
   - Role 4 (`/studio assets`) -> [role-visuals.md](./references/role-visuals.md)
   - Role 5 (`/studio render`) -> [role-editor.md](./references/role-editor.md)
   - Role 6 (`/studio package`) -> [role-funnel.md](./references/role-funnel.md)
5. **Mechanical Enforcement:** Always run `node content-studio/scripts/validate-campaign.mjs <campaign-dir>` after writing copy and before rendering.
6. **Visual Proof Before Done:** After rendering `--slides-only`, visually inspect **every rendered slide** (`slide-01.png` .. final CTA) to verify niche fit, legibility, header contrast, and visual coherence before encoding MP4/Reel or declaring done.

## Campaign Directory Contract
Every campaign lives in `content-studio/campaigns/<NNN>-<slug>/`:
```text
brand.tokens.json      # Optional per-campaign brand override (falls back to content-studio/brand/brand.tokens.json)
01_brief.json          # Strategist output (niche angle, offer/price hook, proof list, CTA keyword)
02_storyboard.json     # Creative Director output (format, bespoke template map, motion cues)
03_copy.json           # Copywriter output (headlines, menu/offer blocks, body, CTA)
caption.txt            # Post caption ready to paste
04_assets/             # Visual Director outputs (cohesive single-shoot photos or user's real photos)
05_out/                # Code Editor outputs (slides/*.png, cards/*.mp4, reel-9x16.mp4)
06_funnel/             # Funnel Packager outputs (dm_reply.md, launch-kit.md, offer_copy.md)
```
