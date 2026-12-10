# Lessons: mistakes we already made

Read this before planning and again before delivering. Each line is a rule learned from a real review, then *how to check it*. The rules for pictures, footage, length, music and delivery live in [film-kit](./film-kit.md), and the film checks (`film-qa.mjs`) enforce the ones a measurement can see. They are not repeated here. Why each rule exists: [lessons-archive](./lessons-archive.md), only when you need it.

**Adding one:** when a review catches something new, fix it and add one line here in the same turn: the rule, then *the check*. Put the story in the archive if it matters.

## Concept and copy
- Every piece names a real product or service, its audience and an action (price, Shop, Book, Try free) in the first 2 s. *Cover the visuals: does the copy alone name the product, the benefit and the action?*
- Lead with what the buyer gets, never a missing feature ("without the app"). *The headline names a benefit.*
- Product UI is art-directed like a real product: real chrome, names and data, one accent, one big idea per frame. *Would a designer at that company believe it's their app?*
- Every claim on screen is shown by the picture behind it, and every price, date or time appears at its real value (never counted up through false values). *Pause anywhere: every number is true; point to where the frame shows each claim.*
- Fake data comes from one source and adds up (dates follow the calendar, sums match, before and after agree). *Read it back like a user.*
- Show how the product is really used; a metaphor may simplify, never change who does the work or where. *Someone who installs it after watching does the steps they saw.*
- Write for a viewer with no context: every shot answers "what is this?" through motion, a label, a line or the shot before. *Watch muted as a stranger; say what's on screen every 2 s.*
- Each platform gets its own piece in its native format on the same day; the hero film lives in one place. *No file appears twice on a day's posts unless it's a reshare.*
- Until a date is locked, teasers say "Soon" and never print a date, count days or promise a cadence. *Search teaser frames and captions for digits, month names and "a day".*
- A teaser builds anticipation: slow or no drums, sustained low notes, a swell into one hit on the payoff line, and the picture keeps moving to the last frame. *No two identical frames; the hit lands on the payoff line.*
- Before reviewing a client's piece, know their logo and posts well enough to tell which marks are theirs. *Every note about the logo describes what it really looks like.*

## Layout and type
- Never eyeball hero type: `layoutStack`, `fitInCircle`, `fitSize` (layout-craft). Text in a shape fits its clear area with padding. *No ink touches a stroke, an edge or another block in any settled frame.*
- Space by ink with `GAP` tokens; a gap says "belongs together" or "new idea". A small label above a big line uses `GAP.eyebrow` with `scaleBy: "max"`; the CTA always has the larger gap above it. *At least a quarter of the headline's cap height clears every eyebrow.*
- Break hero lines by hand between phrases. *No orphan words.*
- Flex and grid gaps in px, never em (em resolves against the container). *Words in flex rows have visible spaces.*
- A unit or label after a rolling number follows the ink width of the value on show. *One normal space between number and unit before and after every roll.*
- Toasts, badges and captions never cover the subject of the shot. *In each shot's last frame, its subject is fully visible.*
- Moving chart labels get their own lane and a dot tying them to their mark. *No label touches a fill during the animation.*
- When the art under a layout changes, re-measure its real bounds (halos, rings, guides) and keep 40 px clear. *Full-size still of the last frame.*
- Screenshot overlays are checked for pixel size before compositing (device scale can save them at 1.5x). *Each overlay's size matches the video's.*

## Camera and motion
- Shot plan first; every seam has a cause; 3 to 5 seam types; accent bars, not beats (motion-craft). *A different handoff at each seam on the contact sheet.*
- Frame 3D products with the 3D camera, never by sliding the rendered image; make the set bigger than any framing before panning. *No plate edge, seam, dark corner or fade crosses the product.*
- A zoomed surface always fills the frame: clamp the camera, or centre what is smaller than the frame. *No canvas shows past a zoomed card.*
- On a colour flood, text holds a colour that contrasts with both ends. *Step every frame of each flood.*
- Readable states hold 0.3 s per word + 1 s; a highlighted option about 1 s. *`film-qa.mjs --text` passes and you can read every state stepping through.*
- A cursor and what it carries move on one continuous curve; show snapping with a ghost and settle on release. *Velocity never drops to zero mid-gesture.*
- Frame 0 shows content, never black. *Frame 0 works as a poster.*
- Labels that track world points render as HTML in screen space, placed through the camera each frame. *Step every frame of each camera move, not a sampled sheet.*
- A seamless loop drives everything from one phase with whole turns per loop, and starts its clock a full loop in. *First, middle and last frames continue across the wrap.*
- A borrowed window of another film, including the overlap under its transition, sits inside one scene of the source. *Scene-detect the render: every cut is planned.*
- Anything a visitor can drag or rotate is revealed in its own coordinates, never with a screen-space wipe. *Render the reveal at two rotations: the lines sit on the same land.*
- Water is a softened planar reflection with gentle ripples (spatial-3d). *At phone size it reads as calm water.*
- A page film's `--time` matches how its `draw(t)` counts time; a PASS only means frames were written. *A strip of every 60th frame shows every tile different.*
- When replacing hand-built art, render old and new side by side at the same scale, and swap only if the new one is clearly better. *You can say what the new one does better.*

## Finish and AI footage
- Mechanical checks can't see "cheap": the self-review names the cheapest-looking frame and defends it, and any hard FAIL in ideation-craft §7 sinks the draft. *The hand-off names that frame, its time and why it's worth full price.*
- One world for the whole film: never cut from live action or a photo to code-drawn cards. *Every scene on the contact sheet shares the same light, surface and lens.*
- Words live on physical objects in the footage, made from real textures; the slop signature (noise paper, filter-stamped type on flat colour, tipped-in photos with drop shadows, the same pop-in on every card, fact lists as text) is rework. *Search each frame for the five signs by name.*
- A printed or pressed mark is baked into the `--last` frame, never composited over moving footage. *Step the reveal frame by frame: the mark is revealed by the action, never fades or slides in.*
- One continuous action is shot as a chained one-take: each `--first` is the previous end frame, each `--last` a composited end frame. *Every join, stepped at full frame rate, shows no jump in light, position or grain.*
- Lock the hand and objects in every prompt ("bare wrist, no watch, no jewellery, same sleeve"). *A side-by-side of every shot shows the same hand, sleeve and objects.*
- Design the final flat lay first (surface fills the frame, centred, on a grid, one reading order) and build earlier frames by removing objects; pick the base plate for the whole sequence. *The director saw the final layout before any paid video.*
- Read time sets the length: 0.3 s per word + 1 s settled per text shot, counted before the length is chosen. *`film-qa.mjs --text` passes.*
- Budget the chain, not one shot: n shots × about $1.25 with a 480p test when the idea is one continuous action; posts are crops of the film's world. *The quality budget lists every shot with its test and final.*
- Music is no-credit and has no Content ID claim (the Pixabay flag), never stock-recognisable; downloads get one explicit yes. *The hand-off names each track, its licence and the yes.*
- Sound effects are real CC0 recordings from Freesound, placed on the frame of contact, never synthesised hits. *Step the contact frames with the waveform: each hit starts on its frame.*
- Never bake a poster over a frame 0 that carries the hook; run 1080p generations one per call, never two writing the same spend log at once. *Frame 0 still shows the hook after the bake; every generation has its line in `spend.json`.*

## Sound
- Every film gets its own sound; never reuse a bed. With a composed score, vary key (`rootHz`), BPM, `seed` and sections. *Chroma against every other film is at most about 0.35.*
- Lay picture and score out on bars: every seam on a bar line, sections of 2, 4 or 8 bars, drops set up with a thinned bar and a half-beat gap. *Every seam beat minus the first drop divides by 4.*
- Risers land on their hits, sections restart the phrase on the hit beat, and every score has an `end` that fades as one chord to the last sample. *Level every 0.2 s after `end`: no step over about 8 dB.*
- Seeds are integers; tuned samples get a `note`, never a hand-written root; nothing above +19 semitones from its recording, no voice above +9. *`studio-beat.mjs check` passes.*
- Never replace a score written for its picture; improve its sound. No noise effects (static, vinyl stops) as transitions or endings. *A/B on the picture; ship on the client's listen.*
- Narration is timed from the spoken clips, with the music carried lower under it. *`studio-voice.mjs make` passes; voice 8 dB over music under every line.*

## Web and video delivery
- Flex and grid children holding unbreakable text get `min-width: 0`, and code may wrap on phones. *At 360, 390 and 430 px nothing runs past the viewport.*
- On a phone, frame the picture again for the tall screen with the controls' area left empty. *At 390 px the whole product shows with every control on top.*
- On touch screens, background loops are painted onto a canvas so iOS draws no player controls. *Real iPhone, Safari and Firefox, Low Power Mode on: no controls.*
- Video hosting answers range requests. *`curl -H "Range: bytes=0-99" <video>` returns 206.*
- Saturated red against blue exports at full 1080p or larger (video halves colour resolution). *Compare a video frame with its still along a diagonal edge.*

## Process
- Before sharing, run the review gates: motion-craft §9, layout-craft §6, this file, one full-size frame per scene. *You can name what you inspected.*
- A clip or picture the film asks for and can't get is an error, never an empty tile. *One frame from every scene that plays a clip shows footage.*
- Anything the agent must know before its first message (the questions, the music choice, never recommending "you decide") lives in SKILL.md, not in a reference it reads after asking. *The first message's questions match SKILL.md rule 1.*
- A Reel is composed for 9:16, never the carousel's 4:5 layout stretched; the pieces of a set tell different angles. *No Reel frame has a headline on top, a small picture mid-frame and empty ground below.*
- A product hand-drawn as flat vector shapes looks cheap even when the idea is good: use the client's photo, a Stage3D render with real materials, or a marked placeholder. *No hero product is built from SVG paths and gradients.*
- A 1.5 fps contact sheet hides animation bugs: check every transition and action at 6 fps for flicker, pops, props leaving frame and uncaused crop jumps. *A 6 fps strip of each transition was looked at before delivery.*
- One example score anchors every original score to its genre: pick genre, tempo and instruments from the brand first and read the example for file format only. *The score's genre is named in the plan with a reason from the brand.*
- A script that does not know a flag must print usage and exit, never start: `studio-picker --help` opened the old preset page in the client's browser. *Every script answers --help without side effects.*
- Given only "use an open-licence font", the agent picks the most-used free fonts and every brand looks generic: type comes from the lettering around the business, per type-craft. *The display face is not on type-craft's list and the direction names its type idea.*
- A repeating CSS stripe pattern as paper or wood texture looks fake up close: use a real texture image or fine noise grain. *No background texture is a repeating-linear-gradient.*
- "Illustration drawn with craft" became a loophole: the kakanin test painted bibingka in canvas code and it looked fake. Never draw the product or food; use a photo, Stage3D or a marked photo placeholder unless the client picked an illustrated look. *No product or food is drawn in SVG, canvas or CSS.*
- An exception the agent judges for itself ("fine when done with craft") becomes a loophole: tie every exception to a decision the client made or a check a script runs, never to the agent's own taste. *No rule in the skill has an exception the agent can grant itself.*
- The picker filled unset fields with generic defaults (an invented handle, a "commercial" dial, Plex Mono, "editorial studio photography"): a script never invents client facts or style; leave the field empty and say "not set". *brand.tokens.json holds nothing the client or the chosen direction didn't give.*
- The photo-slot rule overcorrected: the kakanin Reel was 12 of 18 frames of empty brown boxes. A slot fills at most a third of a frame; if the idea needs the product full-frame, ship stills and a shot list now and the Reel after the photos. *No delivered frame is mostly placeholder.*
- Tagalog copy was English translated into textbook words (kadalasan, sinimulan, buong taon); Manila audiences speak Taglish. Write as the audience talks, from the client's own words, and have the client read every non-English line before it is final. *The hand-off lists non-English lines with a gloss and asks the client to fix them.*
- Signs and tags were lit like app cards (same soft shadow straight down, corner shine blob, centred glow): one light per scene, every shadow derived from it, tinted, with contact and cast parts. *studio-film check prints no WARN light lines, or the hand-off says why.*
- The Imprint tee Reel went straight from a shot list to a build: stills with slow pushes and rising text, a slideshow the CEO called "super basic edits". Pitch 2 or 3 ideas with a named replay moment and build only after a yes; test the riskiest moment small first. *The hand-off quotes the idea the user approved.*
- Image and video models redraw a product's print slightly wrong and light products flat like a studio shot: generate the object blank, multiply the real print onto it from the client's flat photo, and ask for one light from one side. *No delivered frame shows a model-drawn print or logo.*
- A hardware launch Reel was well made and approved twice, yet the director judged it not worth the price: products with labels, no hook, no reason to hire. Every idea states its hook line, its reason to hire or buy and its beats before it's built. *The full-price check (ideation-craft section 7) is in the hand-off, with a written yes to "would they pay full price?".*
- Image and video models keep big lettering but scramble small print (terminal names, spec blocks): check every label in every AI frame against the client's real photos, and soften or cover small text that drifted. *The hand-off lists each AI frame as PASS or what was covered.*
