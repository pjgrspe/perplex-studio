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
- Build the end frame with the mark already in the material (ink following the creases, uneven coverage, soft edges, the footage's grain), then generate the move with that frame as `--last` (`ai-cinema.md`, the chained one-take). The reveal is then hidden naturally, by the stamp lifting, the hand moving away or the paper turning.
- The `print.py` and `table.py` compositors (being added to the skill's scripts) do this: ink pressed into a surface (relief, speckle, pressure, bleed), photo prints, material cut from the footage, and objects placed with matched shadow, light and grain. Until they ship, build the same thing by hand and check it at full size.

## 4. Composition: design the final frame first
For any chained table, flat-lay or bench film, the last frame is the poster and the plan:
1. **Choose the base plate for the whole sequence,** not just the first test: the surface fills the frame, centred, with no table edges, windows, floor or furniture unless they are meant to be there. Re-generate the plate until it is right; every later shot inherits its flaws.
2. **Design the final arrangement as one composed frame:** a grid, clear margins, everything aligned or deliberately angled, one reading order (what the eye lands on first, second, third), nothing hanging off the surface. Mark it up as a layout before any paid generation.
3. **Build the earlier end frames by removing objects** from that final frame, working backwards. Never place each object into whatever space the previous one left.
4. **Show the final layout to the director** (or run a critic pass) before spending on any video. A layout fix is free; a re-shot chain is not.

## 5. Read time sets the length
Every shot that carries words holds them **settled** (fully revealed, before anything leaves) for at least **0.3 s per word + 1 s**. Count the film's words before choosing its length: six beats of copy will not fit in 15 s, so the film gets longer or the copy gets shorter, never the hold. List the text shots in a cue file and run `film-qa.mjs <film> --text <cues.json>`; it fails any shot that is too short to read.

## 6. Before the director sees it
- Name the cheapest-looking frame and say why it is still worth full price (the full-price check, `ideation-craft.md` §7).
- Step every join between generated shots at full frame rate: no jump, no flicker, no change in light.
- Do a continuity pass across all shots: hands and wrists (watch, jewellery, sleeve), objects (what is on the table, where), light (side, colour, softness). One mismatch reads as a cheap edit.
