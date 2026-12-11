# Lessons: mistakes we already made

Read this before planning and again before delivering. Each line is a rule learned from a real review, then *how to check it*. Rules already owned by [film-kit](./film-kit.md), [words-in-world](./words-in-world.md), [taste-craft](./taste-craft.md), [ai-cinema](./ai-cinema.md), [ideation-craft](./ideation-craft.md) or enforced by `film-qa.mjs` / `light-lint.mjs` are not repeated here. Why each rule exists: [lessons-archive](./lessons-archive.md) (read only when you need the story).

**Adding one:** when a review catches something new, fix it and add one line here in the same turn: the rule, then *the check*.

## Concept and copy
- Every piece names a real product or service, its audience and an action in the first 2 s, leading with a benefit (never a missing feature). *Cover the visuals: the copy alone names product, benefit and action.*
- Every claim on screen is shown by the picture behind it, and every price, date or time appears at its real value (never counted up through false values). *Pause anywhere: every number is true.*
- Fake/sample data comes from one consistent source and adds up (calendar dates, sums, before/after). *Read it back like a user.*
- Show how the product is really used; a metaphor may simplify, never change who does the work or where. *Someone installing after watching does the exact steps shown.*
- Write for a viewer with no context: every shot answers "what is this?" within 2 s. *Watch muted as a stranger; say what's on screen every 2 s.*
- Until a date is locked, teasers say "Soon" and never print a date, count days or promise a cadence. *Search teaser frames and captions for digits, month names and "a day".*
- Non-English / local copy (e.g. Taglish) is written as the audience talks from the client's own words, and the client reviews every line before final. *Hand-off lists non-English lines with a gloss.*
- Before reviewing or animating a client's piece, inspect their actual logo and photos first. *Every note matches what their real files show.*

## Layout and type
- One look, one type system: two typefaces at most (one display, one text), chosen for the craft the look comes from, and applied to the logo too. *List the families each look loads; more than two is a fail.*
- When revising one part of a set the user is reviewing, leave every part they already approved untouched. *Diff the approved parts against the last version they saw: no changes.*
- Never eyeball hero type: use `layoutStack`, `fitInCircle`, `fitSize` (layout-craft), break hero lines by hand (no orphan words), and use `px` (never `em`) for flex/grid gaps. *No ink touches a stroke, edge or neighbour; visible spaces in flex rows.*
- Space by ink with `GAP` tokens: eyebrow clears headline by ≥ 25% cap height; CTA has the largest gap above it. *Measure gaps on settled stills.*
- Rolling numbers keep a unit/label following the ink width; moving chart labels get their own lane and dot; toasts/badges never cover the shot's subject. *Check last frame of every shot.*
- When art under a layout changes, re-measure real bounds (halos, rings, guides) with 40 px clear; verify screenshot overlays match video pixel size (watch 1.5x device scale). *Inspect full-size still.*
- A Reel is composed for 9:16, never a stretched 4:5 carousel; no frame has a small picture mid-frame over empty ground. *Check 9:16 frames at phone size.*

## Camera, motion and 3D
- Shot plan first: 3 to 5 motivated seam types; accent bars, not beats (`motion-craft.md`). *Different handoff at each seam on the contact sheet.*
- Frame 3D products with the 3D camera, never by sliding a flat render; clamp zoomed surfaces so no canvas leaks past; reveal draggable 3D art in its own coordinates, never screen-space wipes. *Check 6 fps strip across camera moves.*
- Cursors and carried objects follow one continuous curve (never zero velocity mid-gesture); colour floods keep text legible at both ends; seamless loops run from one phase with whole turns. *Step every frame of each move/flood.*
- A 1.5 fps sheet hides flicker, pops and uncaused crop jumps: inspect every transition and action at 6 fps. *Look at a 6 fps transition strip before delivery.*
- Water is a softened planar reflection with gentle ripples (`spatial-3d.md`). *Reads calm at phone size.*
- A page film's `--time` matches its `draw(t)` clock (`PASS` only means frames were written); borrowed clips stay inside one source scene. *Every 60th frame tile differs; scene-detect shows only planned cuts.*

## AI footage and craft boundaries
- Never draw a real product or food in SVG, canvas, CSS, or repeating-linear-gradient textures unless the client explicitly picked an illustrated look; photo placeholders fill at most a third of a frame. *Zero vector-drawn products or mostly-placeholder frames.*
- Image/video models keep big lettering but scramble small print (terminal names, spec blocks): compare every label in every AI frame against the client's real photos and cover/soften drift. *Hand-off marks each AI frame PASS or notes what was covered.*
- No rule in this skill has a self-granted exception ("fine when done with craft"): tie exceptions to a client decision or a script check. *Every exception cites a client pick or script output.*
- For words-in-world flat lays, baked-in pressed marks, chained one-takes, continuity locks, read time, real CC0 foley and no-Content-ID music, follow [words-in-world](./words-in-world.md) and [ai-cinema](./ai-cinema.md) §2b–2c.

## Sound
- Every film gets its own sound (vary `rootHz`, BPM, seed, sections; chroma likeness ≤ 0.35 vs other films); pick genre from the brand, never from an example score. *Run `studio-film.mjs key`.*
- Lay picture and score on 4-beat bars; risers land on hits; scores resolve on `end`; never use noise/vinyl-stop transitions; improve a custom score rather than replacing it blindly. *`studio-beat.mjs check` passes; no >8 dB tail step.*
- Narration (`studio-voice.mjs make`) sits ~8 dB over ducked music under every spoken line. *Check `studio-voice.mjs make` output.*

## Web, video delivery and scripts
- Mobile web: `min-width: 0` on flex/grid text children; re-frame hero pictures for 390 px with controls clear; paint touch-screen background loops on `<canvas>` so iOS draws no controls. *Check 360/390/430 px + iPhone Low Power Mode.*
- Video hosting answers HTTP range requests (`206`); saturated red-on-blue exports at ≥ 1080p to avoid 4:2:0 chroma bleed. *Verify `curl -H "Range: bytes=0-99"` and diagonal edge sharpness.*
- Scripts never invent client facts or style defaults (leave unset fields empty), always answer `--help` with exit 0 and zero side effects, and fail loudly on missing clips/flags. *Run `--help` and check `brand.tokens.json`.*
