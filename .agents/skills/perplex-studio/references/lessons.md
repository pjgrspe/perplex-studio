# Lessons Log: Mistakes We Already Made

Read this before planning any campaign, and again in `verify`. Every entry is a real mistake caught in review, the rule it became, and how to check for it. **When a review catches something new, add an entry here in the same turn as the fix.** One line of rule beats a paragraph of story.

Format: **Mistake** → **Rule** → *Check*.

---

## Concept and copy

1. **The viewer couldn't tell what was being sold** (a band's single, presented as abstract art). → Every piece is a recognizable product or service with an audience and a CTA (price, Shop, Download, Book, Try free). Say what it is in the first 2s. → *Check: cover the visuals; does the copy alone name the product, the benefit and the action?*
2. **The selling point was a negative** ("without the app"). → Lead with what the buyer gets; put "no X" in a supporting line, if anywhere. Modern buyers expect connectivity; make extras optional, not absent. → *Check: does the headline name a benefit, not a missing feature?*
3. **The SaaS UI looked "basic and AI."** → Art-direct product UI like a real product: real chrome, real names, real data, one accent, a single dominant idea per frame ("one big number"). → *Check: would a designer at that company believe this is a screenshot of their app?*

## Layout and type

4. **Text overlapped rings and frame edges because sizes were guessed.** → Never eyeball hero type. Use `layoutStack` / `fitInCircle` / `fitSize` (layout-craft). Text inside a shape fits the shape's clear area with padding. → *Check: every settled frame, no ink touches a stroke, an edge or another block.*
5. **Uneven spacing: labels crowded headlines, groups had no separation.** → Space by ink using `GAP` tokens; group gaps scale with the larger line. → *Check: adjacent gaps differ unless the items are siblings.*
6. **A line broke leaving one word alone** ("dial" on its own row). → Break lines by hand between phrases, or fit to width. → *Check: no orphan words in any hero line.*
7. **`gap: "0.24em"` on a flex row collapsed to ~4px** (em resolves against the container, not the text). → Use px gaps, or put the font size on the container. → *Check: words in karaoke or flex rows have visible spaces.*
8. **An overlay covered the key information** (the toast sat on the launch date). → Toasts, badges and captions go where they cannot cover the subject of the shot. → *Check: in the shot's final frame, is the thing the shot is about fully visible?*

9. **A unit floated far from its number** ("60      kg") because it sat after a slot pre-sized for the widest value. → Pre-size the slot so the roll never reflows the line, but anything after it (a unit, a label) follows the ink width of the value on show, interpolated during the roll. → *Check: in the frames before and after every roll, the unit sits one normal space from the number.*
10. **An eyebrow label sat on top of its headline** ("GROUP PACE PER KM" ~15px above a 300px "5′30″") because the gap scaled with the eyebrow's tiny cap. → A small label ABOVE a big line uses `GAP.eyebrow` with `scaleBy: "max"`, so the gap follows the headline. → *Check: every eyebrow has at least a quarter of the headline's cap height of clear space below it.* Same trap the other way: a CTA under a small mono line got a label gap measured from that tiny line (~12px), while the who/when pair above it got a group gap. → Gap = relationship: lockup/label inside a unit (who + when), group before the CTA. → *Check: read each gap as "these belong together" or "new idea"; the CTA always has the larger gap above it.*
11. **Fake UI data broke its own sequence** (a week strip ran 4, 6, 7). → Generate dates, totals and sequences from one source and read them back like a user would. → *Check: dates follow the calendar, sums add up, before/after values match the story.*

## Camera and motion

12. **A 3D plate was slid sideways in the layout and its edge showed as a band;** a fade over a close-up cut through the product. → Frame products with the 3D camera (`px`/`py` pan, presets), never by translating the rendered image. When a close shot is taller than the free area, switch to a split layout with a deliberate edge. → *Check: no plate edge, seam or fade crosses the product or shows inside the frame.*
13. **Panning the 3D camera showed past the backdrop** (a dark corner where the cyclorama ended). → Before framing, make sure the set is larger than any framing you will use: extend the sweep up and out, then pan. → *Check: every corner of every plate shows lit backdrop, not scene background.*
14. **Text vanished for four frames during a colour flood** (its colour flipped ink-ward on the first frame while the ground was still ink). → On a colour flood, text holds a colour that contrasts with BOTH ends of the flood. Interpolating text and ground toward each other creates a crossover frame where they match. → *Check: step every frame of each flood; the text never matches its ground.*
15. **Generic motion** (word rises, a punch on every beat, fades). → Shot plan first; every seam has a cause; 3–5 seam types; accent bars, not beats (motion-craft). → *Check: the contact sheet shows a different handoff at each seam.*
16. **The camera zoomed toward an element near the edge and showed empty canvas.** → Clamp the camera so a zoomed surface always fills the frame; a surface smaller than the frame at that zoom must be centred, or zoom more. → *Check: no frame shows canvas past the edge of a zoomed window or card.*
17. **A highlight passed too fast to read** (the dial's Editorial step). → Readable states hold at least `max(1.2s, 0.3s per word)`; a highlighted option holds at least about 1s. → *Check: step through the frames; can you read every state?*
18. **The drag stuttered like a low frame rate** (detents eased into every day column, and the cursor rode along). → A cursor and the thing it carries move on ONE continuous curve. Show snapping with a ghost or drop preview, and settle only on release. Stepped motion is allowed only as a deliberate register (`<Posterize>`), never by accident. → *Check: sample the gesture's position every frame; the velocity never drops to zero mid-gesture.*
19. **The film opened on black frames.** → Frame 0 shows content; entrances start slightly before 0 or from a visible state. → *Check: frame 0 is a usable poster.*

20. **Map labels jumped off their pins for single frames during a camera zoom** (SVG `<text>` with `letterSpacing` inside a CSS-scaled camera), and a contact sheet sampled every 24 frames hid it. → Labels that track world points render as HTML in screen space, positioned through the camera transform each frame (constant size, crisp); no SVG letter-spacing under a transform. → *Check: step EVERY frame of each camera move (or a 1-frame strip of it), not a sampled sheet.*

## Audio

21. **Every film had the same background music.** → Each piece gets its own score: dial, style, key (`rootHz`), BPM, `seed` and `sections`. → *Check: chroma (Pearson) against EVERY existing film is at most about 0.35; sweep `rootHz` candidates and keep the one with the lowest worst case.*
22. **`"seed": "halo-static"` silently became NaN.** → Seeds are integers. → *Check: cue sheets validate; `seed` is a number.*
23. **Music felt random and the timing felt off** (user). Causes: six of eight sheets gave a riser's START time when the engine reads it as the LANDING, so swells died 0.2 to 0.5 s before their hits; sections switched layers mid-bar and chopped sustains; drops entered mid-progression; scores stopped instead of ending; tactile melodies were per-note random; Ledgerly's hits sat between beats (picture cut in seconds at 116 BPM). → Risers land on hits (validated), sections restart the phrase on the hit beat and let notes ring, every film has an `end` button, leads play a composed seeded motif, and BPM is chosen so picture hits sit on beats. → *Check: cue sheet validates (riser lint), every hit is a section or cue on a beat, there is an `end`, and a spectrogram shows each riser sweeping INTO its hit.*

## Process

24. **We shared before checking.** → Before sharing anything, run the review gates: motion-craft §9, layout-craft §6, then this file. Look at the contact sheet and at least one full-size frame per scene. → *Check: you can name what you inspected.*
25. **A commit went out with a failing test** (tests and commit chained with `;`, so the commit ran anyway; a template test pinned a formula the change had generalised). → Gate the commit on the tests (`node --test ... && git commit`); when a change legitimately alters a pinned value, update the test to assert the new contract and its defaults, never delete the check. → *Check: the test summary reads `fail 0` in the same command that commits.*
26. **A redrawn illustration (Oro's croissant) shipped to review looking worse than the one it replaced.** I judged it alone, never next to the original. → When replacing hand-built art, render old and new side by side in a scratch composition, at the same scale, on the same paper. Swap only if the new one is clearly better; otherwise keep the original. → *Check: a side-by-side image exists, and you can say what the new version does better.*
27. **Brask's prices counted up, so the film showed "$2" and "$4" for drinks that cost $6 and $5**, and its first latte art was three stacked circles (a snowman). → A price, date or time appears at its real value; only count quantities whose in-between values are true (distance, progress). Build illustrations from how the real thing is made, not from a pile of primitives. → *Check: pause on any frame and every number on it is true; show the drawing without its label and it still reads.*
28. **A headline claimed more than the picture showed** ("Every room gets the sun" over a plan whose bathroom faces north; "Sunrise" on a clock reading 7:29). → Read each line against the picture behind it and cut any claim the picture contradicts. → *Check: for every claim on screen, point to where the frame shows it.*
29. **CI failed on 16 pushes in a row and nobody noticed**: new skill files were missing from the installers' file lists, and commits were gated on one test file while CI runs the whole suite. → Gate every commit on `npm run verify`, not a single test file. A new file in the skill or in `remotion/src/studio` goes into `install.sh` and `install.ps1` in the same commit. → *Check: `npm run verify` exits 0 before the commit, and `gh run list` is green after the push.*
