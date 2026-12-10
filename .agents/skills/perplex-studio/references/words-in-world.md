# Words Inside the World: Films That Read as Made, Not Templated

Load this with `film`, `assets` and `render`, and whenever a film carries words. It comes from a real review: a film whose every mechanical check passed was rejected twice as "edited in" and "Claude slop", and the version that worked kept every word inside one continuous, real-looking scene.

## 1. Words live on things, not on top of them
The default for any word on screen is a **physical object in the footage**: ink pressed into the bag, a printed tag, a receipt, a sign, chalk on the board, a label, a stamp, a matte print of the client's photo. The object sits in the scene's own light, with its own contact shadow, grain and wear, and a hand or the camera reveals it.

- **Make the object from real material:** texture cut from the footage itself (the bag's own paper, the bench's own wood) or from the client's photos. Never draw paper, wood or fabric with procedural noise when a real photo of that material could be used.
- **Overlay graphic cards are the exception,** and you must justify them in the hand-off ("the client's legal line has to sit flat and readable"). A film that cuts from live action or a photo to code-drawn cards switches world, and fails the full-price check (`ideation-craft.md` §7).
- **One world for the whole film.** If it opens on a real bench, it stays on that bench: same light, same lens, same hand. The posts are crops of this world, not a separate card style.

## 2. The slop signature (any two together read as an AI template)
- Paper or kraft made from SVG noise or feTurbulence, with its visible streaks and repeats.
- Type run through an "ink" or "stamp" filter over a flat colour field.
- Photos "tipped in" with a cream border and a drop shadow, floating over nothing.
- The same slow drift and the same pop-in or stamp-in on every card.
- A list of facts set as on-screen text, one card per fact.

Before showing anything, look for each of these by name. Finding one means rework, not a note.

## 3. Pressed and printed marks: bake them in, don't paste them on
A mark that is printed, stamped or pressed must be **part of the surface in the frame the shot lands on**, not composited over the moving footage:
- Render HTML/font or SVG artwork into clean black-on-white masks with `node "$SKILL/scripts/text-mask.mjs" --in <mask.html> --out <mask.png>` (or `--manifest masks.json --out-dir masks/`).
- Press any PNG or SVG mask into a photo surface as real ink (paper high-pass relief, speckle, palm pressure falloff, fibre bleed, multiply, plate-matched grain) with `node "$SKILL/scripts/ink-press.mjs" --in <plate.png> --mask <mask.png|svg> --cx <px> --cy <px> --height <px> --color "#221913" --out <printed.png>`.
- Use that printed still as `--last` in `gen-video.mjs` (`ai-cinema.md` §2b), so the reveal is hidden naturally by the stamp lifting or the hand moving away.

## 4. Composition: design the final frame first
For any chained table, flat-lay or bench film, the last frame is the poster and the plan:
1. **Choose the base plate for the whole sequence,** not just the first test: the surface fills the frame, centred, with no table edges, windows, floor or furniture unless they are meant to be there. Re-generate the plate until it is right; every later shot inherits its flaws.
2. **Design the final arrangement as one composed frame** in a `layout.json` (`photo-print`, `card` cut from plate texture, and `ink` masks): a grid, clear margins, one reading order, nothing hanging off the surface.
3. **Preview the composition before spending:** run `node "$SKILL/scripts/table-compose.mjs" layout.json --grid-preview flat-lay-grid.png --grid-only` to check margins, 9:16 safe zones, light direction and object boxes with the director. A layout fix is free; a re-shot chain is not.
4. **Build earlier end frames by removing objects** (`frames: [{ name, remove: [...] }]`) with `node "$SKILL/scripts/table-compose.mjs" layout.json`, working backwards from the final flat lay.

## 5. Read time sets the length (and real foley lands on contact)
Every shot that carries words holds them **settled** (fully revealed, before anything leaves) for at least **0.3 s per word + 1 s**. Count the film's words before choosing its length: six beats of copy will not fit in 15 s, so the film gets longer or the copy gets shorter, never the hold. List the text shots in a cue file and run `node "$SKILL/scripts/film-qa.mjs" <film.mp4> --text <cues.json>`; it fails any shot too short to read and warns (`world-switch`) if footage drops into flat graphic cards. For physical contact sounds and no-Content-ID music, use `node "$SKILL/scripts/fetch-foley.mjs"` (Freesound CC0 search/verify, Pixabay `ld+json` check, onset detection, and aligned FFmpeg cue sheets; downloads require explicit `--yes`).

## 6. Before the director sees it
- Name the cheapest-looking frame and say why it is still worth full price (the full-price check, `ideation-craft.md` §7).
- Step every join between generated shots at full frame rate: no jump, no flicker, no change in light.
- Do a continuity pass across all shots: hands and wrists (watch, jewellery, sleeve), objects (what is on the table, where), light (side, colour, softness). One mismatch reads as a cheap edit.
