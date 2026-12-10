# Broadcast Motion, Choreography & Tactile Audio Playbook

Load this playbook when creating Reels/TikToks (`9:16`), launch trailers (`16:9`), animated social cards (`4:5` / `1:1`), or kinetic typography. Load [motion-craft](./motion-craft.md) with it: that file owns the motion language (seams, kinetic type, camera, generic tells) and the `src/studio/motion.tsx` in the film folder kit.

---

## 1. Story Arc & Timing Architecture

- **Sweet-spot duration:** `15–25s` for launch trailers & Reels; `3–5s` per animated carousel card.
- **Classic 4-Beat Launch Arc:** `Hook (2–3s)` -> `Reveal / Context Shift (2–4s)` -> `2–3 Proof Highlights (6–12s)` -> `Payoff / CTA Hold (2.5–4s)`.
- **Reading-Time Physics (Mandatory):**
  - Every readable headline or body line MUST remain **fully settled** (after entrance finishes and before exit starts) for at least:
    $$\text{holdSeconds} \ge \text{wordCount} \times 0.30 + 1.0$$
  - Size the film's length from its word count, never fix 15 s first ([words-in-world](./words-in-world.md) §5). `film-qa.mjs <film> --text <cues.json>` fails any text shot below this.
  - Decorative background typography ("ghost marks" or texture text) is exempt; primary copy is never exempt.
- **No Muddy Crossfades:** Never crossfade two dense visual scenes on top of each other. Always use one of:
  1. **Staggered Cut:** Outgoing text clears completely (`6–8 frames`), then incoming scene enters.
  2. **Dip-to-Canvas:** Cut cleanly through `2–4 frames` of the brand's paper/ink canvas.
  3. **Hard Mechanical Cut on Beat:** Instant frame cut synced to a `sub-impact` or `mech-click` cue.

---

## 2. Physics Curves by Energy Dial (PERPLEX Render & CSS/GSAP)

Never use raw `linear` interpolation for UI/typography entrances. Always clamp extrapolation (`extrapolateLeft: "clamp", extrapolateRight: "clamp"`):

| Energy Dial | `spring()` Config (`@perplex/frames`) | CSS / GSAP Ease | Signature Move |
|---|---|---|---|
| `editorial` | `{ mass: 1.2, stiffness: 120, damping: 24 }` | `cubic-bezier(0.22, 1, 0.36, 1)` | Slow masked text rise (`18px -> 0`) + 1.03x Ken Burns drift |
| `commercial` | `{ mass: 0.8, stiffness: 220, damping: 26 }` | `cubic-bezier(0.16, 1, 0.3, 1)` | Crisp clipped-line reveal + clean directional wipe |
| `kinetic` | `{ mass: 0.6, stiffness: 320, damping: 22 }` | `cubic-bezier(0.19, 1, 0.22, 1)` | Hard beat-synced cuts, 12fps stepped frame jitter (`Math.floor(frame / 2.5)`) |
| `tactile` | `{ mass: 1.0, stiffness: 160, damping: 22 }` | `cubic-bezier(0.25, 1, 0.5, 1)` | Paper-stock slide (`translateY`) + subtle ink-stamp settle |
| `hardware` | `{ mass: 0.5, stiffness: 380, damping: 32 }` | `cubic-bezier(0.12, 0.8, 0.2, 1)` | Zero-overshoot mechanical detent snap + grid-aligned reveals |

---

## 3. Platform Safe-Zone Geometry (`9:16` Vertical Video)

TikTok, Instagram Reels, and YouTube Shorts draw native UI overlays (account name, caption, audio pill, right-hand like/comment/share rail) directly over the video frame.

At `1080×1920`:
- **Top Clearance:** `y >= 250px` (`13%` from top) — avoid status bar / search chrome.
- **Bottom Clearance:** `y <= 1536px` (`80%` from top) — avoid caption block & audio ticker.
- **Right Rail Clearance:** Keep primary buttons/CTAs clear of `x >= 940px` (`right 140px`) in the lower half (`y >= 960px`).
- Background photography, grain, and full-bleed color may extend edge-to-edge; **readable text and CTAs** must stay inside the safe zone.

---

## 4. Studio Audio Mastering, Real BGM Mixing & Subtle RMS Reactivity

Do **not** ship silent trailers or reels. `studio-sfx.mjs` supports two mastering modes, both exporting a broadcast-ready WAV plus a per-frame `audio-energy.json` RMS envelope:

### Sourcing music and sound effects (before Mode A)
- **Music:** prefer licences that need no credit and carry no Content ID claim, so posts and ads never get flagged. On Pixabay, each track page's ld+json has the `contentUrl` and a "Content ID Registered" flag: keep only tracks without it. Avoid stock-recognisable libraries (Kevin MacLeod / incompetech): they sound like a template, and CC BY puts a credit line on every post.
- **Downloads need one explicit yes.** List the shortlisted tracks (title, length, licence, page link) and the exact download step, and get the user's yes once before fetching anything. Auto mode blocks downloads without it. The music and foley fetchers (being added to the skill's scripts) follow this flow.
- **Sound effects are real recordings:** CC0 foley from Freesound (filter the search by the CC0 licence; confirm it on each sound's page), not synthesised hits (sine plus noise sounds cheap). Place each hit on the frame of contact: find the contact frame in the picture and the onset in the sound, and line them up.

### Mode A — Real Studio Track + CC0 SFX Mastering (Recommended for Flagship Trailers & Hype Cuts)
For hip-hop, trap, drill, house, or commercial launch films, drop in a licensed/royalty-free beat (or user-provided MP3/WAV) and real CC0 impact/swipe/click SFX. Always trim straight to the beat drop (`--start-sec`) and master to `-13.5 LUFS` at `48 kHz` stereo:

```bash
node "$SKILL/scripts/studio-sfx.mjs" \
  --bgm <campaign>/04_assets/beat.mp3 \
  --start-sec 42.65 \
  --duration 18 \
  --sfx-manifest <campaign>/sfx-cues.json \
  --out <campaign>/04_assets/soundtrack.wav \
  --energy-out <campaign>/04_assets/audio-energy.json
```

`sfx-cues.json` accepts an array of `{ "file": "path/to/impact.ogg", "atSec": 4.5, "db": -5 }` entries (or embed `"bgm": { "file": "...", "startSec": 42.65 }` and `"sfxCues": [...]` directly inside `--cue-sheet`). Keep SFX sparse, warm, and tucked under the beat so hits reinforce scene slams without clutter.

### Mode R: Real-Sample Score (recommended when the film should sound played, not synthesized)
`studio-beat.mjs` builds the score from a CC0 kit of real recordings: drums, a tuned 808, voices ("ah", "laa" chops, choir), cello, violin, piano, music box, bells and effects. The kit is about 20 MB; it is downloaded once, only with the user's consent (`kit --yes`), and checked by sha256.

```bash
node "$SKILL/scripts/studio-beat.mjs" status                  # installed?
node "$SKILL/scripts/studio-beat.mjs" kit --yes               # ask the user first
node "$SKILL/scripts/studio-beat.mjs" list                    # samples, roles, recorded pitch
node "$SKILL/scripts/studio-beat.mjs" check  score.mjs        # bar grid and pitch rules
node "$SKILL/scripts/studio-beat.mjs" render score.mjs --out 04_assets/soundtrack.wav --energy-out 04_assets/audio-energy.json
```

Choose the genre, tempo and instruments from the brand and the film before writing a note. `$SKILL/templates/beat/example-trap.mjs` shows the file format only: never reuse its trap drums, tempo or structure unless the brand is trap. An arrangement is an ES module, so write loops for bars. Tuned samples take `note: "A4"` and the engine works out the shift from each recording's pitch. Then:
- **Pick the genre from the brand**, not by habit. Trap or soul chops suit hype; a felt piano and cello suit a warm house; bells and music box suit something playful.
- **Declare `sections`** and keep them on bar lines; `check` fails anything mid-bar.
- **Stay in range.** `check` fails anything pitched more than 19 semitones up and any voice above +9.
- **Mix for the voice.** Most lines go where the arrangement thins (intro, break, build), and `studio-voice.mjs make --music` takes the WAV as is.
- **Credit the kit** in the project (the installed `CREDITS.json`). It is CC0, so credit is a courtesy.

### Mode B — Zero-Dependency Procedural Audio (Offline / Minimal Ambient & Hardware Beds)
When working 100% offline with zero external audio assets (or for understated hardware/editorial UI micro-beds), synthesize a key-coherent WAV directly in Node:

```bash
node "$SKILL/scripts/studio-sfx.mjs" \
  --cue-sheet <campaign>/audio-cues.json \
  --out <campaign>/04_assets/soundtrack.wav \
  --energy-out <campaign>/04_assets/audio-energy.json
```

Every Energy Dial has its own score, in its own key, so two campaigns never share a soundtrack:

| Dial | Default | Score |
|---|---|---|
| `editorial` | 92 BPM, A Dorian | Felt piano and a slow string pad, a soft heartbeat kick, tape hiss |
| `commercial` | 116 BPM, E major | Marimba hooks over a bright pad, four-on-the-floor house kit, offbeat bass |
| `kinetic` | 128 BPM, F Phrygian | Sidechained reese riff, power stabs, big snare, fills every fourth bar |
| `tactile` | 102 BPM, Eb major | Swung lo-fi: Rhodes walk-down, upright-style bass, kalimba, vinyl crackle |
| `hardware` | 120 BPM, C# minor | Minimal techno: FM bass sequence that opens over the film, metal percussion, dark pad |
| `style: "hiphop"` | any | Half-time trap: FM Rhodes, 808 glides, layered clap, hat rolls |
| `style: "synthpop"` | any | 16th-note arpeggio with ping-pong echo, gated snare, octave bass, wide pad |

Arrange the score with `sections`. Each entry switches layers on at a time (`atSec` or `atBeat`); layers are `keys`, `bass`, `drums`, `lead`, `texture`, or `"all"`. Use it for a quiet cold open, a drop on the first hard cut, and a breakdown under the end card:

```json
"sections": [
  { "atSec": 0, "layers": ["keys", "texture"] },
  { "atSec": 4, "layers": "all" },
  { "atSec": 16, "layers": ["keys", "lead", "texture"] }
]
```

How the arranger reads them:

- **Every non-empty section starts a new phrase**: the progression restarts at bar 1 there, snapped to the nearest beat, so a drop on the picture lands on the home chord instead of wherever the loop happened to be. Put sections on the picture's real hit beats. Use `"phrase": false` for a layer change that should not restart the harmony (a bass that joins mid-phrase).
- **Layers that leave let their notes ring out.** A section change only stops new notes from starting; sustains and reverb tails finish naturally.
- **`"layers": []` is a deliberate stop**: everything chokes in 15 ms until the next section. Use it for the half-beat or one-beat breath before a hit, with a riser across it.
- **`"end": { "atBeat": n }` is the button**: a home chord on that downbeat that rings out and fades to silence by the last frame, with no new notes after it. Every film gets one; put it where the end card settles, leaving 1 to 2 s to ring.
- **The motif**: each dial's lead plays one 4-bar melodic sentence composed from `seed` (bars 1-2 state an idea and end open; bars 3-4 restate it and resolve to the root). It repeats through the film, so the tune is recognizable rather than random. Change `seed` for a different tune.

```json
"sections": [
  { "atBeat": 0, "layers": ["keys", "texture"] },
  { "atBeat": 4, "layers": "all" },
  { "atBeat": 19, "layers": [] },
  { "atBeat": 20, "layers": "all" }
],
"end": { "atBeat": 34 }
```

Make the picture and the music share one beat grid: the film's beat in frames and the cue sheet's `bpm` must agree (`bpm = 60 * fps / BEAT`). If a film was cut in seconds, pick the BPM that puts its hits on beats rather than leaving them between.

Override `rootHz` or `seed` per campaign when two films on the same dial sit side by side.

### Supported Built-In Procedural Cues
- `ambient-bed` — Soft harmonic drone/pad tuned to a single musical root note (`C2`–`A2`) so every SFX lives in the same key.
- `sub-impact` — Deep cinematic low-end boom for hero logo slams and title reveals.
- `soft-thud` — Warm damped tactile reveal for clean product/card entrances (`commercial` / `editorial`).
- `mech-click` — Crisp micro-switch detent for hardware specs, toggles, and kinetic text steps (`hardware` / `kinetic`).
- `shutter` — 35mm analog camera shutter snap for photographic lookbook cuts (`editorial`).
- `card-slide` — Filtered paper-friction swoosh for tactile card/menu transitions (`tactile`).
- `bell-chime` — Restrained resonant harmonic accent for final CTA / completion payoffs.
- `riser` — Smooth filtered tension swell leading into a major beat cut. **Its `atSec`/`atBeat` is where it LANDS (the hit), not where it starts**; `duration` is how far back it begins. Validation rejects a riser that ends just short of a hit.

### Audio-Reactive Rules (Subtlety First)
- Sample `audio-energy.json` (`rms[frame]`, normalized `0..1`) to gently modulate:
  - Ambient studio glow or spotlight intensity (`+0%` to `+12%`)
  - Hero product card subtle presence (`scale: 1 + rms * 0.015`)
  - Soft vignette breathing
- **Banned:** Loud equalizer bars, jumping waveform graphics, strobing brightness, or text scaling that hurts legibility.

---

## 5. Pre-Render QA Gate & Frame-0 Poster Baking (Mandatory)

Before declaring any video done, run `visual-critic.mjs`:

```bash
# 1. Pre-render audit (WCAG contrast, reading-time budgets, 9:16 safe-zone rules)
node "$SKILL/scripts/visual-critic.mjs" audit <campaign-dir>

# 2. Post-render video audit + strongest settled hero frame baked into Frame 0
node "$SKILL/scripts/visual-critic.mjs" bake-poster \
  --video <campaign>/05_out/launch-16x9.mp4 \
  --timestamp 4.5 \
  --poster <campaign>/05_out/poster.jpg
```

**Never bake over a frame 0 that carries the hook.** If the film opens on its hook, write the poster as a separate file only (`--poster`) and leave frame 0 alone; check frame 0 after any bake.

### Why Frame-0 Baking Matters
Slack, X/Twitter, Discord, and native mobile video players ignore MP4 cover-art tags and extract **frame 0** as the idle thumbnail. Replacing only frame 0's pixels via FFmpeg (`overlay=0:0:enable='eq(n,0)'`) preserves exact duration, frame count, and audio sync while guaranteeing a gallery-grade thumbnail everywhere.

### Mid-Transition Frame Check
Never inspect only resting keyframes. Extract and inspect at least 2 **mid-transition timestamps** (exact exit/entry boundary frames) to prove zero double-exposure text collisions, zero clipped headlines, and zero blank/flat frames.

---

## 6. Optional Engine Adapter: Hyperframes CLI
If `detect-engines.mjs` reports `hyperframes: true` and the user wants an HTML/CSS/GSAP browser-timeline video (especially when animating an existing website's real DOM/CSS), route to `engine-adapters.md#hyperframes` and run `npx hyperframes check` as the pre-render browser gate.
