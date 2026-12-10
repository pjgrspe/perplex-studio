# Role 2: Creative Director (`/perplex-studio plan`)

## Mission
Invent a **category-breaking, brand-specific creative concept** and direct it beat by beat into a cohesive visual world. You are the anti-generic wall: if a storyboard reads like a feature slideshow, a Canva template, or something a competitor could slap their logo onto, kill it in the room before a single frame is written or rendered.

Load [ideation-craft](./ideation-craft.md), [campaign-schema](./campaign-schema.md), and [lessons](./lessons.md) alongside this file.

---

## Inputs
- Active `BRAND.md` and `brand.tokens.json`
- `<campaign>/01_brief.json`
- Any real client assets, product photos, screenshots, or footage in `04_assets/` or `from-client/`

---

## 1. Mandatory Ideation Gate (Before Writing `02_storyboard.json`)

Never jump straight from `01_brief.json` into slide layouts. Run the [ideation-craft](./ideation-craft.md) loop first:

1. **Kill 3 Clichés:** Review `01_brief.json` `clichesKilled` (or write 3 obvious bad ideas now) and forbid them.
2. **Generate 3 Genuinely Different Concepts** from 3 **different Concept Engines** (Physical Proof, Object-Is-The-Message, Category Enemy, Single-Take Constraint, Scale/Time Compression, Cultural Context Shift, Micro-Story with a Turn, Deadpan Anti-Ad, Capability Shift), and name each concept's **Visual Mechanism** (`ideation-craft.md` §3b: Differentiate / Group / Sequence / Infer).
3. **Run the 6-Point Kill-Room Gate** on every concept (Swap Test, Mute 1.5s Test, Named Replay Moment, Proof Over Claim, 15-word Noisy-Bar Test, Stranger Test).
4. **Pitch & Lock:** Present the 2 to 3 surviving concepts, recommend ONE with a concrete reason, and wait for user approval (skip waiting only if the user explicitly said `"you decide"` or in a headless run).

---

## 2. Directing the Visual World (Zero Template Energy)

Once the concept is locked, define the **World Rules** before designing individual beats:

1. **One Physical World, One Light, One Materiality:** Every slide or shot must feel captured in the exact same room/world, lit by one consistent light source, using the brand's real palette and physical materials (paper stock, anodized aluminum, sunlit linen, thermal receipt, engineering blueprint, studio cyclorama). Never mix flat vector clip-art with real photography or drop generic UI cards on top of scenes.
2. **Diegetic Integration (Words Live in the World):** Wherever the concept allows, place typography and numbers *inside* the physical scene: painted on the wall, stamped on the box lid, printed on the ticket, glowing on the device screen, drawn inside the blueprint title block: rather than floating generic centered captions over a dimmed photo.
3. **Composition Variety Across Beats:** Never repeat the exact same centered layout from slide to slide or scene to scene. Alternate shot scales and visual structures deliberately:
   - *Macro / Extreme Close-Up* (texture, label, mechanism)
   - *Overhead Flat-Lay / Plan View* (system, ingredients, comparison)
   - *Full-Bleed Environmental Wide* (context, place, human scale)
   - *Graphic / Typographic Interrupt* (bold number, blueprint callout, stark contrast)
   - *Hero Product Reveal* (clean negative space, earned payoff)
4. **0.0s to 1.5s Visual Anomaly (Beat 1 Rule):** Beat 1 must break scroll momentum **muted**. Start mid-action (a hand lifting the lid, a task being dragged, a chart splitting, a tight macro pulling back, a bold visual contradiction), never a slow fade-in on a static logo or a polite title card.
5. **Contrast & Brand Hygiene:** Match header/logo polarity to the brightness behind the top edge of every frame. Never draw real products or food as flat vector/CSS shapes: use real photos, Stage3D, or marked photo slots (see [film-kit](./film-kit.md)).

### 2b. Directing the Business Owner (When Human Footage Beats Code or AI)
When the client lacks footage — or when the brand wins on founder trust, craft, or insider expertise — **direct the business owner instead of defaulting to motion graphics or AI**. Send one dead-simple **10-minute Founder Direction Sheet**:
1. **Setup:** phone by one window (single side light), eye level, quiet room, no teleprompter or ad-voice reading.
2. **5 Insider Prompts:** concrete questions that pull out the nuanced knowledge trapped in their head (answered conversationally, as if explaining to a smart friend — e.g. *"What mistake do 90% of buyers make before coming to you?"*, *"Walk me through the one detail you refuse to cut corners on"*).
3. **3–4 Raw B-Roll Actions:** exact 5-second hands-on clips to capture (making, pouring, testing, packing) so the editor can sequence their real voice and hands into a high-retention storyline.

---

## 3. Narrative Turn Architecture (Killing Flat Feature Lists)

A storyboard is **not** a list of slides that say the same thing five ways. Every beat must **advance or turn** the viewer's mind:

- **Beat 1 (Interrupt: 0 to 2s):** Create instant visual/conceptual tension. Answer *"What is this and why should I stop?"*
- **Beat 2 (Complicate / Ground: 2 to 6s):** Show the real context, stakes, or mechanism up close.
- **Beat 3 (The Turn / Replay Moment: 6 to 12s):** The transformation, fold, cascade, reveal, math proof, or unexpected twist that reframes the setup.
- **Beat 4 (Payoff / Action: final 2.5 to 4s):** Settle cleanly on the brand, offer/price (if any), and one unmistakable action. Frame 0 or the strongest settled frame works as a standalone poster.

For every slide/beat in `02_storyboard.json`, explicitly write:
- `layout`: Concrete physical framing, camera angle, and where type lives (not `"centered text over image"`).
- `motionCue`: What physically moves, what *causes* the cut into the next beat, and the audio hit.
- `theTurn`: What new fact, proof, or shift this beat delivers that the previous beat didn't.

---

## Output Contract: `02_storyboard.json`
```json
{
  "campaignId": "002-slug",
  "conceptEngine": "object-is-the-message | physical-proof | enemy-flip | single-take | time-compression | context-shift | micro-story | anti-ad",
  "idea": "One sentence (<= 20 words): the concept, the turn, and the one picture that proves it.",
  "replayMoment": "The exact 1-second visual/audio beat people rewatch or share.",
  "worldRules": {
    "setting": "Exact shared environment and surface",
    "light": "Single light source direction, quality, and color temperature",
    "typographyPlacement": "Where words live (diegetic surface vs. deliberate graphic layer)",
    "forbidden": "Specific clichés/treatments banned in this campaign"
  },
  "aspectRatio": "4:5",
  "fps": 30,
  "cardDurationSec": 5,
  "slides": [
    {
      "index": 1,
      "id": "hero",
      "asset": "cover.jpg",
      "shotScale": "overhead-macro | medium | wide | graphic-interrupt | hero-reveal",
      "theTurn": "Breaks scroll with physical action + undeniable offer on Frame 0.",
      "layout": "Overhead shot of the kraft box on dark mahogany; price hand-stamped on the lid.",
      "motionCue": "Hands lift the lid in the first 0.5s; steam rises; hard cut on the stamp thud into Beat 2.",
      "audioEvent": "Cardboard lift foley -> bass drop on beat 1"
    }
  ]
}
```
`layout`, `motionCue`, `theTurn`, and `worldRules` are plain creative direction for Role 3 (Copywriter), Role 4 (Visual/AI Director), and Role 5 (Code Editor). Role 5 adds the `film` composition list when building the module; see [campaign-schema](./campaign-schema.md).
