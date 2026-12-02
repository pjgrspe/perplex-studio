---
name: perplex-studio
description: >-
  PERPLEX Studios cross-agent content, branding, and promo machine. Splits
  content production into 6 specialized roles (Strategist, Creative Director,
  Copywriter, Visual Director, Code Editor, Funnel Packager) bound to one
  shared Brand Project File, with mechanical copy validation and Remotion
  code-rendered carousels and reels. Use for /studio commands or when creating
  carousels, reels, promo campaigns, or product launch funnels.
---

# PERPLEX Studios — Content & Promo Machine

> One shared Brand Project File. Six specialized jobs. Zero generic AI slop.

## Commands (`/studio <cmd>`)
Route directly to one mode without asking:
- `/studio taste [links|folder]` -> **Role 0 (Taste Synthesizer):** Ingest moodboard images/links + anti-references -> synthesize original visual identity -> update `taste-profile.json`, `BRAND.md`, `brand.tokens.json`
- `/studio init` -> Interview user and generate `content-studio/brand/BRAND.md` + `brand.tokens.json`
- `/studio scout <topic|product>` -> **Role 1 (Strategist):** Outlier angles & hook hypotheses -> `01_brief.json`
- `/studio plan <campaign>` -> **Role 2 (Creative Director):** Slide-by-slide layout & motion storyboard -> `02_storyboard.json`
- `/studio write <campaign>` -> **Role 3 (Copywriter):** Slide copy, caption, DM CTA -> `03_copy.json` + `caption.txt` + run mechanical linter
- `/studio assets <campaign>` -> **Role 4 (Visual Director):** Locked-style hero art & mascots -> `04_assets/`
- `/studio render <campaign>` -> **Role 5 (Code Editor):** Render 1080x1350 PNG slides, 30fps animated MP4 cards, and 9:16 Reel -> `05_out/`
- `/studio package <campaign>` -> **Role 6 (Funnel Packager):** Lead magnet, DM trigger reply, landing/store copy -> `06_funnel/`
- `/studio verify <campaign>` -> Run `validate-campaign.mjs` (schema, word budgets, zero em-dashes, zero cliché words)
- `/studio ship <topic>` -> Run Roles 1-6 end-to-end with brief human checkpoints after Strategy and Copy

## Non-Negotiable Architecture Rules
1. **Single Source of Truth:** Every role MUST read `content-studio/brand/BRAND.md` and `content-studio/brand/brand.tokens.json` before producing output. Never invent off-brand colors, fonts, or claims.
2. **Role Isolation:** Never let the Strategist write final slide copy, or let the Copywriter pick layouts. Each role reads the previous JSON artifact and writes only its own numbered file.
3. **Lazy-Load References (Token Discipline):** Open ONLY the reference file needed for the active role:
   - Taste / Moodboard (`/studio taste`) -> [role-taste.md](./references/role-taste.md)
   - Init / Brand setup -> [brand-file-schema.md](./references/brand-file-schema.md)
   - Role 1 (`/studio scout`) -> [role-strategist.md](./references/role-strategist.md)
   - Role 2 (`/studio plan`) -> [role-creative.md](./references/role-creative.md)
   - Role 3 (`/studio write`) -> [role-copywriter.md](./references/role-copywriter.md)
   - Role 4 (`/studio assets`) -> [role-visuals.md](./references/role-visuals.md)
   - Role 5 (`/studio render`) -> [role-editor.md](./references/role-editor.md)
   - Role 6 (`/studio package`) -> [role-funnel.md](./references/role-funnel.md)
4. **Mechanical Enforcement (Trust Pyramid):** Always run `node content-studio/scripts/validate-campaign.mjs <campaign-dir>` after writing copy and before rendering. Never render a campaign with lint errors.
5. **Visual Proof Before Done (Inspect Every Slide):** After rendering, visually inspect **every rendered slide (`slide-01.png` through final CTA)** before encoding MP4/Reel or declaring done — checking campaign coherence, role-title hierarchy, header contrast over photos, orphan words, and zero fake clip-art overlays.

## Campaign Directory Contract
Every campaign lives in `content-studio/campaigns/<NNN>-<slug>/`:
```text
01_brief.json          # Strategist output (angle, hooks, proof artifacts, DM keyword)
02_storyboard.json     # Creative Director output (slide templates, widgets, motion cues)
03_copy.json           # Copywriter output (headlines, body, accents, annotations, CTA)
caption.txt            # Post caption ready to paste
04_assets/             # Visual Director outputs (cover.png, cta.png, mascot_*.png)
05_out/                # Code Editor outputs (slides/*.png, cards/*.mp4, reel.mp4)
06_funnel/             # Funnel Packager outputs (dm_reply.md, lead_magnet.md, offer_copy.md)
```
