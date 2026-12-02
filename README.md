# PERPLEX Studios (`pjgrspe/perplex-studio`)

> **Lock your own art direction once. Route it across posts, TikToks/Reels, 16:9 launch videos, websites, brand apps, and funnels.**

A portable, brand-agnostic, token-optimized cross-agent marketing & promo studio for **Claude Code**, **Antigravity / Gemini**, **Codex**, **Cursor**, and **OpenCode**.

<table>
  <tr>
    <td><img src="docs/preview/slide-01.png" alt="Cover Hook Slide" width="280" /></td>
    <td><img src="docs/preview/slide-04.png" alt="Copywriter 35mm Typewriter Slide" width="280" /></td>
    <td><img src="docs/preview/slide-07.png" alt="CTA Closer Slide" width="280" /></td>
  </tr>
</table>

*Every slide above was validated by `validate-campaign.mjs` and rendered directly from JSON in Remotion (1080×1350 PNGs, 30fps animated MP4 cards, and a 9:16 vertical Reel).*

---

## Quick Install

### 1. Via Agent Skills CLI (`skills.sh` — works across Claude Code, Gemini, Codex, Cursor, OpenCode)
```bash
npx skills add pjgrspe/perplex-studio
```

### 2. One-Line Installers (Installs Skill + `/studio` Command + Brand Files + Copy Linter)

**macOS / Linux:**
```bash
curl -fsSL https://raw.githubusercontent.com/pjgrspe/perplex-studio/main/install.sh | bash
```
Include the Remotion code renderer templates:
```bash
curl -fsSL https://raw.githubusercontent.com/pjgrspe/perplex-studio/main/install.sh | bash -s -- --with-remotion
```
Install globally (Antigravity/Gemini + Claude Code + Codex):
```bash
curl -fsSL https://raw.githubusercontent.com/pjgrspe/perplex-studio/main/install.sh | bash -s -- --global
```

**Windows (PowerShell):**
```powershell
irm https://raw.githubusercontent.com/pjgrspe/perplex-studio/main/install.ps1 | iex
```
Or clone locally to pass flags (`-WithRemotion`, `-Scope Global`, `-TargetDir`):
```powershell
git clone https://github.com/pjgrspe/perplex-studio.git
.\perplex-studio\install.ps1 -Scope Project -WithRemotion -TargetDir "C:\path\to\your-project"
```

---

## Why This Exists

Most people use one AI chat to find angles, pick colors, write captions, and design slides. Every post drifts off-brand and reads like generic AI copy.

**PERPLEX Studios** splits production into **6 isolated roles** that all read one shared Brand Project File (`BRAND.md` + `brand.tokens.json`), enforces copy quality with a **mechanical linter** (`validate-campaign.mjs`), and renders every frame in code via **Remotion**.

```text
BRAND.md + brand.tokens.json   (Single Source of Truth)
        │
        ├── 1. Strategist       -> 01_brief.json       (Outlier angles & proof list)
        ├── 2. Creative Dir.    -> 02_storyboard.json  (Slide layouts & UI widgets)
        ├── 3. Copywriter       -> 03_copy.json + caption.txt (Mechanically linted)
        ├── 4. Visual Director  -> 04_assets/*         (Locked-style hero art)
        ├── 5. Code Editor      -> 05_out/*            (PNGs + 30fps MP4s + 9:16 Reel)
        └── 6. Funnel Packager  -> 06_funnel/*         (DM trigger + lead magnet + offer)
```

---

## Slash Commands (`/studio <cmd>`)

Works as a native slash command in **Claude Code** (`.claude/commands/studio.md`) and as a direct command trigger in **Antigravity / Gemini, Codex, and Cursor**:

| Command | Role | Output |
| :--- | :--- | :--- |
| `/studio taste [links\|folder]` | 0. Taste Synthesizer | Extracts visual DNA from your moodboard images/links & opens the interactive **Visual Art-Direction Picker** (`studio-picker.mjs`) -> locks `taste-profile.json`, `BRAND.md`, `brand.tokens.json` |
| `/studio init` | 0. Interactive Picker | Launches `node content-studio/scripts/studio-picker.mjs` in your browser to compare visual directions, tweak colors/fonts/format live, review smart contrast recommendations, add custom instructions, and lock `BRAND.md` + `brand.tokens.json` |
| `/studio scout <topic>` | 1. Strategist | Outlier angles, hooks, proof artifacts -> `01_brief.json` |
| `/studio plan <campaign>` | 2. Creative Director | Slide-by-slide template & widget map -> `02_storyboard.json` |
| `/studio write <campaign>` | 3. Copywriter | Slide copy + `caption.txt` + mechanical lint check -> `03_copy.json` |
| `/studio assets <campaign>` | 4. Visual Director | Locked-palette hero art -> `04_assets/` |
| `/studio render <campaign>` | 5A. Video & Visual Editor | Bespoke Remotion posts (`4:5`/`1:1`), TikToks/Reels (`9:16`), and launch videos (`16:9`) -> `05_out/` |
| `/studio web <project>` | 5B. Web & App Builder | Token-locked drop pages, websites, storefronts, or interactive brand mini-apps |
| `/studio package <campaign>` | 6. Funnel Packager | DM autoresponder, lead magnet, offer copy -> `06_funnel/` |
| `/studio verify <campaign>` | Linter | Enforces zero em-dashes, zero AI clichés, word budgets, 1 accent word |
| `/studio ship <topic>` | Full Pipeline | Runs Roles 1-6 end-to-end with checkpoints after Strategy and Copy |

---

## Mechanical Copy Linter (Zero Dependencies)

Never rely on prompt wishes to keep copy sharp. `validate-campaign.mjs` fails the build if:
- Any headline, slide body, widget, or caption contains an em-dash (`—`) or en-dash (`–`).
- Any banned AI cliché sneaks in (`delve`, `unlock`, `elevate`, `revolutionize`, `game-changer`, `seamlessly`, etc.).
- A headline uses more than **one accent word**.
- Slide headlines exceed 9 words or slide bodies exceed 28 words.
- `caption.txt` is missing your campaign's DM trigger keyword.

```bash
# Run unit tests
npm test

# Validate a campaign
node content-studio/scripts/validate-campaign.mjs content-studio/campaigns/001-perplex-content-team --strict-assets
```

---

## Code-Rendered Carousels & 9:16 Reels (Remotion)

To render the included example campaign (`001-perplex-content-team`) into high-res PNG slides, 30fps animated MP4 carousel cards, and a 9:16 vertical Reel:

```bash
cd remotion && npm install
cd ..
node content-studio/scripts/render-campaign.mjs content-studio/campaigns/001-perplex-content-team --strict-assets
```

Supported flags:
- `--slides-only` — Render only 1080×1350 PNG stills (`05_out/slides/`)
- `--cards-only` — Render only 30fps animated 1080×1350 MP4 cards (`05_out/cards/`)
- `--reel-only` — Render only the 1080×1920 vertical Reel (`05_out/reel-9x16.mp4`)
- `--slide N` — Re-render a single slide number fast

---

## Safe Upgrades & Token Discipline
- **Lazy-loaded playbooks:** Only the active role's markdown reference is read during a command.
- **Upgrade-safe installers:** Re-running `install.ps1` or `install.sh` updates skills and scripts while preserving your customized `BRAND.md` and `brand.tokens.json`.

---

## Companion Projects
- **[Bastion](https://github.com/pjgrspe/bastion)** — Cross-agent engineering guardrails, verification loops, and safe self-learning.
- **[Meridian](https://github.com/pjgrspe/citadel)** — Passive multi-project agent & GitHub dashboard.

## License
MIT
