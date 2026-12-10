# Optional Pluggable Engine Adapters (`detect-engines.mjs`)

`perplex-studio` is **100% self-contained by default** (PERPLEX Render, our own film engine, + procedural Node WAV audio `studio-sfx.mjs` + Three.js/WebGL PBR 3D + static/React web + `visual-critic.mjs`).

Before routing to an optional external engine, always run:
```bash
node "$SKILL/scripts/detect-engines.mjs"
```
It probes local binaries and configured env availability (booleans only — never prints secret values) and reports which adapters are ready. **If an optional engine is absent, automatically fall back to the built-in self-contained core — never crash or force paid signups.**

---

## 1. Hyperframes CLI Adapter (`engines.hyperframes.available`)
- **Best for:** HTML/CSS/GSAP launch videos where reusing a project's live DOM/CSS/fonts directly beats rebuilding in React for PERPLEX Render.
- **Handoff Contract:**
  1. Keep `brand.tokens.json` + `energyDial` as the single source of truth for palette, typography, and pacing.
  2. Export procedural audio stems from `studio-sfx.mjs` into `<output>/composition/assets/audio/` using relative paths.
  3. Run `npx hyperframes check` as the pre-render browser gate (fix all WCAG contrast & overflow errors; confirm text-check coverage `> 0`).
  4. Render with `npx hyperframes render --quality delivery` and run `visual-critic.mjs bake-poster` to lock Frame 0.
- **Zero-Install Fallback:** PERPLEX Render (the campaign's own compositions, built with the film kit) + `studio-sfx.mjs` + `visual-critic.mjs`.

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
  4. **Higgsfield by API (HappyWan):** when `detect-engines.mjs` shows the Higgsfield key, generate each shot with `node "$SKILL/scripts/gen-video.mjs" --first <frame> [--last <client's real photo>] --prompt "…" --out <shot.mp4> --limit <approved USD> --spend <job>/spend.json`. It asks Higgsfield for the price first, refuses anything over the job's approved limit or the monthly cap, downloads at once (outputs are deleted after 7 days) and logs every dollar. `--estimate` prices a shot for free; `--dry-run` writes a placeholder clip, to test a pipeline for free. HappyWan bills by output second: about $0.05 (480p), $0.10 (720p), $0.20 (1080p). Explore at 480p in 3 to 5 s takes; finish the picked shots at 1080p.
     **Stills** go through `gen-image.mjs` with the same key, limit and spend log: `--model soul` to explore (about $0.006 an image, 4 at once, photographic, no references), `--model grok` for finished frames and plates (about $0.06 to $0.09, up to 10 `--ref` images), `--model qwen` to edit a reference with a negative prompt (about $0.075). Explore with stills first, then make video only of the picked direction.
  5. **Higgsfield app / Kling / Veo:** Export `04_assets/cinema_pack/` containing locked keyframes + copy-paste Director Panel JSON/prompts; assemble returned MP4 clips inside PERPLEX Render/FFmpeg with our unified beat-synced audio mix.
- **A key is not enough:** `configured` only means a Gemini key is set. Image and video generation needs billing on the key's project (the free tier makes none). If a call fails with `RESOURCE_EXHAUSTED` or a zero limit, stop retrying: tell the user billing is off and switch to a prompt pack ([quality-budget](./quality-budget.md)).
- **Zero-Install Fallback:** PERPLEX Render 2.5D camera physics (damped Ken Burns, optical blur, film grain, light sweeps) or Three.js camera rigs.

## 4. Optional Voiceover (`studio-voice.mjs`)
Voiceover is off until the user says yes. Nothing is installed with the skill.

**When to ask.** The user asks for a voice, or the piece is an explainer or tutorial. Run `studio-voice.mjs status` first. If the brand already has a saved choice (including `none`), use it and do not ask again. Otherwise ask once, with the download sizes:

| Option | Download | What it is |
|---|---|---|
| Qwen (recommended) | about 5 GB | Expressive. Slower than real time on a laptop CPU: a 30-second film takes a few minutes |
| Kokoro | about 350 MB | Fast, clean, even read. No control over emotion |
| ElevenLabs | none | Paid. Needs the user's `ELEVENLABS_API_KEY` and a voice ID |
| No voiceover | none | Music and on-screen text |

**Then:**
1. `studio-voice.mjs setup qwen --yes` (only after the user agreed to the download).
2. `studio-voice.mjs lock qwen --voice june` saves the choice to the brand, so every film keeps the same narrator. House voices: `june` (warm woman), `wes` (dry man). For a voice of the brand's own: `design <name> "<age, accent, tone, pace, attitude>" --yes` (another 4 GB the first time). If they said no: `lock none`.
3. Write `voiceover.json` next to the cue sheet, then `studio-voice.mjs make voiceover.json --music soundtrack.wav --out soundtrack-voice.wav`. Lines land on beats, the music ducks under them, and `voice/timing.json` has the caption times.

**Writing the lines.**
- Say what the picture cannot. Do not read the headline aloud.
- Write for the ear: short sentences, contractions, numbers spelled as spoken ("a hundred and forty-two dollars").
- Start a line just after its picture lands. Leave gaps: about half the film has no speech.
- The film must still work muted, so every key fact is also on screen.
- Delivery comes from the voice and the writing. To change one read, reword it or give that line another `"seed"`.
- Play the result to the user before calling it done. Timing is checked by the script; the performance is not.

**Consent.** Only use a recording of a real person as a voice with that person's permission. Never imitate a public figure.
