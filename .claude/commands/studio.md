---
description: Run PERPLEX Studios content, branding, and promo workflows (taste, init, scout, plan, write, assets, render, package, verify, ship)
argument-hint: <taste|init|scout|plan|write|assets|render|package|verify|ship> [campaign, links, or topic]
---

Load `.agents/skills/perplex-studio/SKILL.md` (or `.claude/skills/perplex-studio/SKILL.md` / `~/.claude/skills/perplex-studio/SKILL.md`) and execute the subcommand requested in `$ARGUMENTS`:

- `taste [links|folder]` -> Role 0 (Taste Synthesizer): analyze moodboard images/links & anti-references -> build original visual system in `taste-profile.json`, `BRAND.md`, `brand.tokens.json`
- `init` -> Interview & generate `content-studio/brand/BRAND.md` + `brand.tokens.json`
- `scout <topic|product>` -> Role 1 (Strategist): outlier angles & hooks -> `01_brief.json`
- `plan <campaign>` -> Role 2 (Creative Director): slide storyboard & widgets -> `02_storyboard.json`
- `write <campaign>` -> Role 3 (Copywriter): slide copy + caption + mechanical lint check -> `03_copy.json`
- `assets <campaign>` -> Role 4 (Visual Director): locked-style hero visuals -> `04_assets/`
- `render <campaign>` -> Role 5 (Code Editor): Remotion render (PNG slides + MP4 cards + 9:16 Reel) -> `05_out/`
- `package <campaign>` -> Role 6 (Funnel Packager): lead magnet + DM reply + store copy -> `06_funnel/`
- `verify <campaign>` -> Run mechanical schema + anti-slop copy linter
- `ship <topic>` -> Run full 6-role pipeline with checkpoints after Strategy and Copy
- _(empty)_ -> Show this command list and ask which one to run
