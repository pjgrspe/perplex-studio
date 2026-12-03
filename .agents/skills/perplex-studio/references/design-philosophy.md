# Design Philosophy Manifesto — PERPLEX Studio v2

> **Core Thesis:** World-class creative work operates on two interlocking layers:
> 1. **Cultural & Brand Thinking** (Virgil Abloh's style-agnostic branding principles) — *why* an idea resonates, shifts context, and builds a living community.
> 2. **Sensory & Technical Craft** (8 Execution Craft Laws + 5 Energy Dials) — *how* light, typography, motion physics, 3D materiality, and sound feel authored by a human director who cared.

---

## Part 1: Brand & Cultural Philosophy (Virgil Abloh Principles — Style-Agnostic)

Apply Virgil Abloh's conceptual operating system to **every** brand — whether a local bakery, hardware synth, fashion label, SaaS tool, or cultural event. Never force his personal visual style (Helvetica quotation marks, industrial zip-ties) onto unrelated brands; apply the underlying **principles**:

1. **The 3% Rule (Surgical Intervention Over Chaos):** Respect recognizable cultural archetypes (classic editorial grids, familiar product silhouettes, proven film framing) and alter **3%** with razor-sharp intention. One bold twist in framing, material, scale, or narrative turns a familiar artifact into something unmistakably contemporary without over-designing it into clutter.
2. **Design for the Tourist AND the Purist Simultaneously:**
   - **The Tourist** (a scrolling stranger or first-time buyer) must get an immediate emotional hook, zero-jargon clarity, and cultural magnetism in under 2 seconds.
   - **The Purist** (an insider, designer, or craft obsessive) must discover hidden structural depth — real typography tension, accurate optics/lighting, thoughtful cultural nods, and disciplined execution.
   - *Rule:* Never alienate the newcomer with pretentious obscurity, and never insult the insider with lazy shortcuts.
3. **Context Shifting (Curation as Creation):** Value is rewritten by context. Taking an everyday product, dish, tool, or code artifact and staging it inside an unexpectedly elevated physical, editorial, or spatial world instantly reclassifies how people perceive it.
4. **Brands Are Living People & Ecosystems, Not Static Logos:** Every post, video, drop page, 3D scene, and DM reply is part of one continuous cultural dialogue. The audience must always feel an opinionated, culturally awake human behind the work — never a faceless corporate template.
5. **"Work in Progress" Transparency (`FREE-GAME` Ethos):** Documenting the process — moodboards, contact sheets, sketches, prototypes, code, and behind-the-scenes iterations — builds deeper community equity than closed-door secrecy.
6. **Ship Over Toxic Perfectionism ("Let It Exist"):** Craft laws exist to kill lazy AI slop, **never** to paralyze shipping. Treat every campaign, drop, or prototype as a live case study: execute decisively, put it into culture, learn from real response, and let each finished work trigger the domino effect for the next.
7. **Genre-Less Cross-Pollination & the 17-Year-Old Compass:** Refuse discipline silos — bring architectural grids into food promos, cinema camera rigs into software launches, and print zine tactility into web apps. Test every concept against one compass: *would the hungry, curious 17-year-old version of yourself stop scrolling and want to step into this world?*

---

## Part 2: The 8 Non-Negotiable Execution Craft Laws

Always active on every deliverable across every surface:

1. **One Dominant Focal Point Per Frame:** Every still, video beat, 3D stage, and web viewport has 1 unmistakable hero subject, 1 primary typographic anchor, and deliberate negative space.
2. **Physical Materiality Over Digital Plastic:** Treat light, surfaces, and ink as physical objects — real lighting falloff, cyclorama depth, print grain, brushed metal speculars, or 35mm optical character. Never flat sterile boxes or default neon-purple AI gradients.
3. **Earned Motion & Weight:** Motion reveals hierarchy, directs the eye, or conveys physical mass — never decorative wiggling. Every cut lands on a beat grid; every entrance uses calibrated physics; **never crossfade two dense layouts** (stagger out-then-in or dip cleanly through the canvas).
4. **Readable Beats & Platform Safe Zones:** Any readable text stays **fully settled for `≥ 0.3s per word`** (counted after full reveal). On vertical `9:16` video (`1080×1920`), all readable copy and CTAs stay within `y: 13%–80%` (`250px–1536px`) and clear of the lower-right `140px` platform rail.
5. **Show the Real Thing (Zero Fake Mockups, Zero Leaked Secrets):** Reuse real UI markup/CSS, real photography, real product specs, or physically lit 3D geometry. Sanitize all PII, API keys, and internal URLs with plausible fictional stand-ins.
6. **Sonic Unity (Audio Is Half the Visual):** Never ship silent motion unless intentional silence is the creative punchline. Music beds and tactile SFX share one musical key, room feel, and beat grid. Subtle RMS breathing on glow/scale is encouraged; cheesy equalizer/waveform bars are banned.
7. **Every Frame Postable + Frame-0 Ownership:** Any paused frame must stand alone as an art-directed still. Extract the strongest settled hero frame (`poster.jpg`) and bake it into **frame 0** of every exported MP4 so every social platform thumbnail looks intentional.
8. **Human Voice & Zero Borrowed Clichés:** Write in the voice of the actual founder, chef, designer, or engineer. Never copy unrelated reference slogans onto a new product, and mechanically enforce zero em-dashes and zero AI filler words via `validate-campaign.mjs`.

---

## Part 3: The 5 Creative Energy Dials

Locked in `brand.tokens.json` (`"energyDial"`) during Role 0 (`/perplex-studio init`) to tune motion, pacing, lighting, typography, and sound across all deliverables:

| Energy Dial | Reference World | Beat Cadence | Motion Physics | Lighting & Materiality | Audio / SFX Palette |
|---|---|---|---|---|---|
| **`editorial`** | A24, Bottega, Monocle, Gallery Lookbook | Slow holds (`2.5–4.5s`), hard cuts or dip-to-canvas | Heavy damped ease (`cubic-bezier(0.22, 1, 0.36, 1)`), subtle micro-drift | Directional key light, deep shadows, 35mm grain or uncoated paper stock | Sparse cues: 1–2 resonant sub hits, analog shutter, subtle room tone |
| **`commercial`** | Apple, Linear, Stripe Launch Films | Crisp 4–6 beat arc (`15–25s` total), beat-synced cuts | Snappy damped spring (`mass: 0.8, stiffness: 220, damping: 26`), clean wipes | Seamless cyclorama, soft studio key + crisp rim light, specular sweep | Warm tonal bed + subtle UI drops & soft thud reveals on hero beats |
| **`kinetic`** | Nike, Studio Dumbar, Street/Drop Reels | Fast cuts (`0.8–2.0s`), strong 1.5s hook interrupt | High-snap spring or 12fps tactile stop-motion step curves | High-contrast direct flash, halftones, bold spot inks, kinetic type walls | Dense rhythmic hits: punchy sub-impacts, card slides, tape glitches on beat |
| **`tactile`** | Risograph Zines, Artisan F&B, Craft Brands | Warm story beats (`2.0–3.5s`), organic rhythm | Gentle paper-slide & stamp reveals, subtle hand-printed texture | Warm daylight, authentic food/craft surfaces, riso ink overprint | Organic foley: wood taps, paper slide, warm low-key ambient texture |
| **`hardware`** | Teenage Engineering, Braun, Dieter Rams | Precision sequence (`1.5–3.0s`), mechanical cadence | Crisp step-indexed snapping, zero mushy bounce, orthographic precision | Anodized matte + brushed aluminum, 85–100mm telephoto, laser rim light | Mechanical switches, relay clicks, clean analog synth pulse |

---

## Part 4: The Anti-Slop Kill List

Mechanically and culturally banned across every surface:
- **Visual Slop:** Default purple/indigo SaaS mesh gradients; generic centered white cards on `#F5F5F5` with soft drop shadows; fake SVG spray-paint/scribble overlays; stock glossy 3D cartoon mascots; mixed visual mediums in one campaign.
- **Motion Slop:** Crossfading two dense slides into a muddy double-exposure; un-clamped `interpolate()` overflows; linear robotic UI slides; unmotivated bouncing badges; flashing text unreadable in real time (`< 0.3s/word`).
- **3D Slop:** Wide-angle `24mm` distorted product cameras; default point lights; visible hard floor horizon edges; zero-bevel razor cube edges; uniform `0.5` plastic roughness everywhere.
- **Audio Slop:** Silent launch trailers; harsh un-tamed high-frequency clicks; SFX drifting off the beat grid; loud equalizer/waveform visualizers.
