# AI Cinema & Generative Video Direction Playbook

Load this playbook when directing generative cinema shots, product commercials, seamless ambient loops, or hybrid AI + code motion films, whether using **Gemini Omni 1.2 Flash**, **Veo**, **Higgsfield Cinema Studio**, **Kling**, or **Runway**.

You are not "prompting clips." You are a **commercial director** managing camera blocking, lighting continuity, shot progression, and clean handoffs into the edit.

---

## 1. Know What AI Video Models Crush vs. Where They Break

Direct *into* generative models' superpowers and *around* their failure modes:

| AI Models Crush (Direct Toward These) | AI Models Break On (Never Rely on AI For These) |
|---|---|
| Atmospheric environments, weather, golden-hour light sweeps, moving shadows | Crisp small text, brand logos, printed labels, packaging typography |
| Liquid pours, steam, smoke, fabric billowing, dust motes, natural reflections | Exact product geometry/branding (it subtly morphs prints and proportions) |
| Architectural dollies, slow macro push-ins, orbital reveals, rack focus | Complex multi-finger object assembly, typing on screens, precise UI clicks |
| Human micro-expressions, silhouettes, walking through environments | Fast chaotic multi-cut action inside a single generation |
| Mood/texture plates that establish a physical world in 2 to 4 seconds | Multi-beat storytelling inside one long 10s prompt |

**The Studio Rule for Real Products in AI Worlds:**
1. Generate the scene and/or **blank object** with one clear side light and locked camera (`"steady light, no flicker, no people, nothing printed on the surface"`).
2. Composite/multiply the client's real flat print, label, or product cutout onto the lit surface in code/compositing so the real product stays 100% faithful.
3. Let **PERPLEX Render** own all typography, UI, callouts, numbers, and logos, never ask the video model to draw words.

**Caveat: printed or pressed marks.** Compositing a mark over moving footage looks pasted on for anything stamped, printed, embossed or written on a surface. Bake the mark into the surface in a still instead (ink following creases, uneven coverage, soft edges, the footage's grain) and make that still the shot's `--last` frame, so the model reveals it naturally: the stamp lifts, the hand moves away. See [words-in-world](./words-in-world.md) §3.

## 1b. The Product Is Sacred, the World Is Free

The real-product rule protects the product's identity, nothing else. It is not a reason to use generation as a photo sharpener. A pack where every shot is "the product, unchanged, still, slow push-in, no people, no new objects" wastes the engine: that's a retouch, and a phone could nearly film it.

**Generate everything a phone couldn't film:** the people who use it, the place it works (a greenhouse at dawn, a packing line, a café table at 2 AM), the moment of need, what's inside it, what it was before it existed (the sketch, the napkin, the breadboard), what it becomes, and the impossible camera (through a terminal block into the board, from orbit down to one LED). **At least half the shots of an AI pack show something a phone couldn't.** Every shot still serves a beat of the approved idea (hook, answer, proof, reason, action): imagination in service of the message, never decoration.

**Four ways to keep the real product exact while the world is free:**
1. **Land on the real photo (first + last frame).** Give the model a generated first frame and the client's real photo as the **last** frame: the product arrives exactly as it is, and the model invents the journey (a napkin sketch lifting into a breadboard, then the finished device; a seed in soil becoming the sensor node). This is a deliberate transformation: both frames share the camera, the light side and the subject's position, so the middle morphs instead of melting (section 2's rule still holds: no contradictory spaces).
2. **Ingredients.** Several references in one shot (the real product, a person, a place): keep the product small, at an angle or out of focus there, and cut to the real photo for the close-up.
3. **Hide the drift.** Labels only drift when they're readable: move fast, blur, go wide, backlight to a silhouette, or frame the non-text parts. Hold the real photo for the one beat where a label is read.
4. **Plate + composite.** Generate the environment, the light and the hand reaching in; lay the client's real product photo in with PERPLEX Render and match the light (one side, the same colour, a contact shadow; `light-lint` checks it).

**Explore, then finish.** Start each AI pack with an exploration round: 10 to 15 quick, cheap takes across 3 or 4 different worlds or treatments, shown to the user as a contact sheet. Only the picked direction gets finished takes (3 or 4 per shot). One take per shot, accepted as it came, is not direction.

---

## 2. Anchor Frames First, Direct Motion Second

Never gamble on open-ended text-to-video lottery for brand work. Lock the visual world first:

1. **First-Frame Anchor (`startFrame`):** Photograph or generate an art-directed hero still matching the campaign Look Bible (`worldRules`, exact palette, lens, single light direction).
2. **Last-Frame Anchor (`endFrame`, optional for controlled turns):** Build a closing still with a **physically coherent relationship** to `startFrame` (same room, same light side, compatible geometry, logical camera landing point). Never bridge contradictory spaces or the model will melt the middle frames.
3. **Seamless Product Loop Trick:** Pass the exact same hero still as both `startFrame` and `endFrame` (`5 to 8s`) for calm looping cinema (steam curling, specular light sweeping brushed metal, dappled sunlight shifting across linen).

### 2b. The Chained One-Take
When the idea is one continuous action (a hand working across one table, a walk through one room), shoot it as a chain:
1. Design the **final frame first** and choose one base plate for the whole sequence ([words-in-world](./words-in-world.md) §4).
2. Render text/logo masks with `node "$SKILL/scripts/text-mask.mjs"`, then build every **end frame** (and check composition first with `--grid-preview`) using `node "$SKILL/scripts/table-compose.mjs" layout.json --grid-preview flat-lay-grid.png` (or `node "$SKILL/scripts/ink-press.mjs"` for a single pressed mark). Earlier end frames are the final frame with objects removed.
3. Generate the chain with `node "$SKILL/scripts/gen-video.mjs" --chain chain.json --shot <n>` (wires each shot's `--first` to the previous shot's `--last` and runs one shot per process so it stays under tool timeouts; `spend.json` is file-locked). The model animates only the hand and the move; the words and the product stay pixel-exact because they live in the end frames.
4. Test each shot at 480p (about $0.25 for 5 s) before the 1080p final (about $1.00), and step every join at full frame rate: no jump in light, position or grain.
5. Inspect the plan first with `--chain chain.json --list` (or test free with `--dry-run`) before approving paid 1080p runs.

### 2c. Continuity Lock (hands and objects)
- **Lock the hand in every prompt of the film, word for word:** e.g. "the same bare right hand, bare wrist, no watch, no jewellery, same rolled grey sleeve". Models add watches and rings between shots unless told not to.
- **Lock the objects:** list what is on the surface in every prompt, and "nothing else appears".
- **Continuity pass before showing anyone:** hands, wrists, sleeves, objects and light across every shot, side by side. One mismatch (a watch in one shot, none in the next) reads as a cheap edit.

---

## 3. Multi-Shot Directing & Continuity Grammar

A real spot is a **sequence of motivated shots**, never 4 unrelated pretty clips stitched together:

1. **Shot-Size Progression (Visual Escalation):**
   - Never cut between two shots of the same size and angle (reads as a jump cut error).
   - Alternate deliberately: **Tight Tactile Insert / Anomaly (Beat 1 hook)** -> **Medium Action / Context (Beat 2)** -> **Macro Detail / Mechanism (Beat 3)** -> **Wide or Hero Payoff (Beat 4)**, or invert (Wide -> Tight -> Macro -> Hero).
2. **Continuity Locks Across Every Shot in the Film:**
   - **Light Side Lock:** If key light enters from frame-left in Shot 1, it enters from frame-left in Shots 2, 3, and 4.
   - **Motion Direction Lock (Cut on Action):** If Shot 1 pans right-to-left, cut *during* the motion into Shot 2 continuing right-to-left (or lock still on an impact). Never ping-pong camera directions randomly.
   - **Color & Grain Lock:** Every shot carries the exact same white balance, shadow tint, and film-grain density from `brand.tokens.json`.
3. **Staging & Blocking for Depth:**
   - Place elements on **three planes** (soft foreground frame edge, sharp midground subject, textured background with falloff).
   - Give the subject a concrete physical verb (steam rising, hand lifting, shadows lengthening, liquid settling), never static frozen statues with fake camera zoom.
4. **Directing Clean Handoffs into Code Motion (Hybrid AI + PERPLEX Render):**
   - If a generative clip hands off into a code-rendered title, UI, or graphic beat, direct the **final 0.5 seconds** of the AI shot to either: (a) decelerate into a rock-steady hold with clean negative space, or (b) accelerate smoothly into a directional whip/push-in that matches the incoming code scene's vector (`whip` or `zoomThrough` in [motion-craft](./motion-craft.md)).

---

## 4. The 4-Layer Director Prompt Grammar

When keyframes anchor appearance, separate the motion prompt into **4 crisp layers** (no adjective soup):

```text
[1. Camera Rig & Lens] + [2. Velocity & Easing Curve] + [3. Physical Micro-Action] + [4. Continuity Locks]
```

### Example (`hardware` Energy Dial: Product Hero Dolly)
> **[Camera Rig & Lens]:** Locked 85mm telephoto cinema lens on a motorized studio slider, shallow depth of field focused on the anodized rotary dial, subtle dark table edge in near foreground.
> **[Velocity Curve]:** One continuous, unhurried forward dolly push-in along a straight axis, decelerating smoothly into a rock-steady static hold on the final second.
> **[Physical Micro-Action]:** A crisp overhead softbox reflection glides cleanly across the brushed aluminum bezel; subtle micro-dust drifts in the left rim light.
> **[Continuity Locks]:** Lighting temperature and left-side key light remain locked, zero focal-length breathing, no sudden cuts, zero warping on edges or dials.

### Example (`tactile` Energy Dial: Food/Beverage Loop)
> **[Camera Rig & Lens]:** Static 50mm macro tripod shot, warm morning window backlight from frame-left.
> **[Velocity Curve]:** Imperceptible slow breathing camera drift, settling cleanly into the final framing with upper-third negative space preserved.
> **[Physical Micro-Action]:** Delicate ribbons of warm steam curl gently upward from the ceramic cup; soft golden dappled sunlight shifts subtly across the linen table.
> **[Continuity Locks]:** Cup position, ceramic glaze texture, and color grade stay completely locked; zero morphing, zero text, zero watermarks.

---

## 4b. The Image Brief (every generated still, and every first frame)

Write it once per campaign, reuse it for every shot (only the subject and the angle change), and paste it whole into each prompt. No adjective soup: each line is a decision a photographer would make. The style rules come from `taste-craft.md` sections 1 and 3.

```text
SUBJECT & ACTION:  what is in frame and the one thing it does (a hand lifts the bag off the scale)
LENS & DISTANCE:   e.g. 24 mm, inches from the lens, near edge distorted / 85 mm, across the room
ANGLE:             e.g. low, a little off-axis, the bag cutting the right edge, tilted 8 degrees
LIGHT:             the one light and its side: direct sun from frame left, hard shadows / on-camera flash
MATERIAL & FINISH: kraft paper with creases, matte; roasted beans with oil sheen; real dust
CAPTURE:           e.g. 35 mm film, fine grain / phone, flash, slight motion blur
PALETTE:           the brand's hex codes, and where each one sits (60-30-10)
TEXTURE RULES:     the look's limits (e.g. riso: 3 inks only, coarse halftone, no gradients), or "photographic, no treatment"
BANNED:            no text, no logos, nothing printed on the product; no glow, no lens flare, no glossy studio shine; no extra objects
CONTINUITY:        the locked hand and object description, word for word in every shot (section 2c)
FORMAT:            9:16, the subject in the upper two thirds, clear space at the bottom for type
```

Video prompts add the 4 motion layers from section 4 on top of the brief's first frame. Run the briefed-vs-generic test (`taste-craft.md` section 2) before offering a pack.

---

## 5. Energy Dial -> Camera Movement Vocabulary

| Energy Dial | Approved Camera Moves | Avoid |
|---|---|---|
| `editorial` | Locked tripod, creeping slow dolly-in, gentle 15 deg arc, slow rack focus | Whip pans, FPV drone swoops, shaky handheld |
| `commercial` | Motorized slider glide, smooth orbital turntable, crisp push-in to hero detail | Chaotic zoom crashes, Dutch tilts |
| `kinetic` | Controlled whip pan into hard cut, rhythmic crash zoom, low-angle tracking push | Unreadable motion blur across text zones |
| `tactile` | Static macro, gentle handheld tabletop breath, slow overhead top-down reveal | Sterile robotic 360 spins |
| `hardware` | Orthographic macro rail slide, precision top-down reveal, slow specular light sweep | Organic shaky cam, dramatic lens flare |

---

## 6. Structured Shot Sheet Contract (`cinema-shots.json`)

Save every AI cinema plan as `<campaign>/cinema-shots.json` (starter template at `templates/cinema/shot-sheet.example.json`) before spending API credits:
- Include `lookBible` (shared light side, lens family, color grade), plus per-shot `shotId`, `shotScale`, `durationSec`, `aspectRatio`, `energyDial`, `startFrame`, `endFrame`, `referenceImages[]`, `cameraRig`, `motionPrompt`, `handoffToNext` (how it cuts into the next beat), `stripAudio: true`, and `targetEngine`.
- **Always strip generated AI video audio (`--strip-audio`)** when compositing into a brand film so our unified beat-synced score + foley (`studio-sfx.mjs` / `studio-beat.mjs` / licensed track) owns the final mix with zero muddy AI artifacts.

---

## 7. Optional Engine Adapters (Check `detect-engines.mjs` First)

- **Gemini Omni 1.2 Flash (`gemini-omni-flash-api`):** Best when `GEMINI_API_KEY` is configured: supports `--first-frame`, `--last-frame` (`3 to 10s`), `--image` (up to 6 reference images), `--video-reference` (camera motion transfer), `--extend`, and `--strip-audio` natively up to `4K`.
- **Higgsfield Cinema Studio / Kling / Veo:** Export the structured `cinema-shots.json` + anchored `startFrame`/`endFrame` PNGs into `04_assets/cinema_pack/` with ready-to-paste Director Panel presets (camera body, focal length, motion preset, 4-layer prompt) so the user can render in one click and drop the returned MP4s into `04_assets/` for PERPLEX Render assembly.
- **Built-In Zero-Key Fallback:** When no generative video API is connected, execute the exact same shot list using **PERPLEX Render camera physics** (2.5D parallax, damped camera moves, optical blur, grain, light sweeps) or **Three.js `<Stage3D>` camera rigs**, with zero dead ends.
