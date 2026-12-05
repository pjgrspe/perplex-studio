# AI Cinema & Generative Video Direction Playbook

Load this playbook when directing generative cinema shots, product commercials, seamless ambient loops, or hybrid AI + code motion films — whether using **Gemini Omni 1.2 Flash**, **Veo**, **Higgsfield Cinema Studio**, **Kling**, or **Runway**.

---

## 1. The Cardinal Rule: Anchor Frames First, Direct Motion Second

Never gamble on open-ended text-to-video lottery for brand work. Lock the visual world FIRST:

1. **First-Frame Anchor (`startFrame`):** Generate or photograph an art-directed hero still matching `brand.tokens.json` (`visualAnchor.stylePrefix`, exact palette, lens, lighting).
2. **Last-Frame Anchor (`endFrame`, optional for controlled transitions):** Create a closing still that shares a **physically coherent relationship** with `startFrame` (same room/lighting temperature, compatible geometry, logical camera landing point). Avoid contradictory jump-cuts between start and end frames or the interpolation will warp.
3. **Seamless Product Loop Trick:** Pass the **exact same hero still** as both `startFrame` and `endFrame` (duration `5–8s`) for effortless looping product cinema (steam rising, light sweeping across brushed aluminum, fabric gently swaying, studio reflections gliding).

---

## 2. The 4-Layer Director Prompt Grammar

Never cram subject description, mood adjectives, style words, and camera physics into one noisy paragraph. When keyframes already anchor appearance, separate the motion prompt into **4 clean layers**:

```text
[1. Camera Rig & Lens] + [2. Velocity & Easing Curve] + [3. Physical Micro-Action] + [4. Continuity Locks]
```

### Example (`hardware` Energy Dial — Product Hero Dolly)
> **[Camera Rig & Lens]:** Locked 85mm telephoto cinema lens on a motorized studio slider, shallow depth of field focused on the anodized rotary dial.
> **[Velocity Curve]:** One continuous, unhurried forward dolly push-in along a straight axis, decelerating smoothly into a rock-steady static hold on the final second.
> **[Physical Micro-Action]:** A crisp overhead softbox reflection glides cleanly across the brushed aluminum bezel; subtle micro-dust drifts in the rim light.
> **[Continuity Locks]:** Lighting temperature remains locked, zero focal-length breathing, no sudden cuts, background cyclorama scales naturally with subtle parallax.

### Example (`tactile` Energy Dial — Food/Beverage Loop)
> **[Camera Rig & Lens]:** Static 50mm macro tripod shot, warm natural window backlight.
> **[Velocity Curve]:** Imperceptible slow breathing camera drift, settling seamlessly back to the exact starting framing.
> **[Physical Micro-Action]:** Delicate ribbons of warm steam curl gently upward from the ceramic cup; soft golden dappled sunlight shifts subtly across the table linen.
> **[Continuity Locks]:** Cup position, ceramic glaze texture, and color grade stay completely locked; zero morphing or warping.

---

## 3. Energy Dial -> Camera Movement Vocabulary

| Energy Dial | Approved Camera Moves | Avoid |
|---|---|---|
| `editorial` | Locked tripod, creeping slow dolly-in, gentle 15° arc, slow rack focus | Whip pans, FPV drone swoops, shaky handheld |
| `commercial` | Motorized slider glide, smooth orbital turntable, crisp push-in to hero detail | Chaotic zoom crashes, Dutch tilts |
| `kinetic` | Controlled whip pan into hard cut, rhythmic crash zoom, low-angle tracking push | Unreadable motion blur across text zones |
| `tactile` | Static macro, gentle handheld tabletop breath, slow overhead top-down reveal | Sterile robotic 360 spins |
| `hardware` | Orthographic macro rail slide, precision top-down reveal, slow specular light sweep | Organic shaky cam, dramatic lens flare |

---

## 4. Structured Shot Sheet Contract

Save every AI cinema plan as `<campaign>/cinema-shots.json` (starter template at `templates/cinema/shot-sheet.example.json`) before spending API credits:
- Defines `shotId`, `durationSec`, `aspectRatio`, `energyDial`, `startFrame`, `endFrame`, `referenceImages[]`, `cameraRig`, `motionPrompt`, `stripAudio: true`, and `targetEngine`.
- **Always strip generated AI video audio (`--strip-audio`)** when compositing into a brand film so our unified beat-synced soundtrack (`studio-sfx.mjs` or licensed track) owns the final mix with zero muddy AI artifacts.

---

## 5. Optional Engine Adapters (Check `detect-engines.mjs` First)

- **Gemini Omni 1.2 Flash (`gemini-omni-flash-api`):** Best when `GEMINI_API_KEY` is configured — supports `--first-frame`, `--last-frame` (`3–10s`), `--image` (up to 6 reference images), `--video-reference` (camera motion transfer), `--extend`, and `--strip-audio` natively up to `4K`.
- **Higgsfield Cinema Studio / Kling / Veo:** Export the structured `cinema-shots.json` + anchored `startFrame`/`endFrame` PNGs into `04_assets/cinema_pack/` along with ready-to-paste Cinema Studio Director Panel presets (camera body, focal length, motion preset, 4-layer prompt) so the user can render in one click and drop the returned MP4s straight into `04_assets/` for PERPLEX Render/FFmpeg assembly.
- **Built-In Zero-Key Fallback:** When no generative video API is connected, execute the exact same shot list using our **PERPLEX Render camera-physics engine** (2.5D parallax, damped Ken Burns, optical blur, film grain, light sweeps) or **Three.js 3D camera rigs**, with zero dead ends!
