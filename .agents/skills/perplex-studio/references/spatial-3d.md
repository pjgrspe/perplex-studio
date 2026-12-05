# 3D & Spatial Craft Playbook (Three.js/WebGL Core + Optional Blender CLI)

Load this playbook when creating interactive 3D hero stages for drop sites/apps, 3D product turntables, spatial hardware demos, or photorealistic Cycles/Eevee studio renders.

---

## 1. Universal 3D Studio Lighting & Optics Laws

Whether rendering real-time in **Three.js/WebGL** (self-contained default) or path-traced in **Blender Cycles** (optional adapter), obey these physical product-photography laws:

1. **Seamless Cyclorama Backdrop (Zero Harsh Horizon):** Always stage products on a curved infinity sweep (floor smoothly curving up into the wall) tinted from `brand.tokens.json` (`palette.paper` or `palette.darkSurface`). Never leave a floating object in an empty void or expose a hard flat plane edge.
2. **3-Point + Rim Studio Rig:**
   - **Key Light:** Large soft directional/area light positioned `~45°` off-axis, elevated, casting soft grounded contact shadows.
   - **Fill Light / Bounce:** Soft opposite fill at `25%–35%` of key energy so shadow sides retain sculptural detail without going muddy.
   - **Rear Rim / Strip Light:** High-contrast backlight behind the silhouette to carve crisp anodized/glass edges away from the cyclorama.
3. **Product Photography Optics (`85mm–100mm` Equivalent):**
   - Never use wide-angle `24mm`/`50°+` FOV for hero product shots — it warps proportions and screams "amateur 3D."
   - Use narrow telephoto perspective (`fov: 24–30°` in Three.js; `85mm–100mm` focal length in Blender) with subtle Depth of Field focused squarely on the hero surface.
4. **Physical Material Honesty (PBR):**
   - **Micro-Bevels Always:** Nothing in physical manufacturing has a mathematical `0.0mm` knife edge. Bevel every geometric edge (`0.02–0.06` radius) so rim lights catch realistic specular highlights.
   - **Roughness Contrast:** Pair matte anodized bodies (`roughness: 0.45–0.65`, `metalness: 0.7–0.85`) against glossy accents (`roughness: 0.08–0.18`, `clearcoat: 0.8`) or brushed aluminum (`metalness: 0.92`, `roughness: 0.25`). Never leave uniform `roughness: 0.5` plastic across every mesh.
   - **Environment Reflections:** Always provide a procedural Studio PMREM environment map (softbox reflections) so metallic and glass surfaces actually reflect light instead of rendering dead black.
5. **Water That Reads as Water:**
   - Use a real planar reflection: render the scene mirrored once, with the water plane as the mirror and text kept out of the reflection pass. Then soften it: a few pixels of blur and a slight darkening toward the viewer. Add gentle, low-frequency ripples that offset the reflection by a few pixels.
   - Lights become soft vertical glows that break up slightly, with 2 or 3 bands at most.
   - Never fake it with stretched noise, streaks or tall vertical scratches. At Reel size that reads as hair or static, not water. A Five Lines run did exactly this, and its close-up had to be left out of the launch film.
   - **Check:** view a full-size still of the water at a 9:16 phone size. If it doesn't read as a calm harbour at a glance, simplify it: a darker, blurrier reflection beats a detailed one.

---

## 2. Built-In Core Engine: Code-First Three.js / WebGL Studio Stage

Works out-of-the-box with zero binary installs — runs inside drop websites, brand apps, OR headless browser capture for video frames.

- **Starter Template:** `templates/threejs-studio/index.html`
- **Capabilities:**
  - Automatically syncs backdrop, hero accents, and lighting warmth from `brand.tokens.json` (or URL query overrides).
  - Builds a procedural seamless cyclorama + studio softbox `PMREMGenerator` environment + 3-point/rim lighting rig + physically beveled hero hardware sculpture.
  - Supports interactive smooth damped orbit drag, auto-turntable toggle, camera angle presets (`Hero 3/4`, `Top Spec`, `Macro Rim`), and deterministic `?t=<seconds>` seek mode for frame-accurate video capture.
- **URL parameters:** `accent`, `bg` (hex, URL-encoded `#` as `%23`), `brand`, `title`, `sub`, `t` (freeze time; the product turns 0.35 rad per unit, so a full turn is `t` 0 → 17.95), `cam=hero|top|macro` (starting preset), `hud=0` (hide all overlay text and controls for clean plates).
- **In a film:** `<Stage3D src="3d/index.html" query="hud=0&cam=hero" />` from the [film kit](./film-kit.md) renders the page frame by frame, with no capture step.
- **Clean-plate recipe (large or heavy scenes):** screenshot `index.html?accent=%23F2A93B&bg=%23101214&cam=hero&hud=0&t=<i * 17.95 / N>` for i = 0..N-1 in a headless browser, encode with `ffmpeg -framerate 30 -i f%04d.png -pix_fmt yuv420p turntable.mp4`, and composite in a PERPLEX Render film with `<OffthreadVideo>`.
- **Performance & Mobile Ergonomics:**
  - Cap `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))`.
  - Use `ACESFilmicToneMapping` (`toneMappingExposure: 1.05`) for cinematic highlight roll-off.
  - Respect `prefers-reduced-motion` (pause auto-orbit when requested).

---

## 3. Optional Engine Adapter: Headless Blender CLI (`bpy`)

First run `detect-engines.mjs` to check `engines.blender.available`. If installed, escalate to photorealistic Cycles/Eevee studio renders with zero manual GUI clicking:

- **Starter Script:** `templates/blender-studio/studio_stage.py`
- **Iterative Agent Critique Loop (Fast Preview -> Critique -> Final Pass):**
  1. **Draft Pass (`64 samples`, `1024×1024`):**
     ```bash
     blender --background --python templates/blender-studio/studio_stage.py -- \
       --tokens content-studio/brand/brand.tokens.json \
       --samples 64 --width 1024 --height 1024 --out 04_assets/hero_3d_preview.png
     ```
  2. **Visual Critique:** Open `hero_3d_preview.png` directly with `read_file`, check exposure, rim-light separation, shadow grounding, camera framing, and material roughness.
  3. **Adjust & Final Production Pass (`256+ samples`, `2160px` or `1920×1080`, Denoise ON):** Re-run headless with final resolution and save into `04_assets/` for film compositing or web hero integration.
- **Fallback When Blender Is Not Installed:** Never block the user — build and verify the interactive Three.js PBR studio stage instead, and optionally export crisp high-res PNG frames from headless browser capture.
