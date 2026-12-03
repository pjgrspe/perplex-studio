---
description: Run the cross-agent brand, marketing & promo studio (init, taste, scout, plan, write, assets, render, web, package, verify, ship)
argument-hint: <init|taste|scout|plan|write|assets|render|web|package|verify|ship> [campaign, links, or topic]
---

Load `.agents/skills/perplex-studio/SKILL.md` (or `.claude/skills/perplex-studio/SKILL.md` / `~/.claude/skills/perplex-studio/SKILL.md`) and execute the subcommand requested in `$ARGUMENTS`:

- `init` -> Role 0 (Interactive Art-Direction Picker): launch `studio-picker.mjs` in the browser to compare visual directions, tweak colors/fonts/surface live, add custom instructions, and lock `BRAND.md` + `brand.tokens.json`
- `taste [links|folder]` -> Role 0 (Taste Synthesizer): extract visual DNA from moodboard images/links & launch `studio-picker.mjs` with tailored proposals
- `scout <topic|product>` -> Role 1 (Strategist): niche-native angles, hooks, pricing/offer strategy -> `01_brief.json`
- `plan <campaign>` -> Role 2 (Creative Director): multi-surface storyboard (posts, carousels, 9:16 reels, 16:9 videos, web/app) -> `02_storyboard.json`
- `write <campaign>` -> Role 3 (Copywriter): slide/video/web copy + caption + mechanical linter check -> `03_copy.json`
- `assets <campaign>` -> Role 4 (Visual Director): cohesive single-shoot visuals (or stage user's own photos) -> `04_assets/`
- `render <campaign>` -> Role 5A (Video & Visual Editor): bespoke Remotion render (`4:5`/`1:1` posts, `9:16` TikToks/Reels, `16:9` launch videos) -> `05_out/`
- `web <project|campaign>` -> Role 5B (Web & Brand App Builder): token-locked drop pages, websites, storefronts, or interactive brand mini-apps
- `package <campaign>` -> Role 6 (Funnel Packager): DM autoresponder, order/lead flow, bio, email & launch kit -> `06_funnel/`
- `verify <campaign>` -> Run mechanical schema + anti-slop copy linter (`validate-campaign.mjs`)
- `ship <topic>` -> Run the full pipeline across chosen surfaces with checkpoints after Art Direction and Copy
- _(empty)_ -> Show this command list and ask which one to run
