---
name: perplex-studio
description: >-
  World-class, brand-agnostic cross-agent Creative OS for branding, marketing,
  motion video, 3D product visuals, AI cinema direction, websites, and funnels.
  Locks the user's own art direction and Creative Energy Dial via an interactive
  visual picker, enforces Virgil Abloh-inspired branding principles plus 8 craft
  laws and automated visual QA, and runs 100% self-contained (Remotion,
  procedural beat-synced SFX, Three.js PBR 3D, static/React web) with optional
  adapters for Hyperframes, Blender CLI, and AI video engines (Gemini Omni,
  Veo, Higgsfield, Kling). Use for /perplex-studio commands or when creating promos,
  posts, carousels, Reels/TikToks, 16:9 launch trailers, 3D stages, cinema shot
  sheets, brand websites, or marketing apps.
---

# PERPLEX Studio v2 — Universal Cross-Agent Creative OS

> Lock your taste and Energy Dial once. Ship across posts, Reels, broadcast launch trailers, 3D stages, AI cinema, drop sites, and funnels — self-contained out of the box, pluggable when power engines are installed.

## Commands (`/perplex-studio <cmd>`)
- `/perplex-studio absorb [repo-dir]` -> **Role 0 (Existing Brand Absorber):** Read-only scan of an existing codebase (`absorb-brand.mjs`) to extract its real colors (CSS vars, Tailwind, tokens), fonts, logos, and brand docs -> lock `BRAND.md` + `brand.tokens.json` with **zero rebranding** (or open `studio-picker.mjs` pre-loaded with *"Keep Existing Brand (Detected)"* as Option #1).
- `/perplex-studio init` -> **Role 0 (Interactive Art-Direction Picker):** Auto-runs `absorb-brand.mjs` first if an existing codebase is detected; otherwise generates 3–4 tailored visual directions and launches `studio-picker.mjs` in browser to lock palette, typography, **Energy Dial** (`editorial | commercial | kinetic | tactile | hardware`), surface, and `BRAND.md` + `brand.tokens.json`.
- `/perplex-studio taste [links|folder]` -> **Role 0 (Taste Synthesizer):** Extract visual DNA from moodboard references, live URLs, or existing brand kits -> launch `studio-picker.mjs` -> lock `taste-profile.json`, `BRAND.md`, `brand.tokens.json`.
- `/perplex-studio scout <topic|product>` -> **Role 1 (Strategist):** Niche-native angles, 3% twist, Tourist hook + Purist depth, pricing/offer strategy -> `01_brief.json`.
- `/perplex-studio plan <campaign>` -> **Role 2 (Creative Director):** Multi-surface visual, motion, audio, and 3D/cinema storyboard -> `02_storyboard.json`.
- `/perplex-studio write <campaign>` -> **Role 3 (Copywriter):** Human, zero-slop slide/video/web copy + caption -> `03_copy.json` + `caption.txt` + `validate-campaign.mjs`.
- `/perplex-studio assets <campaign>` -> **Role 4 (Visual Director):** Cohesive single-shoot hero stills, procedural WAV audio (`studio-sfx.mjs`), 3D renders, or cinema keyframes -> `04_assets/`.
- `/perplex-studio render <campaign>` -> **Role 5A (Motion & Video Builder):** Bespoke Remotion (or optional Hyperframes) renders (`4:5`, `9:16`, `16:9`) + procedural audio + `visual-critic.mjs` QA + Frame-0 poster baking -> `05_out/`.
- `/perplex-studio 3d <project|campaign>` -> **Role 5C (3D & Spatial Studio):** Code-first Three.js/WebGL PBR cyclorama studio stage (or optional Blender headless `bpy` render).
- `/perplex-studio cinema <campaign>` -> **Role 5D (AI Cinema Director):** 4-layer camera/lens/velocity shot sheet + locked first/last-frame anchors -> `cinema-shots.json` (routes to Gemini Omni / Higgsfield / Kling / Veo or Remotion camera physics fallback).
- `/perplex-studio web <project|campaign>` -> **Role 5B (Web & Brand App Builder):** Token-locked drop pages, websites, 3D showcases, storefronts, or brand mini-apps verified on mobile & desktop.
- `/perplex-studio package <campaign>` -> **Role 6 (Funnel Packager):** DM autoresponder, lead/order flow, bio, email & launch kit -> `06_funnel/`.
- `/perplex-studio verify <campaign>` -> Run `validate-campaign.mjs` + `visual-critic.mjs` (schema, copy lint, WCAG contrast, reading-time math, safe zones, frame/video checks).
- `/perplex-studio engines` -> Run `detect-engines.mjs` to inspect built-in + optional installed engines (FFmpeg, Remotion, Hyperframes, Blender, Gemini API).
- `/perplex-studio ship <topic>` -> Full end-to-end pipeline across chosen surfaces with checkpoints after Art Direction and Copy.

## Core Creative Doctrine (Always On — Details in `references/design-philosophy.md`)
- **Brand & Cultural Thinking (Virgil Abloh Principles — Style-Agnostic):** Apply the **3% Rule** (surgical twist on proven archetypes), **Tourist + Purist** dual appeal (2-second hook for strangers + hidden craft depth for insiders), **Context Shifting**, **Living Ecosystem** voice, **Open Process (`FREE-GAME`)**, **Ship Over Toxic Perfectionism**, and **Genre-Less Cross-Pollination** (17-year-old compass). Never force quotation-mark streetwear styling onto unrelated brands.
- **8 Non-Negotiable Craft Laws:** (1) One dominant focal point per frame; (2) Physical materiality over digital plastic; (3) Earned physics motion & zero muddy crossfades; (4) `≥ 0.3s/word` settled read time + `9:16` safe zones (`y: 13%–80%`, clear lower-right `140px`); (5) Show the real thing (sanitize secrets/PII); (6) Unified beat-synced audio & subtle RMS reactivity (zero cheesy equalizer bars); (7) Every frame postable + strongest settled frame baked as Frame 0; (8) Human brand-native voice, zero AI clichés.

## Progressive-Disclosure Playbook Router (Lazy-Load ONLY What You Need)
- Philosophy, Energy Dials & Anti-Slop Kill List -> [design-philosophy.md](./references/design-philosophy.md)
- Brand Project File schema -> [brand-file-schema.md](./references/brand-file-schema.md)
- Moodboard synthesis -> [role-taste.md](./references/role-taste.md)
- Strategy & offers -> [role-strategist.md](./references/role-strategist.md)
- Storyboarding -> [role-creative.md](./references/role-creative.md)
- Copywriting -> [role-copywriter.md](./references/role-copywriter.md)
- Hero photography & stills -> [role-visuals.md](./references/role-visuals.md)
- Remotion & code compositing -> [role-editor.md](./references/role-editor.md)
- **Broadcast Motion, Choreography & Procedural Audio** -> [motion-choreography.md](./references/motion-choreography.md)
- **3D & Spatial Craft (Three.js PBR + Blender CLI)** -> [spatial-3d.md](./references/spatial-3d.md)
- **AI Cinema & First/Last-Frame Direction** -> [ai-cinema.md](./references/ai-cinema.md)
- **Websites, Drop Pages & Brand Apps** -> [role-web-app.md](./references/role-web-app.md)
- **Optional Pluggable Engine Adapters** -> [engine-adapters.md](./references/engine-adapters.md)
- Funnels & launch kits -> [role-funnel.md](./references/role-funnel.md)

## Non-Negotiable Execution Rules
1. **Mandatory Art-Direction Gate FIRST (Absorb Before Proposing):** Never assume a house style or reuse another brand's tokens. Verify a matching `BRAND.md` + `brand.tokens.json` exists for the active brand. If not:
   - **Existing Repo / Brand Detected:** Run `node .agents/skills/perplex-studio/scripts/absorb-brand.mjs` first to extract their real CSS/Tailwind palette, fonts, logos, and docs — NEVER try to rebrand an established codebase. Lock their existing brand (`--lock`) or open the picker (`--open-picker`) with *"Keep Existing Brand (Detected)"* as Option #1.
   - **Greenfield Brand:** Run Role 0 (`studio-picker.mjs`) to lock a fresh direction.
2. **Self-Contained Core + Graceful Optional Adapters:** Run `node .agents/skills/perplex-studio/scripts/detect-engines.mjs` before invoking optional engines (`hyperframes`, `blender`, `gemini-omni`). Always fall back cleanly to built-in engines when optional tools aren't installed.
3. **Mechanical Verification Before Delivery:**
   - Copy/Schema: `node .agents/skills/perplex-studio/scripts/validate-campaign.mjs <campaign-dir>`
   - Contrast, Reading Time, Safe Zones & Visual QA: `node .agents/skills/perplex-studio/scripts/visual-critic.mjs audit <campaign-dir>`
   - Video Thumbnail Ownership: `node .agents/skills/perplex-studio/scripts/visual-critic.mjs bake-poster --video <file.mp4> --timestamp <sec> --poster <poster.jpg>`
4. **Visual Proof Before Done:** Inspect rendered stills (including **mid-transition frames** for video) and mobile+desktop screenshots for web/3D before reporting completion.

## Campaign Directory Contract (`content-studio/campaigns/<NNN>-<slug>/`)
```text
brand.tokens.json      # Optional per-campaign brand override (falls back to content-studio/brand/brand.tokens.json)
01_brief.json          # Strategist output (3% twist, Tourist/Purist angle, offer/price hook, CTA)
02_storyboard.json     # Creative Director output (energyDial, beat timings, bespoke layout/motion map)
03_copy.json           # Copywriter output (headlines, body, CTA — linted by validate-campaign.mjs)
caption.txt            # Post caption ready to paste
audio-cues.json        # Optional procedural beat/SFX cue sheet for studio-sfx.mjs
cinema-shots.json      # Optional 4-layer AI cinema shot sheet + start/end frame anchors
04_assets/             # Hero stills, procedural soundtrack.wav + audio-energy.json, 3D renders, clips
05_out/                # slides/*.png, cards/*.mp4, reel-9x16.mp4, launch-16x9.mp4, poster.jpg
06_funnel/             # dm_reply.md, launch-kit.md, offer_copy.md
```
