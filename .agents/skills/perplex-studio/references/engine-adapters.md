# Optional Pluggable Engine Adapters (`detect-engines.mjs`)

`perplex-studio` is **100% self-contained by default** (Remotion + procedural Node WAV audio `studio-sfx.mjs` + Three.js/WebGL PBR 3D + static/React web + `visual-critic.mjs`).

Before routing to an optional external engine, always run:
```bash
node .agents/skills/perplex-studio/scripts/detect-engines.mjs
```
It probes local binaries and configured env availability (booleans only — never prints secret values) and reports which adapters are ready. **If an optional engine is absent, automatically fall back to the built-in self-contained core — never crash or force paid signups.**

---

## 1. Hyperframes CLI Adapter (`engines.hyperframes.available`)
- **Best for:** HTML/CSS/GSAP launch videos where reusing a project's live DOM/CSS/fonts directly beats rebuilding in React/Remotion.
- **Handoff Contract:**
  1. Keep `brand.tokens.json` + `energyDial` as the single source of truth for palette, typography, and pacing.
  2. Export procedural audio stems from `studio-sfx.mjs` into `<output>/composition/assets/audio/` using relative paths.
  3. Run `npx hyperframes check` as the pre-render browser gate (fix all WCAG contrast & overflow errors; confirm text-check coverage `> 0`).
  4. Render with `npx hyperframes render --quality delivery` and run `visual-critic.mjs bake-poster` to lock Frame 0.
- **Zero-Install Fallback:** Remotion (`BroadcastTrailer16x9` / `StudioCompositions`) + `studio-sfx.mjs` + `visual-critic.mjs`.

## 2. Blender Headless CLI / MCP Adapter (`engines.blender.available`)
- **Best for:** Photorealistic Cycles/Eevee path-traced product shots, glass caustics, metallic hardware hero renders, and 3D turntables.
- **Handoff Contract:**
  1. Use `templates/blender-studio/studio_stage.py` reading `--tokens <brand.tokens.json>` directly so cyclorama & accent lighting stay brand-locked.
  2. Run fast 64-sample preview -> visually critique via `read_file` -> bump to `256+` samples with Denoise ON for final delivery.
  3. If a Blender MCP server is connected in the user's host, live viewport tweaks are also supported while preserving the same 3-point + rim lighting & `85–100mm` optics rules from `spatial-3d.md`.
- **Zero-Install Fallback:** Code-first Three.js/WebGL PBR Studio Stage (`templates/threejs-studio/index.html`).

## 3. Generative AI Cinema Adapters (`engines.geminiApi.configured`, Higgsfield, Kling, Veo)
- **Best for:** Live-action product b-roll, macro liquid/steam physics, atmospheric lifestyle shots, and seamless ambient hero loops.
- **Handoff Contract:**
  1. Always author `<campaign>/cinema-shots.json` first (`templates/cinema/shot-sheet.example.json`) using the 4-layer Director Prompt Grammar (`ai-cinema.md`).
  2. Lock `startFrame` (and optional `endFrame`) using cohesive brand-matched stills first.
  3. **Gemini Omni 1.2 Flash:** Run via installed `gemini-omni-flash-api` skill scripts with `--first-frame`, `--last-frame`, `--image`, and `--strip-audio`.
  4. **Higgsfield Cinema Studio / Kling / Veo:** Export `04_assets/cinema_pack/` containing locked keyframes + copy-paste Director Panel JSON/prompts; assemble returned MP4 clips inside Remotion/FFmpeg with our unified beat-synced audio mix.
- **Zero-Install Fallback:** Remotion 2.5D camera physics (damped Ken Burns, optical blur, film grain, light sweeps) or Three.js camera rigs.

## 4. Optional Voiceover Adapters (Kokoro / ElevenLabs / Gemini TTS)
- **Rule:** Voiceover is strictly opt-in (only when requested or genuinely serving a tutorial/explainer).
- **Script Rules:** Narration complements visuals rather than reading every on-screen word verbatim; duck music bed `-10dB` to `-14dB` beneath voice.
- **Zero-Install Fallback:** Kinetic typography + beat-synced procedural SFX (`studio-sfx.mjs`) — crisp, silent-autoplay-friendly, and native to IG/TikTok feeds.
