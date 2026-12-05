# PERPLEX Studio v2 (`pjgrspe/perplex-studio`)

> **Lock your taste and Creative Energy Dial once. Ship across social posts, TikToks/Reels, broadcast launch trailers with beat-synced SFX, 3D PBR stages, AI cinema shot sheets, drop sites, and funnels.**

A brand-agnostic, cross-agent **Creative OS** for **Claude Code**, **Antigravity / Gemini**, **Codex**, **Cursor**, and **OpenCode** — **100% self-contained out of the box** (zero mandatory paid keys) with **optional pluggable adapters** when Hyperframes, Blender CLI, or AI cinema engines (Gemini Omni / Veo / Higgsfield / Kling) are installed.

### Gallery — five fictional brands, every pixel rendered by code

<table>
  <tr>
    <td align="center" colspan="2"><img src="https://perplex-studio.pages.dev/gallery/media/halden-film.webp" alt="Halden Audio H-1 launch film" width="570" /><br/><sub><strong>Halden Audio</strong> — 16:9 launch film: Three.js product renders + beat-cut type + synthesized soundtrack</sub></td>
    <td align="center"><img src="https://perplex-studio.pages.dev/gallery/media/halden-poster-dark.webp" alt="Halden H-1 poster" width="230" /><br/><sub><strong>Hardware</strong> dial — poster</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="https://perplex-studio.pages.dev/gallery/media/oro-poster.webp" alt="Oro Bakehouse riso poster" width="270" /><br/><sub><strong>Oro Bakehouse</strong> — two-ink riso, SVG halftones</sub></td>
    <td align="center"><img src="https://perplex-studio.pages.dev/gallery/media/oro-menu.webp" alt="Oro Bakehouse menu card" width="270" /><br/><sub><strong>Tactile</strong> dial — menu carousel</sub></td>
    <td align="center"><img src="https://perplex-studio.pages.dev/gallery/media/volt-reel.webp" alt="Volt Run Club reel frame" width="230" /><br/><sub><strong>Volt Run Club</strong> — 9:16 reel locked to 128 BPM</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="https://perplex-studio.pages.dev/gallery/media/ninth-room-01.webp" alt="Ninth Room poster Arcs" width="270" /><br/><sub><strong>Ninth Room</strong> — seeded generative print</sub></td>
    <td align="center"><img src="https://perplex-studio.pages.dev/gallery/media/ninth-room-02.webp" alt="Ninth Room poster Field" width="270" /><br/><sub><strong>Editorial</strong> dial — exhibition series</sub></td>
    <td align="center"><img src="https://perplex-studio.pages.dev/gallery/media/ninth-room-03.webp" alt="Ninth Room poster Stack" width="230" /><br/><sub>Seed 3 — <em>Stack</em></sub></td>
  </tr>
  <tr>
    <td align="center" colspan="2"><img src="https://perplex-studio.pages.dev/gallery/media/ledgerly-trailer.webp" alt="Ledgerly product trailer" width="570" /><br/><sub><strong>Ledgerly</strong> — bookkeeping trailer art-directed as a columnar ledger; the UI is live React, not a screen capture</sub></td>
    <td align="center"><img src="https://perplex-studio.pages.dev/gallery/media/ledgerly-ad.webp" alt="Ledgerly 4:5 ad" width="230" /><br/><sub><strong>Commercial</strong> dial — 4:5 ad</sub></td>
  </tr>
</table>

**[Open the full gallery with video and sound →](https://perplex-studio.pages.dev/gallery/)** · all brands are fictional · rebuild everything with `node docs/gallery/build.mjs`

### Built-in Templates — One Shared Brand File

<table>
  <tr>
    <td align="center"><img src="https://perplex-studio.pages.dev/preview/showcase-riso.png" alt="Japanese Risograph Pop-Up Poster" width="280" /><br/><sub><strong>Risograph Print Poster</strong> — Pop-Up Cafe</sub></td>
    <td align="center"><img src="https://perplex-studio.pages.dev/preview/showcase-brutalist.png" alt="Brutalist Hardware Launch Poster" width="280" /><br/><sub><strong>Brutalist Editorial</strong> — Hardware Drop</sub></td>
    <td align="center"><img src="https://perplex-studio.pages.dev/preview/showcase-swiss.png" alt="Swiss Zine Exhibition Poster" width="280" /><br/><sub><strong>Swiss Typographic Zine</strong> — Event Poster</sub></td>
  </tr>
</table>

### Any Surface — Motion, 3D, Cinema, Web & Funnels

<table>
  <tr>
    <td align="center"><img src="https://perplex-studio.pages.dev/preview/showcase-picker.png" alt="Interactive Visual Art-Direction Picker" width="425" /><br/><sub><strong>Interactive Art-Direction Picker</strong> — Live browser studio UI + 5 Energy Dials (<code>studio-picker.mjs</code>)</sub></td>
    <td align="center"><img src="https://perplex-studio.pages.dev/preview/showcase-video-16x9.png" alt="16:9 Broadcast Launch Trailer Frame" width="425" /><br/><sub><strong>16:9 Broadcast Launch Trailer</strong> — Physics motion + beat-synced WAV SFX + Frame-0 poster baking</sub></td>
  </tr>
</table>

*Every visual above was configured via `brand.tokens.json` and rendered directly from code — zero Canva, zero locked house style.*

---

## Quick Install

### 1. Via Agent Skills CLI (`skills.sh` — works across Claude Code, Gemini, Codex, Cursor, OpenCode)
```bash
npx skills add pjgrspe/perplex-studio
```

### 2. One-Line Installers (Clean White-Label Workspace — Zero Pre-Baked Branding)

**macOS / Linux:**
```bash
curl -fsSL https://raw.githubusercontent.com/pjgrspe/perplex-studio/main/install.sh | bash
```
Include the Remotion code renderer & Broadcast Trailer starter templates:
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
Or clone locally to pass flags (`-WithRemotion`, `-ForceRemotion`, `-Scope Global`, `-TargetDir`):
```powershell
git clone https://github.com/pjgrspe/perplex-studio.git
.\perplex-studio\install.ps1 -Scope Project -WithRemotion -TargetDir "C:\path\to\your-project"
```

**Re-installing is upgrade-safe.** Skill files and scripts are refreshed; `content-studio/brand/` is never touched; existing `remotion/` files (your customized templates) are preserved unless you pass `--force-remotion` / `-ForceRemotion`. Paths with spaces or `[brackets]` work, and running the installer from inside the clone is safe.

---

## Design Philosophy & Creative Doctrine

Full manifesto in [`.agents/skills/perplex-studio/references/design-philosophy.md`](.agents/skills/perplex-studio/references/design-philosophy.md):

- **Brand & Cultural Principles (Virgil Abloh — Style-Agnostic):** Every campaign applies the **3% Rule** (surgical twist on proven archetypes), **Tourist + Purist** dual appeal (2-second hook for strangers + hidden craft depth for insiders), **Context Shifting**, **Living Ecosystems**, **Open Process (`FREE-GAME`)**, **Ship Over Toxic Perfectionism**, and **Genre-Less Cross-Pollination** — without forcing streetwear visuals onto unrelated brands.
- **8 Non-Negotiable Craft Laws:** One dominant focal point per frame; physical materiality over digital plastic; earned physics motion with zero muddy crossfades; `≥ 0.30s/word` reading time & `9:16` platform safe zones; real product reuse with secret/PII sanitization; unified beat-synced audio & subtle RMS reactivity; Frame-0 poster ownership; and human voice with zero AI clichés.
- **5 Creative Energy Dials (`brand.tokens.json -> energyDial`):**
  - `editorial` (A24 / Gallery Restraint)
  - `commercial` (Apple / Linear Launch Films)
  - `kinetic` (Nike / Studio Dumbar Fast Reels)
  - `tactile` (Risograph / Artisan F&B Craft)
  - `hardware` (Teenage Engineering / Braun Precision)

---

## Built-In Core + Optional Pluggable Engines

Run `npm run engines` (`detect-engines.mjs`) to probe your environment cleanly (booleans only, never reads secret values):

| Domain | Built-In Self-Contained Core (Zero Keys) | Optional Pluggable Adapter (Auto-Detected) |
| :--- | :--- | :--- |
| **Motion & Video** | Remotion (`4:5`, `9:16`, `16:9`, `BroadcastTrailer16x9`) | **Hyperframes CLI** (HTML/CSS/GSAP DOM reuse) |
| **Audio & SFX** | `studio-sfx.mjs` (pure-Node stereo WAV + RMS JSON) | Licensed music; opt-in voiceover with `studio-voice.mjs` (Qwen, Kokoro or ElevenLabs) |
| **3D & Spatial** | `templates/threejs-studio/` (WebGL PBR cyclorama, 85mm) | **Blender CLI (`bpy`)** headless Cycles/AgX rig |
| **AI Cinema** | 4-layer camera shot sheet + Remotion 2.5D camera physics | **Gemini Omni 1.2 Flash**, Veo, Higgsfield, Kling |
| **Quality Gate** | `validate-campaign.mjs` + `visual-critic.mjs` | `npx hyperframes check` when using Hyperframes |

---

## Slash Commands (`/perplex-studio <cmd>`)

| Command | Role | Output |
| :--- | :--- | :--- |
| `/perplex-studio absorb [repo-dir]` | 0. Existing Brand Absorber | Read-only scan (`absorb-brand.mjs`) extracts an existing repo's colors, fonts, logos & docs into `BRAND.md` + `brand.tokens.json` with **zero rebranding** |
| `/perplex-studio init` | 0. Art-Direction Picker | Auto-absorbs existing repo branding if present, or launches `studio-picker.mjs` to lock palette, fonts, **Energy Dial**, surface -> `BRAND.md` + `brand.tokens.json` |
| `/perplex-studio taste [folder]` | 0. Taste Synthesizer | Extracts visual DNA from moodboard references & opens the visual picker -> `taste-profile.json` |
| `/perplex-studio scout <topic>` | 1. Strategist | 3% twist, Tourist + Purist angles, offer/pricing hooks -> `01_brief.json` |
| `/perplex-studio plan <campaign>` | 2. Creative Director | Multi-surface visual, motion, audio & 3D storyboard -> `02_storyboard.json` |
| `/perplex-studio write <campaign>` | 3. Copywriter | Human zero-slop copy + `caption.txt` + linter check -> `03_copy.json` |
| `/perplex-studio assets <campaign>` | 4. Visual Director | Cohesive hero stills, procedural WAV audio (`studio-sfx.mjs`), or keyframes -> `04_assets/` |
| `/perplex-studio voice <campaign>` | Optional voiceover | Asks first, then installs the voice you pick. Narration timed to the beat, music ducked under it |
| `/perplex-studio render <campaign>` | 5A. Motion & Video Builder | Remotion (or Hyperframes) renders (`4:5`, `9:16`, `16:9`) + Frame-0 poster baking -> `05_out/` |
| `/perplex-studio web <project>` | 5B. Web & Brand App Builder | Token-locked drop pages, websites, 3D showcases, or interactive mini-apps |
| `/perplex-studio 3d <project>` | 5C. 3D & Spatial Studio | Three.js PBR cyclorama product stage (or optional Blender headless Cycles render) |
| `/perplex-studio cinema <campaign>` | 5D. AI Cinema Director | 4-layer camera/lens/velocity shot sheet + locked first/last-frame anchors -> `cinema-shots.json` |
| `/perplex-studio package <campaign>` | 6. Funnel Packager | DM autoresponder, lead magnet, offer copy & launch kit -> `06_funnel/` |
| `/perplex-studio verify <campaign>` | Automated Critic | Runs `validate-campaign.mjs` + `visual-critic.mjs` (copy, WCAG contrast, read time, safe zones, video checks) |
| `/perplex-studio engines` | Engine Probe | Runs `detect-engines.mjs` to inspect built-in + optional installed engines |
| `/perplex-studio ship <topic>` | Full Pipeline | Runs end-to-end across chosen surfaces with checkpoints after Art Direction and Copy |

---

## Deterministic Tooling (Zero Dependencies)

```bash
# Run the test suite + example campaign validation + visual critic audit
npm run verify

# Absorb an existing repo's brand. --lock refuses to save placeholder colors when none are
# detected (exit 3); pass --allow-defaults to lock them anyway. Re-locks back up to .history/.
node content-studio/scripts/absorb-brand.mjs . --lock --out content-studio/brand

# Probe installed built-in & optional creative engines
npm run engines

# Synthesize a beat-synced stereo WAV soundtrack + per-frame RMS JSON
node content-studio/scripts/studio-sfx.mjs --energy hardware --duration 15 --bpm 120 --out soundtrack.wav --energy-out audio-energy.json

# Audit a campaign (WCAG contrast, reading time for every card AND reel beat, 9:16 safe zone, PNG integrity)
node content-studio/scripts/visual-critic.mjs audit content-studio/campaigns/001-example-content-team

# Bake strongest settled hero frame into Frame 0 of any MP4 (yuv420p guaranteed)
node content-studio/scripts/visual-critic.mjs bake-poster --video launch.mp4 --timestamp 4.5 --poster poster.jpg
```

---

## Safe Upgrades & Token Discipline
- **Progressive Disclosure:** `SKILL.md` stays a lean router; domain playbooks (`design-philosophy.md`, `motion-choreography.md`, `spatial-3d.md`, `ai-cinema.md`, `engine-adapters.md`) load strictly on demand.
- **Upgrade-Safe White-Label Installers:** Re-running `install.ps1` or `install.sh` updates skills and scripts, leaves `content-studio/brand/` untouched, and preserves customized `remotion/` files unless forced.
- **Example brand:** `content-studio/brand/` and `content-studio/campaigns/001-example-content-team/` hold a fictional demo brand ("Example Studio") used by `npm run verify`. Installers never copy it into your project.
- **Exit codes (all scripts):** `0` ok, `1` checks failed, `2` bad arguments or missing path, `3` `absorb --lock` found no brand colors.

---

## License
Licensed under the **Apache License, Version 2.0** — see [LICENSE](./LICENSE) and [NOTICE](./NOTICE).

Free for personal, agency, and commercial projects built with `/perplex-studio`. The **PERPLEX Studios** name/marks and any separate commercial **PERPLEX Pro Packs** are not covered by the open-source license grant (see Apache-2.0 Section 6).
