---
description: Run the cross-agent Creative OS for branding, motion, 3D, AI cinema, websites & funnels (absorb, init, taste, scout, plan, write, assets, render, 3d, cinema, web, package, verify, engines, ship)
argument-hint: <absorb|init|taste|scout|plan|write|assets|render|3d|cinema|web|package|verify|engines|ship> [campaign, repo, links, or topic]
---

Load `.agents/skills/perplex-studio/SKILL.md` (or `.claude/skills/perplex-studio/SKILL.md` / `~/.claude/skills/perplex-studio/SKILL.md`) and execute the subcommand requested in `$ARGUMENTS`:

- `absorb [repo-dir]` -> Role 0 (Existing Brand Absorber): read-only scan of an existing repo (`absorb-brand.mjs`) to extract its real colors, fonts, logos & docs into `BRAND.md` + `brand.tokens.json` with zero rebranding
- `init` -> Role 0 (Interactive Art-Direction Picker): auto-detect existing repo branding first via `absorb-brand.mjs`, or launch `studio-picker.mjs` to lock palette, typography, Creative Energy Dial (`editorial|commercial|kinetic|tactile|hardware`), surface, and `BRAND.md` + `brand.tokens.json`
- `taste [links|folder]` -> Role 0 (Taste Synthesizer): extract visual DNA from moodboard references & launch `studio-picker.mjs`
- `scout <topic|product>` -> Role 1 (Strategist): 3% twist, Tourist+Purist angle, offer/pricing hooks -> `01_brief.json`
- `plan <campaign>` -> Role 2 (Creative Director): multi-surface visual, motion, audio & 3D storyboard -> `02_storyboard.json`
- `write <campaign>` -> Role 3 (Copywriter): human zero-slop copy + caption + linter -> `03_copy.json`
- `assets <campaign>` -> Role 4 (Visual Director): cohesive hero stills, procedural WAV audio (`studio-sfx.mjs`), or keyframes -> `04_assets/`
- `render <campaign>` -> Role 5A (Motion & Video Builder): Remotion (or optional Hyperframes) renders + `visual-critic.mjs` + Frame-0 poster baking -> `05_out/`
- `3d <project|campaign>` -> Role 5C (3D & Spatial Studio): Three.js PBR cyclorama studio stage (or optional Blender headless `bpy` render)
- `cinema <campaign>` -> Role 5D (AI Cinema Director): 4-layer camera/lens/velocity shot sheet + locked keyframes -> `cinema-shots.json`
- `web <project|campaign>` -> Role 5B (Web & Brand App Builder): token-locked drop pages, websites, 3D showcases, or brand mini-apps
- `package <campaign>` -> Role 6 (Funnel Packager): DM autoresponder, lead/order flow, bio, email & launch kit -> `06_funnel/`
- `verify <campaign>` -> Run `validate-campaign.mjs` + `visual-critic.mjs` (copy, WCAG contrast, reading time, safe zones, visual QA)
- `engines` -> Run `detect-engines.mjs` to check built-in + optional installed engines (FFmpeg, Remotion, Hyperframes, Blender, Gemini API)
- `ship <topic>` -> Run full pipeline across chosen surfaces with checkpoints after Art Direction and Copy
- _(empty)_ -> Show this command list and ask which one to run
