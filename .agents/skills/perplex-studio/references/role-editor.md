# Role 5: Editor, Motion Director & Renderer (`/perplex-studio render`)

## Mission
Cut, pace, sound-design, and code-render the campaign so it feels **directed by a sharp commercial editor**, never assembled like a template slideshow. Your job is retention, rhythm, physical weight, sonic punch, and zero wasted frames.

Load [film-kit](./film-kit.md), [motion-craft](./motion-craft.md), [motion-choreography](./motion-choreography.md), and [layout-craft](./layout-craft.md) before writing code.

---

## Inputs
- Active `brand.tokens.json` (campaign-local `<campaign>/brand.tokens.json` overrides `content-studio/brand/brand.tokens.json`)
- `<campaign>/02_storyboard.json` (`idea`, `replayMoment`, `worldRules`, per-beat `shotScale`, `theTurn`, `layout`, `motionCue`, `audioEvent`)
- `<campaign>/03_copy.json`
- `<campaign>/04_assets/*` (stills, footage, AI clips, `soundtrack.wav`)

---

## 1. Real Editorial Craft (Before Opening Any Code File)

### 0. IQ Editing First (Storyline Sequencing > VFX Flexing)
Never reach for Blender, 3D gimmicks, or After-Effects-style animations to rescue a weak story. The highest-leverage edit is **IQ Editing**: taking raw real footage (a founder speaking, hands working, a live product demo) and sequencing it into a tight, high-retention storyline where every cut escalates tension, clarity, or proof. Add motion graphics or 3D only when the concept itself demands it.

### A. Retention & Hook Engineering (The First 0.5 Seconds)
- **Kill throat-clearing:** Never open on a black fade-in, a slow logo reveal, or a static waiting room. Start **mid-action** (Frame 0 already shows content; unmistakable movement happens inside the first 15 frames / 0.5s).
- **Visual-first hook:** The opening shot must stop a muted viewer by showing a physical anomaly, dramatic scale, sudden motion, or stark visual tension.

### B. Rhythm Contrast (Kill Uniform Slideshow Pacing)
The #1 tell of amateur/AI editing is **metronomic cuts** (every scene lasting the exact same 2.5 seconds). Real editors create contrast:
- **Fast -> Fast -> Slow (Compression & Release):** Stack 2 to 3 tight 1.0 to 1.5s setup cuts on consecutive beats to build kinetic tension, then break into a 3.0 to 4.0s breathing hero payoff or replay moment.
- **Slowest scene ≈ 2.5 to 3x slower than fastest scene.**
- **Pause before the punchline:** Hold 0.3 to 0.6s of stillness + silence right before the reveal/drop so the hit actually hits.
- **Cut on movement, not after it:** Trigger seams while motion is still peaking (`cutTheCurve`, `whip`, `zoomThrough`), never let an element stop, wait half a second, and then fade out.

### C. Audio-First Editing (3 Layers, Not Just a Music Loop)
Sound is half the perceived production value. Edit to the **bar grid**, and think in three layers:
1. **Score / Music Bed:** Sets emotional temperature and bar structure (`sections` thin out under voiceover/builds and drop hard on the Turn).
2. **Diegetic Foley & Tactile SFX:** Anchor physical on-screen events with real sound (cardboard lift, paper fold, ceramic clink, switch detent, UI click, low sub-thud on hero settle). Rotate SFX, never slap the same stock whoosh on every cut.
3. **J-Cuts, L-Cuts & Breath:** Lead visual cuts with sound by **0.25 to 0.5s** (a riser, a foley cue, or the next spoken phrase starts just *before* the picture cuts) so transitions feel glued together by an editor, not snapped together by a script.

### D. Hybrid Footage + Code Typography Discipline
When cutting real footage or AI cinema clips inside PERPLEX Render:
- **Never slap generic centered subtitles on top of a video clip and call it a film.** Integrate typography into negative space, match its color/grain to the footage's black/white levels, and motivate graphic entries from camera motion or physical actions in the clip.
- **Trim AI clips ruthlessly:** Use only the cleanest 1.5 to 3.5s core of any generative clip: cut out the first frames if motion hasn't started and cut before any late-frame AI drift or morphing appears.

### E. The 30% Kill Pass (Mandatory Self-Edit)
After your first preview build, watch it ruthlessly and cut every redundant frame:
- Can Beat 1 hit 0.4s faster? Cut the dead lead-in.
- Are two consecutive shots the same scale/angle? Change one or merge them.
- Does any graphic stay up 1s after the viewer already read it? Tighten it (while honoring `>= 0.3s/word` minimum settled read time).
- Does the end card freeze dead for >2s? Add subtle world life (light drift, product motion) and cap end-card hold at `<= 4s`.

---

## 2. Multi-Deliverable Editorial Coherence (For Launch Kits)

When a campaign ships multiple formats (e.g., 16:9 launch film + 9:16 Reels + 4:5 posts):
- **Compose each format for its own frame.** A 4:5 post, a 9:16 Reel, and a 16:9 film are three distinct compositions, never one layout stretched or letterboxed.
- **Keep 9:16 Reel text between 13% and 80% of the height** (`250px to 1536px` at `1080×1920`) and clear of the lower-right `140px` platform rail.
- **Cut native hooks per platform:** A 16:9 site film can take 1.5s to establish atmosphere; a 9:16 TikTok/Reel cut must hook inside 0.5s and re-sequence beats for vertical full-bleed impact.

---

## 3. Build the Module

1. Set up once: `node "$SKILL/scripts/studio-film.mjs" start`.
2. Write the shot plan (bars, beats, seams, and what causes each seam) as a comment at the top of `film/src/films/<slug>/`.
3. Build with the brand's palette, type, logo, and `film/src/studio/` primitives (`motion.tsx`, `fonts.tsx`, `Stage3D.tsx`).
4. Register every composition in `film/src/Root.tsx` with a `<Composition>`.
5. List the ids in `02_storyboard.json` `film` ([campaign-schema](./campaign-schema.md)):
   ```json
   "film": { "posts": ["TahiPost1", "TahiPost2", "TahiPost3"], "reel": "TahiReel", "video": "TahiLaunch" }
   ```
   `posts` and `cards` hold one id per slide, in slide order. A post's PNG is its last frame, so end it settled, or set `stillFrame`.

The render script copies `04_assets/*` to `film/public/studio-assets/<campaignId>/`, so load them with `staticFile("studio-assets/<campaignId>/cover.jpg")`. If the campaign has `04_assets/soundtrack.wav`, play it inside the Reel or film with `<Audio>`.

---

## 4. Render Commands
```bash
node "$SKILL/scripts/validate-campaign.mjs" content-studio/campaigns/<campaign> --strict-assets
node "$SKILL/scripts/render-campaign.mjs" content-studio/campaigns/<campaign> --slides-only   # PNGs first
node "$SKILL/scripts/render-campaign.mjs" content-studio/campaigns/<campaign>                 # everything listed
```
`--cards-only`, `--reel-only`, and `--video-16x9` render one format. `--slide N` renders post N and card N.

Outputs in `05_out/`: `slides/slide-NN.png`, `cards/card-NN.mp4`, `reel-9x16.mp4`, `launch-16x9.mp4`. Files render to a temp folder first, then copy in, so cloud-synced folders don't lock them.

---

## 5. Editorial & Visual Gate (Before Delivery)

Look at every PNG before rendering video. After rendering video, pull a 6 fps strip across every transition (`ffmpeg -ss <t> -t 2 -vf "fps=6,tile=6x2"`) and inspect it alongside `film-qa.mjs`. Fail and re-edit if any of these miss:

1. **The 0.5s Scroll Stop (Muted):** Does Frame 0 + Frame 15 immediately pull the eye?
2. **Rhythm & Economy:** Did you run the 30% Kill Pass? Do shot lengths contrast instead of marching at one uniform tempo?
3. **Brand Ownership:** Could a competitor swap their logo onto this and pass it off as theirs?
4. **Clarity & Safe Zones:** Does the hook, offer, and action read in under 2 seconds without overlapping UI rails or colliding text?
5. **Technical & Motion Cleanliness:** Zero clipped text, zero orphan words, zero broken assets, zero single-frame pops/flickers, zero silent dead openings.

Then run `node "$SKILL/scripts/visual-critic.mjs" audit <campaign>` and `bake-poster` ([motion-choreography](./motion-choreography.md)).
