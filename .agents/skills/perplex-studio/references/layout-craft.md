# Layout Craft: Spacing, Fit and Type Inside Frames

Load this for every poster, ad, carousel card, Reel and film frame, alongside [motion-craft](./motion-craft.md). Helpers live in `src/studio/motion.tsx` in the film folder (`layoutStack`, `GAP`, `fitSize`, `fitInCircle`, `inkMetrics`, `measureLine`). Never eyeball a font size or a gap for hero type: measure it.

Distilled from impeccable (layout, typeset, craft floor), video-shotcraft aesthetic rules, HyperFrames layout audit and safe areas, and published text-measuring techniques for video. Sizes are for a 1080px short side.

---

## 1. Space by ink, not by line box

CSS line boxes carry leading and descender room, so "gap: 16px" between two display lines lands differently for every font and size. Stack display type by **ink**: the gap runs from one line's baseline to the next line's cap top.

`layoutStack(items, { cy, r? })` does this. Every gap is a multiple of a cap height (the `GAP` tokens below): the line above for lockup, line and label gaps; the larger of the two lines for group and section gaps, so a big headline under a small label still gets real separation. It centres the whole block on its ink at `cy`, nudged up 3% of the first cap height for optical centre, and returns a CSS `top` for absolute placement. Render each item at `top` with the same `fontSize` and `lineHeight` it was laid out with.

| Token | x cap height | Use |
|---|---|---|
| `GAP.lockup` | 0.22 | Two lines that read as one unit ("40,000 / live stations") |
| `GAP.eyebrow` | 0.3 of the LARGER cap (`scaleBy: "max"`) | A small label above a big headline ("GROUP PACE PER KM" over "5′30″") |
| `GAP.line` | 0.42 | Lines of one sentence or list |
| `GAP.label` | 0.6 | Headline to its sub-label or spec line |
| `GAP.group` | 1.5 | Between two ideas in the same frame |
| `GAP.section` | 2.4 | Between two stat groups or blocks |

**Keep the contrast.** Tight inside groups, generous between them: siblings to sections should be roughly 1:5 or more. The classic failure is one spacing value repeated until everything has equal weight. A sub-label belongs to its headline, so it sits closer to it than to anything else. Put more space above a heading than below it.

## 2. Type inside shapes (rings, lenses, badges, cards)

- Text ink must sit inside the shape's **clear area**: the inner radius, minus the stroke, minus glow out to about 1.5x its blur. For the glowing rings in this kit, use `r = innerRadius * 0.95`.
- `layoutStack({ cy, r })` shrinks each line until its ink fits the circle's chord at that line's height, with `pad` (default 0.5 cap heights) of clear space on each side. Lines near the top and bottom of a circle get less width, which is why centred stacks fit better than top-anchored ones.
- A circle's usable rectangle is about 0.70 x its diameter. If a stack needs more, enlarge the shape or cut words; do not let type touch the stroke.
- Deliberate overlap (type breaking out of a ring) must be a decision, not an accident. Use it once per piece, crossing the stroke by at least 30% of a word so it reads intentional.
- Logo clear space: at least the wordmark's cap height on every side.
- Card padding: 40–64px in landscape, 24–36px in portrait.

## 3. Display type

- **Scale:** pick one ratio (1.25, 1.333 or 1.5) and use 4–5 sizes. Steps under 1.2 read as uncommitted.
- **Hierarchy:** hero to sub-label is at least 2.4x; hero to mono label is about 4–6x. Use size plus one more dimension (weight, colour or case). Two lines at the same size lose the hierarchy.
- **Line height:** display 0.9–1.05; headings 1.1–1.2; body 1.5. Light-on-dark adds 0.05.
- **Tracking:** display -0.02 to -0.035em (never tighter than -0.04em); body 0; uppercase and mono labels +0.06 to +0.12em; wordmarks may go wide (0.3em) when used as a lockup.
- **Fit, don't guess:** `fitSize(text, font, maxWidth, maxSize)` for hero lines. Hero words fill 60–90% of the usable width.
- **Words:** at most about 5 words per claim line in vertical video. Cut words; never shrink below the floor.

## 4. Floors and safe areas

| Rule | Value at 1080 short side |
|---|---|
| Any readable text | >= 28px (2.6% of short side); secondary >= 32px; captions >= 56px |
| Titles | 4–9% of frame height |
| CTA / price / URL | never the smallest line in its frame |
| 9:16 key content | y 250–1536, and clear of the lower-right 140px rail. Keep the hook and price inside y 288–1248 so they also survive TikTok's caption |
| Any ratio | title-safe 80% (10% inset), action-safe 90% |

Text is either texture (blurred or dimmed on purpose) or meant to be read. There is no in-between.

## 5. Composition

- One focal point per frame. Budget: 1 primary, 2–3 secondary, the rest muted.
- Spend your boldness in one place: one accent colour per frame, on one element.
- Pick one alignment per piece (centred or flush left) and keep it.
- Squint test: blurred, you still see primary, secondary and the groups.

## 6. Layout review gate

Before sharing any frame or film:

1. **Collisions:** no text ink overlaps another text block or a stroke by more than incidental antialiasing. Check every seam frame and every settled frame.
2. **Rhythm:** gaps follow the tokens; no two adjacent gaps are equal unless they are siblings.
3. **Centring:** each stack's ink is centred in its container or shape (within 2–3% of cap height upward).
4. **Floors:** downscale a frame to 480px wide; every readable line still reads.
5. **Safe areas:** nothing important in platform UI zones.
