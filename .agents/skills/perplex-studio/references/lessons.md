# Lessons: mistakes we already made

Read this before planning and again before delivering. Each line is a rule learned from a real review, then *how to check it*. Rules already owned by [film-kit](./film-kit.md), [words-in-world](./words-in-world.md), [taste-craft](./taste-craft.md), [ai-cinema](./ai-cinema.md), [ideation-craft](./ideation-craft.md) or enforced by `film-qa.mjs` / `light-lint.mjs` are not repeated here. Why each rule exists: [lessons-archive](./lessons-archive.md) (read only when you need the story).

**Adding one:** when a review catches something new, fix it and add one line here in the same turn: the rule, then *the check*.

Corrections that come up twice move to [rules](./rules.md), where a check enforces them.

## Concept and copy
- Every piece names a real product or service, its audience and an action in the first 2 s, leading with a benefit (never a missing feature). *Cover the visuals: the copy alone names product, benefit and action.*
- Every claim on screen is shown by the picture behind it, and every price, date or time appears at its real value (never counted up through false values). *Pause anywhere: every number is true.*
- Fake/sample data comes from one consistent source and adds up (calendar dates, sums, before/after). *Read it back like a user.*
- Show how the product is really used; a metaphor may simplify, never change who does the work or where. *Someone installing after watching does the exact steps shown.*
- Write for a viewer with no context: every shot answers "what is this?" within 2 s. *Watch muted as a stranger; say what's on screen every 2 s.*
- Until a date is locked, teasers say "Soon" and never print a date, count days or promise a cadence. *Search teaser frames and captions for digits, month names and "a day".*
- Non-English / local copy (e.g. Taglish) is written as the audience talks from the client's own words, and the client reviews every line before final. *Hand-off lists non-English lines with a gloss.*
- Before reviewing or animating a client's piece, inspect their actual logo and photos first. *Every note matches what their real files show.*
- A demo brand built in a film is an ordinary, believable business; the difference is the craft, never a clever premise (night-only coffee, a name that needs a gloss). Its name relates to the product at once and is checked against real brands and other studios' portfolios. *A cold viewer gets the business and the name in one hearing.*
- Voice-over is plain spoken English: whole sentences a native speaker would say to a friend, each following from the last; no fragments, Q&A headings, stock agency phrases or insider jargon. Never invent a design reason the picture contradicts. *Read every line aloud; run the cold viewer before the client sees it.*
- Copy never depends on the reader knowing a joke, idiom or meme, and a brand line is checked for who is speaking (a customer's joke said by the shop turns rude). *Someone who has never heard the reference still gets the line at once.*
- A name is tested as a customer would meet it, said at the counter and read on the menu, for a bad second meaning ("Half Full" sounded like half a cup). *Say "I'll get a coffee from ___" and list what else it could mean.*
- A logo's idea lives inside the letters or the mark itself; a typeface with a simple shape beside or around it is not a concept. *Cover the name: could this mark belong to another business? Then redraw it.*
- End on curiosity, not a hard sell, unless the client asks for one: a last line that asks the viewer something, the address on screen. *The client's brief names the ending.*
- A film about a logo or name gets its best moment from where the idea came from: show the customer, then let a shape from that picture become the mark. *Someone can retell where the logo came from after one watch.*
- Before the client's own name appears anywhere, open their real brand file and use their logo file and typeface, captions included; a copied or worktree `BRAND.md` may be a placeholder. *Every family on screen is in the client's brand file or belongs to the brand inside the film.*

## Layout and type
- One look, one type system: two typefaces at most (one display, one text), chosen for the craft the look comes from, and applied to the logo too. *List the families each look loads; more than two is a fail.*
- When revising one part of a set the user is reviewing, leave every part they already approved untouched. *Diff the approved parts against the last version they saw: no changes.*
- Never eyeball hero type: use `layoutStack`, `fitInCircle`, `fitSize` (layout-craft), break hero lines by hand (no orphan words), and use `px` (never `em`) for flex/grid gaps. *No ink touches a stroke, edge or neighbour; visible spaces in flex rows.*
- Space by ink with `GAP` tokens: eyebrow clears headline by ≥ 25% cap height; CTA has the largest gap above it. *Measure gaps on settled stills.*
- Rolling numbers keep a unit/label following the ink width; moving chart labels get their own lane and dot; toasts/badges never cover the shot's subject. *Check last frame of every shot.*
- When art under a layout changes, re-measure real bounds (halos, rings, guides) with 40 px clear; verify screenshot overlays match video pixel size (watch 1.5x device scale). *Inspect full-size still.*
- A Reel is composed for 9:16, never a stretched 4:5 carousel; no frame has a small picture mid-frame over empty ground. *Check 9:16 frames at phone size.*
- When subject, ground and background share a colour, strip the frame: plain ground, fewer objects, space between them, then flip the colour on the next shot. *Squint at the still: one thing stands out.*
- Centre groups by measured width and set equal gaps on both sides of a logo inside a line of text; a changed typeface means every caption is re-checked for collisions. *Measure both sides on a full-size still.*

## Camera, motion and 3D
- Shot plan first: 3 to 5 motivated seam types; accent bars, not beats (`motion-craft.md`). *Different handoff at each seam on the contact sheet.*
- Frame 3D products with the 3D camera, never by sliding a flat render; clamp zoomed surfaces so no canvas leaks past; reveal draggable 3D art in its own coordinates, never screen-space wipes. *Check 6 fps strip across camera moves.*
- Cursors and carried objects follow one continuous curve (never zero velocity mid-gesture); colour floods keep text legible at both ends; seamless loops run from one phase with whole turns. *Step every frame of each move/flood.*
- A 1.5 fps sheet hides flicker, pops and uncaused crop jumps: inspect every transition and action at 6 fps. *Look at a 6 fps transition strip before delivery.*
- Water is a softened planar reflection with gentle ripples (`spatial-3d.md`). *Reads calm at phone size.*
- A page film's `--time` matches its `draw(t)` clock (`PASS` only means frames were written); borrowed clips stay inside one source scene. *Every 60th frame tile differs; scene-detect shows only planned cuts.*
- Drawn lines need grain, pressure and a hand that slows and lifts; never a handwriting font, stick figures or a pencil with no job in the story ([drawn-film](./drawn-film.md)). *Pause mid-stroke at full size: does it look drawn by a person?*
- Character eyes blink by squashing in 2 or 3 frames, never with morphing lids; the client's logo never blinks, squashes or acts. *Step the blink frame by frame.*
- A hand holding something: arm from the body, fingers wrapped in front, the object's outline broken behind them. *Full-size still of every hand.*
- One finished section sets the standard; every other section is rebuilt up to it before the film is shown as done. *Sheet of the whole film: no section looks like a different budget.*

## AI footage and craft boundaries
- Never draw a real product or food in SVG, canvas, CSS, or repeating-linear-gradient textures unless the client explicitly picked an illustrated look; photo placeholders fill at most a third of a frame. *Zero vector-drawn products or mostly-placeholder frames.*
- Image/video models keep big lettering but scramble small print (terminal names, spec blocks): compare every label in every AI frame against the client's real photos and cover/soften drift. *Hand-off marks each AI frame PASS or notes what was covered.*
- No rule in this skill has a self-granted exception ("fine when done with craft"): tie exceptions to a client decision or a script check. *Every exception cites a client pick or script output.*
- For words-in-world flat lays, baked-in pressed marks, chained one-takes, continuity locks, read time, real CC0 foley and no-Content-ID music, follow [words-in-world](./words-in-world.md) and [ai-cinema](./ai-cinema.md) §2b–2c.

- A print on a still object can be composited if the whole object is designed edge to edge, its outline is measured from the photo, and the ink takes the paper's shading. On a small moving object, put the real print into the first frame and animate that; never paint it on afterwards. Frame it close enough that the smallest detail of the logo is 30 px or more. *Zoom 3x on the first, middle and last frame: it never slides, blurs away or redraws.*

## Sound
- Every film gets its own sound (vary `rootHz`, BPM, seed, sections; chroma likeness ≤ 0.35 vs other films); pick genre from the brand, never from an example score. *Run `studio-film.mjs key`.*
- Lay picture and score on 4-beat bars; risers land on hits; scores resolve on `end`; never use noise/vinyl-stop transitions; improve a custom score rather than replacing it blindly. *`studio-beat.mjs check` passes; no >8 dB tail step.*
- Narration (`studio-voice.mjs make`) sits ~8 dB over ducked music under every spoken line. *Check `studio-voice.mjs make` output.*
- Before a drop, never leave long dead air: muffle (low-pass) the music under the countdown, keep true silence to a breath (≤ 0.6 s), and land the drop on the track's strongest downbeat with a hard picture hit on the same frame. Cut to the chosen track's own beat grid, offset included. *`film-path.mjs check <slug> sound`; board `film.beatOffset` set.*
- Library music is licensed for the use before anything is published (a free-plan platform library is for auditions only); mark it `licence: "NOT CLEARED…"` until it is. *The review step refuses an uncleared track.*
- A title or caption stays until the voice has finished the line it carries. *Each line's end time is before its words leave.*
- The final voice is picked by the client by ear, then the whole script is recorded in one take with one model. *One voice, model and session listed in `sound.json`.*
- Cutting a song to a film: match the chords, not just the beat. Find the loop (usually 4 or 8 bars) and jump only by whole loops; make joins only where the music is already changing (an entrance, a silence); let the song's own ending land on the film's ending, unbroken. If a join sounds wrong, remove it rather than moving it. *Compare the chroma of what would have played next with what does: clearly positive at every join, then the client listens.*

## Web, video delivery and scripts
- Mobile web: `min-width: 0` on flex/grid text children; re-frame hero pictures for 390 px with controls clear; paint touch-screen background loops on `<canvas>` so iOS draws no controls. *Check 360/390/430 px + iPhone Low Power Mode.*
- Video hosting answers HTTP range requests (`206`); saturated red-on-blue exports at ≥ 1080p to avoid 4:2:0 chroma bleed. *Verify `curl -H "Range: bytes=0-99"` and diagonal edge sharpness.*
- Scripts never invent client facts or style defaults (leave unset fields empty), always answer `--help` with exit 0 and zero side effects, and fail loudly on missing clips/flags. *Run `--help` and check `brand.tokens.json`.*

## Truth
- Every claim about the studio or the client (turnaround, numbers, style, who it's for) comes from a fact the client confirmed in `facts.md`; never invent a claim to make a hook land, and never trust an unapproved brief. *Every claim line cites a confirmed fact id.*
- Showcase work is named, never described: no "real clients", "real brands" or "samples" unless `facts.md` says exactly that; pick pieces only from what the client's live site or gallery shows now, never from a raw media folder. *Labels are brand names only; the piece list matches the live gallery.*
- A new piece never reuses the last piece's motifs, characters or beats; ban them in the cliché dump (check: no pitch names anything from the previous film).
- Typing sounds are real recorded phone key clicks (letters softer; space, return and delete firmer), never synthesized tocks or a generic switch; the client picked a real iPhone recording over made-up sounds by ear (check: mix.py cuts hits from a recording).
- Typing on screen runs at thumb speed: 6 to 9 keys a second, never two keys closer than 85 ms, longer gaps between words and after a full stop (check: the median gap in keys.json is 0.11 s or more).
- A teaser built from flat vector cards with mask-rises, spring pops and a slow zoom reads as a template; shoot real objects (photo or AI still) with light and a camera move (check: name the physical material in every shot).
- Every film or teaser goes through film-path: script, board, then an animatic cut to the real voice and music, approved before any final animation (check: an animatic file and the client's OK are in the log before the first final render).
- The end card stays up long enough to read: at least 3 s after the last spoken word, 7 s at most (film-qa end-card fails outside 3 to 7 s).
