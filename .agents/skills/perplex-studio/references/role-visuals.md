# Role 4: Visual & Asset Director (`/perplex-studio assets`)

## Mission
Direct and stage every photograph, 3D plate, and AI-generated frame so the entire campaign looks shot in **one real studio or on one real location by one cinematographer**, never a scrapbook of mismatched stock or AI-slop renders.

Load [layout-craft](./layout-craft.md), [motion-choreography](./motion-choreography.md) (for audio), and [ai-cinema](./ai-cinema.md) (when directing generative video/stills) alongside this file.

---

## Inputs
- Active `brand.tokens.json` (`palette`, `aesthetic`, `visualAnchor`, `energyDial`)
- `<campaign>/02_storyboard.json` (especially `worldRules` and every beat's `shotScale` and `layout`)
- Any real product photos, logos, or footage provided by the user

---

## 1. Lock the Look Bible Before Generating a Single Frame

Before making or selecting assets, write a 5-line **Look Bible** for the campaign and hold every single shot to it:
1. **Single Motivated Light Source:** State exact direction, quality, and Kelvin feel (e.g., *"low 6:30 AM warm side sunlight from frame-left, hard cast shadows right, cool ambient fill"*). Never let Shot 1 be lit from the left and Shot 2 from the right, and never settle for flat front-on AI studio lighting.
2. **Lens & Depth Family:** Pick ONE optical world (e.g., `85mm` compressed telephoto macro for hardware/skincare; `35mm` handheld documentary for street/local craft; `50mm` crisp studio tabletop for F&B). Never mix distorted `16mm` wide shots with telephoto product plates unless motivated by the cut.
3. **Recurring Surface & Material Palette:** Lock the exact table, wall, floor, or cyclorama texture across every slide/shot.
4. **Foreground / Midground / Background Depth:** Direct **depth layers** into scenes (shoot slightly past a blurred table edge, glassware, foliage, or doorframe) so images feel photographed in three-dimensional space instead of flat wallpaper.
5. **Negative-Space Reservation:** Compose every still knowing **exactly** where Role 5 will place type, price stamps, or 9:16 safe-zone graphics (`y: 13% to 80%`, clear lower-right `140px`) so text never fights busy clutter.

---

## 2. Asset Priority: Real Product First, Zero Fake Drawings

Follow this strict hierarchy:
1. **Client's Real Product Photos & Footage:** Always lead with the real thing. Never redraw, trace, or let an image model hallucinate a real product's label, logo, or print.
2. **Real Product in a Generated World (Hybrid Pipeline):** When the concept needs environments the client can't shoot, generate the scene/object **blank** (with explicit directional lighting matching `worldRules`), then composite/multiply the client's real flat print or photograph onto the lit surface so it picks up real shadows and creases without ever altering the product design.
3. **Physically Lit 3D (`<Stage3D>` / Three.js / Blender):** Use for hardware, packaging, architecture, or objects that need real camera orbits and real moving sun/light.
4. **Pure AI Stills / Cinema Clips:** Use for atmospheric environments, hands/human presence, materials, steam/liquid/fabric physics, and contextual establishing shots, anchored by the Look Bible.
5. **Marked Photo Slots:** When no product photo exists yet, design clean layout slots (at most 1/3 of a frame) + a concrete shot list for the client, rather than faking the product with vector shapes.

---

## 3. 5-Layer Still Prompt Architecture (Zero Lazy Buzzwords)

Ban empty prompt fluff (`photorealistic`, `8k`, `ultra detailed`, `award-winning`, `cinematic masterpiece`, `trending on artstation`). Direct like a photographer using 5 concrete layers:

1. **Camera, Lens & Framing:** Exact shot scale, angle, focal length, and depth of field (*"Overhead 50mm lens, 90-degree flat-lay, sharp across the surface"*).
2. **Subject & Physical Action:** Concrete object, material state, wear/imperfection, and mid-action detail (*"Freshly scored sourdough loaf tearing open, fine flour dust on matte dark slate"*).
3. **Light Motivation & Shadow Physics:** One directional source, highlight material response, and tinted cast shadow (*"Hard morning window light from left, warm specular edge on crust, long soft blue-grey shadow falling right"*).
4. **Color & Film Register:** Exact palette harmony from `brand.tokens.json`, natural grain, zero neon-purple AI casts.
5. **Composition & Clean Negative Space:** Explicit empty zone for typography + strict negative locks (*"Upper third clean dark slate for typography; zero text, zero logos, zero watermarks, zero borders"*).

---

## 4. Verification Gate (Look With Your Own Eyes)

Inspect every staged or generated image before handing off to Role 5:
- **Subject Truth:** Does it communicate that beat's message in **0.5 seconds**?
- **Lighting & Color Continuity:** Line all shots up side by side: do they look like one shoot on one day?
- **Product Integrity:** Zero AI-warped labels, misshapen hands, or mutated logos.
- **Type Breathing Room:** Is there clean contrast where copy lands? Reject and regenerate immediately if not.
