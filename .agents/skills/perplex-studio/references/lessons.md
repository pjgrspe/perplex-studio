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
30. **A moving chart label slid over the data, and a static one read as the label for the wrong area** (Pelloway's payoff date crossed the filled curve; "Hold your payment" floated beside the other plan). → Give moving labels their own clear lane, such as the strip under the baseline, and tie each label to its mark with a dot at the same x. → *Check: step through the whole data animation; no label touches a fill, and covering the legend text still leaves each label next to its own mark.*
31. **The first narrated mix had one line talking over the next, and music that jumped back louder than the voice between lines.** → Time lines from the spoken clips, not from guesses, and carry the whole music bed lower when there is a narrator. → *Check: `studio-voice.mjs make` exits 0, and the voice sits at least 8 dB above the music under every line.*
32. **Red paper on a blue sky had rough edges in the video but not in the stills** (video stores colour at half resolution, and the 720p export halved it again). → Export films with saturated red against blue at full 1080p or larger. → *Check: compare a full-size video frame with the still of the same frame, along a diagonal edge.*
33. **The guides told people to use tools that a normal install did not include** (the motion kit, the fonts, the worked examples). It only worked in our own repo. → Anything a guide refers to ships inside the skill folder. → *Check: copy only the skill folder into an empty project, run the commands in the guide, and make something.*
34. **Every score ended with a cliff:** the bass stopped after 1.4 s while the chord rang on, and the level fell 20 dB in a fifth of a second. A new agent noticed; our own checks only measured the last half second. → The closing chord fades as one, to the last sample. → *Check: measure the level every 0.2 s after the `end` beat; no step drops more than about 8 dB.*
35. **On a phone, the buttons covered the product** (the desktop picture was reused and cropped). → Frame the picture again for the tall screen, with the controls' area left empty. → *Check: on a 390 px screen the whole product is visible with every control on top.*
36. **We only learned how the skill feels to use by watching a new agent use it.** It found a render that timed out, two conflicting safe areas and a setup step that needed a person. → Before each release, give a fresh agent one short brief, the installed skill and nothing else, and fix what it reports. → *Check: the agent finishes without leaving the skill's own commands.*
37. **Gallery videos loaded fine in a desktop test but would fail on iPhones**: the host sent whole files, and Safari needs to ask for parts. → Test video hosting with a range request before sharing a link. → *Check: `curl -H "Range: bytes=0-99" <video>` answers 206.*

### Long command blocks pushed a phone page wider than the screen
- **Mistake:** the install command on the site sat in a flex row with `white-space: nowrap`. Flex and grid children default to `min-width: auto`, so on phones the command forced its whole section wider than the screen and the text ran off the right edge.
- **Rule:** any flex or grid child that holds unbreakable text (code, URLs, handles) gets `min-width: 0`, and on phones the code is allowed to wrap.
- **Check:** at 360, 390 and 430 px wide, no element's right edge goes past the viewport (`getBoundingClientRect().right > innerWidth`).

### A looping 3D clip flashed sharp on its first frame
- **Mistake:** the Spokewell loop started its 3D time at 0. The motion-blur shutter clamps sample times at 0, so frame 0 rendered with no blur and would blink once every loop. The first attempt also wrapped film time, which made the pedals jump each wrap.
- **Rule:** a seamless loop drives every moving part from one phase (0..1) whose motion has whole turns per loop, and starts its clock a full loop in, never at 0.
- **Check:** compare the first, middle and last frames of the clip: blur, pedal angle and lighting must continue across the wrap.

### The Reel's drops landed in the middle of a bar, so the flow felt wrong
- **Mistake:** the launch Reel's timeline was laid out in beats with no bars. The drop came at beat 6 (halfway through bar 2), and the break, the pull and the final hit were all off the bar line too. The music had to turn mid-phrase to follow the cuts, and the CEO heard it as "the flow isn't good" without being able to say why.
- **Rule:** lay out picture and score on bars (4 beats) first. Every seam goes on a bar line; every section lasts 2, 4 or 8 bars. Set up each drop the trap way: thin out across the bar before it, cut everything for the last half beat (the gap), then land kick, 808 and impact together on beat 1. Change the arrangement every 4 or 8 bars (add bells, rolls, a counter-melody), not on every cut.
- **Check:** every seam beat minus the first drop is divisible by 4, and every section length is 8, 16 or 32 beats.

### A sample tuned the wrong way played two octaves too high
- **Mistake:** in the score the music box's `root` was written as +3 when the sample is F#6, 21 semitones *above* A4. It played near A7 and read as a shrill tone. The soul chop and bells were also pushed an octave up, which made the voice sound sped up.
- **Rule:** give tuned samples a `note`, and let the engine work out the shift from each recording's measured pitch (`templates/beat/kit.json`). Never hand-write a root offset. Nothing goes more than 19 semitones above its recording, and no voice more than +9 (the approved Reel's chops sat at +8.4 and its bells at +17).
- **Check:** `studio-beat.mjs check <arrangement>` passes; it fails on both limits.

### The launch Reel said "just text it", but the product is a skill for AI agents
- **Mistake:** the Reel showed phone-style text bubbles and the line "Text it like you'd text a designer." PERPLEX Studio runs inside an AI coding agent, so the film promised an experience the product doesn't give. The CEO called it misleading.
- **Rule:** the film shows how the product is really used, in its real interface or a faithful generic version of it. A metaphor may simplify, but it must not change who does the work or where it happens.
- **Check:** someone who installs the product after watching does the same steps they saw on screen.

### A full-screen still sat on screen with nothing to say what it was
- **Mistake:** the lamp tile held full screen for about 1.6 s before the wall pulled back. With no label and no motion, a cold viewer couldn't tell what they were looking at, and the shot only made sense if you already knew the gallery.
- **Rule:** write for a viewer with zero context. Every shot answers "what is this?" through motion, a label, a line of voiceover or the shot before it. A held still needs a reason and a caption. By the end the viewer must know what the product is, who it's for, what it costs and where to get it.
- **Check:** watch muted as a stranger. At every 2-second mark, say in one sentence what is on screen and why. If you can't, add a label or cut the shot.

### A fresh agent built a whole brand without asking a single question
- **Mistake:** given a five-line brief that said "no brand yet", a fresh agent went straight to setup and design. It never asked whether the owner had a logo or colours to match, never offered the direction picker, and decided the look alone. The film kit said "if the user wants to choose, run init", so silence read as "you decide".
- **Rule:** with no brand files, the default is to ask, once and before any setup: is there an existing brand to match, do you want to pick a direction (the picker) or shall I decide, and anything the film must say that the brief lacks. Skip it only when the user said "you decide" or nobody can answer.
- **Check:** in a fresh run's log, the agent's first message to the user comes before any `studio-film.mjs start` and contains those questions, unless the brief waived them.

### A fresh agent's three scenes were the same shot in different light
- **Mistake:** in the first Five Lines run (Wrenwater), every scene framed the same warehouse from the same distance; only the time of day and the painted words changed. The end card then held still for 5 seconds. It looked lovely in stills and like one slow shot in motion. The agent also never offered the real-sample score, because the film guide only described the synth.
- **Rule:** each seam changes the shot size, the angle or the subject. The end card keeps moving. The film kit's first questions include the music kit when it isn't installed, and a `score.mjs` beside the film renders through `studio-beat` automatically.
- **Check:** on the contact sheet, no two scenes share the same framing; nothing on screen is frozen for more than 2 seconds.

### The picker showed generic templates, so the user couldn't choose
- **Mistake:** in the second Five Lines run the agent wrote four good directions for a water taxi Reel, but the picker drew its built-in poster archetypes ("Gallery Sequence · Atmospheric Hold", a circuit board, filler words) beside an old campaign form (DM keyword, streetwear accent). The CEO: "it's hard for me to choose since it's not even related to the goal."
- **Rule:** a direction is chosen by seeing and hearing the real deliverable. Each direction carries a preview the agent made for this business (the key frame with the real subject, headline and price, in that palette and type) and, when the sample kit is installed, a short loop of its music. The picker shows only what matters for the choice.
- **Check:** cover the direction names. Can someone still tell what is being sold and how each option would look and sound? If not, the previews are generic.

### A missing video clip rendered as an empty tile
- **Mistake:** while moving the films onto PERPLEX Render, the engine guessed the wrong public folder, so every `<OffthreadVideo>` frame request failed. The film still rendered: the clips were simply blank, and only the timing (20 seconds a frame) gave it away.
- **Rule:** a clip or picture the film asks for and cannot get is an error, not an empty box. PERPLEX Render now stops the render when an `<OffthreadVideo>` frame cannot be decoded, and names the file.
- **Check:** after a render, look at one frame from every scene that plays a clip; `studio-film.mjs check` should show the footage, never a dark tile.

### Replacing a film's score with generic real-sample music made it worse
- **Mistake:** all 13 gallery scores were rewritten as new real-sample pieces in "fitting" genres. Every hit was in sync, yet the CEO preferred the originals: they were composed together with the picture, and the new ones read as generic songs. Effects used as music (static bursts, half-second station snippets, a vinyl-stop and static tail) read as "random noises".
- **Rule:** never replace a score that was written for its picture. Improve it: keep the melody, structure and hits, and upgrade the sound (real drums under the groove, a better mix). No noise effects as transitions or endings; end on a chord or hit that rings out. When a new bed is needed, let the client audition two or three by ear before arranging.
- **Check:** A/B the change against the original on the picture, and ship it only on the client's listen. A measurement can't stand in for that.

### Streaky fake water ruined the agent's best close-up
- **Mistake:** the second Five Lines run faked its harbour reflection with stretched noise. In the close-up the water under the boat read as hair or static, and the CEO spotted it at once in the Product Hunt film. That shot had to be cut and replaced with the run's strongest real shots, because touching up the agent's output would break "made by the agent".
- **Rule:** water is a softened planar reflection with gentle ripples (spatial-3d.md, "Water That Reads as Water"). When a film shows an agent's real output, show its strongest real moments; never repair them silently.
- **Check:** a full-size still of any water at phone size reads as calm water at a glance.

### A borrowed clip ran into its own next scene for six frames
- **Mistake:** the launch Reel showed a slice of the Volt Reel. The slice ran past the end of the route-loop scene, so the run club's "pace" screen flashed for 0.2 s before the next world wiped in. It read as a bug.
- **Rule:** when a film borrows a window of another film, the whole window, including the overlap under the outgoing transition, must sit inside a single scene of the source.
- **Check:** scene-detect the render (`ffmpeg ... select='gt(scene,0.25)'`). Every cut must be one you planned.

### A reveal fixed to the screen broke when the globe was dragged
- **Mistake:** the site's globe drew its grid and coast with screen-space wipes (left to right, clockwise round the screen). When a visitor dragged the globe mid-drawing, the land slid under the fixed wipe and the lines looked cut off.
- **Rule:** anything a visitor can move or rotate is revealed in its own coordinates, such as longitude, latitude, or angle on the body. Use screen-space wipes only for things that never move, like the guides.
- **Check:** render the drawing at two different rotations at the same moments. The drawn lines must sit on the same land in both.

### End-card text was set for a globe with no outer ring
- **Mistake:** the new drawn globe's outer ring reached past the old circle, and the end-card headline overlapped it.
- **Rule:** when you swap the art under a layout, re-measure the art's real bounds, including halos, rings and guides, and keep a clear gap of at least 40 px.
- **Check:** look at a full-size still of the last frame for any overlap.

### A cute prompt read as fake
- **Mistake:** the launch Reel opened on the typed ask "Make my bike van look famous." The CEO asked "what kinda prompt is that": nobody briefs a designer like that, and it clashed with the plain asks in the rest of the Reel.
- **Rule:** prompts shown on screen are real, plain asks that name the deliverable and the business ("3D film for my bike repair van"). Never use slogans, jokes or vague goals like "make it pop" or "look famous". The prompt must match the label of the piece it produces.
- **Check:** read every on-screen prompt next to its "Made by the agent" label. Each one names what that label delivers.

### iPhones drew video controls over a background loop
- **Mistake:** the site's hero worlds are muted, looping, autoplaying videos with no controls. iOS Safari still drew its own play, pause and skip-10 overlay on them, so a designed hero looked like a broken player.
- **Rule:** on touch screens, background clips play out of sight and are painted onto a canvas. CSS that hides the controls fixed Safari but not Firefox on iPhone, and no browser can put controls on a canvas. Desktop keeps the plain video with its controls hidden. A first touch starts playback when Low Power Mode blocks autoplay.
- **Check:** open the page on a real iPhone in Safari and Firefox, once with Low Power Mode on, and tap the hero. No player controls appear.

### A page film rendered frozen on its first frame
- **Mistake:** the Spokewell Reel was re-rendered at full size with `--time "f/30"`, but its page reads its clock in frames. Every frame came out as frame 0, and the render still reported PASS.
- **Rule:** before rendering a page film, read how its `draw(t)` counts time (frames or seconds) and set `--time` to match. A PASS only means frames were written, not that they moved.
- **Check:** make a contact strip of every 60th frame (`ffmpeg -vf "select='not(mod(n\,60))',scale=135:240,tile=8x1"`) and look at it. Every tile should be different.

### Every launch-day post was the same Reel
- **Mistake:** the launch-day calendar gave LinkedIn, Facebook, TikTok and both Stories the same launch Reel. The CEO: "Not all should be the launch reel, right?"
- **Rule:** each platform gets its own piece on the same day, in its native format: a document for LinkedIn, an album or carousel for Facebook, a vertical film made for TikTok, designed Story frames. The hero film lives in one place.
- **Check:** on any day with more than one post, list each post's asset. No file appears twice unless one post is a reshare.

### Teasers counted the showcase as a fixed set
- **Mistake:** The pre-launch teasers were numbered "1 / 6" and each one sold a single showcase world. That told people the studio makes six things, when the showcase pieces are only examples and it makes any world you can describe.
- **Rule:** Showcase pieces are proof of range, never the product. Don't number them, count them ("six worlds") or give one piece a whole post when the point is breadth. Cut across many different pieces, change the mix each time, and keep the line on what the user can make.
- **Check:** Before shipping a teaser or launch series, read every on-screen line and caption: any count of pieces, "1 of N", or a post about one piece alone gets rewritten.

### A teaser printed a reveal date that wasn't final
- **Mistake:** Every teaser carried "21.12" on screen and "Revealed 21 December" in the caption, and the Story used a countdown sticker, while the date could still move. One change would have made ten posts wrong.
- **Rule:** Until a date is locked, teasers say "Soon." and never print a date, count days, or promise a cadence ("one a day"). Captions too.
- **Check:** Search every teaser frame and caption for digits, month names and "a day" before delivery.

### A teaser used the launch film's fast track and froze on its last frame
- **Mistake:** The teaser borrowed a slice of the upbeat launch soundtrack and its picture stopped moving after 3 seconds, holding a still for the rest.
- **Rule:** A teaser builds anticipation: slow tempo or no drums, sustained low notes, a swell and a riser into one hit for the payoff line. The picture keeps moving to the last frame, timed so its big moment lands on the hit.
- **Check:** A contact strip with no two identical frames, and the score's hit on the payoff line's first frame.

### Overlay PNGs came out at 1.5x and the text landed off frame
- **Mistake:** The browser's device scale changed between sessions, so the screenshot overlays saved at 1620x2880 instead of 1080x1920. ffmpeg overlaid them unscaled and the text sat too low or off the frame.
- **Rule:** Check every screenshot overlay's pixel size before compositing, and scale it to the video size (or set the page's device scale to 1).
- **Check:** Print each overlay's size next to the video's; a contact strip at the text's timings shows the text in place.

### A drawn Reel looked like every other AI animation
- **Mistake:** In a test for a real museum, the "5 reasons to visit" Reel was drawn from flat code shapes: gradient blobs for flowers on straight green sticks, a plain grey moon, a figure made of flat blocks, centred serif text, and a "1/5" list template. It checked clean, but the CEO: "it felt cheap, like the usual Claude animation things." The same run's film cut from the museum's own footage was far stronger.
- **Rule:** Flat vector shapes with default gradients are the look of generic AI animation, so never ship them as the picture. When the client has real photos or footage of the thing people buy, use it. When drawing is the right call, give it a material and a tradition that belong to the brand (ink and colour on paper for a Korean legend, print texture, real light in 3D), with grain, edges and shading. A list format ("5 reasons", "1/5") is a fallback, not an idea.
- **Check:** Look at one full-size frame per scene and ask: could this frame come from any other brand's AI-made Reel? If yes, change the material or the source before showing anyone.

### A real business's Reel was a slideshow of its photos
- **Mistake:** In a test for a real museum, the first Reel set the venue's photos one after another with type on top. Nothing moved inside a picture, so it read as a slideshow.
- **Rule:** Photos are never shown flat in a film. Give each one its own move: a push to a detail, parallax between a cut-out subject and its ground, a mask opening onto the next. Better still, use the client's own footage.
- **Check:** On the contact sheet, every scene's first and last frames differ by more than the text.

### A 44 s voiceover set the film's length and the end card froze for 10 s
- **Mistake:** The narration was written first and ran 44 s, so every version of the film (four of them) was stretched to fit it and ended on a card held 8 to 12 s. Re-rendering never fixed it, because nothing measured it.
- **Rule:** Set the film's length before writing any words (a Reel is 15 to 30 s), then write the voiceover to fit. The end card holds 4 s at most.
- **Check:** `studio-film.mjs render` ends with the film checks; `end-card` and `length` must not FAIL or WARN without a reason given to the user.

### The same faults survived six films because the checks only looked at stills
- **Mistake:** Across six films for one business the agent shipped smeared transitions, a black flash, sound that dropped to near silence mid-film and long end cards, version after version. Its contact sheets showed none of them.
- **Rule:** Every render runs `film-qa.mjs`, which measures blur, blank frames, holds, the end card, length, the name and the sound. A FAIL is fixed before anyone sees the film.
- **Check:** The last lines of the render say `PASS: <file>`, or the reply to the user lists each WARN and why it stays.

### Footage from the client's posts carried another company's watermark
- **Mistake:** A clip trimmed from the museum's Reels showed the production company's name across the top, and it stayed in three versions.
- **Rule:** Use footage only from the client's own channels, look at every frame of each clip for watermarks and other logos, and crop or drop. Other people's posts are reference only.
- **Check:** One full-size frame from the start, middle and end of each clip, looked at before it goes in the film.

### Trimmed clips from edited Reels hid cuts and flashed five shots in two seconds
- **Mistake:** Clips were trimmed from the brand's finished Reels by time alone, so a 2.6 s trim contained a cut, and fast-cut teasers trimmed into 1-bar slots flashed shot after shot under narration. Some crops also missed the subject's face.
- **Rule:** Run scene detection before trimming and trim inside one shot. Under narration, use 2-bar continuous takes from the slowest-cut source, and centre the crop on the face, panning when the subject moves.
- **Check:** `ffmpeg -vf "select='gt(scene,0.22)',showinfo"` on each clip shows no cut, or a cut exactly on a bar line.

### Cut-outs of the brand's art slid past a 3D camera looked like stickers
- **Mistake:** For an "animated" version, the brand's illustrations were cut out of their videos and set on planes under a moving camera. The CEO: "doesn't look good". Soft edges from compressed video made it worse.
- **Rule:** To animate in a brand's art style, draw the world in code after the brand's art (its line, palette and proportions), rig the characters (breathe, blink, cloth and hair in wind, a walk), give them a different pose in each shot, and show a 5 s style test before the full film.
- **Check:** An approved style-test clip exists before the full build, and no two shots show the character in the same pose.

### Logo art carried its own subtitle and its own background
- **Mistake:** A client's logo image had its subtitle low in the square and a background a shade off the sky behind it. Placed by its box, the subtitle hit the headline and a dark disc showed around the logo.
- **Rule:** Place logo art by where its ink ends, and make the colour behind it the logo file's own background (sample it). Fade scenery into a text area with a gradient, never a flat panel.
- **Check:** A full-resolution still of every frame that holds the logo, looked at before delivery.

### Small labels vanished over bright photos
- **Mistake:** Small white page labels on a carousel sat straight on white lanterns and a yellow sky.
- **Rule:** Small text over a photo always sits on a scrim or a soft band in the brand's dark colour.
- **Check:** Downscale each slide to 480 px wide; every label is still readable.

### The agent borrowed an example's main object and made six pieces for one brief
- **Mistake:** Told to study the closest example, the agent read the whole Sandlark source and ended its own event Reel on a fanning ticket, Sandlark's object. It also downloaded about nine of the client's Reels for research and made six films when the brief was an ad and a poster.
- **Rule:** Read only an example's shot plan and take one method, never its main object. Look at 3 or 4 of the client's posts. Make what was asked and offer more in one line.
- **Check:** Before building, name the film's main object and confirm no example is carried by the same kind of object; count the deliverables against the brief.

### A Reel and seven posts for one caterer all used one template
- **Mistake:** In a test for a real caterer, every scene of the Reel and every post had the same orange ground, a headline at the top and a round photo in the middle; only the photo changed. Every automatic check passed, and the set still read as a template ad.
- **Rule:** A brand shares palette and type across a set, never one layout. Change the composition from scene to scene and post to post (full-bleed close-up, a wide from above, the person big, type alone, a grid). Measurements can't see this; look for it.
- **Check:** Put the scenes (or the posts) side by side as thumbnails. If three in a row have the same framing and ground, rebuild one of them.

### Dishes cut from the client's posters went blotchy when enlarged
- **Mistake:** The only pictures were 300 to 600 px crops of the caterer's flattened social posters. Blown up to fill a 1080 px slide, the lechon turned into blotches of flat colour.
- **Rule:** Check each photo's pixel size before layout. Never show it larger than its source (2x at most, with the dither softened). When posts are all there is, ask the client for the original photos before building.
- **Check:** One still per photo at 100% zoom: no stair-stepped colour bands or blocks.

### A brand device drawn as a round crop read as a template
- **Mistake:** The caterer's logo mark is a plate, so the plate was meant to carry the film, but it was drawn as a round photo crop with a thin white ring. It looked like any promo's circle frame.
- **Rule:** When an object carries a film, give it its real material: a shaded rim, a contact shadow, the surface under it.
- **Check:** Cover the content inside it; the shape alone still reads as the object.

### The reviewer called part of the client's logo a mistake
- **Mistake:** The studio's review said a cursor "covered the logo's A" on the end card. The caterer's wordmark uses a cursor as its A; it was the logo itself.
- **Rule:** Before reviewing a client's piece, look at their logo and posts closely enough to know which marks are theirs.
- **Check:** Every note about the logo names what the logo really looks like.

### A caption tagged a city nobody had confirmed
- **Mistake:** The caterer's captions carried #QuezonCity, but no source the agent read said where the kitchen is; the brand file said only Metro Manila.
- **Rule:** Every fact, place and hashtag in a caption comes from a source you read.
- **Check:** For each place name or location tag, point to the page that says it.

### A score built from samples was rejected: "use real music"
- **Mistake:** For a caterer's holiday Reel the agent composed a Christmas party track from the sample kit, as the skill said to. The CEO: "i really don't like the score, use real music or like better music."
- **Rule:** For client work, offer finished, produced tracks first: 2 to 4 royalty-free tracks with a licence that allows commercial use, each cut to the film with `studio-beat.mjs fit`, one copy of the film per track, picked by ear. A composed score is for when they ask for an original or no track fits. Credit the track in every caption and keep a licence note in the delivery folder.
- **Check:** Before the score is final, the user has heard the candidates and picked one; the licence note and the caption credit exist.
